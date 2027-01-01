package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/msmcp"
	"golang.org/x/sys/unix"
)

const (
	microsoftUploadLimit = 64 << 20
	microsoftUploadChunk = 10 << 20 // a multiple of Graph's 320 KiB unit
)

var microsoftUploadHTTP = &http.Client{
	Transport: func() *http.Transport {
		t := http.DefaultTransport.(*http.Transport).Clone()
		t.Proxy = nil // a capability is for the verified Microsoft host only
		return t
	}(),
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
}

type microsoftUploadArgs struct {
	Path, Drive, Parent, Name string
}

func microsoftUploadInput(raw json.RawMessage) (microsoftUploadArgs, bool) {
	var a map[string]json.RawMessage
	var in microsoftUploadArgs
	var confirm bool
	if json.Unmarshal(raw, &a) != nil || len(a) != 5 ||
		json.Unmarshal(a["confirm"], &confirm) != nil || !confirm ||
		json.Unmarshal(a["path"], &in.Path) != nil || !filepath.IsAbs(in.Path) || len(in.Path) > 4096 ||
		json.Unmarshal(a["driveId"], &in.Drive) != nil || !microsoftDriveID.MatchString(in.Drive) ||
		json.Unmarshal(a["parentId"], &in.Parent) != nil || !microsoftDriveID.MatchString(in.Parent) ||
		json.Unmarshal(a["name"], &in.Name) != nil || in.Name == "" || len(in.Name) > 255 ||
		in.Name == "." || strings.HasSuffix(in.Name, ".") || in.Name != strings.TrimSpace(in.Name) ||
		strings.ContainsAny(in.Name, `\/:*?"<>|`) || strings.IndexFunc(in.Name, func(r rune) bool { return r < ' ' || r == 127 }) >= 0 {
		return in, false
	}
	return in, true
}

type microsoftUploadReceipt struct {
	Outcome    string              `json:"outcome"`
	Reason     string              `json:"reason,omitempty"`
	Message    string              `json:"message,omitempty"`
	HTTPStatus int                 `json:"httpStatus,omitempty"`
	Cleanup    string              `json:"cleanup,omitempty"`
	ExpiresAt  *time.Time          `json:"expiresAt,omitempty"`
	Item       *microsoftSavedItem `json:"item,omitempty"`
}

type microsoftSavedItem struct {
	ID      string `json:"id"`
	DriveID string `json:"driveId"`
	Parent  string `json:"parentId"`
	Name    string `json:"name"`
	Size    int64  `json:"size"`
	ETag    string `json:"eTag"`
}

func microsoftUpload(ctx context.Context, raw json.RawMessage, graph msmcp.UploadGraph) any {
	return microsoftUploadWithClient(ctx, raw, graph, microsoftUploadHTTP)
}

func microsoftUploadWithClient(ctx context.Context, raw json.RawMessage, graph msmcp.UploadGraph, client *http.Client) any {
	in, ok := microsoftUploadInput(raw)
	result := microsoftUploadReceipt{Outcome: "not_saved", Reason: "invalid_arguments", Message: "Provide an absolute local path, the drive and parent folder IDs, a new file name and confirm: true. Replacement is not supported."}
	if ok {
		result = microsoftUploadFile(ctx, in, graph, client)
	}
	body, _ := json.Marshal(result)
	return map[string]any{"isError": result.Outcome != "saved", "structuredContent": result,
		"content": []map[string]string{{"type": "text", "text": string(body)}}}
}

// Pin the inode before opening it for reading: O_PATH does not activate a
// device or wait on a FIFO, even if the path was swapped just before open.
func microsoftUploadOpen(path string) (*os.File, unix.Stat_t, error) {
	var original unix.Stat_t
	fd, err := unix.Open(path, unix.O_PATH|unix.O_NOFOLLOW|unix.O_CLOEXEC, 0)
	if err != nil {
		return nil, original, err
	}
	defer unix.Close(fd)
	if err := unix.Fstat(fd, &original); err != nil || original.Mode&unix.S_IFMT != unix.S_IFREG ||
		original.Size < 1 || original.Size > microsoftUploadLimit {
		return nil, original, os.ErrInvalid
	}
	file, err := os.Open("/proc/self/fd/" + strconv.Itoa(fd))
	return file, original, err
}

