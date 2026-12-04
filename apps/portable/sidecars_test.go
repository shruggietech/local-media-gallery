// SPDX-License-Identifier: Apache-2.0
package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"testing/fstest"
)

const nastiaFixture = `{
  "BasicInfo": {
    "Id": "9baf8330-d752-4efa-8103-e43e6aec0094",
    "IsLiked": false,
    "FileName": "original.webp",
    "Url": "https://example.invalid/original.webp",
    "IsReference": false,
    "Extension": "webp",
    "IsReady": true,
    "CreatedAt": "2026-05-14T20:59:00Z",
    "CompanionId": "89892dc3-01d3-4b92-b1c5-5525040868ba"
  },
  "DetailedInfo": {"XAmzMeta": null, "GenerationRequest": null, "ImageOverview": null}
}
`

const aiFixture = `{
  "schema_version": 1,
  "metadata": {
    "duration": 7.25,
    "models": {
      "model": {"file_name": "<b>text</b>", "version": "1", "threshold": 0.25, "frame_interval": 2, "ai_model_id": 9007199254740993}
    }
  },
  "timespans": {"model": {"label": [{"start": 0, "end": 4, "confidence": 0.75}]}}
}
`

const (
	fixtureMD5    = "0123456789abcdef0123456789abcdef"
	fixtureSHA256 = fixtureMD5 + fixtureMD5
)

const formalExifToolEntry = `{
      "Name": null,
      "Source": "ExifTool",
      "NameHashes": null,
      "Data": {"File:MIMEType": "image/png", "Serial": 9007199254740993, "Comment": "<b>formal text</b>"},
      "Type": "JsonMetadata"
    }`

const formalMakeIndexFixture = `{
  "Metadata": [
    ` + formalExifToolEntry + `,
    {"Name": null, "Source": "MetaFile", "NameHashes": null, "Data": "Other source", "Type": "TextMetadata"}
  ],
  "ContentHashes": {"MD5": "` + fixtureMD5 + `", "SHA256": "` + fixtureSHA256 + `"},
  "Size": 5,
  "Encoding": {
    "IsMailNewsSave": true, "IsSingleByte": false, "IsBrowserSave": true,
    "IsMailNewsDisplay": true, "IsReadOnly": true, "BodyName": "utf-8",
    "Preamble": null, "EncoderFallback": {"DefaultString": "?", "MaxCharCount": 1},
    "CodePage": 65001, "IsBrowserDisplay": true, "WindowsCodePage": 1200,
    "DecoderFallback": {"DefaultString": "?", "MaxCharCount": 1},
    "HeaderName": "utf-8", "EncodingName": "Unicode (UTF-8)", "WebName": "utf-8"
  },
  "UnixTimeCreated": 1600000001000,
  "ParentIds": {"MD5": "x` + fixtureMD5 + `", "SHA256": "x` + fixtureSHA256 + `"},
  "ParentId": "x` + fixtureMD5 + `",
  "ParentNameHashes": {"MD5": "` + fixtureMD5 + `", "SHA256": "` + fixtureSHA256 + `"},
  "TimeAccessed": "2020-09-13T12:26:41Z",
  "Ids": {"MD5": "y` + fixtureMD5 + `", "SHA256": "y` + fixtureSHA256 + `"},
  "IsDirectory": false,
  "IsLink": false,
  "TimeCreated": "2020-09-13T12:26:41Z",
  "NameHashes": {"MD5": "` + fixtureMD5 + `", "SHA256": "` + fixtureSHA256 + `"},
  "UnixTimeAccessed": 1600000001000,
  "UnixTimeModified": 1600000001000,
  "Name": "Formal original.png",
  "TimeModified": "2020-09-13T12:26:41Z",
  "BaseName": "Formal original",
  "_id": "y` + fixtureMD5 + `",
  "ParentName": "Gallery",
  "StorageName": "y` + fixtureMD5 + `.png",
  "Extension": "png"
}
`

