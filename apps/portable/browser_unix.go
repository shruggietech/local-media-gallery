// SPDX-License-Identifier: Apache-2.0
//go:build !windows

package main

import (
	"os/exec"
	"runtime"
)

func browserCandidates() []string {
	if runtime.GOOS == "darwin" {
		return []string{
			"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
			"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
			"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
			"/Applications/Chromium.app/Contents/MacOS/Chromium",
		}
	}
	var candidates []string
	for _, browser := range []string{"google-chrome", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"} {
		if candidate, err := exec.LookPath(browser); err == nil {
			candidates = append(candidates, candidate)
		}
	}
	return candidates
}

func showLaunchError(error) {}
