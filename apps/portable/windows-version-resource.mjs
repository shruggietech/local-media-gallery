// SPDX-License-Identifier: Apache-2.0
import assert from "node:assert/strict";
import { validateProductVersion } from "../../scripts/product-version.mjs";

const language = 0x0409; // English (United States)
const codePage = 1200; // UTF-16LE
const empty = Buffer.alloc(0);
const align4 = size => Math.ceil(size / 4) * 4;
const utf16z = text => Buffer.from(text + "\0", "utf16le");

export function copyrightFromNotice(notice) {
  const lines = notice.match(/^Copyright [^\r\n]+$/gm) ?? [];
  assert.equal(lines.length, 1, "NOTICE must contain one application copyright line");
  return lines[0].trim();
}

// The VERSIONINFO blocks share a header. Text lengths count UTF-16 code
// units. Binary lengths count bytes. Value and child offsets are aligned
// independently, with padding outside the length of each child.
// https://learn.microsoft.com/en-us/windows/win32/menurc/version-information
function versionBlock(key, type, value = empty, children = []) {
  const name = utf16z(key);
  const valueOffset = align4(6 + name.length);
  let length = valueOffset + value.length;
  for (const child of children) length = align4(length) + child.length;
  const block = Buffer.alloc(length);
  block.writeUInt16LE(length, 0);
  block.writeUInt16LE(type === 1 ? value.length / 2 : value.length, 2);
  block.writeUInt16LE(type, 4);
  name.copy(block, 6);
  value.copy(block, valueOffset);
  let offset = valueOffset + value.length;
  for (const child of children) {
    offset = align4(offset);
    child.copy(block, offset);
    offset += child.length;
  }
  return block;
}

function versionInfo(version, copyright, executable) {
  validateProductVersion(version);
  const parts = version.split(".").map(Number);
  assert.ok(parts.every(part => part <= 0xffff), "PE version component exceeds 16 bits");
  assert.ok(copyright && !copyright.includes("\0"), "Invalid application copyright");
  const [major, minor, patch] = parts;
  const versionHigh = major * 0x10000 + minor;
  const versionLow = patch * 0x10000;
  const fixed = Buffer.alloc(52);
  const fields = [
    0xfeef04bd, 0x00010000, // VS_FIXEDFILEINFO signature and structure version
    versionHigh, versionLow, versionHigh, versionLow, // File and product versions
    0x3f, 0, // File flags mask and flags
    0x00040004, 1, 0, // VOS_NT_WINDOWS32, VFT_APP, no subtype
    0, 0, // No file date
  ];
  fields.forEach((field, index) => fixed.writeUInt32LE(field, index * 4));

  const strings = {
    FileDescription: "Portable viewer for local photos, animated images, and videos",
    FileVersion: version,
    InternalName: executable.replace(/\.exe$/i, ""),
    LegalCopyright: copyright,
    OriginalFilename: executable,
    ProductName: "Local Media Gallery",
    ProductVersion: version,
  };
  const translation = Buffer.alloc(4);
  translation.writeUInt16LE(language, 0);
  translation.writeUInt16LE(codePage, 2);
  const hex = number => number.toString(16).toUpperCase().padStart(4, "0");
  const table = versionBlock(hex(language) + hex(codePage), 1, empty,
    Object.entries(strings).map(([key, text]) => versionBlock(key, 1, utf16z(text))));
  return versionBlock("VS_VERSION_INFO", 0, fixed, [
    versionBlock("StringFileInfo", 1, empty, [table]),
    versionBlock("VarFileInfo", 1, empty, [versionBlock("Translation", 0, translation)]),
  ]);
}

// The portable build needs one amd64 COFF .rsrc object, with no resource
// compiler or SDK installed. Its image-resource directory is a three-level
// tree (type, name, language). Only the data entry's RVA needs relocation.
// https://learn.microsoft.com/en-us/windows/win32/debug/pe-format
export function windowsVersionResource({ version, copyright, executable }) {
  const info = versionInfo(version, copyright, executable);
  const directorySize = 16 + 8; // Directory header and one numeric entry
  const dataEntry = 3 * directorySize;
  const dataOffset = dataEntry + 16;
  const resource = Buffer.alloc(dataOffset + align4(info.length));
  for (const [level, id] of [16, 1, language].entries()) { // RT_VERSION, resource ID, language
    const offset = level * directorySize;
    resource.writeUInt16LE(1, offset + 14);
    resource.writeUInt32LE(id, offset + 16);
    const next = offset + directorySize;
    resource.writeUInt32LE(level === 2 ? next : 0x80000000 + next, offset + 20);
  }
  resource.writeUInt32LE(dataOffset, dataEntry);
  resource.writeUInt32LE(info.length, dataEntry + 4);
  resource.writeUInt32LE(codePage, dataEntry + 8);
  info.copy(resource, dataOffset);

  const fileHeaderSize = 20;
  const sectionHeaderSize = 40;
  const sectionOffset = fileHeaderSize + sectionHeaderSize;
  const relocationOffset = sectionOffset + resource.length;
  const symbolOffset = relocationOffset + 10;
  const symbolSize = 18;
  const stringTableOffset = symbolOffset + 2 * symbolSize;
  const object = Buffer.alloc(stringTableOffset + 4);

  object.writeUInt16LE(0x8664, 0); // IMAGE_FILE_MACHINE_AMD64
  object.writeUInt16LE(1, 2); // One section
  object.writeUInt32LE(symbolOffset, 8);
  object.writeUInt32LE(2, 12); // Section symbol and its auxiliary record
  object.write(".rsrc", fileHeaderSize, "ascii");
  object.writeUInt32LE(resource.length, fileHeaderSize + 16);
  object.writeUInt32LE(sectionOffset, fileHeaderSize + 20);
  object.writeUInt32LE(relocationOffset, fileHeaderSize + 24);
  object.writeUInt16LE(1, fileHeaderSize + 32);
  object.writeUInt32LE(0x40300040, fileHeaderSize + 36); // Readable, 4-byte aligned initialized data
  resource.copy(object, sectionOffset);

  object.writeUInt32LE(dataEntry, relocationOffset);
  object.writeUInt16LE(0x0003, relocationOffset + 8); // IMAGE_REL_AMD64_ADDR32NB, symbol 0
  object.write(".rsrc", symbolOffset, "ascii");
  object.writeUInt16LE(1, symbolOffset + 12);
  object[symbolOffset + 16] = 3; // IMAGE_SYM_CLASS_STATIC
  object[symbolOffset + 17] = 1;
  object.writeUInt32LE(resource.length, symbolOffset + symbolSize);
  object.writeUInt16LE(1, symbolOffset + symbolSize + 4);
  object.writeUInt32LE(4, stringTableOffset); // Empty COFF string table
  return object;
}
