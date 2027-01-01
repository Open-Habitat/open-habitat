//go:build linux

package integrations

import (
	"context"
	"encoding/json"
	"net/http"
	"sort"
	"sync"
	"time"
)

const (
	AgentMailInboxesPath = "/agent/v1/integrations/mail-inboxes"
	AgentMailFoldersPath = "/agent/v1/integrations/mail-folders"
	mailReadBudget       = 15 * time.Second
)

type mailSender struct {
	Name  string `json:"name,omitempty"`
	Email string `json:"email,omitempty"`
}

type mailEnvelope struct {
	ID      string       `json:"id"`
	Subject string       `json:"subject"`
	Date    string       `json:"date,omitempty"`
	From    []mailSender `json:"from,omitempty"`
	Read    *bool        `json:"read,omitempty"`
}

type mailFolder struct {
	ID    string   `json:"id"`
	Name  string   `json:"name"`
	Roles []string `json:"roles,omitempty"`
}

type mailboxRead struct {
	Provider Provider        `json:"provider"`
	Address  string          `json:"address,omitempty"`
	Tenant   string          `json:"tenant_id,omitempty"`
	Failure  string          `json:"failure,omitempty"`
	Messages *[]mailEnvelope `json:"messages,omitempty"`
	Folders  *[]mailFolder   `json:"folders,omitempty"`
}

func (c *Catalog) mailRead(w http.ResponseWriter, r *http.Request, folders bool) {
	if r.Method != http.MethodGet || r.ContentLength != 0 || len(r.TransferEncoding) != 0 {
		fail(w, 400, "invalid_request")
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Now().Add(mailReadBudget + 2*time.Second))
	ctx, cancel := context.WithTimeout(r.Context(), mailReadBudget)
	defer cancel()
	accounts := c.readMailboxes(ctx, folders)
	reply(w, struct {
		Version  int           `json:"schema_version"`
		Accounts []mailboxRead `json:"accounts"`
	}{1, accounts})
}

func (c *Catalog) readMailboxes(ctx context.Context, folders bool) []mailboxRead {
	out := []mailboxRead{}
	type task struct {
		address string
		i       int
	}
	var imapTasks, msTasks []task
	for _, p := range []Provider{IMAP, Microsoft} {
		e := c.entry(p)
		if e == nil {
			continue
		}
		keys, err := e.Accounts(c.env)
		if err != nil {
			out = append(out, mailboxRead{Provider: p, Failure: "inventory_unavailable"})
			continue
		}
		sort.Strings(keys)
		for _, key := range keys {
			if !validCatalogAddress(p, key) {
				continue
			}
			t := task{key, len(out)}
			row := mailboxRead{Provider: p, Address: catalogAddress(p, key), Failure: "timed_out"}
			if p == IMAP {
				imapTasks = append(imapTasks, t)
			} else {
				msTasks = append(msTasks, t)
				row.Tenant = microsoftTenantOf(key)
			}
			out = append(out, row)
		}
	}
	var wg sync.WaitGroup
	run := func(tasks []task, read func(context.Context, string, *mailboxRead)) {
		slots := make(chan struct{}, 6)
		var queries sync.WaitGroup
		for _, t := range tasks {
			select {
			case <-ctx.Done():
				queries.Wait()
				return
			case slots <- struct{}{}:
				queries.Go(func() {
					defer func() { <-slots }()
					read(ctx, t.address, &out[t.i])
				})
			}
		}
		queries.Wait()
	}
	if h, ok := c.entry(IMAP).(*himalaya); ok && len(imapTasks) > 0 {
		wg.Go(func() {
			run(imapTasks, func(ctx context.Context, address string, row *mailboxRead) {
				h.readMailbox(ctx, c.env, address, folders, row)
			})
		})
	}
	if m, ok := c.entry(Microsoft).(*microsoft); ok && len(msTasks) > 0 {
		wg.Go(func() {
			failure := "connection_busy"
			if m.native.TryLock() {
				defer m.native.Unlock()
				if resume, err := m.pause(ctx); err == nil {
					defer resume()
					run(msTasks, func(ctx context.Context, account string, row *mailboxRead) {
						m.readMailbox(ctx, c.env, account, folders, row)
					})
					return
				}
			}
			for _, t := range msTasks {
				out[t.i].Failure = failure
			}
		})
	}
	wg.Wait()
	return out
}

