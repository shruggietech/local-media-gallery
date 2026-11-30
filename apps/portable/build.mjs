// SPDX-License-Identifier: Apache-2.0
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { productVersion } from "../../scripts/product-version.mjs";

export const app = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(app, "../..");
export const output = path.join(root, ".local", "portable");
const go = process.env.LMG_PORTABLE_GO || "go";
const web = path.join(app, "web");
const resolveWeb = createRequire(path.join(web, "package.json"));

export const targets = {
  "windows-x64": { goos: "windows", goarch: "amd64", ext: "zip", binary: "LocalMediaGallery.exe" },
  "linux-x64": { goos: "linux", goarch: "amd64", ext: "tar.gz", binary: "LocalMediaGallery" },
};

export const hostTarget = { "win32-x64": "windows-x64", "linux-x64": "linux-x64" }[process.platform + "-" + process.arch];

export function command(file, argv, options = {}) {
  const result = spawnSync(file, argv, { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024, timeout: process.env.LMG_PORTABLE_END ? Math.max(1, Number(process.env.LMG_PORTABLE_END) - Date.now()) : 180000, ...options });
  if (result.status !== 0) {
    throw new Error([file + " exited " + result.status, result.error?.message, result.stdout, result.stderr].filter(Boolean).join("\n"));
  }
  if (result.stderr) process.stderr.write(result.stderr);
  return result.stdout || "";
}

export function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function brandAssets() {
  const source = path.join(root, "brand", "kit");
  const target = path.join(web, "public", "brand");
  await mkdir(target, { recursive: true });
  await copyFile(path.join(source, "favicons", "favicon.svg"), path.join(target, "favicon.svg"));
  await mkdir(path.join(target, "fonts"), { recursive: true });
  await copyFile(path.join(source, "fonts/fonts.css"), path.join(target, "fonts/fonts.css"));
  await cp(path.join(source, "fonts/woff2"), path.join(target, "fonts/woff2"), { recursive: true });
}

async function moduleNotices(staging, env) {
  const notices = new Map();
  const save = async (directory, name) => {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (!entry.isFile() || !/^(?:license(?:\.(?:md|txt))?|copying|notice)$/i.test(entry.name)) continue;
      const filename = name.replace(/[^a-zA-Z0-9.-]/g, "-") + "-" + entry.name;
      if (!notices.has(filename)) notices.set(filename, await readFile(path.join(directory, entry.name)));
    }
  };
  const modules = command(go, ["list", "-mod=readonly", "-deps", "-f", "{{with .Module}}{{if not .Main}}{{.Path}}|{{.Dir}}{{end}}{{end}}", "."], { cwd: staging, env });
  for (const line of new Set(modules.trim().split(/\r?\n/))) {
    const [name, moduleDir] = line.split("|");
    if (moduleDir) await save(moduleDir, name);
  }
  for (const name of ["next", "react", "react-dom", "scheduler", "radix-ui", "lucide-react"]) {
    let directory = path.dirname(resolveWeb.resolve(name));
    while (directory !== path.dirname(directory)) {
      const manifest = await readFile(path.join(directory, "package.json"), "utf8").catch(() => null);
      if (manifest && JSON.parse(manifest).name === name) {
        await save(directory, name);
        break;
      }
      directory = path.dirname(directory);
    }
  }
  const goRoot = command(go, ["env", "GOROOT"], { cwd: staging }).trim();
  await save(goRoot, "go");
  const fonts = path.join(root, "brand", "kit", "fonts", "licenses");
  for (const entry of await readdir(fonts, { withFileTypes: true })) {
    if (entry.isFile()) notices.set("fonts/" + entry.name, await readFile(path.join(fonts, entry.name)));
  }
  return notices;
}

async function embedNotices(staging, notices) {
  const sources = [
    ["Local Media Gallery license", "LICENSE"],
    ["Local Media Gallery attribution", "NOTICE"],
    ["Shruggie Brand license", "brand/kit/LICENSE"],
    ["Shruggie Brand attribution", "brand/kit/NOTICE"],
    ["Brand asset terms", "brand/kit/LICENSE-BRAND.md"],
  ];
  const sections = await Promise.all(sources.map(async ([title, file]) => [title, await readFile(path.join(root, file))]));
  for (const [file, bytes] of [...notices].sort(([left], [right]) => left.localeCompare(right, "en"))) {
    sections.push([file, bytes]);
  }
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const text = sections.map(([title, bytes]) =>
    title + "\n" + "=".repeat(title.length) + "\n\n" + decoder.decode(bytes).replace(/\r\n?/g, "\n").trimEnd(),
  ).join("\n\n");
  await writeFile(path.join(staging, "ui", "dist", "licenses.txt"), text + "\n");
}

