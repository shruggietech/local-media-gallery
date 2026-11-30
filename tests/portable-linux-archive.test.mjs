// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, symlink, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { readLinuxExecutable } from "../apps/portable/linux-archive.mjs";

test("Linux portable archive requires one root executable with mode 0755", { skip: process.platform !== "linux" }, async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "lmg-portable-tar-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const source = path.join(directory, "source");
  await mkdir(source);
  const name = "LocalMediaGallery";
  const file = path.join(source, name);
  const body = Buffer.from("portable executable fixture");
  const archive = path.join(directory, "portable.tar.gz");
  const run = promisify(execFile);
  async function pack(...entries) {
    await run("tar", ["--format=ustar", "-czf", archive, "-C", source, ...entries], { windowsHide: true, timeout: 10000 });
    return await readFile(archive);
  }

  await writeFile(file, body);
  await chmod(file, 0o755);
  assert.deepEqual(readLinuxExecutable(await pack(name), name), body);

  await writeFile(path.join(source, "extra"), "extra");
  const extra = await pack(name, "extra");
  assert.throws(() => readLinuxExecutable(extra, name), /only one executable/);
  const nested = await pack("./" + name);
  assert.throws(() => readLinuxExecutable(nested, name), /at its root/);

  await chmod(file, 0o644);
  const nonExecutable = await pack(name);
  assert.throws(() => readLinuxExecutable(nonExecutable, name), /mode 0755/);

  await unlink(file);
  await symlink("extra", file);
  const symbolicLink = await pack(name);
  assert.throws(() => readLinuxExecutable(symbolicLink, name), /regular file/);
});
