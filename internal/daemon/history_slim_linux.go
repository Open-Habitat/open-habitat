//go:build linux

package daemon

import (
	"bytes"
	"cmp"
	"slices"
	"strconv"
)

// slimNativeLine returns the record with the data of every image block
// replaced by its decoded size, so that the projections, which decode a
// record many times over, never scan the pictures. An image record is mostly
// base64: the newest messages of a conversation that takes screenshots are
// tens of megabytes of it, and encoding/json reads every byte on every
// decode. Only the block projection reads an image's data, and only for its
// size, which nativeBlocks then takes from the number (nativeEntry.slim).
//
// The rewrite keeps the meaning of the record exactly or does not happen:
// slim is false and the record is returned as it is whenever the scan meets
// anything it cannot decide the way encoding/json would (an escaped key, a key
// that matches "type" or "data" only case-insensitively, an escaped type, an
// image data that is not a string, a malformed record). Only strings that are
// themselves valid JSON are replaced, by valid numbers, so the slim record is
// valid exactly when the original is.
func slimNativeLine(line []byte) (out []byte, slim bool) {
	s := slimScanner{line: line}
	end, ok := s.value(s.space(0), 0)
	if !ok || s.space(end) != len(line) {
		return line, false
	}
	if len(s.cuts) == 0 {
		return line, true
	}
	if s.unsorted {
		slices.SortFunc(s.cuts, func(a, b slimCut) int { return cmp.Compare(a.start, b.start) })
	}
	out = make([]byte, 0, len(line)/8)
	at := 0
	for _, c := range s.cuts {
		out = append(out, line[at:c.start]...)
		out = strconv.AppendInt(out, c.size, 10)
		at = c.end
	}
	return append(out, line[at:]...), true
}

type slimCut struct {
	start, end int
	size       int64
}

type slimScanner struct {
	line     []byte
	cuts     []slimCut
	unsorted bool
}

func (s *slimScanner) space(i int) int {
	for i < len(s.line) {
		switch s.line[i] {
		case ' ', '\t', '\n', '\r':
			i++
		default:
			return i
		}
	}
	return i
}

// value returns the end of the JSON value starting at i.
func (s *slimScanner) value(i, depth int) (int, bool) {
	if i >= len(s.line) || depth > 10000 {
		return 0, false
	}
	switch c := s.line[i]; {
	case c == '{':
		return s.object(i, depth+1)
	case c == '[':
		i = s.space(i + 1)
		if i < len(s.line) && s.line[i] == ']' {
			return i + 1, true
		}
		for {
			end, ok := s.value(i, depth+1)
			if !ok {
				return 0, false
			}
			i = s.space(end)
			if i >= len(s.line) {
				return 0, false
			}
			if s.line[i] == ']' {
				return i + 1, true
			}
			if s.line[i] != ',' {
				return 0, false
			}
			i = s.space(i + 1)
		}
	case c == '"':
		end, _, ok := s.str(i)
		return end, ok
	default:
		// A number or literal; encoding/json still judges its spelling.
		start := i
		for i < len(s.line) {
			c := s.line[i]
			if c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '+' || c == '.' || c == 'E' {
				i++
				continue
			}
			break
		}
		return i, i > start
	}
}

// str returns the end of the string starting at i and whether it holds an
// escape. Its content is not checked here. Each byte is looked at a bounded
// number of times however many escapes the string holds.
func (s *slimScanner) str(i int) (int, bool, bool) {
	escaped := false
	i++
	for {
		q := bytes.IndexByte(s.line[i:], '"')
		if q < 0 {
			return 0, false, false
		}
		q += i
		for {
			b := bytes.IndexByte(s.line[i:q], '\\')
			if b < 0 {
				return q + 1, escaped, true
			}
			escaped = true
			i += b + 2
			if i > q {
				break // the quote at q was escaped; find the next one
			}
		}
	}
}

