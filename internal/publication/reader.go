package publication

import (
	"bytes"
	"context"
	"crypto/sha256"
	"io"
	"net/http"
	"strconv"
	"strings"
)

// frozenReader yields bytes [from, to) of one published file from a daemon
// stream that starts at from's chunk, releasing no byte of a chunk before
// the whole chunk matched its recorded sum.
type frozenReader struct {
	src   io.Reader
	f     File
	chunk int64
	skip  int64
	left  int64
	mem   []byte
	buf   []byte
	err   error
}

func (z *frozenReader) fill() error {
	for len(z.buf) == 0 && z.left > 0 {
		if z.err != nil {
			return z.err
		}
		n := min(frozenChunk, z.f.Bytes-z.chunk*frozenChunk)
		if z.mem == nil {
			z.mem = make([]byte, frozenChunk)
		}
		b := z.mem[:n]
		if _, err := io.ReadFull(z.src, b); err != nil {
			z.err = ErrUnavailable
			return z.err
		}
		sum := sha256.Sum256(b)
		if !bytes.Equal(sum[:], z.f.Sums[z.chunk*sha256.Size:(z.chunk+1)*sha256.Size]) {
			z.err = ErrChanged
			return z.err
		}
		z.chunk++
		b = b[z.skip:]
		z.skip = 0
		if int64(len(b)) > z.left {
			b = b[:z.left]
		}
		z.buf = b
	}
	return nil
}

func (z *frozenReader) Read(p []byte) (int, error) {
	if err := z.fill(); err != nil {
		return 0, err
	}
	if len(z.buf) == 0 {
		return 0, io.EOF
	}
	n := copy(p, z.buf)
	z.buf = z.buf[n:]
	z.left -= int64(n)
	return n, nil
}

// Open reads bytes [from, to) of f, the file within key, from
// the owner's daemon, in whole chunks. The first chunk is checked before it
// answers, so a reply can still refuse a changed file cleanly. The caller
// closes the stream.
func Open(ctx context.Context, get DaemonGet, key Key, f File, from, to int64) (io.Reader, io.Closer, error) {
	z := &frozenReader{f: f, left: to - from}
	if from >= to {
		return z, io.NopCloser(nil), nil
	}
	first := from / frozenChunk
	start := first * frozenChunk
	end := min(((to-1)/frozenChunk+1)*frozenChunk, f.Bytes)
	var header http.Header
	if start > 0 || end < f.Bytes {
		header = http.Header{"Range": {"bytes=" + strconv.FormatInt(start, 10) + "-" + strconv.FormatInt(end-1, 10)}}
	}
	res, err := get(ctx, key.filePath(f.Path), header)
	if err != nil {
		return nil, nil, ErrUnavailable
	}
	fail := func(err error) (io.Reader, io.Closer, error) {
		res.Body.Close()
		return nil, nil, err
	}
	switch {
	case res.StatusCode == 404:
		return fail(ErrChanged)
	case res.StatusCode == 200:
		if res.ContentLength >= 0 && res.ContentLength != f.Bytes {
			return fail(ErrChanged)
		}
		// A daemon that ignored the range sends the file from its start.
		if _, err := io.CopyN(io.Discard, res.Body, start); err != nil {
			return fail(ErrUnavailable)
		}
	case res.StatusCode == 206 && header != nil:
		want := "bytes " + strconv.FormatInt(start, 10) + "-" + strconv.FormatInt(end-1, 10) + "/"
		total, ok := strings.CutPrefix(res.Header.Get("Content-Range"), want)
		if !ok {
			return fail(ErrUnavailable)
		}
		if total != strconv.FormatInt(f.Bytes, 10) {
			return fail(ErrChanged)
		}
	case res.StatusCode == 416:
		return fail(ErrChanged)
	default:
		return fail(ErrUnavailable)
	}
	z.src, z.chunk, z.skip = res.Body, first, from-start
	if err := z.fill(); err != nil {
		return fail(err)
	}
	return z, res.Body, nil
}
