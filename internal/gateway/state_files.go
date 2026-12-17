package gateway

import (
	"os"
	"time"
)

func syncDir(dir string) error {
	d, e := os.Open(dir)
	if e != nil {
		return e
	}
	defer d.Close()
	return d.Sync()
}

func validRFC3339(s string) bool {
	at, e := time.Parse(time.RFC3339, s)
	return e == nil && at.UTC().Format(time.RFC3339) == s
}
