package guestmessage

import (
	"encoding/base64"
	"encoding/json"
	"strings"
	"testing"
)

func TestImageEncodingBounds(t *testing.T) {
	max := base64.StdEncoding.EncodeToString(make([]byte, MaxImage))
	tooLarge := base64.StdEncoding.EncodeToString(make([]byte, MaxImage+1))
	for _, tc := range []struct {
		name, data string
		ok         bool
	}{
		{"max", max, true},
		{"one byte over", tooLarge, false},
		{"noncanonical padding bits", "AB==", false},
		{"line break", "AA==\n", false},
		{"data URL", "data:image/png;base64,AA==", false},
		{"empty", "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			img := Image{MediaType: "image/png", Data: tc.data}
			if _, ok := img.Decode(); ok != tc.ok {
				t.Fatalf("valid = %v; want %v", ok, tc.ok)
			}
		})
	}
	// The strict HTTP envelope can still carry the largest image with a
	// caption escaped at the worst-case JSON expansion.
	body, err := json.Marshal(Send{Text: strings.Repeat("<", MaxText), Image: &Image{MediaType: "image/jpeg", Data: max}})
	if err != nil || len(body) > MaxBody {
		t.Fatalf("largest send does not fit: %d bytes, %v", len(body), err)
	}
}
