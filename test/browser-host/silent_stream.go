package main

import (
	"net/http"
	"sync/atomic"
)

// streamSilence stands for a proxy between the browser and the gateway whose
// upstream vanished without a close (a host that went down under it): the
// browser's open event stream stays open and carries nothing more, not even
// heartbeats, while every new request is relayed as usual. Each
// /fixture/edge-silence-streams silences the streams open at that moment.
var streamSilence atomic.Int64

type silencedStream struct {
	http.ResponseWriter
	generation int64
}

func (w *silencedStream) silent() bool { return streamSilence.Load() != w.generation }

func (w *silencedStream) Write(b []byte) (int, error) {
	if w.silent() {
		return len(b), nil
	}
	return w.ResponseWriter.Write(b)
}

func (w *silencedStream) Flush() {
	if !w.silent() {
		w.ResponseWriter.(http.Flusher).Flush()
	}
}

func (w *silencedStream) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// serveSilenceable relays an event stream that a later silence leaves open:
// once silenced, the upstream's end does not end the browser's response.
func serveSilenceable(w http.ResponseWriter, r *http.Request, next http.Handler) {
	s := &silencedStream{ResponseWriter: w, generation: streamSilence.Load()}
	next.ServeHTTP(s, r)
	if s.silent() {
		<-r.Context().Done()
	}
}
