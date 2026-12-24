//go:build linux

package host

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"

	"github.com/open-habitat/open-habitat/internal/chromeruntime"
	"golang.org/x/sys/unix"
)

// The person's server browser runs Google Chrome on a TigerVNC
// display. TigerVNC is an Ubuntu package and is declared in the core
// runtime's Ubuntu requirements like every other. Chrome is not: no build of
// Chromium that may be redistributed exists for both architectures (Chrome
// for Testing is Google-branded and carries a CDM nobody may pass on), and a
// pinned archive would go stale within days in a browser people sign in to.
// Google's own apt repository keeps it current through the host's apt, as
// internal/AGENTS.md's package rule says, so apply and upgrade add that
// repository and install the package once.
//
// Chrome is optional: apt runs after entries reopen, and only the browser
// and page reader are affected by its absence. Once Chrome is installed its
// package owns the repository and key and keeps them identical to these.
const (
	ServerBrowserLauncher = chromeruntime.Launcher
	serverBrowserBinary   = chromeruntime.Binary
	serverBrowserPackage  = "google-chrome-stable"

	ServerBrowserInstallCommand = "sudo " + chromeruntime.Product + " host browser install --output=jsonl"
	ServerBrowserVerifyCommand  = chromeruntime.Product + " host browser check --json"
	serverBrowserEffect         = "Without verified Chrome, the server browser and agent page reading are unavailable."
	serverBrowserIndexBudget    = 12 * time.Second
	serverBrowserDownloadBudget = 45 * time.Second
	serverBrowserSolveBudget    = 30 * time.Second
	// The oldest Chrome the server browser was qualified with; Google's
	// repository offers only its current stable release.
	serverBrowserChromeMinimum = "157.0.8103.38-1"
	googleChromeKeyringPath    = "/usr/share/keyrings/google-chrome.gpg"
	googleChromeSourcesPath    = "/etc/apt/sources.list.d/google-chrome.sources"
	googleChromeLegacyList     = "/etc/apt/sources.list.d/google-chrome.list"
)

// googleChromeKeyring is Google's Linux package signing key exactly as
// google-chrome-stable's postinst writes it (158.0.8127.36), so the package
// later rewrites identical bytes. Its signing subkeys run to 2029; Chrome's
// own upgrades refresh the file before then.
//
//go:embed google-chrome.gpg
var googleChromeKeyring string

// googleChromeSources is the deb822 source google-chrome-stable's postinst
// writes for this architecture, byte for byte.
func googleChromeSources(arch string) string {
	return "### THIS FILE IS AUTOMATICALLY CONFIGURED ###\n" +
		"# Changes to this file will not be preserved.\n" +
		"# This file will not be recreated if removed.\n" +
		"X-Repolib-Name: Google Chrome\n" +
		"Types: deb\n" +
		"URIs: https://dl.google.com/linux/chrome-stable/deb/\n" +
		"Suites: stable\n" +
		"Components: main\n" +
		"Architectures: " + arch + "\n" +
		"Signed-By: " + googleChromeKeyringPath + "\n"
}

// serverBrowserPolicyPath is a Chrome managed policy file. Chrome on Linux
// reads policy only from this host-wide directory, never from the profile, so
// it applies to every person's server browser alike.
const serverBrowserPolicyPath = "/etc/opt/chrome/policies/managed/open-habitat.json"

