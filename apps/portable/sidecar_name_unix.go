// SPDX-License-Identifier: Apache-2.0
//go:build !windows

package main

import "os"

func sidecarFileName(_ *os.File, name string) string { return name }