func testSchemaSidecarRequest(g *gallery, item asset) *httptest.ResponseRecorder {
	const address = "127.0.0.1:8000"
	s := &server{address: address, token: "test-launch-token", active: g}
	request := httptest.NewRequest(http.MethodGet, "http://"+address+
		"/api/gallery/"+g.generation+"/metadata/"+item.ID+"/"+item.Revision, nil)
	request.AddCookie(&http.Cookie{Name: "lmg_portable_8000", Value: s.token})
	response := httptest.NewRecorder()
	s.routes().ServeHTTP(response, request)
	return response
}

func TestSchemaSidecarsPreserveRawDataAlongsideMakeIndex(t *testing.T) {
	g, item := stocked(t)
	want := map[string]sidecarSection{
		"ai":     {ID: "ai", Title: "AI", FileName: "sample.AI.json", JSON: "\xef\xbb\xbf" + aiFixture + "\r\n"},
		"nastia": {ID: "nastia", Title: "Nastia", FileName: "sample.png_Nastia.json", JSON: nastiaFixture},
		"meta": {
			ID: "meta", Title: "Meta", FileName: "sample.png_meta.json",
			JSON:         "\xef\xbb\xbf" + makeIndexWithMetadata(exifToolEntry),
			ExifToolJSON: "[\n" + exifToolEntry + "\n]",
		},
	}
	for id, section := range want {
		section.FullPath = filepath.Join(g.path, section.FileName)
		want[id] = section
		if err := os.WriteFile(section.FullPath, []byte(section.JSON), 0600); err != nil {
			t.Fatal(err)
		}
	}
	response := testSchemaSidecarRequest(g, item)
	if response.Code != http.StatusOK {
		t.Fatalf("metadata status = %d, want %d", response.Code, http.StatusOK)
	}
	var details sidecarDetails
	if err := json.Unmarshal(response.Body.Bytes(), &details); err != nil {
		t.Fatal(err)
	}
	if details.OriginalFilename != "Original name.png" {
		t.Fatalf("MakeIndex details were not retained: %+v", details)
	}
	if len(details.Sidecars) != len(want) {
		t.Fatalf("sidecars = %+v, want three accepted records", details.Sidecars)
	}
	seen := make(map[string]bool)
	for _, sidecar := range details.Sidecars {
		if seen[sidecar.ID] || sidecar != want[sidecar.ID] {
			t.Fatalf("%s sidecar was duplicated, mislabeled, or changed: %+v", sidecar.ID, sidecar)
		}
		seen[sidecar.ID] = true
	}
	for _, section := range want {
		data, err := os.ReadFile(section.FullPath)
		if err != nil || string(data) != section.JSON {
			t.Fatalf("sidecar %s changed on disk, err = %v", section.FileName, err)
		}
	}
}

func TestSchemaSidecarsAcceptEveryDeclaredFilename(t *testing.T) {
	cases := []struct {
		want  sidecarSection
		names []string
	}{
		{
			want:  sidecarSection{ID: "ai", Title: "AI", JSON: aiFixture},
			names: []string{"sample.AI.json", "sample.png_AI.json", "sample.png.AI.json", "sample_AI.json"},
		},
		{
			want:  sidecarSection{ID: "nastia", Title: "Nastia", JSON: nastiaFixture},
			names: []string{"sample.png_Nastia.json", "sample.Nastia.json", "sample.png.Nastia.json", "sample_Nastia.json"},
		},
		{
			want:  sidecarSection{ID: "meta", Title: "Meta", JSON: formalMakeIndexFixture, ExifToolJSON: "[\n" + formalExifToolEntry + "\n]"},
			names: []string{"sample.png_meta.json", "sample.meta.json", "sample.png.meta.json", "sample_meta.json"},
		},
	}
	for _, tt := range cases {
		for _, name := range tt.names {
			t.Run(name, func(t *testing.T) {
				g, item := stocked(t)
				if err := os.WriteFile(filepath.Join(g.path, name), []byte(tt.want.JSON), 0600); err != nil {
					t.Fatal(err)
				}
				response := testSchemaSidecarRequest(g, item)
				if response.Code != http.StatusOK {
					t.Fatalf("metadata status = %d, want %d", response.Code, http.StatusOK)
				}
				var details struct{ Sidecars []sidecarSection }
				if err := json.Unmarshal(response.Body.Bytes(), &details); err != nil {
					t.Fatal(err)
				}
				want := tt.want
				want.FileName = name
				want.FullPath = filepath.Join(g.path, name)
				if len(details.Sidecars) != 1 || details.Sidecars[0] != want {
					t.Fatalf("sidecars = %+v, want [%+v]", details.Sidecars, want)
				}
			})
		}
	}
}

