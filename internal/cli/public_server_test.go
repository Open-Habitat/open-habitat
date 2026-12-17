package cli

import (
	"bufio"
	"net"
	"net/http"
	"strings"
	"testing"
	"time"
)

func startPublic(t *testing.T, h http.Handler, header, idle time.Duration) string {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	srv := newPublicServer(h, header, idle)
	go srv.Serve(ln)
	t.Cleanup(func() { srv.Close() })
	return ln.Addr().String()
}

func TestPublicServerCutsOffSlowHeaders(t *testing.T) {
	addr := startPublic(t, http.NotFoundHandler(), 200*time.Millisecond, time.Minute)
	c, err := net.Dial("tcp", addr)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	c.Write([]byte("GET / HTTP/1.1\r\nHost: x\r\n"))
	c.SetReadDeadline(time.Now().Add(3 * time.Second))
	if _, err := bufio.NewReader(c).ReadString('\n'); err == nil {
		// A 408 reply is acceptable, but the connection must then close.
		if _, err := bufio.NewReader(c).ReadByte(); err == nil {
			t.Fatal("connection stayed open")
		}
	} else if ne, ok := err.(net.Error); ok && ne.Timeout() {
		t.Fatal("slow header connection was not cut off")
	}
}

func TestPublicServerKeepsStreamsPastIdleTimeout(t *testing.T) {
	idle := 150 * time.Millisecond
	mux := http.NewServeMux()
	mux.HandleFunc("/sse", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		for i := 0; i < 5; i++ {
			w.Write([]byte("data: tick\n\n"))
			w.(http.Flusher).Flush()
			time.Sleep(idle)
		}
	})
	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		conn, rw, err := w.(http.Hijacker).Hijack()
		if err != nil {
			return
		}
		defer conn.Close()
		rw.WriteString("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: test\r\n\r\n")
		rw.Flush()
		time.Sleep(3 * idle)
		rw.WriteString("late")
		rw.Flush()
	})
	addr := startPublic(t, mux, time.Second, idle)
	for _, path := range []string{"/sse", "/ws"} {
		c, err := net.Dial("tcp", addr)
		if err != nil {
			t.Fatal(err)
		}
		c.Write([]byte("GET " + path + " HTTP/1.1\r\nHost: x\r\n\r\n"))
		c.SetReadDeadline(time.Now().Add(5 * time.Second))
		var all strings.Builder
		buf := make([]byte, 256)
		for {
			n, err := c.Read(buf)
			all.Write(buf[:n])
			if err != nil {
				break
			}
		}
		c.Close()
		out := all.String()
		if path == "/sse" && strings.Count(out, "data: tick") != 5 {
			t.Fatalf("sse cut short: %q", out)
		}
		if path == "/ws" && !strings.HasSuffix(out, "late") {
			t.Fatalf("upgraded connection cut short: %q", out)
		}
	}
}

func TestPublicServerClosesIdleKeepAlive(t *testing.T) {
	addr := startPublic(t, http.NotFoundHandler(), time.Second, 150*time.Millisecond)
	c, err := net.Dial("tcp", addr)
	if err != nil {
		t.Fatal(err)
	}
	defer c.Close()
	r := bufio.NewReader(c)
	c.Write([]byte("GET / HTTP/1.1\r\nHost: x\r\n\r\n"))
	c.SetReadDeadline(time.Now().Add(3 * time.Second))
	for {
		l, err := r.ReadString('\n')
		if err != nil {
			t.Fatal(err)
		}
		if l == "\r\n" {
			break
		}
	}
	r.Discard(len("404 page not found\n"))
	if _, err := r.ReadByte(); err == nil {
		t.Fatal("idle connection stayed open")
	} else if ne, ok := err.(net.Error); ok && ne.Timeout() {
		t.Fatal("idle connection was not closed")
	}
}
