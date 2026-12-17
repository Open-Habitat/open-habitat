package gateway

import (
	"encoding/binary"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/clientip"
)

func TestSignInRateLimitClient(t *testing.T) {
	for _, tc := range []struct {
		name        string
		config      *clientip.Config
		initialPeer string
		initialXFF  string
		limitedPeer string
		limitedXFF  string
		otherPeer   string
		otherXFF    string
	}{
		{"direct IPv4", nil, "198.51.100.1:8080", "", "198.51.100.1:8081", "198.51.100.3", "198.51.100.2:8080", ""},
		{"trusted proxy", &clientip.Config{TrustedProxies: []string{"192.0.2.1"}, Header: "X-Forwarded-For"}, "192.0.2.1:8080", "198.51.100.1", "192.0.2.1:8081", "198.51.100.3, 198.51.100.1", "192.0.2.1:8082", "198.51.100.2"},
		{"untrusted peer", &clientip.Config{TrustedProxies: []string{"192.0.2.1"}, Header: "X-Forwarded-For"}, "198.51.100.1:8080", "", "198.51.100.1:8081", "198.51.100.2", "198.51.100.2:8080", "198.51.100.1"},
		{"forwarded IPv6 networks", &clientip.Config{TrustedProxies: []string{"192.0.2.1"}, Header: "X-Forwarded-For"}, "192.0.2.1:8080", "2001:db8:0:1::1", "192.0.2.1:8081", "2001:db8:0:1::2", "192.0.2.1:8082", "2001:db8:0:2::1"},
		{"mapped IPv4", nil, "198.51.100.1:8080", "", "[::ffff:198.51.100.1]:8081", "", "198.51.100.2:8080", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			now := time.Date(2026, 9, 23, 0, 0, 0, 0, time.UTC)
			a, err := NewAuth(OAuthConfig{
				ClientID: "fixture", ClientSecret: "fixture", Origin: "https://host.test", CallbackURL: "https://host.test/auth/github/callback", SignInClientIP: tc.config,
			}, AuthOptions{Provider: &fakeProvider{}, Sink: &fakeSink{}, Broker: newFakeBroker(), Now: func() time.Time { return now }})
			if err != nil {
				t.Fatal(err)
			}
			h := NewWithAuth("", a)
			start := func(peer, xff string, want int) {
				t.Helper()
				r := httptest.NewRequest("GET", "https://host.test/auth/github/start", nil)
				r.RemoteAddr = peer
				if xff != "" {
					r.Header.Set("X-Forwarded-For", xff)
				}
				w := httptest.NewRecorder()
				h.ServeHTTP(w, r)
				if w.Code != want {
					t.Fatalf("start from %s with XFF %q: got %d; want %d", peer, xff, w.Code, want)
				}
			}
			for range 16 {
				start(tc.initialPeer, tc.initialXFF, http.StatusFound)
			}
			start(tc.limitedPeer, tc.limitedXFF, http.StatusTooManyRequests)
			start(tc.otherPeer, tc.otherXFF, http.StatusFound)
			now = now.Add(7500 * time.Millisecond)
			start(tc.limitedPeer, tc.limitedXFF, http.StatusFound)
			start(tc.limitedPeer, tc.limitedXFF, http.StatusTooManyRequests)
		})
	}
}

func TestSignInRateLimitOneBucketPerIPv6Network(t *testing.T) {
	a := &Auth{admission: make(map[netip.Addr]*admission)}
	now := time.Now()
	r := &http.Request{}
	for i := 0; i <= admissionMaxClients; i++ {
		r.RemoteAddr = fmt.Sprintf("[2001:db8:1::%x]:1234", i)
		want := 0
		if i >= admissionBurst {
			want = http.StatusTooManyRequests
		}
		if status := a.admit(a.admissionKey(r), now); status != want {
			t.Fatalf("request %d: status %d; want %d", i, status, want)
		}
	}
	if len(a.admission) != 1 {
		t.Fatalf("one /64 used %d buckets", len(a.admission))
	}
	r.RemoteAddr = "[2001:db8:2::1]:4321"
	if status := a.admit(a.admissionKey(r), now); status != 0 {
		t.Fatalf("another network was refused: %d", status)
	}
}

func TestSignInRateLimitSetupRefund(t *testing.T) {
	resolver, err := clientip.New(&clientip.Config{TrustedProxies: []string{"192.0.2.1"}, Header: "CF-Connecting-IP"})
	if err != nil {
		t.Fatal(err)
	}
	now := time.Now()
	a := &Auth{admission: make(map[netip.Addr]*admission), signInClientIP: resolver, now: func() time.Time { return now }}
	r := httptest.NewRequest("POST", "https://host.test/", nil)
	r.RemoteAddr = "192.0.2.1:1234"
	r.Header.Set("CF-Connecting-IP", "2001:db8:1::2")
	client := netip.MustParseAddr("2001:db8:1::")

	refund, ok := a.admitGrant(httptest.NewRecorder(), r)
	if !ok || a.admission[client] == nil || a.admission[client].tokens != admissionBurst-1 {
		t.Fatal("grant did not spend from the resolved client bucket")
	}
	refund()
	if a.admission[client].tokens != admissionBurst {
		t.Fatal("refund did not restore the resolved client bucket")
	}

	lateRefund, ok := a.admitGrant(httptest.NewRecorder(), r)
	if !ok {
		t.Fatal("grant was refused")
	}
	now = now.Add(time.Minute)
	if !a.evictIdleAdmission(now) || a.admission[client] != nil || a.admit(client, now) != 0 {
		t.Fatal("expected idle bucket to be evicted and replaced")
	}
	lateRefund()
	if a.admission[client].tokens != admissionBurst-1 {
		t.Fatal("late refund credited a replacement bucket")
	}
}

func TestSignInRateLimitEvictsOldestFullBucket(t *testing.T) {
	a := &Auth{admission: make(map[netip.Addr]*admission)}
	now := time.Now()
	var oldest, next netip.Addr
	for i := range admissionMaxClients {
		bytes := [4]byte{198, 18}
		binary.BigEndian.PutUint16(bytes[2:], uint16(i))
		ip := netip.AddrFrom4(bytes)
		at := now
		switch i {
		case 0:
			oldest, at = ip, now.Add(-time.Second)
		case 1:
			next = ip
		}
		if status := a.admit(ip, at); status != 0 {
			t.Fatalf("table rejected client %d before capacity: %d", i, status)
		}
	}
	fresh := netip.MustParseAddr("192.0.2.1")
	if status := a.admit(fresh, now); status != http.StatusServiceUnavailable {
		t.Fatalf("evicted a not-yet-full bucket: %d", status)
	}
	if status := a.admit(fresh, now.Add(7500*time.Millisecond)); status != 0 {
		t.Fatalf("did not reclaim an idle bucket: %d", status)
	}
	if len(a.admission) != admissionMaxClients || a.admission[oldest] != nil || a.admission[next] == nil {
		t.Fatal("did not evict just the oldest idle bucket")
	}
}
