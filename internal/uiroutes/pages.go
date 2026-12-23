package uiroutes

import (
	_ "embed"
	"encoding/json"
	"strings"
)

// pages.json is the one list of addresses the browser handles. The browser
// builds its router from it (web/src/app/pageRoutes.tsx) and the gateway
// answers a load of each with the app's shell. `/x/*` is `/x` and everything
// below it, as in the browser's router.
//
//go:embed pages.json
var pagesJSON []byte

var pages = func() (table struct {
	App        []string          `json:"app"`
	Standalone map[string]string `json:"standalone"`
}) {
	if err := json.Unmarshal(pagesJSON, &table); err != nil {
		panic(err)
	}
	return table
}()

// IsPage says that the browser handles the address. It looks at the form
// only: whether what the address names exists, or whose it is, is for the
// API the page then reads.
func IsPage(path string) bool {
	if _, ok := pages.Standalone[path]; ok {
		return true
	}
	for _, page := range pages.App {
		base, below := strings.CutSuffix(page, "/*")
		if path == base || below && strings.HasPrefix(path, base+"/") {
			return true
		}
	}
	return false
}
