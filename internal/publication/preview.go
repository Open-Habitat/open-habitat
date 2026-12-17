package publication

import (
	"bytes"
	"context"
	"encoding/csv"
	"io"
	"strings"
	"time"
	"unicode/utf8"
)

const (
	// A one-file table's or text's beginning shown on the page.
	offerPreviewBytes   = 64 << 10
	offerPreviewRows    = 20
	offerPreviewColumns = 12
	offerPreviewCell    = 200
)

// PreviewSize is the number of bytes to charge before reading a preview.
func PreviewSize(item File) int64 { return min(item.Bytes, offerPreviewBytes) }

// Preview reads the beginning of a publication file as text. It returns
// whether more follows and whether there is a readable preview at all.
func Preview(ctx context.Context, get DaemonGet, key Key, item File) (string, bool, bool) {
	n := PreviewSize(item)
	if n == 0 {
		return "", false, true
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	// Only bytes that match the publication: a changed file has no preview.
	z, closer, err := Open(ctx, get, key, item, 0, n)
	if err != nil {
		return "", false, false
	}
	defer closer.Close()
	data, err := io.ReadAll(z)
	if err != nil || int64(len(data)) != n {
		return "", false, false
	}
	more := int64(len(data)) == n && item.Bytes > n
	if more {
		// Cut back to whole lines and characters.
		if i := bytes.LastIndexByte(data, '\n'); i > 0 {
			data = data[:i+1]
		}
		for len(data) > 0 && !utf8.Valid(data) {
			data = data[:len(data)-1]
		}
	}
	data = bytes.TrimPrefix(data, []byte("\xef\xbb\xbf"))
	if !utf8.Valid(data) || bytes.IndexByte(data, 0) >= 0 {
		return "", false, false
	}
	return string(data), more, true
}

// csvSeparator is the comma, semicolon or tab the first row has most of
// outside quotes, a comma on a tie, as the app's table preview decides.
func csvSeparator(text string) rune {
	counts := map[rune]int{}
	quoted := false
	for _, c := range text {
		if c == '"' {
			quoted = !quoted
		} else if !quoted && (c == '\n' || c == '\r') {
			break
		} else if !quoted {
			counts[c]++
		}
	}
	switch {
	case counts[';'] > counts[','] && counts[';'] >= counts['\t']:
		return ';'
	case counts['\t'] > counts[',']:
		return '\t'
	}
	return ','
}

// PreviewTable is a table's first rows and columns, each cell cut short.
func PreviewTable(text string) [][]string {
	reader := csv.NewReader(strings.NewReader(text))
	reader.Comma = csvSeparator(text)
	reader.FieldsPerRecord = -1
	reader.LazyQuotes = true
	var rows [][]string
	for len(rows) < offerPreviewRows+1 {
		record, err := reader.Read()
		if err != nil {
			// The end, or a row a cut file left open: the rows so far.
			break
		}
		row := make([]string, 0, min(len(record), offerPreviewColumns))
		for _, cell := range record[:min(len(record), offerPreviewColumns)] {
			if utf8.RuneCountInString(cell) > offerPreviewCell {
				cell = string([]rune(cell)[:offerPreviewCell]) + "…"
			}
			row = append(row, cell)
		}
		rows = append(rows, row)
	}
	return rows
}