func TestWindowsSidecarsPreserveOnDiskCasing(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("Windows case-insensitive lookup")
	}
	g, item := stocked(t)
	const name = "sample.png_MeTa.JSON"
	path := filepath.Join(g.path, name)
	if err := os.WriteFile(path, []byte(formalMakeIndexFixture), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(g.path, "sample.png_meta.json")); os.IsNotExist(err) {
		t.Skip("case-sensitive directory")
	}
	response := testSchemaSidecarRequest(g, item)
	if response.Code != http.StatusOK {
		t.Fatalf("metadata status = %d, want %d", response.Code, http.StatusOK)
	}
	var details sidecarDetails
	if err := json.Unmarshal(response.Body.Bytes(), &details); err != nil {
		t.Fatal(err)
	}
	if len(details.Sidecars) != 1 || details.Sidecars[0].FileName != name || details.Sidecars[0].FullPath != path {
		t.Fatalf("sidecar did not retain the on-disk spelling: %+v", details.Sidecars)
	}
}

func TestSchemaSidecarsUseFirstValidDeclaredFilename(t *testing.T) {
	alternateAI := strings.Replace(aiFixture, `"version": "1"`, `"version": "2"`, 1)
	alternateNastia := strings.Replace(nastiaFixture, "original.webp", "alternate.webp", 1)
	cases := []struct {
		name          string
		preferred     string
		preferredJSON string
		fallback      string
		fallbackJSON  string
		selected      string
		want          sidecarSection
	}{
		{"AI prefers basename", "sample.AI.json", aiFixture, "sample.png_AI.json", alternateAI, "sample.AI.json",
			sidecarSection{ID: "ai", Title: "AI", JSON: aiFixture}},
		{"Nastia prefers full name", "sample.png_Nastia.json", nastiaFixture, "sample.Nastia.json", alternateNastia, "sample.png_Nastia.json",
			sidecarSection{ID: "nastia", Title: "Nastia", JSON: nastiaFixture}},
		{"AI falls back after invalid JSON", "sample.AI.json", "{", "sample.png_AI.json", alternateAI, "sample.png_AI.json",
			sidecarSection{ID: "ai", Title: "AI", JSON: alternateAI}},
		{"Nastia falls back after schema rejection", "sample.png_Nastia.json", aiFixture, "sample.Nastia.json", alternateNastia, "sample.Nastia.json",
			sidecarSection{ID: "nastia", Title: "Nastia", JSON: alternateNastia}},
	}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			g, item := stocked(t)
			for name, document := range map[string]string{tt.preferred: tt.preferredJSON, tt.fallback: tt.fallbackJSON} {
				if err := os.WriteFile(filepath.Join(g.path, name), []byte(document), 0600); err != nil {
					t.Fatal(err)
				}
			}
			response := testSchemaSidecarRequest(g, item)
			if response.Code != http.StatusOK {
				t.Fatalf("metadata status = %d, want %d", response.Code, http.StatusOK)
			}
			var details struct{ Sidecars []sidecarSection }
			if err := json.Unmarshal(response.Body.Bytes(), &details); err != nil {
				t.Fatal(err)
			}
			want := tt.want
			want.FileName = tt.selected
			want.FullPath = filepath.Join(g.path, tt.selected)
			if len(details.Sidecars) != 1 || details.Sidecars[0] != want {
				t.Fatalf("sidecars = %+v, want [%+v]", details.Sidecars, want)
			}
		})
	}
}

