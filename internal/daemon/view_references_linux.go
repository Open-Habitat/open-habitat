//go:build linux

package daemon

import (
	"io"
	"net/url"
	"os"
	"path"
	"strings"

	"golang.org/x/net/html"
	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/publication"
)

const (
	// The scan is advice to the agent, so it reads a bounded beginning of
	// the entry and names a bounded number of files.
	maxViewReferenceBytes = 8 << 20
	maxViewMissing        = 20
)

// missingViewFiles names the files the entry page points at by a relative
// address that the plan does not hold, in page order. A single file offered
// without its directory opens with broken images and links, and only the agent
// that offered it can mend that. It reads the page's own markup: an address a
// script builds is not seen.
func missingViewFiles(entryFD int, plan viewPlan) []string {
	fd, err := unix.Dup(entryFD)
	if err != nil {
		return nil
	}
	f := os.NewFile(uintptr(fd), "view entry")
	defer f.Close()
	held := map[string]bool{"": true}
	for _, file := range plan.files {
		held[file.rel] = true
	}
	var missing []string
	z := html.NewTokenizer(io.NewSectionReader(f, 0, maxViewReferenceBytes))
	for len(missing) < maxViewMissing {
		kind := z.Next()
		if kind == html.ErrorToken {
			break
		}
		if kind != html.StartTagToken && kind != html.SelfClosingTagToken {
			continue
		}
		for _, attr := range z.Token().Attr {
			if attr.Key != "src" && attr.Key != "href" && attr.Key != "poster" {
				continue
			}
			rel, ok := viewReference(plan.entry, attr.Val)
			if ok && !held[rel] {
				held[rel] = true
				missing = append(missing, rel)
			}
		}
	}
	return missing
}

// viewReference is the file inside the view that ref names from entry, or
// false when ref leaves the view or stays on the page.
func viewReference(entry, ref string) (string, bool) {
	u, err := url.Parse(strings.TrimSpace(ref))
	if err != nil || u.Scheme != "" || u.Host != "" || u.Path == "" || len(u.Path) > maxViewPath {
		return "", false
	}
	p := u.Path
	if !strings.HasPrefix(p, "/") {
		p = path.Dir("/"+entry) + "/" + p
	}
	clean := path.Clean(p)
	if clean != "/" && (strings.HasSuffix(p, "/") || strings.HasSuffix(p, "/.") || strings.HasSuffix(p, "/..")) {
		clean += "/"
	}
	if rel, ok := publication.ViewRelPath(clean); ok {
		return rel, true
	}
	return strings.TrimPrefix(clean, "/"), true
}
