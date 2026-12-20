package provision

import (
	"encoding/json"
	"unicode/utf8"

	"github.com/open-habitat/open-habitat/internal/siterules"
)

const OpSiteTextSet = "site_text_set"
const SiteTextConflict Failure = "site_text_conflict"

type SiteTextEdit struct {
	Revision uint64 `json:"revision"`
	Text     string `json:"text"`
}

func validSiteTextRequest(r Request) bool {
	return r.Version == 1 && r.Provider == "github" && r.ID == "0" && subjectID(r.Actor) &&
		r.SiteText != nil && r.SiteText.Revision != 0 && siterules.ValidSiteText(r.SiteText.Text)
}

func validSiteTextEdit(raw json.RawMessage) bool {
	fields, err := object(raw, "revision", "text")
	return err == nil && utf8.Valid(raw) && len(fields["revision"]) > 0 && len(fields["text"]) > 0 && fields["text"][0] == '"'
}
