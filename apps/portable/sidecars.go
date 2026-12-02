// SPDX-License-Identifier: Apache-2.0
package main

import (
	"bytes"
	"embed"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/santhosh-tekuri/jsonschema/v6"
)

const maxSidecarBytes = 16 * 1024 * 1024

//go:embed sidecar-schemas/*.schema.json
var bundledSidecarFiles embed.FS

var bundledSidecarSchemas = sync.OnceValues(func() ([]sidecarSchema, error) {
	files, err := fs.Sub(bundledSidecarFiles, "sidecar-schemas")
	if err != nil {
		return nil, err
	}
	return compileSidecarSchemas(files)
})

var sidecarIDPattern = regexp.MustCompile(`^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$`)

type sidecarSchema struct {
	id       string
	title    string
	suffixes []string
	schema   *jsonschema.Schema
}

type sidecarSection struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	JSON  string `json:"json"`
}

type sidecarDetails struct {
	*makeIndexDetails
	Sidecars []sidecarSection `json:"sidecars,omitempty"`
}

type bundledResourcesOnly struct{}

func (bundledResourcesOnly) Load(url string) (any, error) {
	return nil, fmt.Errorf("schema resource is not bundled: %s", url)
}

func compileSidecarSchemas(files fs.FS) ([]sidecarSchema, error) {
	const extension = ".schema.json"
	const base = "https://local-media-gallery.invalid/sidecar-schemas/"

	names, err := fs.Glob(files, "*"+extension)
	if err != nil {
		return nil, err
	}
	compiler := jsonschema.NewCompiler()
	compiler.DefaultDraft(jsonschema.Draft2020)
	compiler.AssertFormat()
	compiler.UseLoader(bundledResourcesOnly{})

	schemas := make([]sidecarSchema, 0, len(names))
	for _, name := range names {
		id := strings.TrimSuffix(name, extension)
		if !sidecarIDPattern.MatchString(id) {
			return nil, fmt.Errorf("invalid sidecar schema filename: %s", name)
		}
		data, err := fs.ReadFile(files, name)
		if err != nil {
			return nil, err
		}
		document, err := parseSidecarJSON(data)
		if err != nil {
			return nil, fmt.Errorf("read sidecar schema %s: %w", name, err)
		}
		if err := compiler.AddResource(base+name, document); err != nil {
			return nil, fmt.Errorf("register sidecar schema %s: %w", name, err)
		}
		schema := sidecarType(id)
		if properties, ok := document.(map[string]any); ok {
			if title, ok := properties["title"].(string); ok && strings.TrimSpace(title) != "" {
				schema.title = strings.TrimSpace(title)
			}
		}
		schemas = append(schemas, schema)
	}

	for index := range schemas {
		descriptor := &schemas[index]
		schema, err := compiler.Compile(base + names[index])
		if err != nil {
			return nil, fmt.Errorf("compile sidecar schema %s: %w", names[index], err)
		}
		descriptor.schema = schema
	}
	return schemas, nil
}

func sidecarType(id string) sidecarSchema {
	words := strings.Split(id, "-")
	for index, word := range words {
		words[index] = strings.ToUpper(word[:1]) + word[1:]
	}
	title := strings.Join(words, " ")
	if len(id) <= 2 {
		title = strings.ToUpper(id)
	}
	suffixes := make([]string, 0, 3)
	for _, spelling := range []string{id, strings.Join(words, "-"), strings.ToUpper(id)} {
		suffix := "_" + spelling + ".json"
		if len(suffixes) == 0 || suffixes[len(suffixes)-1] != suffix {
			suffixes = append(suffixes, suffix)
		}
	}
	return sidecarSchema{id: id, title: title, suffixes: suffixes}
}

func parseSidecarJSON(data []byte) (any, error) {
	if !utf8.Valid(data) {
		return nil, fmt.Errorf("JSON is not valid UTF-8")
	}
	return jsonschema.UnmarshalJSON(bytes.NewReader(data))
}

type openSchemaSidecar struct {
	file   *os.File
	schema sidecarSchema
}

type openSidecars struct {
	makeIndex *os.File
	schemas   []openSchemaSidecar
}

func (g *gallery) openSidecars(id, version string, schemas []sidecarSchema) (openSidecars, error) {
	media, item, _, err := g.media(id, version)
	if err != nil {
		return openSidecars{}, err
	}
	media.Close()

	path := filepath.FromSlash(item.Path)
	opened := openSidecars{makeIndex: g.openAdjacentSidecar(path + "_meta.json")}
	for _, schema := range schemas {
		for _, suffix := range schema.suffixes {
			if file := g.openAdjacentSidecar(path + suffix); file != nil {
				opened.schemas = append(opened.schemas, openSchemaSidecar{file: file, schema: schema})
				break
			}
		}
	}
	return opened, nil
}

func (g *gallery) openAdjacentSidecar(path string) *os.File {
	file, info, err := g.openRegular(path)
	if err != nil {
		return nil
	}
	if info.Size() > maxSidecarBytes {
		file.Close()
		return nil
	}
	return file
}

func readSidecar(file *os.File) []byte {
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxSidecarBytes+1))
	if err != nil || len(data) > maxSidecarBytes {
		return nil
	}
	return data
}

func (opened openSidecars) details() sidecarDetails {
	var details sidecarDetails
	if opened.makeIndex != nil {
		details.makeIndexDetails = parseMakeIndexDetails(readSidecar(opened.makeIndex))
	}
	for _, match := range opened.schemas {
		data := bytes.TrimPrefix(readSidecar(match.file), []byte("\xef\xbb\xbf"))
		document, err := parseSidecarJSON(data)
		if err != nil || match.schema.schema.Validate(document) != nil {
			continue
		}
		details.Sidecars = append(details.Sidecars, sidecarSection{
			ID: match.schema.id, Title: match.schema.title, JSON: string(data),
		})
	}
	return details
}
