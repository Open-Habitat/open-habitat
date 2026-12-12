//go:build linux

package daemon

import (
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"

	"github.com/open-habitat/open-habitat/runtime/core/providerregistry"
)

// One background-model policy for recaps and automatic titles
// (background-model.mjs). The recap extension imports it as a sibling file;
// the title helper, run with node -e, imports it from a data URL.
//
//go:embed background-model.mjs
var backgroundModelTemplate string

var backgroundModelPolicy = func() []byte {
	ids := []string{}
	for _, route := range providerregistry.Routes() {
		if route.InteractiveOnly {
			ids = append(ids, route.Provider)
		}
	}
	encoded, _ := json.Marshal(ids)
	return []byte(strings.Replace(backgroundModelTemplate, "/* interactive-only providers */ []", string(encoded), 1))
}()

var backgroundModelURL = "data:text/javascript;base64," + base64.StdEncoding.EncodeToString(backgroundModelPolicy)

func installBackgroundModel(dir string) error {
	return os.WriteFile(filepath.Join(dir, "background-model.mjs"), backgroundModelPolicy, 0600)
}
