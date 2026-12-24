//go:build linux

package chromeruntime

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestVerifiedUsesOnlyAnAbsoluteProductAndReadOnlyArguments(t *testing.T) {
	ctx := context.Background()
	path := filepath.Join(t.TempDir(), "product")
	if err := os.WriteFile(path, []byte("#!/bin/sh\n[ \"$#\" = 4 ] && [ \"$*\" = 'host browser check --json' ] && [ \"$HOME\" = /nonexistent ]\n"), 0700); err != nil {
		t.Fatal(err)
	}
	if !Verified(ctx, path) || Verified(ctx, "true") || Verified(ctx, path+"-missing") {
		t.Fatal("browser preflight did not distinguish a verified invocation from untrusted or missing paths")
	}
}
