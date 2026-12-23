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

// The recap extension imports the shared policy as a sibling file;
// standalone helpers import the same policy from a data URL.
//
//go:embed background-model.mjs
var backgroundModelTemplate string

var backgroundModelPolicy = backgroundModelPolicyWithout(nil)

func backgroundModelPolicyWithout(off []string) []byte {
	ids := append([]string{}, off...)
	for _, route := range providerregistry.Routes() {
		if providerregistry.IsInteractiveOnly(route.Provider) {
			ids = append(ids, route.Provider)
		}
	}
	encoded, _ := json.Marshal(ids)
	return []byte(strings.Replace(backgroundModelTemplate, "/* interactive-only providers */ []", string(encoded), 1))
}

var backgroundModelURL = "data:text/javascript;base64," + base64.StdEncoding.EncodeToString(backgroundModelPolicy)

// backgroundModelURLWithout is the same policy for one helper run, with the
// routes a site rule pauses left out as well.
func backgroundModelURLWithout(off []string) string {
	if len(off) == 0 {
		return backgroundModelURL
	}
	return "data:text/javascript;base64," + base64.StdEncoding.EncodeToString(backgroundModelPolicyWithout(off))
}

func installBackgroundModel(dir string) error {
	return os.WriteFile(filepath.Join(dir, "background-model.mjs"), backgroundModelPolicy, 0600)
}
