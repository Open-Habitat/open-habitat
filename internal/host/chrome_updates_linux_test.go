//go:build linux

package host

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestChromeUpdatesPolicy(t *testing.T) {
	root, owner := operationFixture(t)
	file := filepath.Join(root, chromeUpdatesPolicy.Path)
	if err := os.MkdirAll(filepath.Dir(file), 0755); err != nil {
		t.Fatal(err)
	}
	neighbor := filepath.Join(filepath.Dir(file), "99operator-local")
	if err := os.WriteFile(neighbor, []byte("operator setting\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := ensureChromeUpdatesPolicy(root, owner); err != nil {
		t.Fatal(err)
	}
	if !policiesMatch(root, []policyFile{chromeUpdatesPolicy}, owner) {
		t.Fatal("missing drop-in")
	}
	before, err := os.Stat(file)
	if err != nil {
		t.Fatal(err)
	}
	if err := ensureChromeUpdatesPolicy(root, owner); err != nil {
		t.Fatal(err)
	}
	if after, err := os.Stat(file); err != nil || !os.SameFile(before, after) {
		t.Fatal("matching drop-in was replaced")
	}
	if err := os.Remove(file); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(neighbor, file); err != nil {
		t.Fatal(err)
	}
	if err := ensureChromeUpdatesPolicy(root, owner); err == nil {
		t.Fatal("accepted symlink in place of managed drop-in")
	}
	if got, err := os.ReadFile(neighbor); err != nil || string(got) != "operator setting\n" {
		t.Fatalf("operator file changed: %q, %v", got, err)
	}
}

const enabledChromeUpdatesAPT = "APT::Periodic::Unattended-Upgrade=1\nAPT::Periodic::Update-Package-Lists=always\n"

func TestChromeUpdatesConfig(t *testing.T) {
	for _, tc := range []struct {
		name, config     string
		enabled, allowed bool
	}{
		{"habitat drop-in", enabledChromeUpdatesAPT + aptOrigins + "::=origin=Google LLC,site=dl.google.com,suite=stable\n", true, true},
		{"ubuntu defaults", enabledChromeUpdatesAPT + aptLegacyOrigins + "::=${distro_id}:${distro_codename}-security\n", true, false},
		{"legacy", enabledChromeUpdatesAPT + aptLegacyOrigins + "::=Google LLC:stable\n", true, true},
		{"glob and short keys", enabledChromeUpdatesAPT + aptOrigins + "::=o=Google*,l=Googl[!x],n=stable,c=main\n", true, true},
		{"different site", enabledChromeUpdatesAPT + aptOrigins + "::=o=Google LLC,site=example.invalid\n", true, false},
		{"list scalar", enabledChromeUpdatesAPT + aptOrigins + "=origin=Google LLC\n", true, false},
		{"periodic disabled", enabledChromeUpdatesAPT + "APT::Periodic::Enable=0\n" + aptOrigins + "::=origin=Google LLC\n", false, true},
		{"suffixed intervals", "APT::Periodic::Update-Package-Lists=1d\nAPT::Periodic::Unattended-Upgrade=24h\n", true, false},
		{"missing cadence", "APT::Periodic::Update-Package-Lists=1\n", false, false},
		{"disabled refresh", enabledChromeUpdatesAPT + "APT::Periodic::Update-Package-Lists=0\n", false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			enabled, allowed := chromeUpdatesConfig(tc.config)
			if enabled != tc.enabled || allowed != tc.allowed {
				t.Fatalf("enabled=%v allowed=%v, want %v %v", enabled, allowed, tc.enabled, tc.allowed)
			}
		})
	}
}

func TestCheckChromeUpdates(t *testing.T) {
	for _, tc := range []struct {
		name, apt, refreshTimer, upgradeTimer, status, reason string
		installed, upgradeServiceMasked                       bool
	}{
		{"absent", "", "", "", "fail", "unattended_upgrades_not_installed", false, false},
		{"apt disabled", "", "", "", "fail", "unattended_upgrades_not_enabled", true, false},
		{"timer stopped", enabledChromeUpdatesAPT, "active", "inactive", "fail", "unattended_upgrades_not_enabled", true, false},
		{"upgrade service masked", enabledChromeUpdatesAPT, "active", "active", "fail", "unattended_upgrades_not_enabled", true, true},
		{"systemd unavailable", enabledChromeUpdatesAPT, "active", "", "unavailable", "unattended_upgrades_observation_unavailable", true, false},
		{"not covered", enabledChromeUpdatesAPT, "active", "active", "fail", "chrome_origin_not_allowed", true, false},
		{"covered", enabledChromeUpdatesAPT + aptOrigins + "::=o=Google LLC,site=dl.google.com\n", "active", "active", "pass", "chrome_origin_covered", true, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got := checkChromeUpdates(context.Background(), func(context.Context) ([]byte, error) {
				rows := "apt\tamd64\t2.8.3\tinstall ok installed\n"
				if tc.installed {
					rows += "unattended-upgrades\tall\t2.9\tinstall ok installed\n"
				}
				return []byte(rows), nil
			}, func(_ context.Context, _ time.Duration, exe string, args ...string) ([]byte, error) {
				switch exe {
				case "/usr/bin/apt-config":
					return []byte(tc.apt), nil
				case "/usr/bin/systemctl":
					var state string
					switch args[len(args)-1] {
					case "apt-daily.timer":
						state = tc.refreshTimer
					case "apt-daily-upgrade.timer":
						state = tc.upgradeTimer
					case "apt-daily.service":
						state = "loaded"
					case "apt-daily-upgrade.service":
						state = "loaded"
						if tc.upgradeServiceMasked {
							state = "masked"
						}
					default:
						t.Fatalf("unexpected systemd unit: %v", args)
					}
					if state != "" {
						return []byte(state + "\n"), nil
					}
				default:
					t.Fatalf("unexpected program %q", exe)
				}
				return nil, errors.New("test command unavailable")
			})
			if got != (Check{chromeUpdatesCode, tc.status, tc.reason}) {
				t.Fatalf("check=%+v", got)
			}
		})
	}
}
