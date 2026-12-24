//go:build linux && !newest_release_trial

package host

func trialPayloadPaths(string, uint32) ([]string, error) { return nil, nil }
