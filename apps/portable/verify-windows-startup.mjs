// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { image, readyAddress, terminal, withDeadline } from "./smoke.mjs";

export async function verifyWindowsStartup(executable, directory, output) {
  assert.equal(process.platform, "win32");
  const work = await mkdtemp(path.join(output, "windows-startup-"));
  const profile = path.join(work, "Profile");
  const nested = path.join(directory, "Existing folder");
  const images = path.join(directory, "_images", "Nested");
  const videos = path.join(directory, "_videos");
  const red = image("#ff0000");
  await Promise.all([mkdir(profile), mkdir(nested)]);
  await Promise.all([
    writeFile(path.join(nested, "existing.png"), red),
    writeFile(path.join(directory, "_media"), "This is a file."),
    writeFile(path.join(work, "wrong-working-directory.png"), red),
  ]);

  const verify = async (description, args, expected) => {
    const child = spawn(executable, ["--no-open", ...args], {
      cwd: work, windowsHide: true, stdio: ["ignore", "pipe", "ignore"],
      env: { ...process.env, APPDATA: profile, LOCALAPPDATA: profile },
    });
    const ended = terminal(child);
    void ended.catch(() => {});
    try {
      const address = new URL(await withDeadline(readyAddress(child), 10000, "Windows portable startup"));
      const boot = await fetch(address, { redirect: "manual", signal: AbortSignal.timeout(5000) });
      assert.equal(boot.status, 303);
      const cookie = boot.headers.getSetCookie()[0]?.split(";")[0];
      assert.ok(cookie?.startsWith("lmg_portable_"), "Windows portable session cookie");
      const request = (endpoint, method = "GET") => fetch(new URL(endpoint, address.origin), {
        method, headers: { Cookie: cookie }, signal: AbortSignal.timeout(5000),
      });
      const deadline = Date.now() + 10000;
      let ready = false;
      do {
        const response = await request("/api/state");
        assert.equal(response.status, 200);
        const state = await response.json();
        assert.ok(["discover", "ready"].includes(state.scan.phase), description + " scan state");
        const paths = (state.assets ?? []).map(asset => asset.path).sort();
        assert.ok(paths.every(item => expected.includes(item)), description + " contains a path outside its scan scope");
        if (state.scan.phase === "ready") {
          assert.deepEqual(paths, expected.toSorted(), description);
          ready = true;
          break;
        }
        await delay(75);
      } while (Date.now() < deadline);
      assert.ok(ready, description + " did not finish scanning");
      assert.equal((await request("/api/quit", "POST")).status, 204);
      assert.deepEqual(await withDeadline(ended, 10000, "Windows portable shutdown"), { code: 0, signal: null });
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill();
        await withDeadline(ended, 3000, "Stop Windows test host").catch(() => {});
      }
    }
  };

  const existing = "Existing folder/existing.png";
  const preferred = ["_images/Nested/photo.png", "_videos/frame.png"];
  const fallback = "Automatic startup falls back to the executable directory from another working directory";
  const scoped = "Automatic startup indexes all recognized folders without showing the full-root cache";
  const explicit = "An explicit Windows folder argument opens the full recursive gallery";
  await verify(fallback, [], [existing]);
  await Promise.all([mkdir(images, { recursive: true }), mkdir(videos)]);
  await Promise.all([
    writeFile(path.join(images, "photo.png"), red),
    writeFile(path.join(videos, "frame.png"), red),
  ]);
  await verify(scoped, [], preferred);
  await verify(explicit, [directory], [existing, ...preferred]);
  return [fallback, scoped, explicit];
}
