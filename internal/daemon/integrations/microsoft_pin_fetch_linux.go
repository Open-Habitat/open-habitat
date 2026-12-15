package integrations

import (
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"strings"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"golang.org/x/sys/unix"
)

const (
	microsoftFetchXattr       = "user.open-habitat.microsoft-fetch-v1"
	microsoftFetchReceiptSize = 4096
)

// The receipt follows the completed file, but also binds its actual path.
// A different tenant, grant identity, item, path, version or body cannot be
// inferred from a similar filename in the fetched directory.
type microsoftFetchReceipt struct {
	Identity string `json:"identity"`
	Local    string `json:"local"`
	Drive    string `json:"drive"`
	Item     string `json:"item"`
	Path     string `json:"path"`
	ETag     string `json:"etag"`
	Digest   string `json:"sha256"`
	Size     uint64 `json:"size"`
}

func microsoftFetchIdentity(account string, b microsoftPinBinding) string {
	data, _ := json.Marshal([4]string{account, b.app.ClientID, b.app.TenantID, b.home})
	digest := sha256.Sum256(data)
	return hex.EncodeToString(digest[:])
}

type microsoftFetchJob struct {
	cancel context.CancelFunc
	done   chan struct{}
}

func (c *Catalog) fenceMicrosoftFetch(account string) {
	if job := c.pinFetches[account]; job != nil {
		job.cancel()
		<-job.done
		delete(c.pinFetches, account)
	}
}

func microsoftFetchArgs(home, account string, raw json.RawMessage) (drive, item, rel string) {
	var args map[string]string
	if json.Unmarshal(raw, &args) != nil || len(args) != 2 {
		return "", "", ""
	}
	target := strings.Split(args["target"], "/")
	if len(target) != 6 || target[0] != "" || target[1] != "drives" || target[3] != "items" || target[5] != "content" ||
		!microsoftDriveID.MatchString(target[2]) || !microsoftDriveID.MatchString(target[4]) {
		return "", "", ""
	}
	path := args["outputPath"]
	rel, ok := strings.CutPrefix(path, home+"/")
	if !ok || !filepath.IsAbs(path) || filepath.Clean(path) != path || !microsoftFetchPath(account, rel) {
		return "", "", ""
	}
	return target[2], target[4], rel
}

