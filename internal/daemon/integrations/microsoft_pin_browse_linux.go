package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"slices"
	"strings"
	"time"
)

const microsoftPinBrowseLimit = 256

// A connection has one current page. Neither the Graph IDs nor the binding
// used to resolve the page leave the daemon. A credential mutation or a newer
// navigation request invalidates an outstanding read for this connection.
type microsoftPinNavigation struct {
	expires time.Time
	targets map[string]microsoftPinTarget
}

type microsoftPinTarget struct {
	name, service string
	binding       microsoftPinBinding
}

type microsoftPinFolderChoice struct {
	Choice, Name, Service string
}

type microsoftPinPageView struct {
	Selected *microsoftPinFolderChoice
	Folders  []microsoftPinFolderChoice
}

func (c *Catalog) browseMicrosoftPin(ctx context.Context, key, choice string) (microsoftPinPageView, error) {
	c.write.Lock()
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok || !validMicrosoftName(key) || !c.pinPolicy.configured() || c.stopping || c.pinContext == nil || c.pinContext.Err() != nil {
		c.write.Unlock()
		return microsoftPinPageView{}, errMicrosoftPinBinding
	}
	if err := ctx.Err(); err != nil {
		c.write.Unlock()
		return microsoftPinPageView{}, err
	}
	var target microsoftPinTarget
	if choice != "" {
		p := c.pinNavigation[key]
		if p == nil || !c.now().Before(p.expires) || p.targets[choice].binding.drive == "" {
			c.write.Unlock()
			return microsoftPinPageView{}, errMicrosoftPinChanged
		}
		target = p.targets[choice]
	}
	now := c.now()
	for k, p := range c.pinNavigation {
		if !now.Before(p.expires) {
			delete(c.pinNavigation, k)
		}
	}
	if c.pinNavigation[key] == nil && len(c.pinNavigation) >= microsoftPinChoiceAccounts {
		c.write.Unlock()
		return microsoftPinPageView{}, errMicrosoftPinIncomplete
	}
	if c.pinNavigation == nil {
		c.pinNavigation = make(map[string]*microsoftPinNavigation)
	}
	p := &microsoftPinNavigation{expires: now.Add(microsoftPinChoiceTTL)}
	c.pinNavigation[key] = p
	read, cancel := context.WithCancel(ctx)
	stop := context.AfterFunc(c.pinContext, cancel)
	c.background.Add(1)
	c.write.Unlock()
	defer c.background.Done()
	defer stop()
	defer cancel()

	folders, err := m.microsoftPinBrowseNative(read, c.env, key, target)
	c.write.Lock()
	defer c.write.Unlock()
	if c.pinNavigation[key] != p || c.stopping || !c.now().Before(p.expires) {
		return microsoftPinPageView{}, errMicrosoftPinChanged
	}
	if read.Err() != nil {
		err = read.Err()
	}
	if err != nil {
		delete(c.pinNavigation, key)
		return microsoftPinPageView{}, err
	}
	p.targets = make(map[string]microsoftPinTarget, len(folders)+1)
	p.expires = c.now().Add(microsoftPinChoiceTTL)
	put := func(t microsoftPinTarget) microsoftPinFolderChoice {
		token := microsoftPinChoiceToken()
		p.targets[token] = t
		return microsoftPinFolderChoice{token, t.name, t.service}
	}
	view := microsoftPinPageView{Folders: make([]microsoftPinFolderChoice, 0, len(folders))}
	if target.binding.folder != "" {
		selected := put(target)
		view.Selected = &selected
	}
	for _, folder := range folders {
		view.Folders = append(view.Folders, put(folder))
	}
	return view, nil
}

func (m *microsoft) microsoftPinBrowseNative(ctx context.Context, env Env, key string, target microsoftPinTarget) ([]microsoftPinTarget, error) {
	if !m.native.TryLock() {
		return nil, errMicrosoftPinIncomplete
	}
	defer m.native.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	drive, folder := target.binding.drive, target.binding.folder
	var previous *microsoftPinBinding
	if drive != "" {
		previous = &target.binding
	}
	binding, cmd, err := microsoftPinPrepare(ctx, env, key, drive, folder, previous)
	if err != nil {
		return nil, err
	}
	cmd.Args = []string{"pin-browse"}
	request := binding.selectors()
	if drive == "" {
		cmd.Args = []string{"pin-libraries"}
		delete(request, "drive_id")
	} else if folder != "" {
		request["folder_id"] = folder
	}
	input, _ := json.Marshal(request)
	resume, err := m.pauseMicrosoftPinSlot(ctx)
	if err != nil {
		return nil, err
	}
	defer resume()
	data, err := env.runBounded(ctx, cmd, bytes.NewReader(input), 2<<20)
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}
	var reply struct {
		State      string `json:"state"`
		Local      string `json:"local_account_id"`
		RetryAfter int64  `json:"retry_after_seconds"`
		Choices    []struct {
			ID      string `json:"id"`
			Name    string `json:"name"`
			Service string `json:"service"`
		} `json:"choices"`
	}
	if err != nil || decodeStrict(data, &reply) != nil {
		return nil, errMicrosoftPinIncomplete
	}
	switch reply.State {
	case "ok":
	case "read_only", "refused", "outside_tenant":
		return nil, errMicrosoftPinBinding
	case "limit":
		return nil, errMicrosoftPinScanLimit
	case "throttled":
		return nil, microsoftPinRetrySeconds(reply.RetryAfter)
	default:
		return nil, errMicrosoftPinIncomplete
	}
	if !microsoftPinLocalID.MatchString(reply.Local) || (binding.local != "" && binding.local != reply.Local) {
		return nil, errMicrosoftPinBinding
	}
	if reply.Choices == nil || len(reply.Choices) > microsoftPinBrowseLimit {
		return nil, errMicrosoftPinIncomplete
	}
	binding.local = reply.Local
	result := make([]microsoftPinTarget, 0, len(reply.Choices))
	seen := make(map[string]bool, len(reply.Choices))
	for _, f := range reply.Choices {
		if !microsoftDriveID.MatchString(f.ID) || seen[f.ID] || f.ID == folder || f.Name == "" || len(f.Name) > 4096 {
			return nil, errMicrosoftPinIncomplete
		}
		seen[f.ID] = true
		if drive == "" {
			if f.Service != "onedrive" && f.Service != "sharepoint" {
				return nil, errMicrosoftPinIncomplete
			}
			binding.drive = f.ID
			result = append(result, microsoftPinTarget{f.Name, f.Service, binding})
		} else {
			if f.Service != "" {
				return nil, errMicrosoftPinIncomplete
			}
			binding.folder = f.ID
			result = append(result, microsoftPinTarget{f.Name, target.service, binding})
		}
	}
	slices.SortStableFunc(result, func(a, b microsoftPinTarget) int {
		return strings.Compare(strings.ToLower(a.name), strings.ToLower(b.name))
	})
	return result, nil
}
