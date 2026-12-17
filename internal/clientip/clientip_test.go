package clientip

import (
	"net/http/httptest"
	"net/netip"
	"strings"
	"testing"
)

func TestResolve(t *testing.T) {
	for _, tc := range []struct {
		name, header, peer string
		values             []string
		want               string
	}{
		{"no config", "", "192.0.2.1:4321", []string{"198.51.100.1"}, "192.0.2.1"},
		{"untrusted peer", xff, "198.51.100.4:4321", []string{"198.51.100.1"}, "198.51.100.4"},
		{"xff rightmost untrusted across field lines", xff, "192.0.2.1:4321", []string{"198.51.100.1, 198.51.100.2", "192.0.2.235, 2001:db8:1::1"}, "198.51.100.2"},
		{"xff malformed nearer hop", xff, "192.0.2.1:4321", []string{"198.51.100.2, unknown, 192.0.2.3"}, "192.0.2.1"},
		{"xff all trusted", xff, "192.0.2.1:4321", []string{"192.0.2.2, 2001:db8:1::1"}, "192.0.2.1"},
		{"xff oversized", xff, "192.0.2.1:4321", []string{strings.Repeat(" ", 8192) + "198.51.100.2"}, "192.0.2.1"},
		{"mapped peer and client", cf, "[::ffff:192.0.2.1]:4321", []string{"::ffff:198.51.100.3"}, "198.51.100.3"},
		{"exact trusted IPv6 peer", cf, "[2001:db8:2::1]:4321", []string{"2001:db8:3::2"}, "2001:db8:3::2"},
		{"scoped peer cannot assert a client", cf, "[fe80::1%eth1]:4321", []string{"198.51.100.3"}, "fe80::1"},
		{"cf duplicate", cf, "192.0.2.1:4321", []string{"198.51.100.2", "198.51.100.3"}, "192.0.2.1"},
		{"cf comma joined", cf, "192.0.2.1:4321", []string{"198.51.100.2, 198.51.100.3"}, "192.0.2.1"},
		{"cf invalid zone", cf, "192.0.2.1:4321", []string{"fe80::1%lo"}, "192.0.2.1"},
		{"cf absent", cf, "192.0.2.1:4321", nil, "192.0.2.1"},
		{"forwarded chained", forwarded, "192.0.2.1:4321", []string{`for=198.51.100.1;proto=https, FOR="[2001:db8:3::2]:1234";ext="a,b;c\"d"`, `for="192.0.2.2:5678"`}, "2001:db8:3::2"},
		{"forwarded quoted IPv6", forwarded, "192.0.2.1:4321", []string{`for="[2001:db8:3::2]"`}, "2001:db8:3::2"},
		{"forwarded absent for", forwarded, "192.0.2.1:4321", []string{`for=198.51.100.1, proto=https`}, "192.0.2.1"},
		{"forwarded obfuscated hop", forwarded, "192.0.2.1:4321", []string{`for=198.51.100.1, for=_private`}, "192.0.2.1"},
		{"forwarded duplicate for", forwarded, "192.0.2.1:4321", []string{`for=198.51.100.1; FoR=198.51.100.2`}, "192.0.2.1"},
		{"forwarded incomplete quote", forwarded, "192.0.2.1:4321", []string{`for="198.51.100.2, for=198.51.100.1`}, "192.0.2.1"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var cfg *Config
			if tc.header != "" {
				cfg = &Config{TrustedProxies: []string{"192.0.2.0/24", "2001:db8:1::/64", "2001:db8:2::1", "fe80::1"}, Header: tc.header}
			}
			r, err := New(cfg)
			if err != nil {
				t.Fatal(err)
			}
			req := httptest.NewRequest("GET", "https://example.test/", nil)
			req.RemoteAddr = tc.peer
			if tc.header == "" {
				req.Header.Set(xff, tc.values[0])
			} else {
				for _, value := range tc.values {
					req.Header.Add(tc.header, value)
				}
			}
			if got := r.Addr(req); got != netip.MustParseAddr(tc.want) {
				t.Errorf("address = %s; want %s", got, tc.want)
			}
		})
	}
}

func TestInvalidConfig(t *testing.T) {
	for _, cfg := range []Config{
		{[]string{"192.0.2.1"}, "X-Real-IP"},
		{nil, xff},
		{make([]string, 65), xff},
		{[]string{"192.0.2.1:8888"}, xff},
		{[]string{"proxy.example.test"}, xff},
		{[]string{"2001:db8::%lo"}, xff},
		{[]string{"0.0.0.0/0"}, xff},
		{[]string{"::/0"}, xff},
	} {
		if _, err := New(&cfg); err == nil {
			t.Errorf("invalid config accepted: %+v", cfg)
		}
	}
}