func (s *slimScanner) object(i, depth int) (int, bool) {
	image, typed := false, false
	var data [][2]int
	i = s.space(i + 1)
	if i < len(s.line) && s.line[i] == '}' {
		return i + 1, true
	}
	for {
		if i >= len(s.line) || s.line[i] != '"' {
			return 0, false
		}
		keyEnd, escaped, ok := s.str(i)
		if !ok || escaped {
			return 0, false
		}
		key := s.line[i+1 : keyEnd-1]
		isType, isData := string(key) == "type", string(key) == "data"
		if !isType && !isData && (bytes.EqualFold(key, []byte("type")) || bytes.EqualFold(key, []byte("data"))) {
			return 0, false
		}
		i = s.space(keyEnd)
		if i >= len(s.line) || s.line[i] != ':' {
			return 0, false
		}
		start := s.space(i + 1)
		end, ok := s.value(start, depth)
		if !ok {
			return 0, false
		}
		switch {
		case isType:
			// encoding/json lets a later member overwrite an earlier one,
			// except that a later null leaves it as it was; a second type
			// is left to encoding/json alone.
			if typed {
				return 0, false
			}
			typed = true
			value := s.line[start:end]
			if len(value) > 0 && value[0] == '"' && bytes.IndexByte(value, '\\') >= 0 {
				return 0, false
			}
			image = string(value) == `"image"`
		case isData:
			data = append(data, [2]int{start, end})
		}
		i = s.space(end)
		if i >= len(s.line) {
			return 0, false
		}
		if s.line[i] == '}' {
			break
		}
		if s.line[i] != ',' {
			return 0, false
		}
		i = s.space(i + 1)
	}
	if image {
		for _, span := range data {
			size, ok := slimImageSize(s.line[span[0]:span[1]])
			if !ok {
				return 0, false
			}
			s.cuts = append(s.cuts, slimCut{span[0], span[1], size})
		}
		// An image nested in an earlier member closed first and put its cut
		// before these; slimNativeLine puts the cuts in file order once.
		if n := len(s.cuts) - len(data); len(data) > 0 && n > 0 && s.cuts[n-1].start > data[0][0] {
			s.unsorted = true
		}
	}
	return i + 1, true
}

// slimImageSize is base64Size of a string token that is valid JSON, read in
// one pass; anything else is refused so that the record is not rewritten.
func slimImageSize(token []byte) (int64, bool) {
	if len(token) < 2 || token[0] != '"' {
		return 0, false
	}
	s := token[1 : len(token)-1]
	other := len(s) // the first byte outside the base64 alphabet
	for i := 0; i < len(s); i++ {
		class := slimClass[s[i]]
		if class == slimBase64 {
			continue
		}
		other = min(other, i)
		switch class {
		case slimControl:
			return 0, false
		case slimEscape:
			if i+1 >= len(s) {
				return 0, false
			}
			switch s[i+1] {
			case '"', '\\', '/', 'b', 'f', 'n', 'r', 't':
				i++
			case 'u':
				if i+6 > len(s) {
					return 0, false
				}
				for _, h := range s[i+2 : i+6] {
					if !(h >= '0' && h <= '9' || h >= 'a' && h <= 'f' || h >= 'A' && h <= 'F') {
						return 0, false
					}
				}
				i += 5
			default:
				return 0, false
			}
		}
	}
	// As base64Size: a length of whole quanta, up to two '=' of padding.
	pad := 0
	for pad < 2 && len(s) > pad && s[len(s)-1-pad] == '=' {
		pad++
	}
	if len(s)%4 != 0 || other < len(s)-pad {
		return 0, true
	}
	return int64(len(s)/4*3 - pad), true
}

const (
	slimBase64 = iota
	slimText
	slimControl
	slimEscape
)

var slimClass = func() (c [256]byte) {
	for i := range c {
		switch {
		case i < 0x20:
			c[i] = slimControl
		case i == '\\':
			c[i] = slimEscape
		case i >= 'A' && i <= 'Z' || i >= 'a' && i <= 'z' || i >= '0' && i <= '9' || i == '+' || i == '/':
			c[i] = slimBase64
		default:
			c[i] = slimText
		}
	}
	return
}()

// imageBytes is an image block's decoded size: the number slimNativeLine put
// in place of its data, or base64Size of the data itself.
func imageBytes(raw []byte, slim bool) int64 {
	if !slim {
		var n base64Size
		_ = n.UnmarshalJSON(raw)
		return int64(n)
	}
	n, err := strconv.ParseInt(string(raw), 10, 64)
	if err != nil {
		return 0
	}
	return n
}
