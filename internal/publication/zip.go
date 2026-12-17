package publication

import (
	"archive/zip"
	"context"
	"io"
	"time"
)

// ZipSize is the stored zip WriteZip writes: per file a local
// header (30), central header (46), data descriptor (16) and two
// modification-time extras (9 each) plus the name twice, and the end record
// (22). A publication stays far below ZIP64's limits.
func ZipSize(rec *Record) int64 {
	size := int64(22)
	for _, f := range rec.Files {
		size += f.Bytes + 110 + 2*int64(len(f.Path))
	}
	return size
}

// WriteZip writes the recorded files to dst as a stored ZIP. The first file's
// checked stream is already open, so the caller could refuse the response
// before writing headers. Each stream is closed after its ZIP entry; the
// caller should also defer closing the first in case streaming never starts.
// On any failure the archive is incomplete.
func WriteZip(ctx context.Context, get DaemonGet, key Key, rec *Record, dst io.Writer, first io.Reader, firstCloser io.Closer) error {
	created, _ := time.Parse(time.RFC3339Nano, rec.Created)
	out := &countingWriter{w: dst}
	z := zip.NewWriter(out)
	for i, f := range rec.Files {
		part, err := z.CreateHeader(&zip.FileHeader{Name: f.Path, Method: zip.Store, Modified: created})
		if err != nil {
			return err
		}
		src, closer := first, firstCloser
		if i > 0 {
			src, closer, err = Open(ctx, get, key, f, 0, f.Bytes)
			if err != nil {
				return err
			}
		}
		n, err := io.Copy(part, src)
		closer.Close()
		if err != nil {
			return err
		}
		if n != f.Bytes {
			return io.ErrUnexpectedEOF
		}
	}
	if err := z.Close(); err != nil {
		return err
	}
	if out.n != ZipSize(rec) {
		return io.ErrShortWrite
	}
	return nil
}

// countingWriter counts the bytes written through it.
type countingWriter struct {
	w io.Writer
	n int64
}

func (c *countingWriter) Write(p []byte) (int, error) {
	n, err := c.w.Write(p)
	c.n += int64(n)
	return n, err
}
