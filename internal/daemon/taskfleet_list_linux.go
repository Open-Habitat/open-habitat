//go:build linux

package daemon

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"time"
)

// Tests can widen the deadline to isolate the byte limit under -race.
var taskfleetListTimeout = 2 * time.Second

// Even the JSONL format puts every run in one envelope (and on one line).
// Decode the runs array incrementally; only the projected Go rows are kept.
// A complete valid envelope and a successful command are both required.
func readTaskfleetRunList(ctx context.Context, home string, filters ...string) ([]nativeSpinoff, bool, bool) {
	ctx, cancel := context.WithTimeout(ctx, taskfleetListTimeout)
	defer cancel()
	args := append([]string{"run", "list"}, filters...)
	cmd := taskfleetCommand(ctx, home, append(args, "--output", "json"))
	if cmd == nil {
		return nil, false, false
	}
	r, w := io.Pipe()
	cmd.Stdout = w
	done := make(chan error, 1)
	go func() {
		err := cmd.Run()
		w.CloseWithError(err)
		done <- err
	}()
	runs, warnings, ok := decodeTaskfleetRunList(r)
	if !ok {
		cancel()
	}
	r.Close() // Also release the stdout copier if decoding stopped early.
	if err := <-done; !ok || err != nil {
		return nil, false, false
	}
	return runs, warnings, true
}

var errTaskfleetList = errors.New("invalid Taskfleet run list or oversized list value")

// The decoder may read ahead. Limit each parsing step from its last consumed
// offset, not from the underlying reader's current position. Never return an
// artificial EOF at the limit: it could pass the end-of-envelope check.
type taskfleetListInput struct {
	io.Reader
	read, end int64
}

func (r *taskfleetListInput) Read(p []byte) (int, error) {
	remaining := r.end - r.read
	if remaining <= 0 {
		return 0, errTaskfleetList
	}
	if int64(len(p)) > remaining {
		p = p[:remaining]
	}
	n, err := r.Reader.Read(p)
	r.read += int64(n)
	return n, err
}

type taskfleetListDecoder struct {
	*json.Decoder
	input *taskfleetListInput
}

func (d taskfleetListDecoder) resetBound() {
	d.input.end = d.InputOffset() + taskfleetReadLimit
}

func (d taskfleetListDecoder) delim(want json.Delim) error {
	d.resetBound()
	token, err := d.Token()
	if err != nil || token != want {
		return errTaskfleetList
	}
	return nil
}

// More and the next token/value share the same budget, including whitespace.
func (d taskfleetListDecoder) each(open, close json.Delim, next func() error) error {
	if err := d.delim(open); err != nil {
		return err
	}
	for d.resetBound(); d.More(); d.resetBound() {
		if err := next(); err != nil {
			return err
		}
	}
	return d.delim(close)
}

func (d taskfleetListDecoder) object(fields map[string]func() error) error {
	return d.each('{', '}', func() error {
		key, err := d.Token()
		if err != nil {
			return err
		}
		d.resetBound()
		if name, ok := key.(string); ok {
			if read, known := fields[name]; known {
				if read == nil {
					return errTaskfleetList // duplicate protocol field
				}
				fields[name] = nil
				return read()
			}
		}
		var ignored json.RawMessage
		return d.Decode(&ignored)
	})
}

func decodeTaskfleetRunList(r io.Reader) ([]nativeSpinoff, bool, bool) {
	input := &taskfleetListInput{Reader: r}
	d := taskfleetListDecoder{json.NewDecoder(input), input}
	var schema int
	var runs []nativeSpinoff
	var warnings bool
	err := d.object(map[string]func() error{
		"schema_version": func() error { return d.Decode(&schema) },
		"data": func() error {
			return d.object(map[string]func() error{"runs": func() error {
				runs = []nativeSpinoff{}
				return d.each('[', ']', func() error {
					var row *nativeSpinoff
					if err := d.Decode(&row); err != nil || row == nil {
						return errTaskfleetList
					}
					runs = append(runs, *row)
					return nil
				})
			}})
		},
		"warnings": func() error {
			// Taskfleet can omit warnings when there are none. Discard each
			// warning's text after decoding it, but preserve their presence.
			return d.each('[', ']', func() error {
				warnings = true
				var ignored string
				return d.Decode(&ignored)
			})
		},
	})
	if err == nil && schema == 1 && runs != nil {
		d.resetBound()
		if _, err := d.Token(); err == io.EOF {
			return runs, warnings, true
		}
	}
	return nil, false, false
}
