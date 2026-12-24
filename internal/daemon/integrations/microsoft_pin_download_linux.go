package integrations

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/json"
	"io"
	"strconv"
	"strings"
	"time"
)

const microsoftPinDownloadLimit = 64 << 20 // private one-file batch, also enforced by the adapter

func microsoftPinDownloadable(item microsoftPinItem) bool {
	return item.kind == microsoftPinFile && microsoftDriveID.MatchString(item.id) && microsoftDriveID.MatchString(item.parentID) &&
		microsoftPinDownloadVersion(item.etag, item.size)
}

func microsoftPinDownloadVersion(etag string, size *uint64) bool {
	if size == nil || *size > microsoftPinDownloadLimit || len(etag) == 0 || len(etag) > 512 {
		return false
	}
	for _, c := range etag {
		if c < '!' || c > '~' {
			return false
		}
	}
	return true
}

// The caller owns private staging and publication; bytes in staging are
// unverified on any error. The catalog must join before changing credentials.
func (m *microsoft) microsoftPinDownload(ctx context.Context, env Env, key string, b microsoftPinBinding, item microsoftPinItem, stage io.Writer) ([sha256.Size]byte, error) {
	var digest [sha256.Size]byte
	if !microsoftPinLocalID.MatchString(b.local) || !microsoftPinDownloadable(item) || stage == nil {
		return digest, errMicrosoftPinBinding
	}
	err := m.microsoftPinTransfer(ctx, env, key, b, "pin-download", map[string]string{
		"item_id": item.id, "parent_id": item.parentID, "etag": item.etag, "size": strconv.FormatUint(*item.size, 10),
	}, func(_ microsoftPinBinding, in io.WriteCloser, reader *bufio.Reader) error {
		if in.Close() != nil {
			return errMicrosoftPinIncomplete
		}
		if err := microsoftPinExpect(reader, "DATA\n"); err != nil {
			return err
		}
		hash := sha256.New()
		// CopyN would discard a staging error on a full-length final write.
		written, err := io.Copy(io.MultiWriter(stage, hash), io.LimitReader(reader, int64(*item.size)))
		if err != nil {
			return err
		}
		if written != int64(*item.size) {
			return errMicrosoftPinIncomplete
		}
		if err := microsoftPinExpect(reader, "OK\n"); err != nil {
			return err
		}
		copy(digest[:], hash.Sum(nil))
		return nil
	})
	if err != nil {
		return [sha256.Size]byte{}, err
	}
	return digest, nil
}

// File transfers share the native cache handshake and cancellation fence.
// Exchange runs only after cache ownership is released and MCP has resumed.
func (m *microsoft) microsoftPinTransfer(ctx context.Context, env Env, key string, b microsoftPinBinding,
	operation string, fields map[string]string, exchange func(microsoftPinBinding, io.WriteCloser, *bufio.Reader) error) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	if !m.native.TryLock() {
		return errMicrosoftPinIncomplete
	}
	release := m.native.Unlock
	defer func() { release() }()
	ctx, cancel := context.WithTimeout(ctx, 70*time.Second)
	defer cancel()
	cacheBudget := 20 * time.Second
	previous := &b
	if operation == "pin-fetch" {
		previous = nil // an on-demand fetch is not bound to a folder selection
		// An optional receipt must not make unrelated tools wait through
		// the longer cache budget used by background sync.
		cacheBudget = 3 * time.Second
	}
	cacheCtx, cacheCancel := context.WithTimeout(ctx, cacheBudget)
	defer cacheCancel()
	binding, command, err := microsoftPinPrepare(cacheCtx, env, key, b.drive, b.folder, previous)
	if err != nil {
		return err
	}
	resume, err := m.pauseMicrosoftPinSlot(cacheCtx)
	if err != nil {
		return err
	}
	release = func() { resume(); m.native.Unlock() }

	// Reap before releasing the slot if the child has not acknowledged READY.
	command.Args = []string{operation}
	cmd := env.command(ctx, command)
	in, err := cmd.StdinPipe()
	if err != nil {
		return errMicrosoftPinIncomplete
	}
	defer in.Close()
	out, err := cmd.StdoutPipe()
	if err != nil {
		return errMicrosoftPinIncomplete
	}
	defer out.Close()
	if err := startTool(cmd); err != nil {
		return errMicrosoftPinIncomplete
	}
	waited := false
	defer func() {
		if !waited {
			killGroup(cmd)
			_ = cmd.Wait()
		}
	}()
	closePipes := func() { _ = in.Close(); _ = out.Close() }
	stopClose := context.AfterFunc(ctx, closePipes)
	defer stopClose()
	stopCacheClose := context.AfterFunc(cacheCtx, closePipes)
	defer stopCacheClose()
	req := binding.selectors()
	for name, value := range fields {
		req[name] = value
	}
	reader := bufio.NewReader(out)
	fail := func() error {
		if err := ctx.Err(); err != nil {
			return err
		}
		return errMicrosoftPinIncomplete
	}
	if json.NewEncoder(in).Encode(req) != nil || !microsoftPinMarker(reader, "READY\n") {
		return fail()
	}
	if !stopCacheClose() || cacheCtx.Err() != nil {
		return fail()
	}
	cacheCancel()
	release()
	release = func() {}
	if microsoftRulePauses(env, key) {
		return errMicrosoftPinPaused
	}
	if _, err := io.WriteString(in, "GO\n"); err != nil {
		return fail()
	}
	if err := exchange(binding, in, reader); err != nil {
		if ctx.Err() != nil {
			return fail()
		}
		return err
	}
	if _, err := reader.ReadByte(); err != io.EOF {
		return fail()
	}
	err = cmd.Wait()
	waited = true
	killGroup(cmd)
	if err != nil || ctx.Err() != nil {
		return fail()
	}
	return nil
}

func microsoftPinExpect(reader *bufio.Reader, marker string) error {
	line, err := reader.ReadSlice('\n')
	if err != nil {
		return errMicrosoftPinIncomplete
	}
	if string(line) == marker {
		return nil
	}
	if retry := microsoftPinRetryLine(string(line)); retry != nil {
		return retry
	}
	return errMicrosoftPinIncomplete
}

func microsoftPinRetryLine(line string) error {
	value, ok := strings.CutPrefix(line, "RETRY ")
	if !ok {
		return nil
	}
	seconds, err := strconv.ParseInt(strings.TrimSuffix(value, "\n"), 10, 64)
	if err != nil {
		return errMicrosoftPinIncomplete
	}
	return microsoftPinRetrySeconds(seconds)
}

func microsoftPinMarker(reader *bufio.Reader, marker string) bool {
	for i := range len(marker) {
		b, err := reader.ReadByte()
		if err != nil || b != marker[i] {
			return false
		}
	}
	return true
}
