// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";

const blockSize = 512;
const maxArchiveBytes = 64 * 1024 * 1024;

function octalField(header, start, length) {
  const field = header.toString("latin1", start, start + length);
  const match = /^ *([0-7]+)[\0 ]*$/.exec(field);
  assert.ok(match, "Invalid tar numeric field");
  return Number.parseInt(match[1], 8);
}

// The portable tarball uses one USTAR header, one executable, and zero padding.
export function readLinuxExecutable(archive, filename) {
  const tar = gunzipSync(archive, { maxOutputLength: maxArchiveBytes });
  assert.ok(tar.length >= 3 * blockSize && tar.length % blockSize === 0, "Invalid tar block layout");
  const header = tar.subarray(0, blockSize);
  assert.equal(header.toString("latin1", 257, 265), "ustar\x0000", "Expected POSIX USTAR format");
  const checksumHeader = Buffer.from(header);
  checksumHeader.fill(0x20, 148, 156);
  assert.equal(octalField(header, 148, 8), checksumHeader.reduce((sum, byte) => sum + byte, 0), "Invalid tar header checksum");

  const expectedName = Buffer.alloc(100);
  expectedName.write(filename);
  assert.ok(header.subarray(0, 100).equals(expectedName) && header.subarray(345, 500).every(byte => byte === 0),
    "Linux tarball must contain the executable at its root");
  assert.equal(header.toString("latin1", 156, 157), "0", "Linux archive executable must be a regular file");
  assert.equal(octalField(header, 100, 8), 0o755, "Linux archive executable must be mode 0755");

  const size = octalField(header, 124, 12);
  const end = blockSize + size;
  const paddedEnd = Math.ceil(end / blockSize) * blockSize;
  assert.ok(size > 0 && tar.length >= paddedEnd + 2 * blockSize && tar.subarray(end).every(byte => byte === 0),
    "Linux tarball must contain only one executable");
  return tar.subarray(blockSize, end);
}
