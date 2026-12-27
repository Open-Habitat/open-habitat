// Package guestmessage defines the bounded payload allowed on participant Send.
package guestmessage

import (
	"encoding/base64"
	"strings"
	"unicode/utf8"
)

const (
	MaxText         = 16000
	MaxImage        = 2 << 20
	MaxEncodedImage = (MaxImage + 2) / 3 * 4
	// Go may escape each byte of a caption six times. The base64 alphabet
	// needs no escaping. Both HTTP hops use the same envelope bound.
	MaxBody = 6*MaxText + MaxEncodedImage + 256
	// State adds the participant queue to the existing native facts budget.
	MaxQueueImages = 2 * MaxEncodedImage
	MaxState       = (4 << 20) + MaxQueueImages + 32*6*MaxText + (64 << 10)
	// UndeliveredHeader opts shared state reads into an enum value that
	// previous pages' closed schemas reject. It conveys no authority.
	UndeliveredHeader = "X-Open-Habitat-Participant-Undelivered"
)

type Image struct {
	MediaType string `json:"media_type"`
	Data      string `json:"data"`
}

type Send struct {
	Text  string `json:"text"`
	Image *Image `json:"image,omitempty"`
}

func (s Send) ValidText() bool {
	return len(s.Text) <= MaxText && utf8.ValidString(s.Text) && !strings.ContainsRune(s.Text, 0) &&
		(s.Image != nil || strings.TrimSpace(s.Text) != "")
}

// Decode accepts canonical inline bytes, not a path, URL, or attachment ID.
func (i Image) Decode() ([]byte, bool) {
	switch i.MediaType {
	case "image/png", "image/jpeg", "image/gif", "image/webp":
	default:
		return nil, false
	}
	if len(i.Data) == 0 || len(i.Data) > MaxEncodedImage || strings.ContainsAny(i.Data, "\r\n") {
		return nil, false
	}
	data, err := base64.StdEncoding.Strict().DecodeString(i.Data)
	return data, err == nil && len(data) > 0 && len(data) <= MaxImage
}
