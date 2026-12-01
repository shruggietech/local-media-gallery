// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { lookup } from "node:dns/promises";
import { once } from "node:events";
import { lstat, realpath, writeFile } from "node:fs/promises";
import { createServer, get } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { requireIsolatedDesktop } from "../../scripts/desktop-isolation.mjs";
import {
  applyWindowsOfflineFirewall,
  readWindowsOfflineFirewall,
  restoreWindowsOfflineIntent,
  snapshotWindowsOfflineFirewall,
  validateWindowsOfflineFirewall,
  validateWindowsOfflineIntent,
} from "../../scripts/windows-offline-firewall.mjs";

const run = promisify(execFile);
const intentName = "single-file-offline-restoration.json";
const probeHost = "example.com";
const workspaceRoot = fileURLToPath(new URL("../..", import.meta.url));

function requireWorkspaceChild(workspace, location) {
  const relative = path.relative(workspace, location);
  assert.ok(relative && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative),
    "Windows offline evidence must be inside the GitHub workspace.");
}

async function runnerContext(evidenceDirectory) {
  requireIsolatedDesktop();
  assert.equal(process.platform, "win32");
  assert.equal(process.env.RUNNER_OS, "Windows");
  assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted", "Windows offline qualification needs a disposable hosted runner.");
  const workspace = await realpath(process.env.GITHUB_WORKSPACE);
  assert.equal(path.relative(workspace, await realpath(workspaceRoot)), "");
  const requested = path.resolve(evidenceDirectory);
  requireWorkspaceChild(workspace, requested);
  const directory = await realpath(requested).catch(error => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (directory) requireWorkspaceChild(workspace, directory);
  return { workspace, directory };
}

function hiddenCommand(program, args, timeout) {
  const pending = run(program, args, { shell: false, windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024 });
  pending.child.stdin.end();
  return pending;
}

async function invokePowerShell(command) {
  const pwsh = path.join(process.env.ProgramFiles, "PowerShell", "7", "pwsh.exe");
  const { stdout } = await hiddenCommand(pwsh, ["-NoProfile", "-NonInteractive", "-Command", command], 120000);
  return JSON.parse(stdout);
}

function firewallCommand(command, args) {
  const input = Buffer.from(JSON.stringify(args)).toString("base64");
  return invokePowerShell("[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);$ErrorActionPreference='Stop';" +
    `$arg=ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${input}')));` + command);
}

const nodeProbe = String.raw`
const [host, address] = process.argv.slice(1);
const request = require("node:https").get({
  hostname: address, servername: host, headers: { Host: host },
  method: "HEAD", agent: false, signal: AbortSignal.timeout(4000),
}, response => {
  response.resume();
  console.log(response.statusCode);
  if (response.statusCode < 200 || response.statusCode >= 300) process.exitCode = 3;
});
request.on("error", error => {
  console.error(error.code);
  const blocked = ["EACCES", "ECONNREFUSED", "ETIMEDOUT", "ENETUNREACH", "EHOSTUNREACH", "ABORT_ERR"];
  process.exitCode = blocked.includes(error.code) ? 2 : 3;
});
`;

async function probeExternal(kind, program, args) {
  try {
    const { stdout } = await hiddenCommand(program, args, 12000);
    return { kind, program, code: 0, killed: false, response: stdout.trim() };
  } catch (error) {
    return { kind, program, code: error.code ?? null, killed: Boolean(error.killed), diagnostic: error.stderr?.trim() || error.message };
  }
}

function probeExternalPair(curl, address) {
  return Promise.all([
    probeExternal("curl", curl, ["-q", "--ipv4", "--head", "--fail", "--silent", "--show-error", "--noproxy", "*",
      "--connect-timeout", "3", "--max-time", "5", "--output", "NUL", "--write-out", "%{http_code}",
      "--resolve", `${probeHost}:443:${address}`, `https://${probeHost}/`]),
    probeExternal("node", process.execPath, ["-e", nodeProbe, probeHost, address]),
  ]);
}

function assertExternalReachable(probes) {
  for (const probe of probes) {
    assert.equal(probe.code, 0, `${probe.kind} online control failed: ${probe.diagnostic}`);
    assert.match(probe.response, /^2\d\d$/, `${probe.kind} did not receive an off-host HTTPS response.`);
  }
}

function assertExternalBlocked(probes) {
  for (const probe of probes) {
    const expected = probe.kind === "curl" ? [7, 28] : [2];
    assert.ok(!probe.killed && expected.includes(probe.code),
      `${probe.kind} did not independently report a blocked connection: ${JSON.stringify(probe)}`);
  }
}

async function probeLoopback() {
  const address = "127.0.0.1";
  const body = "gallery-loopback-control";
  const server = createServer((_request, response) => response.end(body));
  try {
    server.listen(0, address);
    await once(server, "listening");
    const { port } = server.address();
    const receipt = await new Promise((resolve, reject) => {
      const request = get({ hostname: address, port, agent: false, signal: AbortSignal.timeout(4000) }, response => {
        let text = "";
        response.setEncoding("utf8");
        response.on("data", data => { text += data; });
        response.on("end", () => resolve({ address, port, status: response.statusCode, response: text }));
        response.on("error", reject);
      });
      request.on("error", reject);
    });
    assert.equal(receipt.status, 200);
    assert.equal(receipt.response, body);
    return receipt;
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

async function restorePending(directory, workspace) {
  const intent = path.join(directory, intentName);
  const pending = await lstat(intent).catch(error => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!pending) return null;
  return restoreWindowsOfflineIntent(intent, { invoke: invokePowerShell, workspace });
}

/** Retry cleanup when qualification exits before its own finally block runs. */
export async function restorePendingWindowsOffline(evidenceDirectory) {
  const { directory, workspace } = await runnerContext(evidenceDirectory);
  return directory ? restorePending(directory, workspace) : null;
}

/** Run the native recipient checks during a verified Windows default-outbound block. */
export async function verifyWindowsOffline(evidenceDirectory, protectedPrograms, callback) {
  const { directory, workspace } = await runnerContext(evidenceDirectory);
  assert.ok(directory, "Create the evidence directory before Windows offline qualification.");
  assert.equal(protectedPrograms.length, 2, "Pass the extracted portable EXE and the observed installed browser EXE.");
  const curl = path.join(process.env.SystemRoot, "System32", "curl.exe");
  const pwsh = path.join(process.env.ProgramFiles, "PowerShell", "7", "pwsh.exe");
  const programs = [...protectedPrograms, process.execPath, curl, pwsh];
  assert.ok(programs.every(program => path.isAbsolute(program)));
  assert.equal(new Set(programs.map(program => path.normalize(program).toLowerCase())).size, programs.length);
  const evidence = { result: "pending", started: new Date().toISOString(), online: {}, offline: {}, restoration: null };
  const receipt = path.join(directory, "offline-network.json");
  const writeReceipt = () => writeFile(receipt, JSON.stringify(evidence, null, 2) + "\n");
  const failures = [];
  let result;
  let intentWritten = false;
  try {
    const { address } = await lookup(probeHost, { family: 4 });
    evidence.externalTarget = { host: probeHost, address, port: 443 };
    evidence.online.external = await probeExternalPair(curl, address);
    assertExternalReachable(evidence.online.external);
    evidence.online.loopback = await probeLoopback();
    await writeReceipt();

    // Reuse the existing campaign identity understood by the restoration validator.
    const ownedGroup = `LMG-S025-offline-${process.pid}-${randomUUID()}`;
    const ownedRuleNames = ["listener", "worker", "dns-tcp", "dns-udp"].map(name => `${ownedGroup}-${name}`);
    const before = await firewallCommand(snapshotWindowsOfflineFirewall, { workspace, ownedGroup, ownedRuleNames });
    const args = { kind: "local-media-gallery-windows-offline-policy-intent", formatVersion: 1, before, ownedGroup, ownedRuleNames };
    validateWindowsOfflineIntent(args, { workspace });
    await writeFile(path.join(directory, intentName), JSON.stringify(args, null, 2) + "\n", { flag: "wx" });
    intentWritten = true;
    const applied = await firewallCommand(applyWindowsOfflineFirewall, args);
    assert.equal(applied.applied, true);

    const policy = await firewallCommand(readWindowsOfflineFirewall, args);
    evidence.offline.firewall = policy;
    evidence.offline.external = await probeExternalPair(curl, address);
    assertExternalBlocked(evidence.offline.external);
    const externalProbe = { baseline: "reachable", result: "blocked", probes: evidence.offline.external };
    evidence.offline.firewall = { ...policy, protectedPrograms: programs, externalProbe };
    validateWindowsOfflineFirewall(evidence.offline.firewall);
    evidence.offline.loopback = await probeLoopback();
    await writeReceipt();

    result = await callback();
    const after = await firewallCommand(readWindowsOfflineFirewall, args);
    validateWindowsOfflineFirewall({ ...after, protectedPrograms: programs, externalProbe });
    evidence.offline.policyVerifiedAfterNativeCheck = new Date().toISOString();
  } catch (error) {
    evidence.failure = String(error);
    failures.push(error);
  } finally {
    if (intentWritten) {
      try {
        evidence.restoration = await restorePending(directory, workspace);
        assert.equal(evidence.restoration?.restored, true);
      } catch (error) {
        evidence.restorationFailure = String(error);
        failures.push(error);
      }
    }
    evidence.result = failures.length ? "fail" : "pass";
    evidence.finished = new Date().toISOString();
    await writeReceipt().catch(error => failures.push(error));
  }
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1) throw new AggregateError(failures, "Windows offline qualification failed.");
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(process.argv[2], "--restore");
  assert.equal(process.argv.length, 4, "Usage: windows-offline.mjs --restore <evidence-directory>");
  console.log(JSON.stringify(await restorePendingWindowsOffline(process.argv[3])));
}