export async function build(selected) {
  if (!hostTarget) throw new Error("Build on Windows x64 or Linux x64.");
  if (selected.length === 0 || selected.some(target => !Object.hasOwn(targets, target))) {
    throw new Error("Choose native, all, windows-x64, or linux-x64.");
  }
  const sha = command("git", ["rev-parse", "HEAD"]).trim();
  const dirty = command("git", ["status", "--porcelain"]).trim() !== "";
  const revision = sha + (dirty ? "-dirty" : "");
  await mkdir(output, { recursive: true });
  const staging = await mkdtemp(path.join(output, "build-"));
  await brandAssets();
  process.stdout.write(command(process.execPath, [resolveWeb.resolve("next/dist/bin/next"), "build", web], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  }));
  for (const file of await readdir(app)) {
    if (file.endsWith(".go") || file === "go.mod" || file === "go.sum") await copyFile(path.join(app, file), path.join(staging, file));
  }
  await cp(path.join(web, "out"), path.join(staging, "ui", "dist"), { recursive: true });
  const buildEnv = { ...process.env, CGO_ENABLED: "0" };
  process.stdout.write(command(go, ["test", "-mod=readonly", "./..."], { cwd: staging, env: buildEnv }));
  const archives = [];
  for (const name of selected) {
    const target = targets[name];
    const env = { ...buildEnv, GOOS: target.goos, GOARCH: target.goarch };
    const packageDir = path.join(staging, name);
    const executable = path.join(packageDir, target.binary);
    await mkdir(path.dirname(executable), { recursive: true });
    const notices = await moduleNotices(staging, env);
    await embedNotices(staging, notices);
    const flags = "-s -w -X main.productVersion=" + productVersion + " -X main.sourceRevision=" + revision +
      (target.goos === "windows" ? " -H=windowsgui" : "");
    process.stdout.write(command(go, ["build", "-mod=readonly", "-trimpath", "-buildvcs=false", "-ldflags", flags,
      "-o", executable, "."], {
      cwd: staging, env,
    }));
    const binaryHash = digest(await readFile(executable));
    const manifest = {
      version: productVersion, revision, target: name, executable: target.binary, sha256: binaryHash,
    };
    if (target.ext !== "zip") {
      await copyFile(path.join(app, "README.md"), path.join(packageDir, "README.md"));
      for (const file of ["LICENSE", "NOTICE"]) await copyFile(path.join(root, file), path.join(packageDir, file));
      await copyFile(path.join(root, "brand", "kit", "LICENSE-BRAND.md"), path.join(packageDir, "LICENSE-BRAND.md"));
      for (const [file, bytes] of notices) {
        const destination = path.join(packageDir, "Third-party", file);
        await mkdir(path.dirname(destination), { recursive: true });
        await writeFile(destination, bytes);
      }
      await writeFile(path.join(packageDir, "BUILD.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
    }
    const archive = "local-media-gallery-" + name + "-" + sha.slice(0, 12) + (dirty ? "-dirty" : "") + "." + target.ext;
    const archivePath = path.join(output, archive);
    if (target.ext === "zip") {
      // An explicit root member works with Windows Compressed Folders.
      command("tar", ["-acf", archivePath, "-C", packageDir, target.binary]);
    } else if (process.platform === "win32") {
      // Windows staging does not preserve the executable mode required on Unix.
      command(process.env.LMG_PORTABLE_PYTHON || "python.exe", [path.join(app, "pack-unix.py"), packageDir, archivePath, target.binary]);
    } else {
      command("tar", ["-czf", archivePath, "-C", packageDir, "."]);
    }
    const archiveHash = digest(await readFile(archivePath));
    await writeFile(archivePath + ".sha256", archiveHash + "  " + archive + "\n", "utf8");
    if (target.ext === "zip") {
      const evidence = { ...manifest, archive, archiveHash };
      await writeFile(path.join(output, "evidence-windows-x64-build.json"), JSON.stringify(evidence, null, 2) + "\n", "utf8");
    }
    console.log(archivePath);
    archives.push(archivePath);
  }
  return archives;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const selection = process.argv.slice(2);
  if (selection[0] === "all") await build(Object.keys(targets));
  else await build(selection.length && selection[0] !== "native" ? selection : [hostTarget]);
}
