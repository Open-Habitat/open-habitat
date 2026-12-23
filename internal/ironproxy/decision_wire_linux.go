//go:build linux

package ironproxy

import (
	"encoding/binary"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
)

// The pinned iron asks a `grpc` transform's server about each matching request
// before it substitutes anything, and tells it again when the upstream has
// answered. This file is that wire and nothing else: the two unary methods of
// iron's transform.v1.TransformService, served over net/http's own HTTP/2.
// The messages are read and written by hand because the service only decides:
// it needs the request's names and headers, answers "continue" or "reject
// with this response", and never returns a modified request or response.
// What it reads is kept in memory for one decision and is never logged.

const (
	decisionRequestPath  = "/transform.v1.TransformService/TransformRequest"
	decisionResponsePath = "/transform.v1.TransformService/TransformResponse"

	// maxDecisionMessage bounds one request's method, URL and headers. A larger
	// one is refused before iron forwards anything.
	maxDecisionMessage = 8 << 20
	// The response call carries the upstream's status and headers. Nothing in
	// it changes the answer, so it is drained up to a generous bound and never
	// parsed: refusing it would turn a call the upstream already executed into
	// an error the client may repeat.
	maxDecisionDrain = 256 << 20
)

type decisionHeader struct {
	name   string
	values []string
}

// decisionRequest is what iron reports of one request before substitution.
type decisionRequest struct {
	sni, tunnel, method, url, host string
	headers                        []decisionHeader
}

// decisionReply is the answer: the zero value lets the request continue.
type decisionReply struct {
	status  int // 0 continues; anything else is sent to the client instead
	headers [][2]string
	body    string
}

var errDecisionWire = errors.New("malformed decision request")

// pbField reads one protobuf field from b and returns what follows it.
func pbField(b []byte) (num int, wire int, varint uint64, data, rest []byte, err error) {
	key, n := binary.Uvarint(b)
	if n <= 0 || key>>3 == 0 || key>>3 > 1<<29-1 {
		return 0, 0, 0, nil, nil, errDecisionWire
	}
	b, num, wire = b[n:], int(key>>3), int(key&7)
	switch wire {
	case 0:
		v, n := binary.Uvarint(b)
		if n <= 0 {
			return 0, 0, 0, nil, nil, errDecisionWire
		}
		return num, wire, v, nil, b[n:], nil
	case 1, 5:
		size := 8
		if wire == 5 {
			size = 4
		}
		if len(b) < size {
			return 0, 0, 0, nil, nil, errDecisionWire
		}
		return num, wire, 0, nil, b[size:], nil
	case 2:
		l, n := binary.Uvarint(b)
		if n <= 0 || l > uint64(len(b)-n) {
			return 0, 0, 0, nil, nil, errDecisionWire
		}
		return num, wire, 0, b[n : n+int(l)], b[n+int(l):], nil
	}
	return 0, 0, 0, nil, nil, errDecisionWire
}

// pbEach calls f for every length-delimited field of a message and skips the
// scalar ones, which no message read here uses.
func pbEach(b []byte, f func(num int, data []byte) error) error {
	for len(b) > 0 {
		num, wire, _, data, rest, err := pbField(b)
		if err != nil {
			return err
		}
		if wire == 2 {
			if err = f(num, data); err != nil {
				return err
			}
		}
		b = rest
	}
	return nil
}

