package gateway

import (
	"bytes"
	"context"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"os/user"
	"strconv"
	"strings"
	"time"

	"golang.org/x/sys/unix"

	"github.com/open-habitat/open-habitat/internal/integrationapps"
	"github.com/open-habitat/open-habitat/internal/secrets"
)

// MicrosoftAppsFile is where root records the approved confidential web
// clients of protected Microsoft connections (ADR 0049), one per target
// tenant, each with its certificate and private key. It is one file so that
// a certificate and its key are always replaced together, and it is read at
// every use, so an edit needs no restart. Nobody but the gateway reads it:
// the companion learns a client ID and gets short-lived assertions.
const MicrosoftAppsFile = StateDir + "/microsoft-apps.json"

const (
	maxMicrosoftAppsFile       = 1 << 20
	microsoftAssertionLifetime = 5 * time.Minute
)

type microsoftApp struct {
	Tenant      string `json:"tenant_id"`
	Label       string `json:"label"`
	Client      string `json:"client_id"`
	Certificate string `json:"certificate"`
	PrivateKey  string `json:"private_key"`
}

var errMicrosoftApps = errors.New("microsoft applications unusable")

// readMicrosoftApps reads root's file. A missing file is no applications; a
// file with any entry the gateway would have to guess about is refused whole.
func readMicrosoftApps(path string) ([]microsoftApp, error) {
	if path == "" {
		return nil, nil
	}
	f, err := os.OpenFile(path, os.O_RDONLY|unix.O_NOFOLLOW|unix.O_NONBLOCK, 0)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, errMicrosoftApps
	}
	defer f.Close()
	var st unix.Stat_t
	if unix.Fstat(int(f.Fd()), &st) != nil || st.Mode&unix.S_IFMT != unix.S_IFREG || int(st.Uid) != os.Geteuid() || st.Mode&0077 != 0 || st.Nlink != 1 {
		return nil, errMicrosoftApps
	}
	b, err := io.ReadAll(io.LimitReader(f, maxMicrosoftAppsFile+1))
	if err != nil || len(b) > maxMicrosoftAppsFile {
		return nil, errMicrosoftApps
	}
	var file struct {
		Version int            `json:"version"`
		Apps    []microsoftApp `json:"apps"`
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if d.Decode(&file) != nil || d.Decode(new(json.RawMessage)) != io.EOF || file.Version != 1 || len(file.Apps) > integrationapps.MaxTenants {
		return nil, errMicrosoftApps
	}
	seen := map[string]bool{}
	for _, app := range file.Apps {
		if !integrationapps.ValidTenantID(app.Tenant) || !integrationapps.ValidTenantID(app.Client) || app.Tenant == app.Client || !integrationapps.ValidLabel(app.Label) || seen[app.Tenant] {
			return nil, errMicrosoftApps
		}
		seen[app.Tenant] = true
	}
	return file.Apps, nil
}

func microsoftAppFor(apps []microsoftApp, tenant string) (microsoftApp, bool) {
	for _, app := range apps {
		if app.Tenant == tenant {
			return app, true
		}
	}
	return microsoftApp{}, false
}

// assertion signs the one statement this key is for: that this client is
// asking its own tenant's token endpoint. The caller supplies none of it.
func (app microsoftApp) assertion(now time.Time) (string, error) {
	pair, err := tls.X509KeyPair([]byte(app.Certificate), []byte(app.PrivateKey))
	if err != nil {
		return "", errMicrosoftApps
	}
	key, ok := pair.PrivateKey.(*rsa.PrivateKey)
	cert, err := x509.ParseCertificate(pair.Certificate[0])
	if !ok || err != nil || key.N.BitLen() < 2048 || now.Before(cert.NotBefore) || now.After(cert.NotAfter) {
		return "", errMicrosoftApps
	}
	thumbprint := sha256.Sum256(cert.Raw)
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return "", errMicrosoftApps
	}
	encode := func(v any) string {
		b, _ := json.Marshal(v)
		return base64.RawURLEncoding.EncodeToString(b)
	}
	signed := encode(map[string]string{"alg": "PS256", "typ": "JWT", "x5t#S256": base64.RawURLEncoding.EncodeToString(thumbprint[:])}) + "." +
		encode(map[string]any{
			"aud": "https://login.microsoftonline.com/" + app.Tenant + "/oauth2/v2.0/token",
			"iss": app.Client, "sub": app.Client, "jti": base64.RawURLEncoding.EncodeToString(id),
			"iat": now.Unix(), "nbf": now.Unix(), "exp": now.Add(microsoftAssertionLifetime).Unix(),
		})
	sum := sha256.Sum256([]byte(signed))
	sig, err := rsa.SignPSS(rand.Reader, key, crypto.SHA256, sum[:], &rsa.PSSOptions{SaltLength: rsa.PSSSaltLengthEqualsHash})
	if err != nil {
		return "", errMicrosoftApps
	}
	return signed + "." + base64.RawURLEncoding.EncodeToString(sig), nil
}

