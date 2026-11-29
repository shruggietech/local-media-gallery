// SPDX-License-Identifier: Apache-2.0
//go:build !windows

package main

import (
	"os/exec"
	"runtime"
)

func openDefaultBrowser(address string) error {
	opener := "xdg-open"
	if runtime.GOOS == "darwin" {
		opener = "/usr/bin/open"
	}
	cmd := exec.Command(opener, address)
	if err := cmd.Start(); err != nil {
		return err
	}
	go cmd.Wait()
	return nil
}

func showLaunchError(error) {}
