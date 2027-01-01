//go:build linux

package integrations

import (
	"encoding/json"
	jsonv2 "encoding/json/v2"
	"errors"
	"io"
	"net/http"
	"os"
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/sys/unix"
)

const TeamsSignaturePath = "/api/v1/integrations/teams-signature"
const teamsSignatureLimit = 500

var teamsSignatureDefaults = map[string]string{
	"fi":    "Lähetetty tekoälyagentin avulla",
	"en":    "Sent with the help of an AI agent",
	"en-US": "Sent with the help of an AI agent",
	"en-GB": "Sent with the help of an AI agent",
	"zh-CN": "此消息由 AI 智能体协助发送",
	"zh-TW": "此訊息由 AI 代理程式協助傳送",
	"ja":    "AIエージェントの支援を受けて送信しました",
}

type teamsSignature struct {
	Enabled bool   `json:"enabled"`
	Text    string `json:"text"`
}

type teamsSignatureChange struct {
	Address string  `json:"address"`
	Tenant  string  `json:"tenant_id"`
	Enabled *bool   `json:"enabled,omitempty"`
	Text    *string `json:"text,omitempty"`
}

type teamsSignatureAccount struct {
	Address      string `json:"address"`
	Tenant       string `json:"tenant_id"`
	Organisation string `json:"organisation,omitempty"`
	teamsSignature
}

func validTeamsSignatureText(text string) bool {
	return utf8.ValidString(text) && utf8.RuneCountInString(text) <= teamsSignatureLimit && strings.IndexFunc(text, func(r rune) bool {
		return unicode.IsControl(r) && r != '\n' && r != '\t' || r == '\u2028' || r == '\u2029'
	}) < 0
}

func (env Env) teamsSignatureDir(account string, create bool) (int, error) {
	if !validMicrosoftName(account) {
		return -1, AccountMismatch
	}
	return openHomeDir(env.Home, create, ".config", "open-habitat", "teams-signatures", account)
}

func (env Env) teamsSignature(account string) (teamsSignature, error) {
	value := teamsSignature{Enabled: true}
	dir, err := env.teamsSignatureDir(account, false)
	if err == nil {
		defer unix.Close(dir)
		var data []byte
		data, err = readFileAt(dir, "signature.json", 4096)
		if err == nil && (decodeStrict(data, &value) != nil || !validTeamsSignatureText(value.Text) || value.Text != "" && strings.TrimSpace(value.Text) == "") {
			return teamsSignature{}, errors.New("invalid Teams signature preference")
		}
	}
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return teamsSignature{}, err
	}
	return value, nil
}

func (env Env) defaultTeamsSignature(v teamsSignature) teamsSignature {
	if v.Text == "" {
		if env.InterfaceLanguage != nil {
			v.Text = teamsSignatureDefaults[env.InterfaceLanguage()]
		}
		if v.Text == "" {
			v.Text = teamsSignatureDefaults["fi"]
		}
	}
	return v
}

func (env Env) teamsSignatureText(account string) (string, error) {
	v, err := env.teamsSignature(account)
	if err != nil || !v.Enabled {
		return "", err
	}
	return env.defaultTeamsSignature(v).Text, nil
}

func (env Env) changeTeamsSignature(account string, change teamsSignatureChange) (teamsSignature, error) {
	v, err := env.teamsSignature(account)
	if err != nil {
		return v, err
	}
	if change.Enabled != nil {
		v.Enabled = *change.Enabled
	}
	if change.Text != nil && strings.TrimSpace(*change.Text) != "" {
		v.Text = *change.Text
	}
	dir, err := env.teamsSignatureDir(account, true)
	if err != nil {
		return v, err
	}
	defer unix.Close(dir)
	data, _ := json.Marshal(v)
	return env.defaultTeamsSignature(v), writeFileAt(dir, "signature.json", data, 0600)
}

func (c *Catalog) AnswerTeams(pi *os.Process, ticket string, allow bool) bool {
	m, ok := c.entry(Microsoft).(*microsoft)
	if !ok {
		return false
	}
	m.muxMu.Lock()
	defer m.muxMu.Unlock()
	return m.mux != nil && m.mux.AnswerTeams(pi, ticket, allow)
}

// TeamsSignatureHandler is mounted only on the gateway-only browser listener.
// Relay clients can prepare a message but have no operation that changes this file.
func (c *Catalog) TeamsSignatureHandler(authorized func(*http.Request) bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !authorized(r) {
			fail(w, http.StatusForbidden, "cross_user_denied")
			return
		}
		if r.RequestURI != TeamsSignaturePath || r.URL.Path != TeamsSignaturePath || len(r.TransferEncoding) != 0 {
			fail(w, 400, "invalid_request")
			return
		}
		switch r.Method {
		case http.MethodGet:
			if r.ContentLength > 0 {
				fail(w, 400, "invalid_request")
				return
			}
			c.listTeamsSignatures(w)
		case http.MethodPost:
			const limit = 4096
			if r.ContentLength < 1 || r.ContentLength > limit || r.Header.Get("Content-Type") != "application/json" || len(r.Header.Values("Content-Type")) != 1 {
				fail(w, 400, "invalid_request")
				return
			}
			data, err := io.ReadAll(io.LimitReader(r.Body, limit+1))
			var in teamsSignatureChange
			if err != nil || int64(len(data)) != r.ContentLength || jsonv2.Unmarshal(data, &in, jsonv2.RejectUnknownMembers(true)) != nil || in.Enabled == nil && in.Text == nil || in.Text != nil && !validTeamsSignatureText(*in.Text) {
				fail(w, 400, "invalid_request")
				return
			}
			c.writeTeamsSignature(w, in)
		default:
			fail(w, 405, "method_not_allowed")
		}
	})
}

func (c *Catalog) listTeamsSignatures(w http.ResponseWriter) {
	rows := []teamsSignatureAccount{}
	if m, ok := c.entry(Microsoft).(*microsoft); ok {
		keys, err := m.Accounts(c.env)
		if err != nil {
			fail(w, 503, "integration_unavailable")
			return
		}
		for _, key := range keys {
			b, err := microsoftBinding(c.env, key)
			if err != nil || b.TeamsAccount == "" {
				continue
			}
			v, err := c.env.teamsSignature(b.TeamsAccount)
			if err != nil {
				fail(w, 503, "integration_unavailable")
				return
			}
			address, tenant, _ := microsoftSplitName(b.TeamsAccount)
			label := microsoftOrganisationLabel(c.env, b.TeamsAccount)
			rows = append(rows, teamsSignatureAccount{address, tenant, label, c.env.defaultTeamsSignature(v)})
		}
	}
	reply(w, map[string]any{"schema_version": 1, "accounts": rows})
}

func (c *Catalog) writeTeamsSignature(w http.ResponseWriter, in teamsSignatureChange) {
	key := in.Address + "~" + in.Tenant
	if !validMicrosoftName(key) || microsoftAddressOf(key) != in.Address || microsoftTenantOf(key) != in.Tenant {
		fail(w, 400, "invalid_request")
		return
	}
	c.write.Lock()
	defer c.write.Unlock()
	b, err := microsoftBinding(c.env, key)
	if err != nil {
		b, err = microsoftBinding(c.env, in.Address)
	}
	if err != nil || b.TeamsAccount != key {
		fail(w, 404, "not_found")
		return
	}
	v, err := c.env.changeTeamsSignature(key, in)
	if err != nil {
		fail(w, 503, "integration_unavailable")
		return
	}
	reply(w, map[string]any{"schema_version": 1, "signature": v})
}
