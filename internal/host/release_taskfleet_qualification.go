package host

// TaskfleetRouterQualification v1 attests a forward isolated-5/router-only-v1
// replacement on the manifest's platform. It does not qualify initial home
// admission or rollback. The manifest digest, not a version probe, authenticates it.
type TaskfleetRouterQualification struct {
	ContractVersion    int    `json:"contract_version"`
	PredecessorVersion string `json:"predecessor_version"`
	PredecessorSHA     string `json:"predecessor_sha256"`
	SuccessorVersion   string `json:"successor_version"`
	SuccessorSHA       string `json:"successor_sha256"`
}

// Add exact executable pairs only after the native continuity matrix passes
// on that platform.
var qualifiedTaskfleetRouters = map[string][]TaskfleetRouterQualification{
	"ubuntu-24.04-amd64": {
		{1, "0.34.0", "197ea2c01904580d156dfd15512abbebf46351fd5dfbfab2ed75189776db353c",
			"0.36.0", "80c2f8f42088875448a37238a60030df3e0979261613ac81bbde8e41feb8b58a"},
		{1, "0.36.0", "80c2f8f42088875448a37238a60030df3e0979261613ac81bbde8e41feb8b58a",
			"0.37.0", "5b472de65fab91f4ada7697e6bca88e39112de716fb8a9ceae409fcdb2a56c7e"},
	},
}

// QualifyTaskfleetRouter derives release metadata from qualified pairs, never
// from equal schema numbers or from operator-supplied qualification input.
func QualifyTaskfleetRouter(m ReleaseManifest) *TaskfleetRouterQualification {
	for _, q := range qualifiedTaskfleetRouters[m.Platform] {
		if q.matchesClosure(m) {
			return &q
		}
	}
	return nil
}

func (q TaskfleetRouterQualification) matches(m ReleaseManifest) bool {
	qualified := QualifyTaskfleetRouter(m)
	return qualified != nil && q == *qualified
}

func (q TaskfleetRouterQualification) matchesClosure(m ReleaseManifest) bool {
	version, path, digest := taskfleetPin(m)
	if q.ContractVersion != 1 || path != isolatedTaskfleetFile || version != q.SuccessorVersion || digest != q.SuccessorSHA ||
		!digestRE.MatchString(q.SuccessorSHA) || !digestRE.MatchString(q.PredecessorSHA) || q.SuccessorSHA == q.PredecessorSHA ||
		taskfleetRouterOnlyPredecessor(version) != q.PredecessorVersion || q.PredecessorVersion == "" {
		return false
	}
	if m.Upgrade != nil && m.Upgrade.TaskfleetCutover != nil {
		return *m.Upgrade.TaskfleetCutover == (TaskfleetCutover{1, "isolated-5", "router-only-v1", q.PredecessorSHA, q.SuccessorSHA})
	}
	return true
}