// serverBrowserPolicies turn off what Chrome offers to the person at their own
// desktop. In the server browser an agent drives the page while the person may
// not be watching, and such a bubble or dialog takes the keyboard focus or
// covers the page until someone answers it. They are mandatory rather than
// recommended: a person who switched one back on would block their agents.
// Each name is checked against the installed Chrome by
// scripts/test-chrome-policy.sh, which fails on a policy Chrome no longer knows.
var serverBrowserPolicies = map[string]any{
	// The offer to save an address or a card, and filling them. The two older
	// switches are deprecated (Chrome 156) but are still the ones that turn
	// saving off; AutofillSettings is their successor and also blocks the
	// data types Chrome adds later, each of which comes with its own offer.
	"AutofillAddressEnabled":    false,
	"AutofillCreditCardEnabled": false,
	"AutofillSettings":          []any{map[string]any{"url_pattern": "*", "blocked_types": []any{"all"}}},
	// The offer to save a password and the breach warning that interrupts a
	// sign-in. Passwords saved before still fill.
	"PasswordManagerEnabled":       false,
	"PasswordLeakDetectionEnabled": false,
	// The bubble on a page in another language. Agents read the page as it is.
	"TranslateEnabled": false,
	// Chrome's own setting and prompt to become the default browser.
	"DefaultBrowserSettingEnabled": false,
	// "Sign in to Chrome as …?" after a sign-in to a Google site. Signing in
	// to Chrome is left alone: turning it off would sign out a person who
	// already is, and with that their Google sites. Sync is off already.
	"SigninInterceptionEnabled": false,
	// Promotional tabs, which include the What's New page after an update.
	"PromotionsEnabled": false,
	// Chrome's own satisfaction surveys.
	"FeedbackSurveysEnabled": false,
	// The price tracking offer on product pages.
	"ShoppingListEnabled": false,
	// Permissions nothing on a server can satisfy: notifications are never
	// seen, the location would be the data centre's, and there is no camera,
	// microphone or USB, serial, HID or Bluetooth device. Blocking answers the
	// page at once instead of leaving a prompt open.
	"DefaultNotificationsSetting":     2,
	"DefaultGeolocationSetting":       2,
	"AudioCaptureAllowed":             false,
	"VideoCaptureAllowed":             false,
	"DefaultWebUsbGuardSetting":       2,
	"DefaultSerialGuardSetting":       2,
	"DefaultWebHidGuardSetting":       2,
	"DefaultWebBluetoothGuardSetting": 2,
	// A page reading the clipboard could read what the person pasted while
	// they had control; the browser host refuses the agent the same grant.
	// Pasting with the keyboard and a page writing the clipboard still work.
	"DefaultClipboardSetting": 2,
}

var serverBrowserPolicy = func() policyFile {
	b, err := json.MarshalIndent(serverBrowserPolicies, "", "  ")
	if err != nil {
		panic(err)
	}
	return policyFile{serverBrowserPolicyPath, string(b) + "\n"}
}()

// ServerBrowserPolicyCheck observes the managed policy file without writes.
func ServerBrowserPolicyCheck() Check {
	return observeServerBrowserPolicy("/", 0)
}

func observeServerBrowserPolicy(root string, owner uint32) Check {
	check := Check{"server_browser.chrome_policy", "fail", ""}
	got, err := policyBytes(root, serverBrowserPolicy, owner)
	switch {
	case errors.Is(err, os.ErrNotExist):
		check.Reason = "chrome_policy_missing"
	case errors.Is(err, ErrTrust):
		check.Reason = "chrome_policy_unsafe"
	case err != nil:
		check.Status, check.Reason = "unavailable", "chrome_policy_unavailable"
	case got.Content != serverBrowserPolicy.Content || got.Mode != 0644:
		check.Reason = "chrome_policy_changed"
	case !policyReadableByPeople(root):
		check.Reason = "chrome_policy_unreadable"
	case policyStaged(root, owner):
		// Chrome reads every file in the directory, the stage included.
		check.Reason = "chrome_policy_staged"
	default:
		check.Status, check.Reason = "pass", "chrome_policy_installed"
	}
	return check
}

// policyReadableByPeople reports whether each person's Chrome, running as
// that person, can reach the file and list its directory. Apply never widens
// a directory an administrator created, so a restrictive one is reported
// rather than mistaken for an installed policy Chrome cannot see.
func policyReadableByPeople(root string) bool {
	dir := filepath.Dir(serverBrowserPolicyPath)
	for p := dir; p != "/"; p = filepath.Dir(p) {
		info, err := os.Stat(filepath.Join(root, p))
		need := os.FileMode(0o001)
		if p == dir {
			need = 0o005
		}
		if err != nil || info.Mode().Perm()&need != need {
			return false
		}
	}
	return true
}

// policyStaged reports a stage left by an interrupted write. installPolicy
// finishes one that matches and refuses any other.
func policyStaged(root string, owner uint32) bool {
	_, err := policyBytes(root, policyFile{Path: serverBrowserPolicyPath + ".next"}, owner)
	return !errors.Is(err, os.ErrNotExist)
}

// ServerBrowserOutcome separates the observed condition from the repair
// step that stopped. No native diagnostics or repository configuration escape.
type ServerBrowserOutcome struct {
	Finding
	FontWarnings []Warning `json:"font_warnings,omitempty"`
}

