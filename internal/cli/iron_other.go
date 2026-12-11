//go:build !linux

package cli

func ironCommand(args []string) (any, error) {
	return nil, system("unsupported_platform", "iron-proxy service requires Linux")
}
