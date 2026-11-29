// SPDX-License-Identifier: Apache-2.0
//go:build windows

package main

import (
	"fmt"
	"runtime"
	"strings"
	"syscall"

	"golang.org/x/sys/windows"
)

func openDefaultBrowser(address string) error {
	url, err := windows.UTF16PtrFromString(address)
	if err != nil {
		return err
	}
	// The registered URL handler can be a COM shell extension.
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	err = windows.CoInitializeEx(0, windows.COINIT_APARTMENTTHREADED|windows.COINIT_DISABLE_OLE1DDE)
	if err != nil && err != syscall.Errno(windows.S_FALSE) {
		return fmt.Errorf("initialize the Windows shell: %w", err)
	}
	defer windows.CoUninitialize()
	return windows.ShellExecute(0, nil, url, nil, nil, windows.SW_SHOWNORMAL)
}

func showLaunchError(err error) {
	message, conversionErr := windows.UTF16PtrFromString(strings.ReplaceAll(err.Error(), "\x00", ""))
	if conversionErr != nil {
		return
	}
	title, _ := windows.UTF16PtrFromString("Local Media Gallery")
	_, _ = windows.MessageBox(0, message, title, windows.MB_OK|windows.MB_ICONERROR)
}
