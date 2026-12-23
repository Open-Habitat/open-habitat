package subject

import (
	"bytes"
	"encoding/json"
	"os"
	"regexp"
	"strings"
	"testing"
)

const localID = "local:abcdefghijklmnopqrstuvwxyz"

func TestForms(t *testing.T) {
	for _, c := range []struct {
		in        string
		provider  string // of the bare form; empty when not a bare subject
		qualified string // bare form of in as a qualified subject; empty when not one
	}{
		// GitHub: the canonical decimal of a nonzero uint64.
		{"1", "github", ""},
		{"1000002", "github", ""},
		{"18446744073709551615", "github", ""},
		{"0", "", ""},
		{"01", "", ""},
		{"+1", "", ""},
		{"-1", "", ""},
		{"1 ", "", ""},
		{" 1", "", ""},
		{"1\n", "", ""},
		{"0x10", "", ""},
		{"1e3", "", ""},
		{"١", "", ""},
		{"18446744073709551616", "", ""},
		{"123456789012345678901", "", ""},
		{"", "", ""},
		{"github:1", "", "1"},
		{"github:18446744073709551615", "", "18446744073709551615"},
		{"github:0", "", ""},
		{"github:01", "", ""},
		{"github:", "", ""},
		{"github:18446744073709551616", "", ""},
		{"github:local:abcdefghijklmnopqrstuvwxyz", "", ""},
		{"github:github:1", "", ""},
		{"GitHub:1", "", ""},
		{"github:1 ", "", ""},
		// Local: exactly 26 characters of lowercase base32.
		{localID, "local", localID},
		{"local:22222222222222222222222222", "local", "local:22222222222222222222222222"},
		{"local:77777777777777777777777777", "local", "local:77777777777777777777777777"},
		{"local:abcdefghijklmnopqrstuvwxy", "", ""},
		{"local:abcdefghijklmnopqrstuvwxyza", "", ""},
		{"local:Abcdefghijklmnopqrstuvwxyz", "", ""},
		{"local:abcdefghijklmnopqrstuvwxy1", "", ""},
		{"local:abcdefghijklmnopqrstuvwxy0", "", ""},
		{"local:abcdefghijklmnopqrstuvwxy8", "", ""},
		{"local:abcdefghijklmnopqrstuvwxy=", "", ""},
		{"local:abcdefghijklmnopqrstuvwx:z", "", ""},
		{"local:abcdefghijklmnopqrstuvwx/z", "", ""},
		{"local:abcdefghijklmnopqrstuvwxy\n", "", ""},
		{"local:abcdefghijklmnopqrstuvwxy\x00", "", ""},
		{"local:abcdefghijklmnopqrstuvwxyé", "", ""},
		{"local:", "", ""},
		{"local", "", ""},
		{"Local:abcdefghijklmnopqrstuvwxyz", "", ""},
		{" local:abcdefghijklmnopqrstuvwxyz", "", ""},
		{"local:1", "", ""},
		{"abcdefghijklmnopqrstuvwxyz", "", ""},
		{"local:local:abcdefghijklmnopqrst", "", ""},
		// The third form is decided but not built: nothing accepts it yet.
		{"oidc:abcdefghijklmnopqrstuvwxyz", "", ""},
		{"oidc:1", "", ""},
		{"root", "", ""},
	} {
		if got := Provider(c.in); got != c.provider {
			t.Errorf("Provider(%q) = %q, want %q", c.in, got, c.provider)
		}
		if Valid(c.in) != (c.provider != "") || GitHub(c.in) != (c.provider == "github") || Local(c.in) != (c.provider == "local") {
			t.Errorf("%q: Valid %v, GitHub %v, Local %v disagree with provider %q", c.in, Valid(c.in), GitHub(c.in), Local(c.in), c.provider)
		}
		bare, ok := Bare(c.in)
		if bare != c.qualified || ok != (c.qualified != "") || ValidQualified(c.in) != ok {
			t.Errorf("Bare(%q) = %q, %v, want %q", c.in, bare, ok, c.qualified)
		}
		if c.provider != "" {
			q := Qualified(c.in)
			if back, ok := Bare(q); !ok || back != c.in {
				t.Errorf("Qualified(%q) = %q does not read back", c.in, q)
			}
			if len(c.in) > MaxLen || len(q) > MaxLen {
				t.Errorf("%q exceeds MaxLen", c.in)
			}
		} else if Qualified(c.in) != "" {
			t.Errorf("Qualified(%q) is not empty", c.in)
		}
	}
}

// A subject's two forms never collide: no string is a bare subject of one
// person and the qualified subject of another.
func TestFormsDoNotCollide(t *testing.T) {
	if Qualified("1") != "github:1" || Qualified(localID) != localID {
		t.Fatal("qualified forms changed")
	}
	if GitHub(localID) || Local("1") || strings.HasPrefix(Qualified("1"), "local:") {
		t.Fatal("providers overlap")
	}
}

// The browser contract admits every form this package issues. A reply whose
// schema knew only some of them made a whole settings page unreadable.
func TestContractAdmitsEveryForm(t *testing.T) {
	body, err := os.ReadFile("../../contracts/v1/common.schema.json")
	if err != nil {
		t.Fatal(err)
	}
	var common struct {
		Defs map[string]struct{ Pattern string } `json:"$defs"`
	}
	if err := json.Unmarshal(body, &common); err != nil {
		t.Fatal(err)
	}
	bare := regexp.MustCompile(common.Defs["subject"].Pattern)
	qualified := regexp.MustCompile(common.Defs["qualifiedSubject"].Pattern)
	for _, s := range []string{"1", "18446744073709551615", NewLocal(make([]byte, LocalHandleLen)), NewOIDC("https://id.example.test", "person")} {
		if !Valid(s) || !bare.MatchString(s) || !qualified.MatchString(Qualified(s)) {
			t.Errorf("the contract refuses the subject %q", s)
		}
	}
	for _, s := range []string{"", "0", "root", "local:someone", "oidc:0a"} {
		if bare.MatchString(s) || qualified.MatchString(s) {
			t.Errorf("the contract admits %q", s)
		}
	}
}

// A local subject and its handle are one value in two forms: every handle
// has exactly one subject, and only that subject gives the handle back.
func TestLocalHandle(t *testing.T) {
	handle := []byte{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 255}
	s := NewLocal(handle)
	if !Local(s) {
		t.Fatalf("NewLocal made %q", s)
	}
	back, ok := LocalHandle(s)
	if !ok || !bytes.Equal(back, handle) {
		t.Fatalf("LocalHandle(%q) = %x, %v", s, back, ok)
	}
	for _, short := range [][]byte{nil, handle[:15], append(append([]byte{}, handle...), 0)} {
		if got := NewLocal(short); got != "" {
			t.Errorf("NewLocal of %d bytes = %q", len(short), got)
		}
	}
	// 26 characters hold 130 bits; a handle has 128, so the last character
	// of a real subject ends in two zero bits. "b" does not.
	odd := s[:len(s)-1] + "b"
	if !Local(odd) {
		t.Fatalf("%q lost the local form", odd)
	}
	for _, none := range []string{odd, "42", "local:", "github:42", ""} {
		if _, ok := LocalHandle(none); ok {
			t.Errorf("LocalHandle(%q) found a handle", none)
		}
	}
}