// Read reasons are stable, not native messages (which may contain secrets
// or mail). Trim remote fields before bounding the aggregate reply.
func boundedMailText(s string, maxRunes int) string {
	if len(s) <= maxRunes {
		return s
	}
	for i := range s {
		if maxRunes == 0 {
			return s[:i]
		}
		maxRunes--
	}
	return s
}

func mailReadFailed(ctx context.Context) string {
	if ctx.Err() != nil {
		return "timed_out"
	}
	return "mailbox_unavailable"
}

func (h *himalaya) readMailbox(ctx context.Context, env Env, address string, folders bool, result *mailboxRead) {
	if env.paused(IMAP) {
		result.Failure = "site_rule"
		return
	}
	a, err := h.read(env, address)
	if err != nil {
		result.Failure = "account_unavailable"
		return
	}
	tool, ok := env.Tool("himalaya")
	if !ok {
		result.Failure = "tool_unavailable"
		return
	}
	path := procPath(env.Home, splitPath(himalayaDir)...) + "/" + address + ".toml"
	base := []string{"--config", path, "--account", address, "--backend", "imap", "--log-level", "off"}
	read := func(args ...string) ([]byte, error) {
		return env.runBounded(ctx, Command{Path: tool, Args: append(base, args...)}, nil, 128<<10)
	}
	if folders {
		data, err := read("imap", "list", "--all", "--json")
		if env.paused(IMAP) {
			result.Failure = "site_rule"
			return
		}
		if fs, ok := imapFolders(data, a); err == nil && ok {
			result.Folders, result.Failure = &fs, ""
			return
		}
	} else {
		data, err := read("envelope", "list", "--page-size", "10", "--json")
		if env.paused(IMAP) {
			result.Failure = "site_rule"
			return
		}
		var report struct {
			Envelopes []struct {
				mailEnvelope
				Flags []struct {
					IANA string `json:"iana"`
				} `json:"flags"`
			} `json:"envelopes"`
		}
		if err == nil && json.Unmarshal(data, &report) == nil && report.Envelopes != nil && len(report.Envelopes) <= 10 {
			items := make([]mailEnvelope, 0, len(report.Envelopes))
			for _, item := range report.Envelopes {
				if !draftIMAPID.MatchString(item.ID) {
					result.Failure = "invalid_native_reply"
					return
				}
				seen := false
				for _, f := range item.Flags {
					seen = seen || f.IANA == "seen"
				}
				item.Read = &seen
				items = append(items, cleanMailEnvelope(item.mailEnvelope))
			}
			result.Messages, result.Failure = &items, ""
			return
		}
	}
	result.Failure = mailReadFailed(ctx)
	if ctx.Err() == nil && !env.paused(IMAP) {
		probe, cancel := context.WithTimeout(ctx, 2*time.Second)
		defer cancel()
		switch h.checkFile(probe, env, path, address) {
		case StateCredentialsRejected:
			result.Failure = "credentials_rejected"
		case StateUnreachable:
			result.Failure = "server_unreachable"
		}
	}
	if ctx.Err() != nil {
		result.Failure = "timed_out"
	}
}

func cleanMailEnvelope(item mailEnvelope) mailEnvelope {
	item.Subject = boundedMailText(item.Subject, 256)
	item.Date = boundedMailText(item.Date, 64)
	if len(item.From) > 2 {
		item.From = item.From[:2]
	}
	for i := range item.From {
		item.From[i].Name = boundedMailText(item.From[i].Name, 128)
		item.From[i].Email = boundedMailText(item.From[i].Email, 254)
	}
	return item
}
