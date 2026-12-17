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
	"time"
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
// Chrome is required, but apt runs after entries reopen so a Google outage
// cannot extend the maintenance downtime. Failure fails the command, not the
// already completed generation transition; the next apply retries. Once Chrome
// is installed its package owns the repository and key and keeps them identical
// to what is written here.
const (
	serverBrowserChrome  = "/opt/google/chrome/google-chrome"
	serverBrowserPackage = "google-chrome-stable"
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

// ServerBrowserOutcome says what apply or upgrade did about the server
// browser's Chrome. Reason codes name the step that stopped; no apt output
// is carried.
type ServerBrowserOutcome struct {
	Outcome string `json:"outcome"`
	Reason  string `json:"reason,omitempty"`
}

// ErrServerBrowser means the generation transition completed but the required
// Chrome postcondition did not. Entries are open; retry with a fresh apply plan.
var ErrServerBrowser = errors.New("server_browser_required")

var (
	errServerBrowserObservation = errors.New("package_observation_unavailable")
	errServerBrowserSource      = errors.New("google_source_unavailable")
	errServerBrowserCandidate   = errors.New("apt_candidate_cannot_meet_minimum")
	errServerBrowserSolve       = errors.New("apt_solution_refused")
	errServerBrowserInstall     = errors.New("apt_install_failed")
)

func serverBrowserAction() Action {
	return Action{"server_browser.chrome", "planned", "ensure_required_minimum_after_entries_reopen"}
}

func requireServerBrowser(ctx context.Context, progress func(string) error) (*ServerBrowserOutcome, error) {
	failed := func(reason string, err error) (*ServerBrowserOutcome, error) {
		return &ServerBrowserOutcome{Outcome: "failed", Reason: reason}, errors.Join(ErrServerBrowser, err)
	}
	if progress != nil {
		if err := progress("server_browser"); err != nil {
			return failed("progress_unavailable", err)
		}
	}
	// The generation executor has released its lock. Serialize this apt step
	// too, and do not mutate packages behind another interrupted operation.
	lock, err := OpenOperationLock(ctx)
	if err != nil {
		return failed("operation_lock_unavailable", err)
	}
	defer lock.Close()
	if status, _ := observeJournal(operationDir, 0); status != "pass" {
		return failed("operation_incomplete", ErrRecovery)
	}
	// Before Chrome, and checked on every run: a local write that needs no
	// network, so even a host whose Google access fails gets the policy, and
	// a changed or removed file is put back by the next apply. A matching
	// file is not rewritten, so a run that changes nothing writes nothing.
	if observeServerBrowserPolicy("/", 0).Status != "pass" {
		if err := installPolicy("/", serverBrowserPolicy, 0); err != nil {
			return failed("chrome_policy_unavailable", err)
		}
		if check := observeServerBrowserPolicy("/", 0); check.Status != "pass" {
			return failed(check.Reason, ErrTrust)
		}
	}
	if err := ensureChromeUpdatesPolicy("/", 0); err != nil {
		return failed("chrome_unattended_upgrades_drop_in_unavailable", err)
	}
	installed, err := installServerBrowser(ctx, "/", 0, runtime.GOARCH, nativeCommandTimeout, queryRuntimePackages)
	if err != nil {
		return failed(err.Error(), errors.Join(err, ctx.Err()))
	}
	if installed {
		return &ServerBrowserOutcome{Outcome: "installed"}, nil
	}
	return &ServerBrowserOutcome{Outcome: "present"}, nil
}

// ServerBrowserCheck observes the required host Chrome without writes or network.
func ServerBrowserCheck(ctx context.Context) Check {
	return observeServerBrowser(ctx, "/", runtime.GOARCH, queryRuntimePackages)
}

// observeServerBrowser is read-only and networkless. A stray executable or a
// partially configured package must not masquerade as an installed browser.
func observeServerBrowser(ctx context.Context, root, arch string, query packageQuery) Check {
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
	version := packages[serverBrowserPackage+":"+arch]
	if version == "" {
		check.Reason = "google_chrome_not_installed"
	} else if !packageVersionRE.MatchString(version) || compareDebVersions(version, serverBrowserChromeMinimum) < 0 {
		check.Reason = "google_chrome_below_minimum"
	} else if info, err := os.Stat(filepath.Join(root, serverBrowserChrome)); err != nil || !info.Mode().IsRegular() || info.Mode()&0111 == 0 {
		check.Reason = "google_chrome_executable_missing"
	} else {
		check.Status, check.Reason = "pass", "google_chrome_minimum_satisfied"
	}
	return check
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
func installServerBrowser(ctx context.Context, root string, owner uint32, arch string, run ubuntuCommand, query packageQuery) (bool, error) {
	if arch != "amd64" && arch != "arm64" {
		return false, errServerBrowserSource
	}
	check := observeServerBrowser(ctx, root, arch, query)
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
	if _, err := run(ctx, 5*time.Minute, "/usr/bin/apt-get", "-q", "--error-on=any", "update",
		"-o", "Dir::Etc::SourceList="+source, "-o", "Dir::Etc::SourceParts=-",
		"-o", "APT::Get::List-Cleanup=false", "-o", "DPkg::Lock::Timeout=300"); err != nil {
		return fail(errServerBrowserSource)
	}
	output, err := run(ctx, time.Minute, "/usr/bin/apt-cache", "policy", serverBrowserPackage)
	candidate, exact := ubuntuCandidate(output, RuntimePackage{Name: serverBrowserPackage, Architecture: arch})
	if err != nil || !exact || compareDebVersions(candidate, serverBrowserChromeMinimum) < 0 {
		return fail(errServerBrowserCandidate)
	}
	args := aptInstallArgs([]string{serverBrowserPackage})
	if check.Reason == "google_chrome_executable_missing" {
		args = append([]string{"--reinstall"}, args...)
	}
	if _, err := run(ctx, 5*time.Minute, "/usr/bin/apt-get", append([]string{"--simulate"}, args...)...); err != nil {
		return fail(errServerBrowserSolve)
	}
	if _, err := run(ctx, 30*time.Minute, "/usr/bin/apt-get", args...); err != nil {
		return false, errServerBrowserInstall
	}
	if check := observeServerBrowser(ctx, root, arch, query); check.Status != "pass" {
		if check.Status == "unavailable" {
			return false, errServerBrowserObservation
		}
		return false, errServerBrowserInstall
	}
	return true, nil
}
