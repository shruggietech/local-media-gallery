// SPDX-License-Identifier: Apache-2.0
package main

import (
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/sys/windows"
)

// A case-insensitive lookup may open a file spelled differently from the pattern.
func sidecarFileName(file *os.File, name string) string {
	connection, err := file.SyscallConn()
	if err != nil {
		return name
	}
	_ = connection.Control(func(handle uintptr) {
		buffer := make([]uint16, 512)
		length, err := windows.GetFinalPathNameByHandle(windows.Handle(handle), &buffer[0], uint32(len(buffer)), 0)
		if err == nil && length >= uint32(len(buffer)) {
			buffer = make([]uint16, length)
			length, err = windows.GetFinalPathNameByHandle(windows.Handle(handle), &buffer[0], uint32(len(buffer)), 0)
		}
		if err != nil || length == 0 || length >= uint32(len(buffer)) {
			return
		}
		actual := filepath.Base(windows.UTF16ToString(buffer[:length]))
		// Use only the basename's casing. The parent path is the rooted lookup path.
		if strings.EqualFold(actual, name) {
			name = actual
		}
	})
	return name
}
