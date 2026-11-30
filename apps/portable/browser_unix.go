// SPDX-License-Identifier: Apache-2.0
//go:build linux

package main

import "os/exec"

func browserCandidates() []string {
	var candidates []string
	for _, browser := range []string{"google-chrome", "chromium", "chromium-browser", "microsoft-edge", "brave-browser"} {
		if candidate, err := exec.LookPath(browser); err == nil {
			candidates = append(candidates, candidate)
		}
	}
	return candidates
}

func showLaunchError(error) {}
