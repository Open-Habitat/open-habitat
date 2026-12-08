//go:build linux

package cli

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"golang.org/x/sys/unix"
)

const browserDownloadLimit = 64 << 20

func validBrowserOutputName(name string) bool {
	return name != "" && name != "." && name != ".." && filepath.Base(name) == name && !strings.ContainsAny(name, "\x00\r\n") && len(name) <= 200
}

type browserClickDownload struct {
	frame, guid, suggested, state, path string
	listening                           bool
	oversized                           bool
}

func (d *browserClickDownload) observe(method string, raw json.RawMessage) {
	if !d.listening {
		return
	}
	switch method {
	case "Browser.downloadWillBegin":
		var p struct{ FrameID, GUID, SuggestedFilename string }
		if d.guid == "" && json.Unmarshal(raw, &p) == nil && p.FrameID == d.frame {
			d.guid, d.suggested = p.GUID, p.SuggestedFilename
		}
	case "Browser.downloadProgress":
		var p struct {
			GUID, State, FilePath     string
			ReceivedBytes, TotalBytes float64
		}
		if d.guid != "" && json.Unmarshal(raw, &p) == nil && p.GUID == d.guid {
			d.state, d.path = p.State, p.FilePath
			d.oversized = d.oversized || p.ReceivedBytes > browserDownloadLimit || p.TotalBytes > browserDownloadLimit
		}
	}
}

func (c *browserCDP) browserCall(method string, params any) error {
	session := c.session
	c.session = ""
	defer func() { c.session = session }()
	return c.call(method, params, nil)
}

func (c *browserCDP) armDownload(frame string) error {
	if frame == "" {
		return fmt.Errorf("cannot identify the frame for download capture")
	}
	// Subscribe without changing Chrome's download location, naming of other
	// downloads, or safety checks. Chrome supplies the actual completed path.
	if err := c.browserCall("Browser.setDownloadBehavior", map[string]any{"behavior": "default", "eventsEnabled": true}); err != nil {
		return err
	}
	c.clickDownload = &browserClickDownload{frame: frame}
	return nil
}

func (c *browserCDP) cancelClickDownload() {
	d := c.clickDownload
	if d.guid != "" && d.state != "completed" && d.state != "canceled" {
		// Brief independent cleanup budget after an expired read deadline. Only
		// cancel the GUID we observed; Chrome owns cancellation of partial files.
		_ = c.conn.SetDeadline(time.Now().Add(500 * time.Millisecond))
		_ = c.browserCall("Browser.cancelDownload", map[string]string{"guid": d.guid})
	}
}

func (c *browserCDP) finishClickDownload(dir, name string, result map[string]any) error {
	d := c.clickDownload
	for {
		switch d.state {
		case "completed":
			return d.publish(dir, name, result)
		case "canceled":
			return browserActionRefused("Chrome canceled or interrupted the download; inspect the browser before retrying")
		}
		if d.oversized {
			return browserActionRefused("download exceeds 64 MiB limit")
		}
		if _, err := c.next(); err != nil {
			var timeout net.Error
			if errors.As(err, &timeout) && timeout.Timeout() {
				if d.guid == "" {
					return browserActionRefused("no download from the selected frame before timeout; the click was sent; inspect the page before retrying")
				}
				return browserActionRefused("download did not complete before timeout; inspect the browser before retrying")
			}
			return err
		}
	}
}

func (d *browserClickDownload) publish(dir, name string, result map[string]any) error {
	// The protocol path is optional. Fail closed rather than guessing which
	// file Chrome wrote or trusting a path outside the configured directory.
	src := filepath.Base(d.path)
	if !filepath.IsAbs(d.path) || filepath.Dir(d.path) != filepath.Clean(dir) || !validBrowserOutputName(src) {
		return fmt.Errorf("Chrome did not report a usable completed file in the default download directory; inspect browser downloads")
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer root.Close()
	file, err := root.OpenFile(src, os.O_RDONLY|syscall.O_NOFOLLOW|syscall.O_NONBLOCK, 0)
	if err != nil {
		return err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil || !info.Mode().IsRegular() {
		return fmt.Errorf("Chrome's completed download is not a regular file")
	}
	if name == "" {
		name = d.suggested
	}
	if !validBrowserOutputName(name) {
		return browserActionRefused("Chrome suggested an unusable filename; the browser kept the completed download; supply --name on a future click")
	}
	if d.oversized || info.Size() > browserDownloadLimit {
		return browserActionRefused("download exceeds 64 MiB limit; Chrome already completed it under its native name")
	}
	var prefix [512]byte
	n, err := io.ReadFull(file, prefix[:])
	if err != nil && err != io.EOF && err != io.ErrUnexpectedEOF {
		return err
	}
	if err := file.Chmod(0600); err != nil {
		return err
	}
	if name != src {
		// Keep the completed browser file recoverable if the name was taken
		// while the click was in flight. Never overwrite another writer's file.
		folder, err := root.Open(".")
		if err != nil {
			return err
		}
		defer folder.Close()
		fd := int(folder.Fd())
		if err := unix.Renameat2(fd, src, fd, name, unix.RENAME_NOREPLACE); err != nil {
			if errors.Is(err, os.ErrExist) {
				return browserOutputExists(dir, name)
			}
			return err
		}
	}
	result["path"], result["file_name"], result["target_folder"] = filepath.Join(dir, name), name, dir
	result["bytes"], result["mime_type"] = info.Size(), http.DetectContentType(prefix[:n])
	return nil
}
