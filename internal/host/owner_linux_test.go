//go:build linux

package host

import (
	"context"
	"encoding/json"
	"errors"
	"reflect"
	"testing"

	"github.com/open-habitat/open-habitat/internal/provision"
)

func TestOwnerRevocationOrderingAndFailures(t *testing.T) {
	for _, fail := range []string{"", "inspect", "deny", "publish", "stop"} {
		t.Run(fail, func(t *testing.T) {
			var calls []string
			step := func(name string) error {
				calls = append(calls, name)
				if fail == name {
					return errors.New("unavailable")
				}
				return nil
			}
			owner := provision.LinkOwner{Subject: "local:aaaaaaaaaaaaaaaaaaaaaaaaaa", Account: "owner"}
			op := func(name string) func(context.Context, string) (provision.LinkOwner, error) {
				return func(_ context.Context, id string) (provision.LinkOwner, error) {
					if id != owner.Subject {
						t.Fatal(id)
					}
					return owner, step(name)
				}
			}
			exchange := func(_ context.Context, request any, reply any) error {
				r := request.(map[string]any)
				name := "stop"
				if r["operation"] == "access_deny_local_owner" {
					name = "deny"
					if r["subject"] != owner.Subject {
						t.Fatal(r)
					}
				}
				if err := step(name); err != nil {
					return err
				}
				return json.Unmarshal([]byte(`{"ok":true}`), reply)
			}
			_, err := revokeLocalOwner(context.Background(), owner.Subject, op("inspect"), op("publish"), exchange)
			if (err != nil) != (fail != "") {
				t.Fatal(err)
			}
			want := []string{"inspect", "deny", "publish", "stop"}
			if fail != "" {
				for i, s := range want {
					if s == fail {
						want = want[:i+1]
						break
					}
				}
			}
			if !reflect.DeepEqual(calls, want) {
				t.Fatalf("calls %v want %v", calls, want)
			}
		})
	}
}
