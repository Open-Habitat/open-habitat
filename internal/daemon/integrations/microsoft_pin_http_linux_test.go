package integrations

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestMicrosoftPinHTTPRequiresOwnBrowserAndOptIn(t *testing.T) {
	c := New(Env{Home: newHome(t)}, nil, nil, WithMicrosoftPinStorage())
	allowed, enabled := false, false
	h := c.MicrosoftPinHandler(func(*http.Request) bool { return allowed }, func() bool { return enabled })
	target := MicrosoftPinPath + "?" + url.Values{"account": {testName}}.Encode()
	request := func(method, path, body string, status int) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		if body != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != status || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s %s: %d %s", method, path, w.Code, w.Body)
		}
		return w
	}
	request("GET", target, "", 403)
	allowed = true
	request("GET", target, "", 404)
	enabled = true
	out := request("GET", target, "", 200)
	var data struct {
		Version int    `json:"schema_version"`
		Action  string `json:"action"`
		Result  struct {
			Phase    string `json:"phase"`
			LastPass string `json:"last_pass"`
			Pending  *int   `json:"pending"`
		} `json:"result"`
	}
	if err := json.Unmarshal(out.Body.Bytes(), &data); err != nil || data.Version != 1 || data.Action != "status" || data.Result.Phase != "none" || data.Result.LastPass != "" || data.Result.Pending != nil {
		t.Fatalf("empty lifecycle: %s (%v)", out.Body, err)
	}
	request("GET", target+"&account="+url.QueryEscape(testName), "", 400)
	request("GET", target+"&folder=x", "", 400)
	request("GET", target, `{}`, 400)
	request("GET", MicrosoftPinPath+"?account=person%40example.test", "", 400)
	for _, fields := range []string{
		`"action":"confirm"`,
		`"action":"browse","drive_id":"not-an-opaque-choice"`,
		`"action":"browse","choice":null`,
		`"action":"browse","choice":""`,
		`"action":"stop","mode":"erase"`,
		`"action":"stop","mode":"remove","mode":"keep"`,
		`"action":"archive","mode":"keep"`,
		`"action":"resume_copy"`,
		`"action":"resume_copy","transaction":"00000000000000000000000000000001","choice":"00000000000000000000000000000001"`,
	} {
		request("POST", MicrosoftPinPath, `{"account":"`+testName+`",`+fields+`}`, 400)
	}
	request("POST", MicrosoftPinPath, `{"account":"`+testName+`","action":"confirm","choice":"00000000000000000000000000000001"}`, 409)
}

func TestMicrosoftPinSummaryRequiresMatchingCloudAndLocalBytes(t *testing.T) {
	e := microsoftPinCopyEntry{ID: "file", Path: "One.txt", Version: "v1", Size: 3}
	cloud := microsoftPinObservation{Entries: []microsoftPinCopyEntry{e}}
	common := map[string]microsoftPinCommonFile{e.ID: {entry: e, digest: "original"}}
	local := microsoftPinLocalTree{Names: map[string]string{microsoftPinPathKey(e.Path): e.Path}, Files: map[string]microsoftPinLocalFile{e.Path: {Size: 3, Digest: "original"}}}
	const swap = ".Draft.txt.swp"
	local.Names[microsoftPinPathKey(swap)] = swap
	local.Files[swap] = microsoftPinLocalFile{Size: 3, Digest: "editor bytes"}
	retained := []microsoftPinRetained{{Path: e.Path, Name: "retained-xyz", Changed: true}}
	if got := microsoftPinSummarize(cloud, local, common, retained); got.Pending != 0 || got.Separate != 1 || len(got.SeparateFiles) != 1 || got.SeparateFiles[0].Name != "retained-xyz" {
		t.Fatalf("quiet pass with separate copy: %+v", got)
	}
	cloud.Entries[0].Version = "v2"
	if got := microsoftPinSummarize(cloud, local, common, nil); got.Pending != 1 || len(got.PendingFiles) != 1 || got.PendingFiles[0].Reason != "cloud_changed" {
		t.Fatalf("a new cloud version was counted as current: %+v", got)
	}
	cloud.Entries[0] = e
	local.Files[e.Path] = microsoftPinLocalFile{Size: 3, Digest: "edited"}
	if got := microsoftPinSummarize(cloud, local, common, nil); got.Pending != 1 || len(got.PendingFiles) != 1 || got.PendingFiles[0].Reason != "local_edit" {
		t.Fatalf("a local edit was counted as current: %+v", got)
	}
	local.Files[e.Path] = microsoftPinLocalFile{Size: 3, Digest: "original"}
	shared := microsoftPinCopyEntry{ID: "shared", Path: swap, Version: "v1", Size: 3}
	cloud.Entries = append(cloud.Entries, shared)
	common[shared.ID] = microsoftPinCommonFile{entry: shared, digest: "original"}
	if got := microsoftPinSummarize(cloud, local, common, nil); got.Pending != 1 || got.PendingFiles[0].Reason != "local_edit" {
		t.Fatalf("an edit to an existing cloud file was treated as a local artifact: %+v", got)
	}
}
