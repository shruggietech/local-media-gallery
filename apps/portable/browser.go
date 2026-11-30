// SPDX-License-Identifier: Apache-2.0
package main

import (
	"errors"
	"os"
	"os/exec"
)

func openGalleryWindow(address, profile string) error {
	if err := os.MkdirAll(profile, 0700); err != nil {
		return err
	}
	var launchError error
	for _, browser := range browserCandidates() {
		if info, err := os.Stat(browser); err != nil || !info.Mode().IsRegular() {
			continue
		}
		cmd := exec.Command(browser, "--app="+address, "--user-data-dir="+profile,
			"--no-first-run", "--no-default-browser-check", "--disable-sync",
			"--disable-background-networking", "--disable-background-mode")
		if err := cmd.Start(); err != nil {
			launchError = err
			continue
		}
		// The browser may forward the request to the gallery's existing browser
		// process. Only the gallery controls the server's lifetime.
		go cmd.Wait()
		return nil
	}
	if launchError != nil {
		return launchError
	}
	return errors.New("install Microsoft Edge, Google Chrome, Brave, or Chromium to open the gallery")
}