func TestFormalMakeIndexProjectsTheSelectedSidecar(t *testing.T) {
	const alternateName = "Alternate original.png"
	alternate := strings.Replace(formalMakeIndexFixture, "Formal original.png", alternateName, 1)
	alternateExif := strings.Replace(formalExifToolEntry, "formal text", "alternate text", 1)
	alternate = strings.Replace(alternate, formalExifToolEntry, alternateExif, 1)
	directory := strings.Replace(formalMakeIndexFixture, `"IsDirectory": false`, `"IsDirectory": true`, 1)
	invalid := strings.Replace(formalMakeIndexFixture, `"Size": 5`, `"Size": -1`, 1)
	legacy := makeIndexWithMetadata(exifToolEntry)
	withoutExifTool := strings.Replace(formalMakeIndexFixture, formalExifToolEntry+",", "", 1)
	cases := []struct {
		name, preferred, next, wantDocument, selected, wantName, wantExif string
	}{
		{"both valid use schema order", formalMakeIndexFixture, alternate, formalMakeIndexFixture, "sample.png_meta.json", "Formal original.png", formalExifToolEntry},
		{"schema rejection uses later file", invalid, alternate, alternate, "sample.meta.json", alternateName, alternateExif},
		{"directory uses later file", directory, alternate, alternate, "sample.meta.json", alternateName, alternateExif},
		{"formal takes precedence over legacy", legacy, alternate, alternate, "sample.meta.json", alternateName, alternateExif},
		{"valid document without ExifTool", withoutExifTool, alternate, withoutExifTool, "sample.png_meta.json", "Formal original.png", ""},
	}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			g, item := stocked(t)
			for name, document := range map[string]string{
				"sample.png_meta.json": tt.preferred,
				"sample.meta.json":     tt.next,
			} {
				if err := os.WriteFile(filepath.Join(g.path, name), []byte(document), 0600); err != nil {
					t.Fatal(err)
				}
			}
			response := testSchemaSidecarRequest(g, item)
			if response.Code != http.StatusOK {
				t.Fatalf("metadata status = %d, want %d", response.Code, http.StatusOK)
			}
			var details sidecarDetails
			if err := json.Unmarshal(response.Body.Bytes(), &details); err != nil {
				t.Fatal(err)
			}
			want := sidecarSection{
				ID: "meta", Title: "Meta", JSON: tt.wantDocument,
				FileName: tt.selected, FullPath: filepath.Join(g.path, tt.selected),
			}
			if tt.wantExif != "" {
				want.ExifToolJSON = "[\n" + tt.wantExif + "\n]"
			}
			if len(details.Sidecars) != 1 || details.Sidecars[0] != want || details.OriginalFilename != tt.wantName {
				t.Fatalf("raw data and projections must come from the selected document: %+v", details)
			}
		})
	}
}

func TestSchemaSidecarsSkipInvalidUnassociatedOrOversizedFiles(t *testing.T) {
	cases := []struct {
		name     string
		filename string
		document string
	}{
		{"missing Nastia field", "sample.png_Nastia.json", strings.Replace(nastiaFixture, `"IsLiked": false,`, "", 1)},
		{"invalid AI value", "sample.png_AI.json", strings.Replace(aiFixture, `"confidence": 0.75`, `"confidence": "high"`, 1)},
		{"invalid UTF-8", "sample.png_AI.json", strings.Replace(aiFixture, "<b>text</b>", "\xff", 1)},
		{"trailing JSON", "sample.png_AI.json", aiFixture + "{}"},
		{"wrong schema", "sample.png_Nastia.json", aiFixture},
		{"wrong separator", "sample.png-Nastia.json", nastiaFixture},
		{"different media", "other.png_AI.json", aiFixture},
		{"unknown suffix", "sample.png_unknown.json", aiFixture},
		{"oversized", "sample.png_AI.json", aiFixture + strings.Repeat(" ", maxSidecarBytes)},
		{"schema-valid directory is not a media sidecar", "sample.png_meta.json", strings.Replace(formalMakeIndexFixture, `"IsDirectory": false`, `"IsDirectory": true`, 1)},
		{"legacy sidecar only works at the historical name", "sample.meta.json", makeIndexWithMetadata(exifToolEntry)},
		{"formal sidecar enforces date-time format", "sample.meta.json", strings.Replace(formalMakeIndexFixture, "2020-09-13T12:26:41Z", "yesterday", 1)},
	}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			g, item := stocked(t)
			if err := os.WriteFile(filepath.Join(g.path, tt.filename), []byte(tt.document), 0600); err != nil {
				t.Fatal(err)
			}
			if response := testSchemaSidecarRequest(g, item); response.Code != http.StatusNoContent {
				t.Fatalf("metadata status = %d, want %d", response.Code, http.StatusNoContent)
			}
		})
	}
}