func serverBrowserProblem(condition, reason string) *ServerBrowserOutcome {
	outcome, effect := "verification_failed", serverBrowserEffect
	switch condition {
	case "google_chrome_not_installed":
		outcome = "unavailable"
	case "google_chrome_minimum_satisfied":
		outcome, condition = "configuration_failed", reason
		effect = "Chrome is verified, but its managed configuration could not be applied."
	}
	return &ServerBrowserOutcome{Finding: Finding{Outcome: outcome, Condition: condition, Reason: reason, Effect: effect,
		Scope: "agents using the server browser", FixSuggestion: ServerBrowserInstallCommand, Verification: ServerBrowserVerifyCommand}}
}

// Warning is advisory for the host, never a successful browser check.
func (r ServerBrowserOutcome) Warning() Warning {
	message := r.Condition + ": " + r.Effect
	switch r.Outcome {
	case "unavailable":
		message = "Chrome is not installed. " + r.Effect
	case "verification_failed":
		message = "Chrome could not be verified (" + r.Condition + "). " + r.Effect
	}
	return Warning{"server_browser_" + r.Outcome, message, r.FixSuggestion}
}

func (r *ServerBrowserOutcome) appendWarnings(warnings []Warning) []Warning {
	if r == nil {
		return warnings
	}
	if r.Condition != "" {
		warnings = append(warnings, r.Warning())
	}
	return append(warnings, r.FontWarnings...)
}

var (
	errServerBrowserObservation = errors.New("package_observation_unavailable")
	errServerBrowserSource      = errors.New("google_source_unavailable")
	errServerBrowserCandidate   = errors.New("apt_candidate_cannot_meet_minimum")
	errServerBrowserPolicy      = errors.New("apt_candidate_observation_unavailable")
	errServerBrowserSolve       = errors.New("apt_solution_refused")
	errServerBrowserDownload    = errors.New("apt_download_failed")
	errServerBrowserInstall     = errors.New("apt_install_failed")
)

func serverBrowserAction() Action {
	return Action{"server_browser.chrome", "planned", "try_optional_installation_after_entries_reopen"}
}

// Browser provisioning is only an advisory post-transition step, including on
// a no-change run. Output errors and caller cancellation still propagate.
func browserAfterTransition(ctx context.Context, dryRun bool, outcome string, err error, progress func(string) error, install func(context.Context) *ServerBrowserOutcome) (*ServerBrowserOutcome, error) {
	if err != nil || dryRun || (outcome != "applied" && outcome != "upgraded" && outcome != "no_change") {
		return nil, err
	}
	if progress != nil {
		if err := progress("server_browser"); err != nil {
			return nil, err
		}
	}
	return install(ctx), ctx.Err()
}

type ServerBrowserPlan struct {
	DryRun            bool     `json:"dry_run"`
	Blocked           bool     `json:"blocked"`
	Checks            []Check  `json:"checks"`
	Would             []Action `json:"would"`
	UnknownUntilApply []string `json:"unknown_until_apply"`
}

// PreviewServerBrowserInstall reads only local state. A current signed APT
// candidate and its dependencies cannot be qualified until the actual attempt.
func PreviewServerBrowserInstall(ctx context.Context) ServerBrowserPlan {
	status, reason := observeJournal(operationDir, 0)
	parent, err := openDir(filepath.Dir(operationDir), 0, false)
	if err != nil {
		status, reason = "unavailable", "operation_lock_unavailable"
	} else {
		unix.Close(parent)
	}
	chrome := ServerBrowserCheck(ctx)
	policy := ServerBrowserPolicyCheck()
	p := ServerBrowserPlan{
		DryRun: true, Blocked: status != "pass" || chrome.Status == "unavailable" || policy.Status == "unavailable" ||
			policy.Reason == "chrome_policy_unsafe" || policy.Reason == "chrome_policy_unreadable",
		Checks: []Check{{"operation.fence", status, reason}, chrome, policy},
		Would:  []Action{}, UnknownUntilApply: []string{},
	}
	if !p.Blocked {
		if policy.Status != "pass" {
			p.Would = append(p.Would, Action{"server_browser.chrome_policy", "planned", "converge_managed_chrome_policy"})
		}
		if !chromeUpdatesPolicyMatches("/", 0) {
			p.Would = append(p.Would, chromeUpdatesAction())
		}
		if chrome.Status != "pass" {
			p.Would = append(p.Would, Action{"server_browser.chrome", "planned", "try_install_or_repair"})
			p.UnknownUntilApply = append(p.UnknownUntilApply, "google_source_reachable", "apt_candidate", "apt_solution")
		}
		if missing, err := missingBrowserFonts(ctx, queryRuntimePackages); err != nil || len(missing) > 0 {
			p.Would = append(p.Would, Action{"server_browser.fonts", "planned", "try_install_optional_fonts_after_chrome"})
			p.UnknownUntilApply = append(p.UnknownUntilApply, "font_packages_available")
		}
	}
	return p
}

