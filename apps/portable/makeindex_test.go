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
)

const makeIndexFileFixture = `{
  "_id": "yAAAA",
  "Ids": {"MD5": "yAAAA", "SHA256": "yBBBB"},
  "Name": "Original name.png",
  "NameHashes": {"MD5": "CCCC", "SHA256": "DDDD"},
  "ContentHashes": {"MD5": "AAAA", "SHA256": "BBBB"},
  "Extension": ".png",
  "BaseName": "Original name",
  "StorageName": "yAAAA.png",
  "Encoding": null,
  "Size": 5,
  "IsDirectory": false,
  "IsLink": false,
  "ParentId": null,
  "ParentIds": null,
  "ParentName": "Gallery",
  "ParentNameHashes": null,
  "UnixTimeAccessed": 1600000001,
  "UnixTimeCreated": 1600000002,
  "UnixTimeModified": 1600000003,
  "TimeAccessed": "2020-09-13T12:26:41Z",
  "TimeCreated": "2020-09-13T12:26:42Z",
  "TimeModified": "2020-09-13T12:26:43Z"
}`

const exifToolEntry = `{
  "Source": "ExifTool", "Type": "JsonMetadata", "Name": null, "NameHashes": null,
  "Data": {"EXIF": [{"Serial": 9007199254740993, "Comment": "<b>plain text</b>"}]},
  "Additional": {"Flags": [true, null]}
}`

const otherMetadataEntry = `{
  "Source": "MetaFile", "Type": "TextMetadata", "Name": "companion.txt",
  "NameHashes": null, "Data": "other metadata"
}`

func makeIndexWithMetadata(entries ...string) string {
	return strings.TrimSuffix(makeIndexFileFixture, "}") + ",\"Metadata\":[" + strings.Join(entries, ",") + "]}"
}

func TestMakeIndexDetailsPreserveAllExifToolRecords(t *testing.T) {
	secondExifTool := strings.Replace(exifToolEntry, `"Serial"`, `"ImageSerialNumber"`, 1)
	doc := "\xef\xbb\xbf" + makeIndexWithMetadata(exifToolEntry, "null", otherMetadataEntry, secondExifTool)
	details := parseMakeIndexDetails([]byte(doc))
	if details == nil || details.OriginalFilename != "Original name.png" {
		t.Fatalf("details = %+v", details)
	}
	var entries []json.RawMessage
	if err := json.Unmarshal([]byte(details.ExifTool), &entries); err != nil || len(entries) != 2 {
		t.Fatalf("ExifTool = %q, err = %v", details.ExifTool, err)
	}
	for _, expected := range []string{"9007199254740993", "<b>plain text</b>", "Additional", "ImageSerialNumber"} {
		if !strings.Contains(details.ExifTool, expected) {
			t.Fatalf("ExifTool is missing %q:\n%s", expected, details.ExifTool)
		}
	}
	if strings.Contains(details.ExifTool, "MetaFile") {
		t.Fatal("included an entry from a different source")
	}
}

func TestMakeIndexDetailsRequireAValidFileSidecar(t *testing.T) {
	for _, doc := range []string{
		makeIndexFileFixture,
		strings.TrimSuffix(makeIndexFileFixture, "}") + ",\"Metadata\":null}",
		makeIndexWithMetadata(otherMetadataEntry),
		makeIndexWithMetadata(strings.Replace(exifToolEntry, "ExifTool", "exiftool", 1)),
	} {
		details := parseMakeIndexDetails([]byte(doc))
		if details == nil || details.OriginalFilename != "Original name.png" || details.ExifTool != "" {
			t.Errorf("expected the original filename without ExifTool, got %+v", details)
		}
	}
	for name, doc := range map[string]string{
		"malformed":       "{",
		"unrelated":       `{"Name":"Unrelated.png","Metadata":[]}`,
		"directory":       strings.Replace(makeIndexFileFixture, `"IsDirectory": false`, `"IsDirectory": true`, 1),
		"missing field":   strings.Replace(makeIndexFileFixture, `"Encoding": null,`, "", 1),
		"wrong timestamp": strings.Replace(makeIndexFileFixture, "1600000001", "1600000001.2", 1),
		"invalid entry":   makeIndexWithMetadata(`{"Source":"ExifTool","Data":{}}`),
		"invalid UTF-8":   strings.Replace(makeIndexFileFixture, "Original name.png", "\xff.png", 1),
		"trailing JSON":   makeIndexFileFixture + "{}",
	} {
		t.Run(name, func(t *testing.T) {
			if details := parseMakeIndexDetails([]byte(doc)); details != nil {
				t.Fatalf("accepted nonconforming sidecar: %+v", details)
			}
		})
	}
}

type makeIndexResponseRecorder struct {
	*httptest.ResponseRecorder
	checkLock func()
}