func TestSchemaSidecarsSkipLinkedFiles(t *testing.T) {
	g, item := stocked(t)
	outside := filepath.Join(t.TempDir(), "outside.json")
	if err := os.WriteFile(outside, []byte(aiFixture), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(g.path, "sample.png_AI.json")); err != nil {
		if runtime.GOOS == "windows" {
			t.Skipf("cannot create a symlink on this runner: %v", err)
		}
		t.Fatal(err)
	}
	if response := testSchemaSidecarRequest(g, item); response.Code != http.StatusNoContent {
		t.Fatalf("linked metadata status = %d", response.Code)
	}
}

func TestSchemaRegistryDiscoversSchemasWithoutRegistration(t *testing.T) {
	files := fstest.MapFS{
		"demo.schema.json": {Data: []byte(`{
		  "$schema":"https://json-schema.org/draft/2020-12/schema",
		  "title":"Demo archive",
		  "$defs":{"item":{"type":"string"}},
		  "$ref":"#/$defs/item"
		}`)},
		"example.json": {Data: []byte(`"a sample document"`)},
	}
	compiled, err := compileSidecarSchemas(files)
	if err != nil || len(compiled) != 1 {
		t.Fatalf("discovered %d schema(s), err = %v", len(compiled), err)
	}
	g, item := stocked(t)
	const raw = `"sample document"`
	if err := os.WriteFile(filepath.Join(g.path, "sample.png_Demo.json"), []byte(raw), 0600); err != nil {
		t.Fatal(err)
	}
	opened, err := g.openSidecars(item.ID, item.Revision, compiled)
	if err != nil {
		t.Fatal(err)
	}
	details := opened.details()
	want := sidecarSection{
		ID: "demo", Title: "Demo archive", JSON: raw,
		FileName: "sample.png_Demo.json", FullPath: filepath.Join(g.path, "sample.png_Demo.json"),
	}
	if len(details.Sidecars) != 1 || details.Sidecars[0] != want {
		t.Fatalf("discovered sidecar data = %+v, want %+v", details.Sidecars, want)
	}
}

func TestSchemaRegistryRejectsInvalidFilenamePatterns(t *testing.T) {
	cases := []string{
		`{"type":"string","x-sidecar":{"patterns":"<Name>_Demo.json"}}`,
		`{"type":"string","x-sidecar":{"patterns":["<Unknown>_Demo.json"]}}`,
		`{"type":"string","x-sidecar":{"patterns":["<Name>/../outside.json"]}}`,
		`{"type":"string","x-sidecar":{"patterns":["<FullName>/../outside.json"]}}`,
		`{"type":"string","x-sidecar":{"patterns":["<BaseName>\\..\\outside.json"]}}`,
	}
	for _, document := range cases {
		files := fstest.MapFS{"demo.schema.json": {Data: []byte(document)}}
		if _, err := compileSidecarSchemas(files); err == nil {
			t.Errorf("compiled schema with an invalid filename pattern: %s", document)
		}
	}
}

func TestSchemaRegistryRejectsUnbundledReferences(t *testing.T) {
	requests := make(chan struct{}, 1)
	external := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case requests <- struct{}{}:
		default:
		}
		_, _ = w.Write([]byte(`{"type":"string"}`))
	}))
	defer external.Close()
	files := fstest.MapFS{
		"demo.schema.json": {Data: []byte(`{"$ref":"` + external.URL + `/external.schema.json"}`)},
	}
	if _, err := compileSidecarSchemas(files); err == nil {
		t.Fatal("compiled a schema with an unbundled external reference")
	}
	select {
	case <-requests:
		t.Fatal("schema compiler requested a remote reference")
	default:
	}
}
