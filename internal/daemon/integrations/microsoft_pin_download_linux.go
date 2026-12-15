package integrations

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/json"
	"io"
	"strconv"
	"time"
)

const microsoftPinDownloadLimit = 64 << 20 // private one-file batch, also enforced by the adapter

func microsoftPinDownloadable(item microsoftPinItem) bool {
	if item.kind != microsoftPinFile || !microsoftDriveID.MatchString(item.id) || !microsoftDriveID.MatchString(item.parentID) ||
		item.size == nil || *item.size > microsoftPinDownloadLimit || len(item.etag) == 0 || len(item.etag) > 512 {
		return false
	}
	for _, c := range item.etag {
		if c < '!' || c > '~' {
			return false
		}
	}
	return true
}

// microsoftPinDownload stages one file from a complete inventory. The caller
// owns private staging, admission and publication; bytes in staging are not
// verified on any error. The digest is evidence for later reconciliation, not
// a receipt until the staged bytes have been safely published. No lifecycle
// calls this yet: activation must cancel and join reads before changing the
// account registration, including after this method releases the native lock.
func (m *microsoft) microsoftPinDownload(ctx context.Context, env Env, key string, b microsoftPinBinding, item microsoftPinItem, stage io.Writer) ([sha256.Size]byte, error) {
	var digest [sha256.Size]byte
	if !microsoftPinLocalID.MatchString(b.local) || !microsoftPinDownloadable(item) || stage == nil {
		return digest, errMicrosoftPinBinding
	}
	if err := ctx.Err(); err != nil {
		return digest, err
	}
	if !m.native.TryLock() {
		return digest, errMicrosoftPinIncomplete
	}
	release := m.native.Unlock
	defer func() { release() }()

	ctx, cancel := context.WithTimeout(ctx, 70*time.Second)
	defer cancel()
	cacheCtx, cacheCancel := context.WithTimeout(ctx, 20*time.Second)
	defer cacheCancel()
	binding, command, err := microsoftPinPrepare(cacheCtx, env, key, b.drive, b.folder, &b)
	if err != nil {
		return digest, err
	}
	resume, err := m.pauseMicrosoftPinSlot(cacheCtx)
	if err != nil {
		return digest, err
	}
	release = func() { resume(); m.native.Unlock() }

	// Kill and reap before releasing the slot on pre-handoff failures: the
	// child could still be writing the native cache until it acknowledges READY.
	command.Args = []string{"pin-download"}
	cmd := env.command(ctx, command)
	in, err := cmd.StdinPipe()
	if err != nil {
		return digest, errMicrosoftPinIncomplete
	}
	defer in.Close()
	out, err := cmd.StdoutPipe()
	if err != nil {
		return digest, errMicrosoftPinIncomplete
	}
	defer out.Close()
	if err := cmd.Start(); err != nil {
		return digest, errMicrosoftPinIncomplete
	}
	waited := false
	defer func() {
		if !waited {
			killGroup(cmd)
			_ = cmd.Wait()
		}
	}()
	// Close the pipes on cancellation even if a descendant holds them open.
	closePipes := func() { _ = in.Close(); _ = out.Close() }
	stopClose := context.AfterFunc(ctx, closePipes)
	defer stopClose()
	stopCacheClose := context.AfterFunc(cacheCtx, closePipes)
	defer stopCacheClose()

	req := binding.selectors()
	req["item_id"], req["parent_id"], req["etag"] = item.id, item.parentID, item.etag
	req["size"] = strconv.FormatUint(*item.size, 10)
	reader := bufio.NewReader(out)
	fail := func() error {
		if err := ctx.Err(); err != nil {
			return err
		}
		return errMicrosoftPinIncomplete
	}
	if json.NewEncoder(in).Encode(req) != nil || !microsoftPinMarker(reader, "READY\n") {
		return digest, fail()
	}
	if !stopCacheClose() || cacheCtx.Err() != nil {
		return digest, fail()
	}
	cacheCancel()
	release()
	release = func() {}
	if _, err := io.WriteString(in, "GO\n"); err != nil || in.Close() != nil || !microsoftPinMarker(reader, "DATA\n") {
		return digest, fail()
	}
	hash := sha256.New()
	// CopyN would discard a staging error on a full-length final write.
	written, err := io.Copy(io.MultiWriter(stage, hash), io.LimitReader(reader, int64(*item.size)))
	if err != nil {
		if ctx.Err() != nil {
			return digest, fail()
		}
		return digest, err // e.g. quota exhaustion from the staging writer
	}
	if written != int64(*item.size) || !microsoftPinMarker(reader, "OK\n") {
		return digest, fail()
	}
	if _, err := reader.ReadByte(); err != io.EOF {
		return digest, fail()
	}
	err = cmd.Wait()
	waited = true
	killGroup(cmd)
	if err != nil || ctx.Err() != nil {
		return digest, fail()
	}
	copy(digest[:], hash.Sum(nil))
	return digest, nil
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
