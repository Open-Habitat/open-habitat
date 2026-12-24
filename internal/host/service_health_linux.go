//go:build linux

package host

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"net"
	"net/http"
	"slices"
	"strings"
	"syscall"
	"time"

	"github.com/open-habitat/open-habitat/internal/ironproxy"
	"github.com/open-habitat/open-habitat/internal/provision"
)

type serviceNeed struct {
	unit, effect string
	cold         bool // Inactive is normal for an activation target or non-retained oneshot.
}

var serviceNeeds = []serviceNeed{
	{"open-habitat-iron.service", "People may be unable to send messages to agents or use model keys and web search.", false},
	{"open-habitat-gateway.service", "People cannot sign in or reach conversations and published views through the site.", false},
	{"open-habitat-broker.service", "People may be unable to sign in or have their accounts and access set up.", false},
	{"open-habitat-broker.socket", "The gateway cannot reach the account broker for sign-in and account setup.", false},
	{"open-habitat-revoke.socket", "A withdrawal may not promptly close the affected person's open browser sessions.", false},
	{"open-habitat-proc.service", "Process privacy is not confirmed; activation of account services may fail.", false},
	{"open-habitat-storage.service", "Home storage or quota verification may prevent sign-in and account service activation.", true},
}

var accountServiceNeeds = []serviceNeed{
	{"open-habitat-binding@.service", "The account's listeners may not be able to start.", true},
	{"open-habitat-daemon@.socket", "The account's browser cannot open workspaces or reach its agents.", false},
	{"open-habitat-daemon@.service", "The account's browser cannot open workspaces or reach its agents.", true},
	{"open-habitat-agent@.socket", "The account's agents cannot use their own-user conversation controls.", false},
	{"open-habitat-guest@.socket", "Other people may be unable to open the account's shared conversations.", false},
	{"open-habitat-secrets@.socket", "The account's agents may be unable to use protected integrations.", false},
	{"open-habitat-secrets@.service", "The account's agents may be unable to use protected integrations.", true},
}

func installedServiceFindings(ctx context.Context, sitePath string, gateway Gateway) []Finding {
	_, exists, err := installedImmutable()
	if err != nil || !exists {
		// Fresh host checks are also used before the product has been installed.
		return nil
	}
	installation, _ := provision.InspectInstallation(ctx) // Separate checks report unavailable broker state.
	findings := observeServiceHealth(ctx, installation, func(ctx context.Context, args ...string) ([]byte, error) {
		return nativeCommandTimeout(ctx, 5*time.Second, "/usr/bin/systemctl", args...)
	}, map[string]func(context.Context) bool{
		"open-habitat-iron.service":    func(ctx context.Context) bool { return ironproxy.Answering(ctx, ironStateDir) },
		"open-habitat-gateway.service": func(ctx context.Context) bool { return gatewayAnswering(ctx, gateway) },
	})
	for i := range findings {
		findings[i].Verification = doctorCommandFor(sitePath)
	}
	return findings
}

// Use the local listener, with the site's HTTPS name and trust roots. Do not
// follow redirects or traverse public DNS, a CDN, or an ambient HTTP proxy.
func gatewayAnswering(ctx context.Context, g Gateway) bool {
	host, port, err := net.SplitHostPort(g.Listen)
	if err != nil {
		return false
	}
	switch host {
	case "0.0.0.0", "":
		host = "127.0.0.1"
	case "::":
		host = "::1"
	}
	roots, _ := x509.SystemCertPool()
	if roots == nil {
		roots = x509.NewCertPool()
	}
	for _, file := range []string{g.OriginCAFile, g.TLSCertFile} {
		if file == "" {
			continue
		}
		if pem, err := trustedBytes(file, MaxSiteBytes); err == nil {
			roots.AppendCertsFromPEM(pem)
		}
	}
	// Listen can contain a hostname. Check the actual dial address, after
	// resolution, so a changed DNS answer cannot turn this into a remote probe.
	dialer := net.Dialer{Control: func(_, addr string, _ syscall.RawConn) error {
		if localHealthAddress(addr) {
			return nil
		}
		return errors.New("gateway health address is not local")
	}}
	tr := &http.Transport{
		DisableKeepAlives: true,
		TLSClientConfig:   &tls.Config{RootCAs: roots},
		DialContext: func(ctx context.Context, network, _ string) (net.Conn, error) {
			return dialer.DialContext(ctx, network, net.JoinHostPort(host, port))
		},
	}
	ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, g.Origin+"/healthz", nil)
	if err != nil {
		return false
	}
	resp, err := tr.RoundTrip(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return resp.StatusCode == http.StatusOK
}

