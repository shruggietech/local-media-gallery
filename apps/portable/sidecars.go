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
	"unicode"
	"unicode/utf8"

	"github.com/santhosh-tekuri/jsonschema/v6"
)

const maxSidecarBytes = 16 * 1024 * 1024
const makeIndexSchemaID = "meta"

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
	patterns []sidecarPattern
	schema   *jsonschema.Schema
}

type sidecarPattern struct {
	baseName bool
	suffix   string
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
			if naming, present := properties["x-sidecar"]; present {
				schema.patterns, err = parseSidecarPatterns(naming)
				if err != nil {
					return nil, fmt.Errorf("read sidecar schema %s: %w", name, err)
				}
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
	if id == makeIndexSchemaID {
		title = "MakeIndex"
	}
	patterns := make([]sidecarPattern, 0, 3)
	for _, spelling := range []string{id, strings.Join(words, "-"), strings.ToUpper(id)} {
		suffix := "_" + spelling + ".json"
		if len(patterns) == 0 || patterns[len(patterns)-1].suffix != suffix {
			patterns = append(patterns, sidecarPattern{suffix: suffix})
		}
	}
	return sidecarSchema{id: id, title: title, patterns: patterns}
}

func parseSidecarPatterns(naming any) ([]sidecarPattern, error) {
	settings, _ := naming.(map[string]any)
	values, ok := settings["patterns"].([]any)
	if !ok || len(values) == 0 {
		return nil, fmt.Errorf("x-sidecar.patterns must be a nonempty list of filename patterns")
	}
	patterns := make([]sidecarPattern, 0, len(values))
	for index, value := range values {
		pattern, _ := value.(string)
		suffix, baseName := strings.CutPrefix(pattern, "<BaseName>")
		if !baseName {
			suffix, ok = strings.CutPrefix(pattern, "<FullName>")
			if !ok {
				suffix, ok = strings.CutPrefix(pattern, "<Name>")
			}
			if !ok {
				return nil, fmt.Errorf("x-sidecar.patterns[%d] must start with <FullName>, <Name>, or <BaseName>", index)
			}
		}
		if !strings.HasSuffix(strings.ToLower(suffix), ".json") ||
			strings.ContainsAny(suffix, `<>:"/\|?*`) || strings.IndexFunc(suffix, unicode.IsControl) >= 0 {
			return nil, fmt.Errorf("x-sidecar.patterns[%d] must end in a literal JSON filename suffix", index)
		}
		patterns = append(patterns, sidecarPattern{baseName: baseName, suffix: suffix})
	}
	return patterns, nil
}

func parseSidecarJSON(data []byte) (any, error) {
	if !utf8.Valid(data) {
		return nil, fmt.Errorf("JSON is not valid UTF-8")
	}
	return jsonschema.UnmarshalJSON(bytes.NewReader(data))
}

type openSidecarCandidate struct {
	file            *os.File
	legacyMakeIndex bool
}

type openSchemaSidecar struct {
	files  []openSidecarCandidate
	schema sidecarSchema
}

type openSidecars struct {
	schemas []openSchemaSidecar
}

func (g *gallery) openSidecars(id, version string, schemas []sidecarSchema) (openSidecars, error) {
	media, item, _, err := g.media(id, version)
	if err != nil {
		return openSidecars{}, err
	}
	media.Close()

	path := filepath.FromSlash(item.Path)
	baseName := strings.TrimSuffix(path, filepath.Ext(path))
	var opened openSidecars
	for _, schema := range schemas {
		match := openSchemaSidecar{schema: schema}
		for _, pattern := range schema.patterns {
			prefix := path
			if pattern.baseName {
				prefix = baseName
			}
			if file := g.openAdjacentSidecar(prefix + pattern.suffix); file != nil {
				match.files = append(match.files, openSidecarCandidate{
					file:            file,
					legacyMakeIndex: schema.id == makeIndexSchemaID && !pattern.baseName && pattern.suffix == "_meta.json",
				})
			}
		}
		if len(match.files) != 0 {
			opened.schemas = append(opened.schemas, match)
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
	for _, match := range opened.schemas {
		raw, fields := match.selectDetails()
		if fields != nil {
			details.makeIndexDetails = fields
		}
		if raw != "" {
			details.Sidecars = append(details.Sidecars, sidecarSection{
				ID: match.schema.id, Title: match.schema.title, JSON: raw,
			})
		}
	}
	return details
}

func (match openSchemaSidecar) selectDetails() (string, *makeIndexDetails) {
	var legacy []byte
	for index, candidate := range match.files {
		data := bytes.TrimPrefix(readSidecar(candidate.file), []byte("\xef\xbb\xbf"))
		if candidate.legacyMakeIndex {
			legacy = data
		}
		document, err := parseSidecarJSON(data)
		if err != nil || match.schema.schema.Validate(document) != nil {
			continue
		}
		var fields *makeIndexDetails
		if match.schema.id == makeIndexSchemaID {
			fields = parseValidatedMakeIndexDetails(data)
			if fields == nil {
				continue
			}
		}
		for _, unused := range match.files[index+1:] {
			unused.file.Close()
		}
		return string(data), fields
	}
	if legacy != nil {
		return "", parseMakeIndexDetails(legacy)
	}
	return "", nil
}