// InstallServerBrowser is the same root-only package and policy convergence
// used after apply/upgrade. It never fences entry or starts or restarts services.
func InstallServerBrowser(ctx context.Context) *ServerBrowserOutcome {
	if os.Geteuid() != 0 {
		return serverBrowserProblem("package_observation_unavailable", "root_required")
	}
	// Do not queue behind another transition or mutate behind interrupted work.
	lockCtx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	lock, err := OpenOperationLock(lockCtx)
	if err != nil {
		return serverBrowserProblem("browser_state_unverified", "operation_lock_unavailable")
	}
	defer lock.Close()
	if status, _ := observeJournal(operationDir, 0); status != "pass" {
		return serverBrowserProblem("browser_state_unverified", "operation_incomplete")
	}
	return convergeServerBrowser(ctx, "/", 0, runtime.GOARCH, nativeCommandTimeout, queryRuntimePackages)
}

func convergeServerBrowser(ctx context.Context, root string, owner uint32, arch string, run ubuntuCommand, query packageQuery) *ServerBrowserOutcome {
	before := observeServerBrowser(ctx, root, owner, arch, query, run)
	if before.Status == "unavailable" {
		return serverBrowserProblem(before.Reason, errServerBrowserObservation.Error())
	}
	// Publish the policy before Chrome even if its download later fails. A
	// matching file isn't rewritten; no next step runs on unsafe local policy.
	if observeServerBrowserPolicy(root, owner).Status != "pass" {
		if err := installPolicy(root, serverBrowserPolicy, owner); err != nil {
			return serverBrowserProblem(before.Reason, "chrome_policy_unavailable")
		}
		if check := observeServerBrowserPolicy(root, owner); check.Status != "pass" {
			return serverBrowserProblem(before.Reason, check.Reason)
		}
	}
	if err := ensureChromeUpdatesPolicy(root, owner); err != nil {
		return serverBrowserProblem(before.Reason, "chrome_unattended_upgrades_drop_in_unavailable")
	}
	installed, err := installObservedServerBrowser(ctx, root, owner, arch, run, query, before)
	if err != nil {
		if before.Reason == "google_chrome_not_installed" && errors.Is(err, errServerBrowserInstall) {
			// dpkg may have unpacked Chrome before reporting failure.
			after := observeServerBrowser(ctx, root, owner, arch, query, run)
			if after.Status != "pass" {
				before = after
			} else {
				before.Reason = "google_chrome_install_incomplete"
			}
		}
		return serverBrowserProblem(before.Reason, err.Error())
	}
	result := &ServerBrowserOutcome{Finding: Finding{Outcome: "present"}}
	if installed {
		result.Outcome = "installed"
	}
	result.FontWarnings = installBrowserFonts(ctx, run, query)
	return result
}

// ServerBrowserCheck observes installed Chrome without writes or network. It
// is also callable by a person for a preflight before running the browser.
func ServerBrowserCheck(ctx context.Context) Check {
	return observeServerBrowser(ctx, "/", 0, runtime.GOARCH, queryRuntimePackages, nativeCommandTimeout)
}

