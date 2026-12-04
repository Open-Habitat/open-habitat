//go:build linux

package cli

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"os"
	"path/filepath"
	"strconv"
	"syscall"
)

// Upload bounds. A file input usually feeds a form with its own smaller
// limit; these keep one command's bytes, which travel inside CDP messages and
// live in the renderer until the page submits them, within what the 64 MiB
// download bound already allows in the other direction.
const (
	browserUploadMaxFiles   = 32
	browserUploadFileLimit  = 32 << 20
	browserUploadTotalLimit = 64 << 20
	browserUploadChunk      = 2 << 20
	browserUploadWorld      = "open-habitat-upload"
)

type browserUploadFile struct {
	Name     string `json:"name"`
	Type     string `json:"type"`
	Modified int64  `json:"lastModified"`
	data     []byte
}

// readBrowserUploadFiles reads every file before the browser is touched, as
// the person and in the CLI's own mount namespace. The bytes, not the paths,
// go to the page: the daemon's private /tmp is not the browser's, so a path
// the agent names could resolve to another file (even another user's) where
// Chrome runs, and Chrome reads a path-backed File lazily, so a staged copy
// could not be removed after the action. The browser process gains no file
// access at all. Symlinks are followed with the person's rights, so a target
// they cannot read refuses here.
func readBrowserUploadFiles(paths []string) ([]browserUploadFile, error) {
	if len(paths) == 0 {
		return nil, usage("upload requires at least one --file PATH")
	}
	if len(paths) > browserUploadMaxFiles {
		return nil, usage(fmt.Sprintf("upload takes at most %d files", browserUploadMaxFiles))
	}
	files := make([]browserUploadFile, 0, len(paths))
	total := 0
	for _, p := range paths {
		f, err := readBrowserUploadFile(p, browserUploadTotalLimit-total)
		if err != nil {
			return nil, err
		}
		total += len(f.data)
		files = append(files, f)
	}
	return files, nil
}

func readBrowserUploadFile(p string, remaining int) (browserUploadFile, error) {
	var f browserUploadFile
	if p == "" {
		return f, usage("--file requires a path")
	}
	// O_NONBLOCK keeps a FIFO from hanging the open; it is refused below.
	fd, err := os.OpenFile(p, os.O_RDONLY|syscall.O_NONBLOCK|syscall.O_NOCTTY, 0)
	if err != nil {
		reason := "cannot be opened"
		switch {
		case errors.Is(err, os.ErrNotExist):
			reason = "does not exist"
		case errors.Is(err, os.ErrPermission):
			reason = "is not readable as you"
		case errors.Is(err, syscall.ELOOP):
			reason = "is a symlink loop"
		}
		return f, usage(fmt.Sprintf("--file %q %s", p, reason))
	}
	defer fd.Close()
	info, err := fd.Stat()
	if err != nil {
		return f, usage(fmt.Sprintf("--file %q cannot be inspected", p))
	}
	switch {
	case info.IsDir():
		return f, usage(fmt.Sprintf("--file %q is a directory; name each file", p))
	case !info.Mode().IsRegular():
		return f, usage(fmt.Sprintf("--file %q is not a regular file", p))
	}
	limit := min(browserUploadFileLimit, remaining)
	tooLarge := usage(fmt.Sprintf("--file %q exceeds the upload limit (%d MiB per file, %d MiB in total)", p, browserUploadFileLimit>>20, browserUploadTotalLimit>>20))
	if info.Size() > int64(limit) {
		return f, tooLarge
	}
	b, err := io.ReadAll(io.LimitReader(fd, int64(limit)+1))
	if err != nil {
		return f, usage(fmt.Sprintf("--file %q cannot be read", p))
	}
	if len(b) > limit {
		return f, tooLarge
	}
	f.Name = filepath.Base(p)
	if t, _, err := mime.ParseMediaType(mime.TypeByExtension(filepath.Ext(f.Name))); err == nil {
		f.Type = t
	}
	f.Modified = info.ModTime().UnixMilli()
	f.data = b
	return f, nil
}

type browserUploadTarget struct {
	session, frameURL, frameID, document string
	frameIndex                           int
}