func (r *makeIndexResponseRecorder) Write(body []byte) (int, error) {
	r.checkLock()
	return r.ResponseRecorder.Write(body)
}

func TestMakeIndexRouteRequiresSessionAndCurrentMedia(t *testing.T) {
	g, item := stocked(t)
	sidecar := filepath.Join(g.path, "sample.png_meta.json")
	const address = "127.0.0.1:8000"
	s := &server{address: address, token: "test-launch-token", active: g}
	routes := s.routes()
	call := func(generation, id, version string, authenticated bool) *httptest.ResponseRecorder {
		request := httptest.NewRequest(http.MethodGet, "http://"+address+
			"/api/gallery/"+generation+"/metadata/"+id+"/"+version, nil)
		if authenticated {
			request.AddCookie(&http.Cookie{Name: "lmg_portable_8000", Value: s.token})
		}
		response := httptest.NewRecorder()
		routes.ServeHTTP(&makeIndexResponseRecorder{
			ResponseRecorder: response,
			checkLock: func() {
				if !s.mu.TryLock() {
					t.Error("metadata response write holds the gallery lock")
					return
				}
				s.mu.Unlock()
			},
		}, request)
		return response
	}
	if response := call(g.generation, item.ID, item.Revision, true); response.Code != http.StatusNoContent {
		t.Fatalf("missing sidecar status = %d", response.Code)
	}
	doc := makeIndexWithMetadata(exifToolEntry)
	if err := os.WriteFile(sidecar, []byte(doc), 0600); err != nil {
		t.Fatal(err)
	}
	for _, check := range []struct {
		generation, id, version string
		authenticated           bool
		want                    int
	}{
		{g.generation, item.ID, item.Revision, true, http.StatusOK},
		{g.generation, item.ID, item.Revision, false, http.StatusUnauthorized},
		{"replaced", item.ID, item.Revision, true, http.StatusConflict},
		{g.generation, "unknown", item.Revision, true, http.StatusNotFound},
		{g.generation, item.ID, "stale", true, http.StatusNotFound},
	} {
		response := call(check.generation, check.id, check.version, check.authenticated)
		if response.Code != check.want {
			t.Fatalf("%+v yielded status %d", check, response.Code)
		}
		if check.want == http.StatusOK {
			var details makeIndexDetails
			if err := json.Unmarshal(response.Body.Bytes(), &details); err != nil ||
				details.OriginalFilename != "Original name.png" || !strings.Contains(details.ExifTool, "<b>plain text</b>") {
				t.Fatalf("response = %+v, error = %v", details, err)
			}
		}
	}
	if data, err := os.ReadFile(sidecar); err != nil || string(data) != doc {
		t.Fatalf("sidecar changed after an authenticated read, err = %v", err)
	}
	if err := os.WriteFile(filepath.Join(g.path, "sample.png"), []byte("changed media"), 0600); err != nil {
		t.Fatal(err)
	}
	if response := call(g.generation, item.ID, item.Revision, true); response.Code != http.StatusNotFound {
		t.Fatalf("accepted the old revision after the media changed: %d", response.Code)
	}
}

func TestMakeIndexDetailsSkipOversizedAndLinkedSidecars(t *testing.T) {
	t.Run("oversized", func(t *testing.T) {
		g, item := stocked(t)
		path := filepath.Join(g.path, "sample.png_meta.json")
		if err := os.WriteFile(path, []byte(makeIndexFileFixture), 0600); err != nil {
			t.Fatal(err)
		}
		// JSON remains valid when padded with whitespace past the read cap.
		file, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0600)
		if err != nil {
			t.Fatal(err)
		}
		_, err = file.WriteString(strings.Repeat(" ", maxSidecarBytes))
		file.Close()
		if err != nil {
			t.Fatal(err)
		}
		sidecars, err := g.openSidecars(item.ID, item.Revision, nil)
		if sidecars.makeIndex != nil {
			sidecars.makeIndex.Close()
		}
		if sidecars.makeIndex != nil || err != nil {
			t.Fatalf("oversized sidecar opened = %v, err = %v", sidecars.makeIndex != nil, err)
		}
	})
	t.Run("linked", func(t *testing.T) {
		g, item := stocked(t)
		outside := filepath.Join(t.TempDir(), "outside.json")
		if err := os.WriteFile(outside, []byte(makeIndexFileFixture), 0600); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(outside, filepath.Join(g.path, "sample.png_meta.json")); err != nil {
			if runtime.GOOS == "windows" {
				t.Skipf("cannot create a symlink on this runner: %v", err)
			}
			t.Fatal(err)
		}
		sidecars, err := g.openSidecars(item.ID, item.Revision, nil)
		if sidecars.makeIndex != nil {
			sidecars.makeIndex.Close()
		}
		if sidecars.makeIndex != nil || err != nil {
			t.Fatalf("linked sidecar opened = %v, err = %v", sidecars.makeIndex != nil, err)
		}
	})
}
