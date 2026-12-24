//go:build linux

package daemon

import (
	"bytes"
	"io"
	"os"
	"path"
	"regexp"
	"strings"

	"golang.org/x/sys/unix"
)

func storageProperty(name string) string {
	return `\b` + name + `\s*(?:\?\.|\.|\[)|\[\s*['"]` + name + `['"]\s*\]|` +
		`(?:\b(?:window|self|globalThis)\s*(?:\?\.|\.)\s*|\b(?:return|typeof)\s+|=\s*)` + name + `\b`
}

var viewStoragePatterns = [...]struct {
	name   string
	needle []byte
	use    *regexp.Regexp
}{
	{"localStorage", []byte("localStorage"), regexp.MustCompile(storageProperty("localStorage"))},
	{"sessionStorage", []byte("sessionStorage"), regexp.MustCompile(storageProperty("sessionStorage"))},
	{"indexedDB", []byte("indexedDB"), regexp.MustCompile(storageProperty("indexedDB"))},
	{"cookies", []byte("cookie"), regexp.MustCompile(`\bdocument\s*(?:\?\.|\.)\s*cookie\b|\bdocument\s*\[\s*['"]cookie['"]\s*\]|` + storageProperty("cookieStore"))},
}

// viewStorageAPIs is a best-effort warning, not a JS parser or a security
// check. It looks at HTML and JavaScript only, under the existing offer
// bounds. Open and read failures do not decide whether an offer succeeds.
func viewStorageAPIs(files []viewFile, openFile func(string) (int, error)) []string {
	var found [len(viewStoragePatterns)]bool
	count := 0
	const overlap = 256
	buf := make([]byte, 32<<10)
	for _, spec := range files {
		switch strings.ToLower(path.Ext(spec.rel)) {
		case ".html", ".htm", ".js", ".mjs", ".cjs":
		default:
			continue
		}
		fd, err := openFile(spec.rel)
		if err != nil {
			continue
		}
		f := os.NewFile(uintptr(fd), "view storage warning")
		if st, err := stat(fd); err == nil && st.Mode&unix.S_IFMT == unix.S_IFREG && st.Size == spec.size {
			r := io.LimitReader(f, spec.size)
			carry := 0
			for count < len(found) {
				n, err := io.ReadFull(r, buf[carry:])
				if n == 0 {
					break
				}
				block := buf[:carry+n]
				// Skip the regex for the bulk of a large view that never names
				// a storage API (for example an inline image or bundled library).
				for i, api := range viewStoragePatterns {
					if !found[i] && bytes.Contains(block, api.needle) && api.use.Match(block) {
						found[i] = true
						count++
					}
				}
				if err != nil {
					break
				}
				carry = copy(buf, buf[carry+n-overlap:carry+n])
			}
		}
		f.Close()
		if count == len(found) {
			break
		}
	}
	var names []string
	for i, api := range viewStoragePatterns {
		if found[i] {
			names = append(names, api.name)
		}
	}
	return names
}
