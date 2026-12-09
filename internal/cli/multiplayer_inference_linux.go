//go:build linux

package cli

import (
	"context"
	"net"
	"os"
	"os/user"
	"strconv"
	"time"

	"github.com/open-habitat/open-habitat/internal/provision"
	"golang.org/x/sys/unix"
)

const multiplayerSocket = "/run/open-habitat-multiplayer/inference.sock"

func listenMultiplayer() (*net.UnixListener, error) {
	// The parent is systemd's service-specific RuntimeDirectory. Never
	// unlink a socket that may belong to a running instance.
	ln, err := net.ListenUnix("unix", &net.UnixAddr{Name: multiplayerSocket, Net: "unix"})
	if err != nil {
		return nil, err
	}
	if err := os.Chmod(multiplayerSocket, 0666); err != nil {
		_ = ln.Close()
		return nil, err
	}
	return ln, nil
}

func multiplayerPeer(ctx context.Context, conn *net.UnixConn) bool {
	sc, err := conn.SyscallConn()
	if err != nil {
		return false
	}
	var peer *unix.Ucred
	if err := sc.Control(func(fd uintptr) { peer, _ = unix.GetsockoptUcred(int(fd), unix.SOL_SOCKET, unix.SO_PEERCRED) }); err != nil || peer == nil || peer.Uid == 0 {
		return false
	}
	id := strconv.FormatUint(uint64(peer.Uid), 10)
	account, err := user.LookupId(id)
	if err != nil || account.Uid != id {
		return false
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	broker := gatewayBroker{}
	users, err := broker.ListBound(ctx)
	if err != nil {
		return false
	}
	for _, bound := range users {
		if bound.Username != account.Username {
			continue
		}
		// Check admission and route again; do not rely on the list when an
		// account is concurrently withdrawn or mapped to another UID.
		reply, err := (provision.Client{SocketPath: provision.BrokerSocket, SocketOwnerUID: 0}).Exchange(ctx, provision.Request{Version: 1, Operation: "authorize", Provider: provision.ProviderOf(bound.ID), ID: bound.ID})
		return err == nil && reply.Failure == "" && reply.Route != nil && reply.Route.UID == peer.Uid && reply.Route.Username == account.Username
	}
	return false
}
