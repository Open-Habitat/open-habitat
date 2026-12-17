package publication

import (
	"path"
	"strings"
	"unicode"
	"unicode/utf8"
)

// ValidOfferPath is a path inside an offer as the daemon writes them:
// relative, clean, without dot components or control characters.
func ValidOfferPath(p string) bool {
	if p == "" || len(p) > 1024 || !utf8.ValidString(p) || path.Clean(p) != p || strings.HasPrefix(p, "/") || strings.Contains(p, "\\") {
		return false
	}
	for _, part := range strings.Split(p, "/") {
		if part == "" || strings.HasPrefix(part, ".") || len(part) > 255 {
			return false
		}
	}
	for _, c := range p {
		if unicode.IsControl(c) {
			return false
		}
	}
	return true
}

func ValidTitle(title string) bool {
	if title == "" || len(title) > 200 || !utf8.ValidString(title) {
		return false
	}
	for _, c := range title {
		if c < 32 || c == 127 {
			return false
		}
	}
	return true
}

// ViewRelPath maps a decoded view URL path to an export path.
// The HTTP caller checks for encoded separators before calling it.
func ViewRelPath(p string) (string, bool) {
	if !strings.HasPrefix(p, "/") || len(p) > 1024 || !utf8.ValidString(p) {
		return "", false
	}
	rel := strings.TrimPrefix(p, "/")
	if rel == "" {
		return "", true
	}
	if strings.HasSuffix(rel, "/") {
		rel += "index.html"
	}
	if path.Clean(rel) != rel {
		return "", false
	}
	for _, part := range strings.Split(rel, "/") {
		if part == "" || strings.HasPrefix(part, ".") || len(part) > 255 {
			return "", false
		}
		for _, c := range part {
			if unicode.IsControl(c) || c == '\\' {
				return "", false
			}
		}
	}
	return rel, true
}
