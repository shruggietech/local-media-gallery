// SPDX-License-Identifier: Apache-2.0
package main

import (
	"bytes"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"unicode/utf8"
)

const maxMakeIndexSidecarBytes = 16 * 1024 * 1024

type makeIndexDetails struct {
	OriginalFilename string `json:"originalFilename"`
	ExifTool         string `json:"exifTool,omitempty"`
}

func (g *gallery) openMakeIndexSidecar(id, version string) (*os.File, error) {
	media, item, _, err := g.media(id, version)
	if err != nil {
		return nil, err
	}
	media.Close()

	sidecar, info, err := g.openRegular(filepath.FromSlash(item.Path) + "_meta.json")
	if err != nil {
		return nil, nil
	}
	if info.Size() > maxMakeIndexSidecarBytes {
		sidecar.Close()
		return nil, nil
	}
	return sidecar, nil
}

func readMakeIndexDetails(sidecar *os.File) *makeIndexDetails {
	data, err := io.ReadAll(io.LimitReader(sidecar, maxMakeIndexSidecarBytes+1))
	if err != nil || len(data) > maxMakeIndexSidecarBytes {
		return nil
	}
	return parseMakeIndexDetails(data)
}

type makeIndexObject map[string]json.RawMessage

const (
	jsonString = "\""
	jsonNumber = "-0123456789"
)

// Unmarshal has already checked JSON syntax. The first byte identifies the value's JSON type.
func (o makeIndexObject) has(fields, types string) bool {
	for field := range strings.FieldsSeq(fields) {
		value := o[field]
		if len(value) == 0 || !strings.ContainsRune(types, rune(value[0])) {
			return false
		}
	}
	return true
}

func (o makeIndexObject) text(field string) string {
	var value string
	json.Unmarshal(o[field], &value)
	return value
}

func (o makeIndexObject) integers(fields string) bool {
	for field := range strings.FieldsSeq(fields) {
		if _, err := strconv.ParseInt(string(o[field]), 10, 64); err != nil {
			return false
		}
	}
	return true
}

func (o makeIndexObject) hashes() bool {
	return o.has("MD5 SHA256", jsonString) &&
		(o["SHA1"] == nil || o.has("SHA1", jsonString)) &&
		(o["SHA512"] == nil || o.has("SHA512", jsonString))
}

func (o makeIndexObject) nullableHashes(fields string) bool {
	for field := range strings.FieldsSeq(fields) {
		var hashes makeIndexObject
		if err := json.Unmarshal(o[field], &hashes); err != nil || (hashes != nil && !hashes.hashes()) {
			return false
		}
	}
	return true
}

func validMakeIndexEncoding(raw json.RawMessage) bool {
	if bytes.Equal(raw, []byte("null")) {
		return true
	}
	var encoding makeIndexObject
	if json.Unmarshal(raw, &encoding) != nil ||
		!encoding.has("BodyName EncodingName HeaderName WebName", jsonString) ||
		!encoding.has("IsSingleByte IsBrowserDisplay IsBrowserSave IsMailNewsDisplay IsMailNewsSave IsReadOnly", "tf") ||
		!encoding.integers("WindowsCodePage CodePage") || !encoding.has("Preamble", jsonString+"n") {
		return false
	}
	for _, name := range []string{"EncoderFallback", "DecoderFallback"} {
		var fallback makeIndexObject
		if json.Unmarshal(encoding[name], &fallback) != nil || !fallback.has("DefaultString", jsonString) ||
			!fallback.integers("MaxCharCount") {
			return false
		}
	}
	return true
}

func (o makeIndexObject) isFile() bool {
	if !o.has("_id Name BaseName StorageName ParentName TimeAccessed TimeCreated TimeModified", jsonString) ||
		!o.has("Extension ParentId", jsonString+"n") || !o.has("IsLink", "tf") ||
		!o.has("Size", jsonNumber) || !o.integers("UnixTimeAccessed UnixTimeCreated UnixTimeModified") ||
		!bytes.Equal(o["IsDirectory"], []byte("false")) ||
		!o.nullableHashes("NameHashes ContentHashes ParentIds ParentNameHashes") ||
		!validMakeIndexEncoding(o["Encoding"]) {
		return false
	}
	if raw := o["Items"]; raw != nil {
		var items []json.RawMessage
		if json.Unmarshal(raw, &items) != nil || len(items) != 0 {
			return false
		}
	}
	var ids makeIndexObject
	if json.Unmarshal(o["Ids"], &ids) != nil || !ids.hashes() {
		return false
	}
	id := o.text("_id")
	return id != "" && (id == ids.text("MD5") || id == ids.text("SHA256") ||
		id == ids.text("SHA1") || id == ids.text("SHA512"))
}

func parseMakeIndexDetails(data []byte) *makeIndexDetails {
	data = bytes.TrimPrefix(data, []byte("\xef\xbb\xbf"))
	var record makeIndexObject
	if !utf8.Valid(data) || json.Unmarshal(data, &record) != nil || !record.isFile() {
		return nil
	}
	details := &makeIndexDetails{OriginalFilename: record.text("Name")}
	if details.OriginalFilename == "" {
		return nil
	}
	if record["Metadata"] == nil {
		return details
	}

	var entries []json.RawMessage
	if json.Unmarshal(record["Metadata"], &entries) != nil {
		return nil
	}
	var exifTool []json.RawMessage
	for _, raw := range entries {
		if bytes.Equal(raw, []byte("null")) {
			continue
		}
		var entry makeIndexObject
		if json.Unmarshal(raw, &entry) != nil || !entry.has("Source Type", jsonString) ||
			!entry.has("Name", jsonString+"n") || !entry.has("Data", jsonString+"n{[") ||
			!entry.nullableHashes("NameHashes") {
			return nil
		}
		if entry.text("Source") == "ExifTool" {
			exifTool = append(exifTool, raw)
		}
	}
	if len(exifTool) != 0 {
		var section strings.Builder
		section.WriteString("[\n")
		for index, raw := range exifTool {
			if index != 0 {
				section.WriteString(",\n")
			}
			section.Write(raw)
		}
		section.WriteString("\n]")
		details.ExifTool = section.String()
	}
	return details
}
