// SPDX-License-Identifier: Apache-2.0
package main

import (
	"os"
	"path/filepath"
	"slices"
	"testing"
)

func stocked(t *testing.T) (*gallery, asset) {
	t.Helper()
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "sample.png"), []byte("media"), 0600); err != nil {
		t.Fatal(err)
	}
	g, err := openGallery(root, t.TempDir(), "generation", false)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(g.close)
	g.start()
	<-g.task
	if g.scan.Phase != "ready" || len(g.assets) != 1 {
		t.Fatalf("scan = %+v, assets = %+v", g.scan, g.assets)
	}
	return g, g.assets[0]
}

func TestMediaRequiresTheCurrentFileRevision(t *testing.T) {
	g, item := stocked(t)
	f, _, _, err := g.media(item.ID, item.Revision)
	if err != nil {
		t.Fatal(err)
	}
	f.Close()
	if err := os.WriteFile(filepath.Join(g.path, "sample.png"), []byte("changed media"), 0600); err != nil {
		t.Fatal(err)
	}
	if f, _, _, err := g.media(item.ID, item.Revision); err == nil {
		f.Close()
		t.Fatal("served an asset after the observed file changed")
	}
}

func TestFailedRefreshPreservesTheCompleteIndex(t *testing.T) {
	g, item := stocked(t)
	if _, err := g.db.Exec("CREATE TRIGGER reject_assets BEFORE INSERT ON assets BEGIN SELECT RAISE(ABORT, 'test interrupt'); END"); err != nil {
		t.Fatal(err)
	}
	g.start()
	<-g.task
	if g.scan.Phase != "error" || len(g.assets) != 1 || g.assets[0] != item {
		t.Fatalf("scan = %+v, assets = %+v", g.scan, g.assets)
	}
	if err := g.readIndex(); err != nil || len(g.assets) != 1 || g.assets[0] != item {
		t.Fatalf("persistent index = %+v, err = %v", g.assets, err)
	}
}

func TestTwoWindowsMergePreferencePatches(t *testing.T) {
	folder, profile := t.TempDir(), t.TempDir()
	first, err := openGallery(folder, profile, "first", false)
	if err != nil {
		t.Fatal(err)
	}
	defer first.close()
	if first.cfg.View != "tiled" || !first.cfg.StretchToFill || !first.cfg.RepeatShortVideos ||
		!first.cfg.DisplayAnimatedImages || first.cfg.AnimateThumbnailsOnHover {
		t.Fatalf("fresh gallery defaults = %+v", first.cfg)
	}
	second, err := openGallery(folder, profile, "second", false)
	if err != nil {
		t.Fatal(err)
	}
	defer second.close()
	patch := []byte(`{
		"theme":"dark","stretchToFill":false,"repeatShortVideos":false,"displayAnimatedImages":false
	}`)
	if _, err := first.updateConfig(patch); err != nil {
		t.Fatal(err)
	}
	cfg, err := second.updateConfig([]byte(`{"view":"list"}`))
	if err != nil || cfg.View != "list" || cfg.Theme != "dark" ||
		cfg.StretchToFill || cfg.RepeatShortVideos || cfg.DisplayAnimatedImages {
		t.Fatalf("config = %+v, error = %v", cfg, err)
	}
	reopened, err := openGallery(folder, profile, "reopened", false)
	if err != nil {
		t.Fatal(err)
	}
	defer reopened.close()
	if reopened.cfg.View != "list" || reopened.cfg.StretchToFill || reopened.cfg.RepeatShortVideos ||
		reopened.cfg.DisplayAnimatedImages {
		t.Fatalf("reopened gallery settings = %+v", reopened.cfg)
	}
}

func TestLegacySettingsKeepSavedGridAndUseViewerDefault(t *testing.T) {
	folder, profile := t.TempDir(), t.TempDir()
	legacy, err := openGallery(folder, profile, "legacy", false)
	if err != nil {
		t.Fatal(err)
	}
	_, err = legacy.db.Exec("INSERT INTO settings VALUES (1,?)", `{
		"view":"grid","gridSize":220,"tileColumns":0,"listSize":56,
		"sortKey":"name","sortDir":"asc","kind":"all","theme":"dark",
		"showNames":true,"fit":"cover"
	}`)
	legacy.close()
	if err != nil {
		t.Fatal(err)
	}

	reopened, err := openGallery(folder, profile, "reopened", false)
	if err != nil {
		t.Fatal(err)
	}
	defer reopened.close()
	cfg := reopened.cfg
	if cfg.View != "grid" || cfg.Theme != "dark" || !cfg.ShowNames ||
		!cfg.StretchToFill || !cfg.RepeatShortVideos || !cfg.DisplayAnimatedImages || cfg.AnimateThumbnailsOnHover {
		t.Fatalf("reopened legacy gallery settings = %+v", reopened.cfg)
	}
}

func TestThumbnailAnimationKeepsLegacyOffAndPersistsHover(t *testing.T) {
	folder, profile := t.TempDir(), t.TempDir()
	legacy, err := openGallery(folder, profile, "legacy", false)
	if err != nil {
		t.Fatal(err)
	}
	_, err = legacy.db.Exec("INSERT INTO settings VALUES (1,?)", `{"displayAnimatedImages":false,"theme":"dark"}`)
	legacy.close()
	if err != nil {
		t.Fatal(err)
	}

	upgraded, err := openGallery(folder, profile, "upgraded", false)
	if err != nil {
		t.Fatal(err)
	}
	if upgraded.cfg.DisplayAnimatedImages || upgraded.cfg.AnimateThumbnailsOnHover {
		upgraded.close()
		t.Fatalf("upgraded off settings = %+v", upgraded.cfg)
	}
	_, err = upgraded.updateConfig([]byte(`{"displayAnimatedImages":true,"animateThumbnailsOnHover":true}`))
	upgraded.close()
	if err != nil {
		t.Fatal(err)
	}

	reopened, err := openGallery(folder, profile, "reopened", false)
	if err != nil {
		t.Fatal(err)
	}
	defer reopened.close()
	if !reopened.cfg.DisplayAnimatedImages || !reopened.cfg.AnimateThumbnailsOnHover || reopened.cfg.Theme != "dark" {
		t.Fatalf("reopened hover settings = %+v", reopened.cfg)
	}
}