// A stray executable or a partially configured package must not masquerade as
// an installed browser. The full check asks dpkg to compare its package files
// against the installed package's metadata, without executing any of them.
func observeServerBrowser(ctx context.Context, root string, owner uint32, arch string, query packageQuery, verify ubuntuCommand) Check {
	check := Check{"server_browser.chrome", "unavailable", "package_observation_unavailable"}
	output, err := query(ctx)
	if err != nil {
		return check
	}
	packages, err := parseRuntimePackages(output)
	if err != nil {
		return check
	}
	check.Status = "fail"
	version, recorded := packages[serverBrowserPackage+":"+arch]
	switch {
	case version == "":
		_, stray := os.Lstat(filepath.Join(root, ServerBrowserLauncher))
		_, strayBinary := os.Lstat(filepath.Join(root, serverBrowserBinary))
		if recorded || !errors.Is(stray, os.ErrNotExist) || !errors.Is(strayBinary, os.ErrNotExist) {
			check.Reason = "google_chrome_not_configured"
		} else {
			check.Reason = "google_chrome_not_installed"
		}
	case !packageVersionRE.MatchString(version) || compareDebVersions(version, serverBrowserChromeMinimum) < 0:
		check.Reason = "google_chrome_below_minimum"
	case !trustedChromeExecutable(root, ServerBrowserLauncher, owner) || !trustedChromeExecutable(root, serverBrowserBinary, owner):
		check.Reason = "google_chrome_executable_unverified"
	default:
		name := serverBrowserPackage + ":" + arch
		manifest, manifestErr := verify(ctx, 5*time.Second, "/usr/bin/dpkg-query", "--control-show", name, "md5sums")
		out, err := verify(ctx, 20*time.Second, "/usr/bin/dpkg", "--verify", name)
		if manifestErr != nil || !chromeManifestHasExecutables(string(manifest)) || err != nil || !chromeFilesMatch(string(out)) {
			check.Reason = "google_chrome_integrity_unverified"
			return check
		}
		check.Status, check.Reason = "pass", "google_chrome_minimum_satisfied"
	}
	return check
}

func chromeManifestHasExecutables(manifest string) bool {
	var launcher, binary bool
	for _, line := range strings.Split(manifest, "\n") {
		fields := strings.Fields(line)
		if len(fields) != 2 || len(fields[0]) != 32 {
			continue
		}
		switch "/" + fields[1] {
		case ServerBrowserLauncher:
			launcher = true
		case serverBrowserBinary:
			binary = true
		}
	}
	return launcher && binary
}

func chromeFilesMatch(verification string) bool {
	for _, line := range strings.Split(strings.TrimSpace(verification), "\n") {
		if line == "" {
			continue
		}
		fields := strings.Fields(line)
		// Minimal Ubuntu images exclude manuals and docs from unpacking.
		// Missing executable, library or resource files are never excused.
		if len(fields) != 2 || fields[0] != "missing" ||
			(!strings.HasPrefix(fields[1], "/usr/share/man/") && !strings.HasPrefix(fields[1], "/usr/share/doc/")) {
			return false
		}
	}
	return true
}

func trustedChromeExecutable(root, path string, owner uint32) bool {
	var st unix.Stat_t
	if unix.Lstat(filepath.Join(root, path), &st) != nil || st.Uid != owner || st.Mode&unix.S_IFMT != unix.S_IFREG || st.Mode&0001 == 0 || st.Mode&0022 != 0 {
		return false
	}
	fd, err := openDir(filepath.Join(root, filepath.Dir(path)), owner, false)
	if err != nil {
		return false
	}
	unix.Close(fd)
	return true
}

