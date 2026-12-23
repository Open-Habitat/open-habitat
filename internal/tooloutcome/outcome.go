// Package tooloutcome carries the small set of Habitat relay outcomes that the
// conversation may display. It carries no provider data or recovery authority.
package tooloutcome

const (
	Key            = "open-habitat/tool-outcome"
	MicrosoftWrite = "microsoft_write_unknown"
	MicrosoftRead  = "microsoft_read_failed"
	MicrosoftStart = "microsoft_start_failed"
	MicrosoftQueue = "microsoft_queue_full"
	// The person's own setting refused the call, or their protected Microsoft
	// login needs renewing (ADR 0049). Nothing went to Microsoft.
	MicrosoftNotAllowed     = "microsoft_not_allowed"
	MicrosoftSignInRequired = "microsoft_sign_in_required"
	// The organisation has not granted it, which the person cannot change.
	MicrosoftNotGranted = "microsoft_not_granted"
	SignalDelivery      = "signal_delivery_unknown"
	WhatsAppDelivery    = "whatsapp_delivery_unknown"
)

// MCP attaches typed evidence alongside the original agent-facing content.
func MCP(outcome, text string) map[string]any {
	return map[string]any{
		"content":           []map[string]string{{"type": "text", "text": text}},
		"isError":           true,
		"structuredContent": map[string]string{Key: outcome},
	}
}
