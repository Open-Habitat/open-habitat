//go:build linux

package main

import (
	"os"

	"github.com/open-habitat/open-habitat/internal/msgmcp"
	"github.com/open-habitat/open-habitat/internal/msmcp"
)

func main() {
	if len(os.Args) > 1 && os.Args[1] == "messaging" {
		os.Exit(msgmcp.Command(os.Args[1:], os.Stdin, os.Stdout, os.Stderr))
	}
	if len(os.Args) > 1 && os.Args[1] == "microsoft-protected" {
		os.Exit(msgmcp.MicrosoftCommand(os.Args[1:], os.Stdin, os.Stdout, os.Stderr))
	}
	os.Exit(msmcp.Command(os.Args[1:], os.Stdin, os.Stdout, os.Stderr))
}