func writeGalleryFiles(t *testing.T, root string, files ...string) {
	t.Helper()
	for _, name := range files {
		path := filepath.Join(root, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte("media"), 0600); err != nil {
			t.Fatal(err)
		}
	}
}

func assertGalleryPaths(t *testing.T, g *gallery, expected ...string) {
	t.Helper()
	paths := make([]string, 0, len(g.assets))
	for _, item := range g.assets {
		paths = append(paths, item.Path)
	}
	if !slices.Equal(paths, expected) {
		t.Fatalf("gallery paths = %q, want %q", paths, expected)
	}
}

func TestStartupFolderSelection(t *testing.T) {
	preferred := []string{
		"_data/Nested/sample.png",
		"_images/sample.png",
		"_loops/sample.mp4",
		"_media/sample.png",
		"_photos/sample.png",
		"_reels/sample.mp4",
		"_shorts/sample.mp4",
		"_videos/sample.mp4",
	}
	tests := []struct {
		name        string
		prefer      bool
		files, dirs []string
		want        []string
	}{
		{
			name:   "all matching direct children",
			prefer: true,
			files: append(slices.Clone(preferred),
				"_data/.hidden/sample.png", "Other/_images/sample.png", "root.png"),
			want: preferred,
		},
		{
			name:   "an empty match excludes unrelated files",
			prefer: true,
			files:  []string{"_data", "Other/sample.png", "root.png"},
			dirs:   []string{"_photos"},
		},
		{
			name:   "fallback with no genuine match",
			prefer: true,
			files:  []string{"_data", "_Photos/sample.png", "Other/_media/sample.png", "root.png"},
			want:   []string{"Other/_media/sample.png", "_Photos/sample.png", "root.png"},
		},
		{
			name:  "explicit folder scans the whole root",
			files: []string{"_data/sample.png", "Other/sample.png", "root.png"},
			want:  []string{"Other/sample.png", "_data/sample.png", "root.png"},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			folder := t.TempDir()
			writeGalleryFiles(t, folder, tt.files...)
			for _, name := range tt.dirs {
				if err := os.Mkdir(filepath.Join(folder, name), 0700); err != nil {
					t.Fatal(err)
				}
			}
			g, err := openGallery(folder, t.TempDir(), "test", tt.prefer)
			if err != nil {
				t.Fatal(err)
			}
			defer g.close()
			g.start()
			<-g.task
			if g.scan.Phase != "ready" {
				t.Fatalf("scan = %+v", g.scan)
			}
			assertGalleryPaths(t, g, tt.want...)
		})
	}
}

func TestScopedStartupKeepsFullRootCacheAndRootPrefsSeparate(t *testing.T) {
	folder, profile := t.TempDir(), t.TempDir()
	writeGalleryFiles(t, folder, "_data/shared.png", "outside.png")
	full, err := openGallery(folder, profile, "explicit", false)
	if err != nil {
		t.Fatal(err)
	}
	defer full.close()
	full.start()
	<-full.task
	assertGalleryPaths(t, full, "_data/shared.png", "outside.png")
	shared, outside := full.assets[0], full.assets[1]
	if _, err := full.updateConfig([]byte(`{"theme":"dark"}`)); err != nil {
		t.Fatal(err)
	}
	if err := full.favorite(shared.ID, shared.Revision, true); err != nil {
		t.Fatal(err)
	}

	startup, err := openGallery(folder, profile, "startup", true)
	if err != nil {
		t.Fatal(err)
	}
	defer startup.close()
	assertGalleryPaths(t, startup)
	if startup.cfg.Theme != "dark" {
		t.Fatalf("startup config = %+v", startup.cfg)
	}
	startup.start()
	full.start()
	<-startup.task
	<-full.task
	if startup.scan.Phase != "ready" || full.scan.Phase != "ready" {
		t.Fatalf("startup scan = %+v, full scan = %+v", startup.scan, full.scan)
	}
	assertGalleryPaths(t, startup, "_data/shared.png")
	if visible := startup.assets[0]; !visible.Favorite || visible.ID != shared.ID {
		t.Fatalf("startup asset = %+v, want shared favorite %s", visible, shared.ID)
	}
	if file, _, _, err := startup.media(outside.ID, outside.Revision); err == nil {
		file.Close()
		t.Fatal("scoped gallery served an asset from the full-root cache")
	}
	if err := startup.favorite(shared.ID, shared.Revision, false); err != nil {
		t.Fatal(err)
	}
	writeGalleryFiles(t, folder, "_shorts/late.mp4")
	startup.start()
	<-startup.task
	assertGalleryPaths(t, startup, "_data/shared.png")

	reopened, err := openGallery(folder, profile, "reopened", false)
	if err != nil {
		t.Fatal(err)
	}
	defer reopened.close()
	assertGalleryPaths(t, reopened, "_data/shared.png", "outside.png")
	if reopened.assets[0].Favorite || reopened.cfg.Theme != "dark" {
		t.Fatalf("full-root cached asset and config = %+v, %+v", reopened.assets[0], reopened.cfg)
	}
}