func microsoftUploadUnchanged(file *os.File, path string, original unix.Stat_t) bool {
	var opened, named unix.Stat_t
	return unix.Fstat(int(file.Fd()), &opened) == nil && unix.Lstat(path, &named) == nil &&
		opened.Dev == original.Dev && opened.Ino == original.Ino && opened.Size == original.Size &&
		opened.Ctim == original.Ctim && opened.Mtim == original.Mtim &&
		named.Dev == opened.Dev && named.Ino == opened.Ino && named.Ctim == opened.Ctim && named.Mtim == opened.Mtim
}

type microsoftUploadItem struct {
	ID, Name, ETag, WebURL            string
	Size                              *int64
	File, Folder, RemoteItem, Deleted map[string]any
	ParentReference                   struct{ ID, DriveID string }
}

// The folder was read on Graph under this connection. A Microsoft-looking
// suffix by itself would also admit a different organisation's SharePoint.
func microsoftUploadSite(webURL string) (host string, personal bool) {
	u, err := url.Parse(webURL)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return "", false
	}
	host = strings.ToLower(u.Hostname())
	switch {
	case strings.HasSuffix(host, ".sharepoint.com"):
		return host, false
	case host == "onedrive.live.com" || host == "1drv.ms" || host == "d.docs.live.net":
		return host, true
	default:
		return "", false
	}
}

func microsoftUploadURL(raw, folderHost string, personal bool) (string, bool) {
	if len(raw) > 8192 || strings.IndexFunc(raw, func(r rune) bool { return r < '!' || r > '~' || r == '\\' || r == '#' }) >= 0 {
		return "", false
	}
	u, err := url.Parse(raw)
	if folderHost == "" || err != nil || u.Scheme != "https" || u.User != nil || u.Host != u.Hostname() || u.Path == "" ||
		raw != "https://"+u.Host+u.RequestURI() {
		return "", false // do not normalize the signed request target
	}
	host := strings.ToLower(u.Host)
	if personal {
		return raw, host == "api.onedrive.com" || strings.HasSuffix(host, ".up.1drv.com")
	}
	return raw, host == folderHost && u.Query().Get("tempauth") != ""
}

