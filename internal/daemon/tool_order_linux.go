//go:build linux

package daemon

import (
	_ "embed"
	"os"
	"path/filepath"
)

// The tool-order extension (tool-order-extension.mjs) makes Pi run the tool
// calls of one assistant message in the model's order when one of them
// changes files, so a read in the same message as the shell command that
// writes the file sees the file.
//
//go:embed tool-order-extension.mjs
var toolOrderExtension []byte

func installToolOrderExtension(dir string) (string, error) {
	path := filepath.Join(dir, "tool-order-extension.mjs")
	return path, os.WriteFile(path, toolOrderExtension, 0600)
}
