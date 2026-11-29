// SPDX-License-Identifier: Apache-2.0
//go:build windows

package main

import (
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/sys/windows"
)

func browserCandidates() []string {
	var candidates []string
	for _, environment := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		if base := os.Getenv(environment); base != "" {
			for _, browser := range []string{
				"Microsoft/Edge/Application/msedge.exe",
				"Google/Chrome/Application/chrome.exe",
				"BraveSoftware/Brave-Browser/Application/brave.exe",
				"Chromium/Application/chrome.exe",
			} {
				candidates = append(candidates, filepath.Join(base, browser))
			}
		}
	}
	return candidates
}

func showLaunchError(err error) {
	message, conversionErr := windows.UTF16PtrFromString(strings.ReplaceAll(err.Error(), "\x00", ""))
	if conversionErr != nil {
		return
	}
	title, _ := windows.UTF16PtrFromString("Local Media Gallery")
	_, _ = windows.MessageBox(0, message, title, windows.MB_OK|windows.MB_ICONERROR)
}
