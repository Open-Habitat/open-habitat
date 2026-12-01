//go:build !linux

package cli

func secretsCommand(args []string) (any, error) {
	if len(args) != 3 || args[0] != "exec" || args[1] != "--person" || args[2] == "" {
		return nil, usage("expected secrets exec --person <name>")
	}
	return nil, system("unsupported_platform", "secrets companion requires Linux")
}