func microsoftUploadFile(ctx context.Context, in microsoftUploadArgs, graph msmcp.UploadGraph, client *http.Client) (result microsoftUploadReceipt) {
	ctx, cancel := context.WithTimeout(ctx, 55*time.Second)
	defer cancel()
	fail := func(reason, message string, status int) microsoftUploadReceipt {
		return microsoftUploadReceipt{Outcome: "not_saved", Reason: reason, Message: message, HTTPStatus: status}
	}
	changed := func() microsoftUploadReceipt {
		return fail("local_changed", "The source file changed during upload.", 0)
	}
	file, st, err := microsoftUploadOpen(in.Path)
	if err != nil {
		return fail("local_file", "Use a readable regular file (not a symlink) between 1 byte and 64 MiB.", 0)
	}
	defer file.Close()
	status, body := graph.GetItem(ctx, in.Drive, in.Parent)
	var folder microsoftUploadItem
	if status != 200 || json.Unmarshal(body, &folder) != nil || folder.ID != in.Parent || folder.Folder == nil || folder.File != nil ||
		folder.RemoteItem != nil || folder.Deleted != nil || folder.ParentReference.DriveID != "" && folder.ParentReference.DriveID != in.Drive {
		return fail("parent_unavailable", "The destination is not a readable folder in the selected drive.", status)
	}
	folderHost, personal := microsoftUploadSite(folder.WebURL)
	if folderHost == "" {
		return fail("parent_host", "This folder is not on a supported SharePoint or OneDrive host.", 0)
	}
	if !microsoftUploadUnchanged(file, in.Path, st) {
		return changed()
	}

	target := in.Parent + ":/" + in.Name + ":"
	conflict := func() microsoftUploadReceipt {
		status, body := graph.GetItem(ctx, in.Drive, target)
		var existing microsoftUploadItem
		if status == 200 && json.Unmarshal(body, &existing) == nil && microsoftDriveID.MatchString(existing.ID) &&
			existing.ParentReference.ID == in.Parent && existing.ParentReference.DriveID == in.Drive && existing.Deleted == nil {
			return fail("already_exists", "That name already exists. Nothing was replaced. Ask the person what to do.", 409)
		}
		if status == 404 {
			return fail("name_unavailable", "No item was found at that name. An unfinished upload may be holding it; do not retry blindly.", 409)
		}
		return fail("name_conflict", "Microsoft refused the name, and the destination could not be checked. Ask the person what to do.", 409)
	}

	if ctx.Err() != nil || !graph.Allowed() {
		return fail("interrupted", "The upload stopped before opening a session.", 0)
	}
	// Let the bounded opening request answer even if the caller goes away,
	// so a just-created session can still be cancelled without sending bytes.
	opening, stopOpening := context.WithTimeout(context.WithoutCancel(ctx), 12*time.Second)
	status, body = graph.CreateSession(opening, in.Drive, in.Parent, in.Name)
	stopOpening()
	if status == 409 {
		return conflict()
	}
	if status < 200 || status >= 300 {
		result = fail("session_refused", "Microsoft did not confirm an upload session. No file bytes were sent.", status)
		if status == 0 || status >= 500 {
			result.Cleanup = "unconfirmed" // the opening reply may have been lost
		}
		return result
	}
	var session struct {
		UploadURL string    `json:"uploadUrl"`
		Expiry    time.Time `json:"expirationDateTime"`
	}
	// Even a malformed expiry must not stop us cancelling a usable URL.
	_ = json.Unmarshal(body, &session)
	uploadURL, ok := microsoftUploadURL(session.UploadURL, folderHost, personal)
	if !ok {
		result = fail("session_host", "Microsoft did not return a supported preauthenticated upload URL for this folder. No bytes were sent.", 0)
		result.Cleanup = "unconfirmed"
		return result
	}
	defer func() {
		if result.Outcome == "saved" {
			return
		}
		cleanupCtx, stop := context.WithTimeout(context.WithoutCancel(ctx), 4*time.Second)
		defer stop()
		status, _ := microsoftUploadRequest(cleanupCtx, client, http.MethodDelete, uploadURL, nil, "")
		if status == http.StatusNoContent {
			result.Cleanup = "cancelled"
		} else {
			result.Cleanup = "unconfirmed"
			if !session.Expiry.IsZero() {
				result.ExpiresAt = &session.Expiry
			}
		}
	}()

	buf := make([]byte, min(st.Size, microsoftUploadChunk))
	for begin := int64(0); begin < st.Size; {
		if !session.Expiry.IsZero() && !time.Now().Before(session.Expiry) {
			return fail("session_expired", "The upload session expired before completion.", 0)
		}
		end := min(begin+int64(len(buf)), st.Size)
		chunk := buf[:end-begin]
		if _, err := io.ReadFull(file, chunk); err != nil {
			return changed()
		}
		if ctx.Err() != nil || !graph.Allowed() {
			return fail("interrupted", "The upload stopped before the final range.", 0)
		}
		if !microsoftUploadUnchanged(file, in.Path, st) {
			return changed()
		}
		final := end == st.Size
		status, body = microsoftUploadRequest(ctx, client, http.MethodPut, uploadURL, chunk, fmt.Sprintf("bytes %d-%d/%d", begin, end-1, st.Size))
		if status == 409 {
			return conflict()
		}
		if !final && status == 202 {
			// Successful fragments can extend the session. If the reply
			// omitted an expiry, let the server judge it on the next range.
			var accepted struct {
				Expiry time.Time `json:"expirationDateTime"`
				Ranges []string  `json:"nextExpectedRanges"`
			}
			if json.Unmarshal(body, &accepted) != nil || len(accepted.Ranges) == 0 ||
				!strings.HasPrefix(accepted.Ranges[0], strconv.FormatInt(end, 10)+"-") {
				return fail("range_unverified", "Microsoft did not confirm the next expected byte range.", status)
			}
			session.Expiry = accepted.Expiry
			begin = end
			continue
		}
		unknown := func() microsoftUploadReceipt {
			return microsoftUploadReceipt{Outcome: "unknown", Reason: "unverified", HTTPStatus: status,
				Message: "The final write could not be verified. Check the destination before trying again."}
		}
		switch status {
		case 401, 403:
			return fail("transfer_refused", "Microsoft refused the upload ranges; the file was not saved.", status)
		case 404, 410:
			return fail("session_expired", "Microsoft no longer recognises the upload session.", status)
		case 412:
			return fail("precondition_failed", "Microsoft refused the upload because a precondition changed.", status)
		case 202:
			return fail("transfer_incomplete", "Microsoft is still waiting for bytes after the last range.", status)
		case 200, 201:
			// Unexpected early completion is also uncertain, not a reason to retry.
			var committed microsoftUploadItem
			if !final || json.Unmarshal(body, &committed) != nil || !microsoftDriveID.MatchString(committed.ID) {
				return unknown()
			}
			readStatus, readBody := graph.GetItem(ctx, in.Drive, committed.ID)
			var item microsoftUploadItem
			if readStatus != 200 || json.Unmarshal(readBody, &item) != nil || item.ID != committed.ID || item.Name != in.Name ||
				item.ParentReference.ID != in.Parent || item.ParentReference.DriveID != in.Drive || item.Size == nil || *item.Size != st.Size ||
				item.File == nil || item.Folder != nil || item.Deleted != nil || item.RemoteItem != nil ||
				!microsoftUploadETag(item.ETag) || committed.ETag != "" && item.ETag != committed.ETag {
				return unknown()
			}
			result = microsoftUploadReceipt{Outcome: "saved", HTTPStatus: status,
				Item: &microsoftSavedItem{ID: item.ID, DriveID: in.Drive, Parent: in.Parent, Name: in.Name, Size: st.Size, ETag: item.ETag}}
			if !microsoftUploadUnchanged(file, in.Path, st) {
				result.Message = "The upload saved the bytes sent. The local file changed after the final range started; those edits were not included."
			}
			return result
		default:
			if final {
				return unknown()
			}
			return fail("transfer_incomplete", "Microsoft did not accept the upload range; no final range was sent.", status)
		}
	}
	return fail("transfer_incomplete", "The upload did not finish.", 0)
}

func microsoftUploadETag(s string) bool {
	return len(s) >= 2 && len(s) <= 512 && s[0] == '"' && s[len(s)-1] == '"' &&
		strings.IndexFunc(s[1:len(s)-1], func(r rune) bool { return r < '!' || r > '~' || r == '"' }) < 0
}

func microsoftUploadRequest(ctx context.Context, client *http.Client, method, target string, chunk []byte, contentRange string) (int, []byte) {
	req, err := http.NewRequestWithContext(ctx, method, target, bytes.NewReader(chunk))
	if err != nil {
		return 0, nil
	}
	if contentRange != "" {
		req.Header.Set("Content-Range", contentRange)
	}
	r, err := client.Do(req)
	if err != nil {
		return 0, nil // never return a net/http error: it includes the secret URL
	}
	defer r.Body.Close()
	if method == http.MethodDelete || r.StatusCode >= 300 {
		return r.StatusCode, nil
	}
	const limit = 64 << 10
	body, err := io.ReadAll(io.LimitReader(r.Body, limit+1))
	if err != nil || len(body) > limit {
		return r.StatusCode, nil
	}
	return r.StatusCode, body
}