// installServerBrowser reports whether it installed or repaired Chrome. A
// qualifying installed version is left to host apt updates; an administrator's
// own Google source (the legacy list file) is used as it is.
//
// What it wrote is withdrawn again when anything before the installation
// fails: a source the host cannot reach would make every later apt update
// warn or fail, and one that conflicts with an administrator's entry for the
// same repository would stop apt reading its sources at all. After a failed
// installation they stay, because dpkg may already have unpacked Chrome,
// whose package then owns them.
func installObservedServerBrowser(ctx context.Context, root string, owner uint32, arch string, run ubuntuCommand, query packageQuery, check Check) (bool, error) {
	if arch != "amd64" && arch != "arm64" {
		return false, errServerBrowserSource
	}
	if check.Status == "pass" {
		return false, nil
	}
	if check.Status == "unavailable" {
		return false, errServerBrowserObservation
	}
	var wrote []string
	fail := func(err error) (bool, error) {
		for _, p := range wrote {
			_ = os.Remove(filepath.Join(root, p))
		}
		return false, err
	}
	source := googleChromeSourcesPath
	if _, err := os.Lstat(filepath.Join(root, googleChromeLegacyList)); err == nil {
		source = googleChromeLegacyList
	} else {
		for _, p := range []policyFile{{googleChromeKeyringPath, googleChromeKeyring}, {googleChromeSourcesPath, googleChromeSources(arch)}} {
			if _, err := os.Lstat(filepath.Join(root, p.Path)); err == nil {
				continue
			}
			if installPolicy(root, p, owner) != nil {
				return fail(errServerBrowserSource)
			}
			wrote = append(wrote, p.Path)
		}
	}
	// Refresh only Google's index: the host's own sources and their lists are
	// left exactly as the administrator's apt keeps them. apt reports a
	// failed fetch as success unless told otherwise. HTTPS to Google needs
	// ca-certificates, a core Ubuntu requirement.
	if _, err := run(ctx, serverBrowserIndexBudget, "/usr/bin/apt-get", append([]string{"-q", "--error-on=any", "update",
		"-o", "Dir::Etc::SourceList=" + source, "-o", "Dir::Etc::SourceParts=-",
		"-o", "APT::Get::List-Cleanup=false"}, browserAPTNetworkOptions...)...); err != nil {
		return fail(errServerBrowserSource)
	}
	name := serverBrowserPackage + ":" + arch
	output, err := run(ctx, serverBrowserSolveBudget, "/usr/bin/apt-cache", "policy", name)
	if err != nil {
		return fail(errServerBrowserPolicy)
	}
	candidate, exact := ubuntuCandidate(output, RuntimePackage{Name: serverBrowserPackage, Architecture: arch})
	if !exact || compareDebVersions(candidate, serverBrowserChromeMinimum) < 0 || !googleChromeCandidate(string(output), candidate, arch) {
		return fail(errServerBrowserCandidate)
	}
	args := append(aptInstallArgs([]string{name + "=" + candidate}), "-o", "DPkg::Lock::Timeout=3")
	if check.Reason == "google_chrome_executable_unverified" || check.Reason == "google_chrome_integrity_unverified" {
		args = append([]string{"--reinstall"}, args...)
	}
	if _, err := run(ctx, serverBrowserSolveBudget, "/usr/bin/apt-get", append([]string{"--simulate"}, args...)...); err != nil {
		return fail(errServerBrowserSolve)
	}
	// Bound all package-server waiting without timing out dpkg mid-write.
	// The install phase may configure dependencies but cannot fetch packages.
	if _, err := run(ctx, serverBrowserDownloadBudget, "/usr/bin/apt-get", browserAPTDownloadArgs(args)...); err != nil || ctx.Err() != nil {
		return fail(errServerBrowserDownload)
	}
	if _, err := run(ctx, 30*time.Minute, "/usr/bin/apt-get", append([]string{"--no-download"}, args...)...); err != nil {
		return false, errServerBrowserInstall
	}
	if check := observeServerBrowser(ctx, root, owner, arch, query, run); check.Status != "pass" {
		if check.Status == "unavailable" {
			return false, errServerBrowserObservation
		}
		return false, errServerBrowserInstall
	}
	return true, nil
}

// APT can prefer a third-party index even after a successful Google refresh,
// including another source of the very same version. Accept only Google
// entries for the selected version (other versions and dpkg status are fine).
func googleChromeCandidate(policy, version, arch string) bool {
	_, table, ok := strings.Cut(policy, "\n  Version table:\n")
	if !ok {
		return false
	}
	var selected, found bool
	for _, line := range strings.Split(table, "\n") {
		fields := strings.Fields(strings.TrimPrefix(strings.TrimSpace(line), "*** "))
		if len(fields) == 0 {
			continue
		}
		if len(fields) == 2 {
			if _, err := strconv.Atoi(fields[1]); err == nil && packageVersionRE.MatchString(fields[0]) {
				selected = fields[0] == version
				continue
			}
		}
		if !selected {
			continue
		}
		if _, err := strconv.Atoi(fields[0]); err != nil {
			return false
		}
		if len(fields) == 2 && fields[1] == "/var/lib/dpkg/status" {
			continue
		}
		// Flat repositories omit the architecture column; they must not be
		// silently ignored as another possible source of this exact version.
		if len(fields) != 5 {
			return false
		}
		source := strings.TrimSuffix(fields[1], "/")
		source = strings.TrimPrefix(strings.TrimPrefix(source, "https://"), "http://")
		if (source != "dl.google.com/linux/chrome-stable/deb" && source != "dl.google.com/linux/chrome/deb") ||
			fields[2] != "stable/main" || fields[3] != arch || fields[4] != "Packages" {
			return false
		}
		found = true
	}
	return found
}