func localHealthAddress(addr string) bool {
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return false
	}
	host, _, _ = strings.Cut(host, "%")
	ip := net.ParseIP(host)
	if ip.IsLoopback() {
		return true
	}
	if ip == nil || ip.IsUnspecified() {
		return false
	}
	addrs, err := net.InterfaceAddrs()
	if err != nil {
		return false
	}
	return slices.ContainsFunc(addrs, func(a net.Addr) bool {
		localIP, _, err := net.ParseCIDR(a.String())
		return err == nil && localIP.Equal(ip)
	})
}

func observeServiceHealth(ctx context.Context, installation provision.InstallationState, run func(context.Context, ...string) ([]byte, error), probes map[string]func(context.Context) bool) []Finding {
	needs := slices.Clone(serviceNeeds)
	accounts := []string{}
	seen := map[string]bool{}
	for subject, account := range installation.BoundAccounts {
		if !seen[account] && provision.ValidAccountName(account) && installation.Admits(subject) && !slices.Contains(installation.Removing, subject) {
			accounts = append(accounts, account)
			seen[account] = true
		}
	}
	slices.Sort(accounts)
	for _, account := range accounts {
		for _, n := range accountServiceNeeds {
			n.unit = strings.Replace(n.unit, "@.", "@"+account+".", 1)
			needs = append(needs, n)
		}
	}
	var findings []Finding
	// Do not connect to a systemd-owned socket: that would activate a cold
	// service. The manager's listening state is the passive observation.
	for batch := range slices.Chunk(needs, 128) {
		args := []string{"show", "--all", "--property=Id,LoadState,ActiveState,SubState", "--"}
		for _, n := range batch {
			args = append(args, n.unit)
		}
		raw, err := run(ctx, args...)
		states := serviceStates(raw)
		for _, n := range batch {
			found := serviceFinding(ctx, n, states[n.unit], err, probes[n.unit])
			if found.Outcome != "" {
				findings = append(findings, found)
			}
		}
	}
	return findings
}

func serviceStates(raw []byte) map[string]map[string]string {
	states := map[string]map[string]string{}
	for _, block := range strings.Split(strings.TrimSpace(string(raw)), "\n\n") {
		fields := map[string]string{}
		for _, row := range strings.Split(block, "\n") {
			if k, v, ok := strings.Cut(row, "="); ok {
				fields[k] = v
			}
		}
		if id := fields["Id"]; id != "" {
			states[id] = fields
		}
	}
	return states
}

func serviceFinding(ctx context.Context, n serviceNeed, state map[string]string, err error, probe func(context.Context) bool) Finding {
	show := "/usr/bin/systemctl show --property=LoadState,ActiveState,SubState -- " + shellWord(n.unit)
	f := Finding{Outcome: "blocked", Scope: n.unit, Effect: n.effect}
	switch {
	case err != nil || state["ActiveState"] == "" || state["SubState"] == "" || state["LoadState"] != "loaded":
		f.Condition, f.FixSuggestion = "unit_state_unverified", show
	case state["ActiveState"] == "active" && (!strings.HasSuffix(n.unit, ".socket") || state["SubState"] == "listening" || state["SubState"] == "running"):
		if probe == nil || probe(ctx) {
			return Finding{}
		}
		f.Condition = "service_not_answering"
		f.FixSuggestion = "/usr/bin/systemctl restart " + shellWord(n.unit)
	case n.cold && state["ActiveState"] == "inactive":
		return Finding{}
	default:
		f.Condition = "unit_not_running"
		f.FixSuggestion = "/usr/bin/systemctl start " + shellWord(n.unit)
		if state["ActiveState"] == "active" {
			f.FixSuggestion = "/usr/bin/systemctl restart " + shellWord(n.unit)
		}
	}
	if f.Condition != "unit_state_unverified" {
		f.Effect += " Start or restart only after checking for maintenance in progress and clearing any unit policy blockers."
	}
	return f
}

func (r *Inspection) addServiceFinding(f Finding) {
	r.Ready = false
	r.ServiceFindings = append(r.ServiceFindings, f)
	r.Checks = append(r.Checks, Check{"services." + f.Scope, "fail", f.Condition})
}
