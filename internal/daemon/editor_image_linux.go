//go:build linux

package daemon

import (
	"encoding/binary"
	"io"
	"net/http"

	"golang.org/x/sys/unix"
)

const editorImageLimit = 32 << 20

// Keep image reads on the editor's confined descriptor path, without turning
// its text/save reader into a binary editor. SVG stays in the inert text view.
func editorImage(root int, path string, uid uint32) ([]byte, string, error) {
	f, err := editorOpen(root, path, uid, unix.O_RDONLY)
	if err != nil {
		return nil, "", err
	}
	defer f.Close()
	before, err := stat(int(f.Fd()))
	if err != nil {
		return nil, "", err
	}
	if before.Mode&unix.S_IFMT != unix.S_IFREG {
		return nil, "", fileError(415, "file_unsupported")
	}
	if before.Size > editorImageLimit {
		return nil, "", fileError(413, "file_too_large")
	}
	raw, err := io.ReadAll(io.LimitReader(f, editorImageLimit+1))
	if err != nil {
		return nil, "", err
	}
	if len(raw) > editorImageLimit {
		return nil, "", fileError(413, "file_too_large")
	}
	after, err := stat(int(f.Fd()))
	if err != nil {
		return nil, "", err
	}
	after.Atim = before.Atim
	if before != after {
		return nil, "", fileError(409, "file_changed")
	}
	if mime, ok := rasterImageType(raw); ok {
		return raw, mime, nil
	}
	return nil, "", fileError(415, "file_unsupported")
}

// rasterImageType names the raster formats the browser shows as an image.
func rasterImageType(raw []byte) (string, bool) {
	mime := http.DetectContentType(raw)
	switch mime {
	case "image/png", "image/jpeg", "image/gif", "image/webp":
		return mime, true
	}
	// AVIF's file-type box can name avif/avis as its major or compatible brand.
	if len(raw) >= 16 && string(raw[4:8]) == "ftyp" {
		end := int(binary.BigEndian.Uint32(raw[:4]))
		if end >= 16 && end <= len(raw) && end%4 == 0 {
			for i := 8; i < end; i += 4 {
				if i == 12 {
					continue
				} // minor version, not a brand
				if string(raw[i:i+4]) == "avif" || string(raw[i:i+4]) == "avis" {
					return "image/avif", true
				}
			}
		}
	}
	return "", false
}