// parseDecisionRequest reads a TransformRequestRequest. A field given twice
// where the schema has one is refused, not merged: the decision must be about
// exactly the request iron goes on to substitute in.
func parseDecisionRequest(b []byte) (decisionRequest, error) {
	var q decisionRequest
	seen := map[string]bool{}
	once := func(name string, dst *string, data []byte) error {
		if seen[name] {
			return errDecisionWire
		}
		seen[name], *dst = true, string(data)
		return nil
	}
	err := pbEach(b, func(num int, data []byte) error {
		switch num {
		case 1: // TransformContext
			if seen["context"] {
				return errDecisionWire
			}
			seen["context"] = true
			return pbEach(data, func(num int, data []byte) error {
				switch num {
				case 1:
					return once("sni", &q.sni, data)
				case 3: // TunnelInfo
					if seen["tunnel-info"] {
						return errDecisionWire
					}
					seen["tunnel-info"] = true
					return pbEach(data, func(num int, data []byte) error {
						if num == 1 {
							return once("tunnel", &q.tunnel, data)
						}
						return nil
					})
				}
				return nil
			})
		case 2: // HttpRequest
			if seen["request"] {
				return errDecisionWire
			}
			seen["request"] = true
			return pbEach(data, func(num int, data []byte) error {
				switch num {
				case 1:
					return once("method", &q.method, data)
				case 2:
					return once("url", &q.url, data)
				case 5:
					return once("host", &q.host, data)
				case 3: // one header: key and HeaderValues
					var h decisionHeader
					named := false
					err := pbEach(data, func(num int, data []byte) error {
						switch num {
						case 1:
							if named {
								return errDecisionWire
							}
							named, h.name = true, string(data)
						case 2:
							return pbEach(data, func(num int, data []byte) error {
								if num == 1 {
									h.values = append(h.values, string(data))
								}
								return nil
							})
						}
						return nil
					})
					if err != nil || !named {
						return errDecisionWire
					}
					q.headers = append(q.headers, h)
				}
				return nil
			})
		}
		return nil
	})
	if err != nil || !seen["request"] {
		return decisionRequest{}, errDecisionWire
	}
	return q, nil
}

func pbBytes(b []byte, num int, data string) []byte {
	b = binary.AppendUvarint(b, uint64(num)<<3|2)
	b = binary.AppendUvarint(b, uint64(len(data)))
	return append(b, data...)
}

// marshal is the TransformRequestResponse for r.
func (r decisionReply) marshal() []byte {
	if r.status == 0 {
		return []byte{0x08, 0x01} // action: CONTINUE
	}
	res := binary.AppendUvarint([]byte{0x08}, uint64(r.status))
	for _, h := range r.headers {
		values := pbBytes(nil, 1, h[1])
		entry := pbBytes(pbBytes(nil, 1, h[0]), 2, string(values))
		res = pbBytes(res, 2, string(entry))
	}
	res = pbBytes(res, 3, r.body)
	return pbBytes([]byte{0x08, 0x02}, 2, string(res)) // action: REJECT, response
}

// decisionHandler serves the two methods. decide sees only well-formed
// requests; anything else fails the call, which iron answers with 502 before
// it forwards or substitutes.
func decisionHandler(decide func(decisionRequest) decisionReply) http.Handler {
	fail := func(w http.ResponseWriter, code int) {
		w.Header().Set("Grpc-Status", strconv.Itoa(code))
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.ProtoMajor != 2 || r.Method != http.MethodPost || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/grpc") {
			http.Error(w, "gRPC only", http.StatusUnsupportedMediaType)
			return
		}
		w.Header().Set("Content-Type", "application/grpc")
		w.Header().Set("Trailer", "Grpc-Status")
		var out []byte
		switch r.URL.Path {
		case decisionResponsePath:
			_, _ = io.Copy(io.Discard, io.LimitReader(r.Body, maxDecisionDrain))
			out = []byte{0x08, 0x01}
		case decisionRequestPath:
			var head [5]byte
			if _, err := io.ReadFull(r.Body, head[:]); err != nil || head[0] != 0 {
				fail(w, 13) // INTERNAL; compressed messages are not offered
				return
			}
			size := binary.BigEndian.Uint32(head[1:])
			if size > maxDecisionMessage {
				fail(w, 8) // RESOURCE_EXHAUSTED
				return
			}
			msg := make([]byte, size)
			if _, err := io.ReadFull(r.Body, msg); err != nil {
				fail(w, 13)
				return
			}
			q, err := parseDecisionRequest(msg)
			if err != nil {
				fail(w, 3) // INVALID_ARGUMENT
				return
			}
			out = decide(q).marshal()
		default:
			fail(w, 12) // UNIMPLEMENTED
			return
		}
		frame := make([]byte, 5, 5+len(out))
		binary.BigEndian.PutUint32(frame[1:], uint32(len(out)))
		_, _ = w.Write(append(frame, out...))
		w.Header().Set("Grpc-Status", "0")
	})
}