// upload finds the one element the selector matches across the tab's frames,
// including out-of-process (cross-site) iframes, and sets the files on it.
// Page scripts never see the helper code: it runs in an isolated world.
func (c *browserCDP) upload(a browserAction) (map[string]any, error) {
	page := c.session
	defer func() { c.session = page }()
	targets, matches, err := c.uploadCandidates(a)
	if err != nil {
		return nil, err
	}
	if len(targets) != 1 {
		where := "across the tab's frames"
		if a.frame != "" {
			where = "in the --frame frame"
		}
		return nil, browserActionRefused(fmt.Sprintf("selector_must_match_one (selector matches: %d %s); nothing was uploaded; adjust --selector", matches, where))
	}
	t := targets[0]
	c.session = t.session
	defer c.call("Runtime.releaseObjectGroup", map[string]any{"objectGroup": browserUploadWorld}, nil)
	element, err := c.uploadObject(t.document, `function(sel){return this.querySelectorAll(sel)[0]}`, map[string]any{"value": a.selector})
	if err != nil {
		return nil, err
	}
	if element == "" {
		return nil, browserActionRefused("selector_must_match_one (selector matches: 0); the page changed; nothing was uploaded")
	}
	// The guard runs again in the same synchronous call that assigns, so a
	// page that re-rendered or moved the input during the transfer is refused
	// rather than given files on a node the form no longer uses.
	const guard = `if(!(this instanceof HTMLInputElement)||this.type!=='file')return {refused:'expected_file_input'};let es;try{es=this.ownerDocument.querySelectorAll(sel)}catch{es=[]}if(!this.isConnected||es.length!==1||es[0]!==this)return {refused:'input_replaced_by_page'};if(this.matches(':disabled')||this.closest('[inert]'))return {refused:'disabled'};if(meta.length>1&&!this.multiple)return {refused:'single_file_input'};`
	meta := make([]browserUploadFile, len(a.files))
	copy(meta, a.files)
	check, err := c.uploadCall(element, `function(meta,sel){`+guard+`return {}}`, map[string]any{"value": meta}, map[string]any{"value": a.selector})
	if err != nil {
		return nil, err
	}
	if err := uploadRefusal(check); err != nil {
		return nil, err
	}
	holder, err := c.uploadObject(t.document, `function(){return []}`)
	if err != nil {
		return nil, err
	}
	for i, f := range a.files {
		for off := 0; off < len(f.data); off += browserUploadChunk {
			chunk := f.data[off:min(off+browserUploadChunk, len(f.data))]
			if _, err := c.uploadCall(holder, `function(i,s){const b=atob(s),u=new Uint8Array(b.length);for(let j=0;j<b.length;j++)u[j]=b.charCodeAt(j);(this[i]??=[]).push(u)}`, map[string]any{"value": i}, map[string]any{"value": base64.StdEncoding.EncodeToString(chunk)}); err != nil {
				return nil, err
			}
		}
	}
	// The same input and change events a person's file chooser fires.
	set, err := c.uploadCall(element, `function(parts,meta,sel){`+guard+`const dt=new DataTransfer();meta.forEach((m,i)=>dt.items.add(new File(parts[i]??[],m.name,{type:m.type,lastModified:m.lastModified})));this.files=dt.files;if(this.files.length!==meta.length)throw Error('input rejected files');this.dispatchEvent(new Event('input',{bubbles:true,composed:true}));this.dispatchEvent(new Event('change',{bubbles:true}));return {set:this.files.length}}`, map[string]any{"objectId": holder}, map[string]any{"value": meta}, map[string]any{"value": a.selector})
	if err != nil {
		return nil, err
	}
	if err := uploadRefusal(set); err != nil {
		return nil, err
	}
	c.acted = true
	rows := make([]map[string]any, len(a.files))
	for i, f := range a.files {
		rows[i] = map[string]any{"name": f.Name, "type": f.Type, "bytes": len(f.data)}
	}
	return map[string]any{"files": rows, "frame": map[string]any{"index": t.frameIndex, "id": t.frameID, "url": t.frameURL}}, nil
}

func uploadRefusal(v json.RawMessage) error {
	var r struct{ Refused string }
	if json.Unmarshal(v, &r) == nil && r.Refused == "input_replaced_by_page" {
		return browserActionRefused("input_replaced_by_page; the page re-rendered or moved the input during the upload; nothing was uploaded; read the page and retry")
	}
	if json.Unmarshal(v, &r) == nil && r.Refused != "" {
		return browserActionRefused(r.Refused + "; nothing was uploaded; the selector must name one enabled input[type=file] (with multiple for several files)")
	}
	return nil
}