// CompanionPerson is the person whose secrets companion a kernel UID is, by
// the account root created for it, or "".
func CompanionPerson(uid uint32) string {
	id := strconv.FormatUint(uint64(uid), 10)
	account, err := user.LookupId(id)
	if uid == 0 || err != nil || account.Uid != id {
		return ""
	}
	person, ok := strings.CutSuffix(account.Username, secrets.Suffix)
	if !ok || secrets.Account(person) != account.Username {
		return ""
	}
	return person
}

// MicrosoftApps answers a companion on the gateway's private socket. person
// is the kernel peer's (CompanionPerson), never the request's. Every answer
// asks the broker again, so a withdrawn person's companion gets no client ID
// and no assertion even while it still runs.
func (a *Auth) MicrosoftApps(w http.ResponseWriter, r *http.Request, person string) {
	w.Header().Set("Cache-Control", "no-store")
	if r.Method != http.MethodPost || r.URL.RawQuery != "" || r.URL.RawPath != "" || r.URL.Path != secrets.MicrosoftAppPath && r.URL.Path != secrets.MicrosoftAssertionPath {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	assertion := r.URL.Path == secrets.MicrosoftAssertionPath
	var req secrets.MicrosoftAppRequest
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10))
	d.DisallowUnknownFields()
	if d.Decode(&req) != nil || d.Decode(new(json.RawMessage)) != io.EOF || !integrationapps.ValidTenantID(req.Tenant) || assertion != (req.Client != "") {
		w.WriteHeader(http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 8*time.Second)
	defer cancel()
	if status := a.companionAdmitted(ctx, person); status != http.StatusOK {
		w.WriteHeader(status)
		return
	}
	apps, err := readMicrosoftApps(a.microsoft.appsFile)
	if err != nil {
		a.log.Warn("microsoft_apps", "outcome", "failed", "reason", "invalid_file")
		w.WriteHeader(http.StatusServiceUnavailable)
		return
	}
	app, ok := microsoftAppFor(apps, req.Tenant)
	if !ok || assertion && app.Client != req.Client {
		w.WriteHeader(http.StatusForbidden)
		return
	}
	reply := secrets.MicrosoftAppReply{Client: app.Client}
	if assertion {
		if reply.Assertion, err = app.assertion(time.Now()); err != nil {
			a.log.Warn("microsoft_apps", "outcome", "failed", "reason", "invalid_certificate")
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(reply)
}

// companionAdmitted reports whether person is admitted now with a binding of
// that name.
func (a *Auth) companionAdmitted(ctx context.Context, person string) int {
	br, ok := a.broker.(BrokerReader)
	if !ok || person == "" {
		return http.StatusForbidden
	}
	rows, err := br.ListBound(ctx)
	if err != nil {
		return http.StatusServiceUnavailable
	}
	for _, v := range rows {
		if v.Username != person {
			continue
		}
		a.accessMu.Lock()
		defer a.accessMu.Unlock()
		a.mu.Lock()
		denied := !a.administrationHealthy() || a.deniedLocked(v.ID)
		a.mu.Unlock()
		if denied {
			return http.StatusForbidden
		}
		observed, err := a.broker.Exchange(ctx, BrokerRequest{Operation: "authorize", ID: v.ID})
		identity, ok := brokerIdentity(v.ID, observed)
		if err != nil || !ok || identity.Username != person {
			return http.StatusForbidden
		}
		return http.StatusOK
	}
	return http.StatusForbidden
}