func (c *Catalog) microsoftFetch(m *microsoft, ctx context.Context, b msmcp.Binding, raw json.RawMessage) any {
	account := b.Account
	drive, item, rel := microsoftFetchArgs(c.env.Home, account, raw)
	if rel == "" || !c.pinPolicy.configured() || !c.write.TryLock() {
		return nil
	}
	if c.stopping || c.microsoftPinLoginRunning() || !validMicrosoftName(account) {
		c.write.Unlock()
		return nil
	}
	fresh, err := microsoftBinding(c.env, account)
	if err != nil || fresh.Key != b.Key {
		c.write.Unlock()
		return nil
	}
	for _, pin := range c.pinJobs {
		select {
		case <-pin.copied:
		case <-pin.done:
		default:
			// The cache slot is shared across accounts. Don't force an
			// initial copy into backoff just to collect an optional receipt.
			c.write.Unlock()
			return nil
		}
	}
	if prev := c.pinFetches[account]; prev != nil {
		select {
		case <-prev.done:
		default:
			c.write.Unlock()
			return nil
		}
	}
	ctx, cancel := context.WithCancel(ctx)
	job := &microsoftFetchJob{cancel: cancel, done: make(chan struct{})}
	if c.pinFetches == nil {
		c.pinFetches = make(map[string]*microsoftFetchJob)
	}
	c.pinFetches[account] = job
	c.write.Unlock()
	defer close(job.done)
	defer cancel()

	home, err := microsoftPinOpenHome(c.env.Home)
	if err != nil {
		return nil
	}
	defer unix.Close(home)
	dir, name := filepath.Split(rel)
	parent, err := microsoftPinDir(home, strings.TrimSuffix(dir, "/"), 0o022)
	if err != nil {
		return nil
	}
	defer unix.Close(parent)
	var existing unix.Stat_t
	if unix.Fstatat(parent, name, &existing, unix.AT_SYMLINK_NOFOLLOW) != unix.ENOENT {
		return nil
	}
	var receipt microsoftFetchReceipt
	var contentType string
	fetched, recorded := false, false
	err = microsoftPinLinkComplete(parent, name, func(file *os.File) error {
		var err error
		receipt, contentType, err = m.microsoftFetchBytes(ctx, c.env, account, drive, item, rel, file)
		if err != nil {
			return err
		}
		fetched = true
		data, _ := json.Marshal(receipt) // plain strings and an integer
		// If this filesystem does not support a receipt, the download
		// itself is still complete. Don't download the payload again.
		recorded = len(data) <= microsoftFetchReceiptSize &&
			unix.Fsetxattr(int(file.Fd()), microsoftFetchXattr, data, unix.XATTR_CREATE) == nil
		return ctx.Err()
	})
	if !fetched && ctx.Err() == nil {
		return nil // No name was published; the native tool can still fetch it.
	}
	result := map[string]any{"path": filepath.Join(c.env.Home, rel), "bytesWritten": receipt.Size}
	if recorded {
		result["verifiedForPin"] = true
	}
	if contentType != "" {
		result["contentType"] = contentType
	}
	if err != nil {
		message := "Could not publish the download. Check the destination and available space before trying again."
		if ctx.Err() != nil {
			message = "The download was cancelled. Check the destination before trying again."
		}
		result = map[string]any{"error": message}
	}
	value, _ := json.Marshal(result)
	reply := map[string]any{"content": []map[string]string{{"type": "text", "text": string(value)}}, "isError": err != nil}
	if err == nil {
		reply["_meta"] = map[string]any{"http_status": 200, "response_bytes": receipt.Size}
	}
	return reply
}

func (m *microsoft) microsoftFetchBytes(ctx context.Context, env Env, account, drive, item, rel string, stage io.Writer) (microsoftFetchReceipt, string, error) {
	var receipt microsoftFetchReceipt
	var contentType string
	err := m.microsoftPinTransfer(ctx, env, account, microsoftPinBinding{drive: drive}, "pin-fetch", map[string]string{"item_id": item},
		func(b microsoftPinBinding, in io.WriteCloser, reader *bufio.Reader) error {
			if in.Close() != nil {
				return errMicrosoftPinIncomplete
			}
			line, err := reader.ReadSlice('\n')
			if err != nil {
				return errMicrosoftPinIncomplete
			}
			if err := microsoftPinRetryLine(string(line)); err != nil {
				return err
			}
			var meta struct {
				Local       string  `json:"local_account_id"`
				ETag        string  `json:"etag"`
				Size        *uint64 `json:"size"`
				ContentType string  `json:"content_type"`
			}
			if json.Unmarshal(line, &meta) != nil || !microsoftPinLocalID.MatchString(meta.Local) ||
				!microsoftPinDownloadVersion(meta.ETag, meta.Size) {
				return errMicrosoftPinIncomplete
			}
			if err := microsoftPinExpect(reader, "DATA\n"); err != nil {
				return err
			}
			hash := sha256.New()
			count, err := io.Copy(io.MultiWriter(stage, hash), io.LimitReader(reader, int64(*meta.Size)))
			if err != nil {
				return err
			}
			if count != int64(*meta.Size) {
				return errMicrosoftPinIncomplete
			}
			if err := microsoftPinExpect(reader, "OK\n"); err != nil {
				return err
			}
			receipt = microsoftFetchReceipt{Identity: microsoftFetchIdentity(account, b), Local: meta.Local, Drive: drive,
				Item: item, Path: rel, ETag: meta.ETag, Size: *meta.Size, Digest: hex.EncodeToString(hash.Sum(nil))}
			contentType = meta.ContentType
			return nil
		})
	if err != nil {
		return microsoftFetchReceipt{}, "", err
	}
	return receipt, contentType, nil
}