// uploadCandidates counts selector matches in every frame of the tab, or
// only in the --frame one, and returns the frames that match. Each frame is
// searched once, in an isolated world of the session that owns its document.
// The world is named by its unique context id, looked up with Runtime
// briefly enabled: numeric context ids are reused across renderer processes,
// so a frame that navigated to another site meanwhile could lend its id to
// another frame's world. Everything after works on the world's document
// object.
func (c *browserCDP) uploadCandidates(a browserAction) ([]browserUploadTarget, int, error) {
	frames, err := c.frames()
	if err != nil {
		return nil, 0, err
	}
	if a.frame != "" {
		f, err := resolveFrame(frames, a.frame)
		if err != nil {
			return nil, 0, err
		}
		frames = []browserFrame{f}
	}
	// Disabling Runtime discards the session's remote objects, so every
	// world of a session is made before any object is taken in it.
	worlds := map[string]string{}
	for _, f := range frames {
		if _, done := worlds[f.session]; done {
			continue
		}
		worlds[f.session] = ""
		c.session = f.session
		if err := c.uploadWorlds(frames, worlds); err != nil {
			return nil, 0, err
		}
	}
	var targets []browserUploadTarget
	total := 0
	for _, f := range frames {
		c.session = f.session
		world := worlds[f.ID]
		if world == "" {
			continue
		}
		var doc struct {
			Result struct {
				ObjectID string `json:"objectId"`
			} `json:"result"`
			Exception json.RawMessage `json:"exceptionDetails"`
		}
		if err := c.call("Runtime.evaluate", map[string]any{"expression": "document", "uniqueContextId": world, "objectGroup": browserUploadWorld}, &doc); err != nil {
			return nil, 0, err
		}
		if len(doc.Exception) != 0 || doc.Result.ObjectID == "" {
			return nil, 0, fmt.Errorf("frame search failed")
		}
		v, err := c.uploadCall(doc.Result.ObjectID, `function(sel){try{return this.querySelectorAll(sel).length}catch{return -1}}`, map[string]any{"value": a.selector})
		if err != nil {
			return nil, 0, err
		}
		var n int
		if json.Unmarshal(v, &n) != nil {
			return nil, 0, fmt.Errorf("frame search failed")
		}
		if n < 0 {
			return nil, 0, browserActionRefused("invalid_selector; nothing was uploaded; adjust --selector")
		}
		total += n
		for range n {
			targets = append(targets, browserUploadTarget{session: f.session, frameURL: f.URL, frameIndex: f.Index, frameID: f.ID, document: doc.Result.ObjectID})
		}
	}
	return targets, total, nil
}

// uploadWorlds creates an isolated world in each frame of the current
// session and records its unique context id under the frame id. A frame
// that cannot have one (not loaded yet) gets none.
func (c *browserCDP) uploadWorlds(frames []browserFrame, worlds map[string]string) error {
	c.contexts = map[string]string{}
	defer func() { c.contexts = nil }()
	if err := c.call("Runtime.enable", map[string]any{}, nil); err != nil {
		return err
	}
	var failed error
	for _, f := range frames {
		if f.session != c.session {
			continue
		}
		var world struct {
			Context int `json:"executionContextId"`
		}
		if err := c.call("Page.createIsolatedWorld", map[string]any{"frameId": f.ID, "worldName": browserUploadWorld}, &world); err != nil {
			var rejected *browserCDPRejected
			if !errors.As(err, &rejected) {
				failed = err
				break
			}
			continue
		}
		unique := c.contexts["id:"+strconv.Itoa(world.Context)]
		if unique == "" {
			failed = fmt.Errorf("frame search failed")
			break
		}
		worlds[f.ID] = unique
	}
	if err := c.call("Runtime.disable", map[string]any{}, nil); failed == nil {
		failed = err
	}
	return failed
}

// uploadObject calls a function on a remote object and returns the remote
// object id of its result, or "" when the result is not an object.
func (c *browserCDP) uploadObject(object, function string, args ...map[string]any) (string, error) {
	if args == nil {
		args = []map[string]any{}
	}
	var out struct {
		Result struct {
			ObjectID string `json:"objectId"`
		} `json:"result"`
		Exception json.RawMessage `json:"exceptionDetails"`
	}
	if err := c.call("Runtime.callFunctionOn", map[string]any{"objectId": object, "functionDeclaration": function, "arguments": args, "objectGroup": browserUploadWorld}, &out); err != nil {
		return "", err
	}
	if len(out.Exception) != 0 {
		return "", fmt.Errorf("frame script failed")
	}
	return out.Result.ObjectID, nil
}

func (c *browserCDP) uploadCall(object, function string, args ...map[string]any) (json.RawMessage, error) {
	var out struct {
		Result struct {
			Value json.RawMessage `json:"value"`
		} `json:"result"`
		Exception json.RawMessage `json:"exceptionDetails"`
	}
	if err := c.call("Runtime.callFunctionOn", map[string]any{"objectId": object, "functionDeclaration": function, "arguments": args, "returnByValue": true}, &out); err != nil {
		return nil, err
	}
	if len(out.Exception) != 0 {
		return nil, fmt.Errorf("upload script failed in the page")
	}
	return out.Result.Value, nil
}
