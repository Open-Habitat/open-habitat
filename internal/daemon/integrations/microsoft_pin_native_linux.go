package integrations

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"regexp"
	"strings"
	"time"

	"golang.org/x/sys/unix"
)

var (
	errMicrosoftPinBinding = errors.New("Microsoft folder connection is not eligible")
	errMicrosoftPinLegacy  = errors.New("Microsoft drive already has a legacy sync")
)

var microsoftPinLocalID = regexp.MustCompile("^" + microsoftSiteGUID + "$")

// A display address is not a pin identity. A subsequent inventory must match
// the same application, permission level, account, drive and folder.
type microsoftPinBinding struct {
	app           MicrosoftApp
	level         Level
	home, local   string
	drive, folder string
}

type microsoftPinNativeRecord struct {
	ID     string               `json:"id"`
	Parent string               `json:"parent_id"`
	Kind   microsoftPinItemKind `json:"kind"`
	Name   string               `json:"name"`
	ETag   string               `json:"etag"`
	Size   *uint64              `json:"size"`
}

// microsoftPinInventory is a private metadata read, not an admission or a
// membership proof for writes. Callers must resolve the folder choice on the
// server before reaching here. No HTTP, agent-tool or job entry calls it yet.
// A later lifecycle also has to cancel and join transfers before changing the
// native registration; the lock below protects only this bounded cache user.
func (m *microsoft) microsoftPinInventory(ctx context.Context, env Env, key, drive, folder string, previous *microsoftPinBinding) (microsoftPinBinding, map[string]microsoftPinItem, error) {
	var empty microsoftPinBinding
	if !validMicrosoftName(key) || !microsoftDriveID.MatchString(drive) || !microsoftDriveID.MatchString(folder) {
		return empty, nil, errMicrosoftPinBinding
	}
	if err := ctx.Err(); err != nil {
		return empty, nil, err
	}
	// An interrupted legacy first pass can hold native for a long time.
	// An inventory request should retry rather than queue without a deadline.
	if !m.native.TryLock() {
		return empty, nil, errMicrosoftPinIncomplete
	}
	defer m.native.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	binding, cmd, err := microsoftPinPrepare(ctx, env, key, drive, folder, previous)
	if err != nil {
		return empty, nil, err
	}
	cmd.Args = []string{"pin-inventory"}
	input, _ := json.Marshal(binding.selectors())
	data, err := func() ([]byte, error) {
		resume, err := m.pauseMicrosoftPinSlot(ctx)
		if err != nil {
			return nil, err
		}
		defer resume()
		return env.runBounded(ctx, cmd, bytes.NewReader(input), 20<<20)
	}()
	if ctx.Err() != nil {
		return empty, nil, ctx.Err()
	}
	if err != nil {
		return empty, nil, errMicrosoftPinIncomplete
	}
	var reply struct {
		State   string                     `json:"state"`
		Local   string                     `json:"local_account_id"`
		Root    string                     `json:"root_id"`
		Records []microsoftPinNativeRecord `json:"records"`
	}
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&reply) != nil || decoder.Decode(new(any)) != io.EOF {
		return empty, nil, errMicrosoftPinIncomplete
	}
	switch reply.State {
	case "ok":
	case "refused", "outside_tenant", "read_only":
		return empty, nil, errMicrosoftPinBinding
	case "limit":
		return empty, nil, errMicrosoftPinScanLimit
	default:
		// These may be transient; never return partial results or infer a
		// removal. Cursor recovery and Retry-After belong to the polling cut.
		return empty, nil, errMicrosoftPinIncomplete
	}
	if !microsoftPinLocalID.MatchString(reply.Local) || (binding.local != "" && binding.local != reply.Local) || !microsoftDriveID.MatchString(reply.Root) {
		return empty, nil, errMicrosoftPinBinding
	}
	binding.local = reply.Local
	const maxRecords = 12000 // same private batch budget as the adapter
	if len(reply.Records) > maxRecords {
		return empty, nil, errMicrosoftPinScanLimit
	}
	members, err := microsoftPinSnapshot(ctx, reply.Root, folder, 1, maxRecords, func(context.Context) (microsoftPinPage, error) {
		// The adapter emits one bounded sequence only after validating its
		// terminal delta link; repeated IDs still cross the wire in order.
		batch := microsoftPinPage{terminal: true, items: make([]microsoftPinItem, 0, len(reply.Records))}
		for _, r := range reply.Records {
			if !microsoftDriveID.MatchString(r.ID) || (r.Parent != "" && !microsoftDriveID.MatchString(r.Parent)) ||
				r.Kind < microsoftPinFile || r.Kind > microsoftPinUnsupported {
				return microsoftPinPage{}, errMicrosoftPinIncomplete
			}
			batch.items = append(batch.items, microsoftPinItem{id: r.ID, parentID: r.Parent, kind: r.Kind, name: r.Name, etag: r.ETag, size: r.Size})
		}
		return batch, nil
	})
	if err != nil {
		return empty, nil, err
	}
	return binding, members, nil
}

// Caller holds the native lock across binding validation and cache access.
func microsoftPinPrepare(ctx context.Context, env Env, key, drive, folder string, previous *microsoftPinBinding) (microsoftPinBinding, Command, error) {
	if !validMicrosoftName(key) || !microsoftDriveID.MatchString(drive) || !microsoftDriveID.MatchString(folder) {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	n, err := microsoftReadNative(env, key)
	if err != nil {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	app, level, reason, ok := microsoftAccountApp(env, key, n)
	pin := n.pin(key)
	if !ok || reason != "" || pin.home == "" || n.mcpClient == "" || !strings.EqualFold(n.mcpTenant, app.TenantID) ||
		(level != LevelFull && level != LevelNoSend) || !microsoftWritable("onedrive", microsoftGranted(strings.Fields(n.mcpAllowed))) {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	binding := microsoftPinBinding{app: app, level: level, home: pin.home, drive: drive, folder: folder}
	if previous != nil {
		binding.local = previous.local
		if !microsoftPinLocalID.MatchString(binding.local) || *previous != binding {
			return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
		}
	}
	if err := microsoftPinCheckLegacy(ctx, env, drive); err != nil {
		return microsoftPinBinding{}, Command{}, err
	}
	cmd, ok := microsoftMCPCommand(env, app, microsoftMCPDir+"/"+key, n.mcpAllowed, pin)
	adapter, found := env.Tool("microsoft-native")
	if !ok || !found {
		return microsoftPinBinding{}, Command{}, errMicrosoftPinBinding
	}
	cmd.Path = adapter
	return binding, cmd, nil
}

func (b microsoftPinBinding) selectors() map[string]string {
	req := map[string]string{"client_id": b.app.ClientID, "tenant_id": b.app.TenantID, "home_account_id": b.home, "drive_id": b.drive}
	if b.local != "" {
		req["local_account_id"] = b.local
	}
	return req
}

func (m *microsoft) pauseMicrosoftPinSlot(ctx context.Context) (func(), error) {
	m.muxMu.Lock()
	slot := m.mux
	m.muxMu.Unlock()
	// Only the daemon that owns the endpoint can exclude MCP cache writers.
	if slot == nil {
		return nil, errMicrosoftPinBinding
	}
	return slot.Pause(ctx)
}

// Read the actual legacy configs, not the presentation account list (which
// can hide a bare-address store during migration). A discovered alias without
// recovery selection or a first pass is not another writer.
const microsoftPinLegacyScanLimit = 256

func microsoftPinCheckLegacy(ctx context.Context, env Env, drive string) error {
	names, fd, err := listHomeDirN(env.Home, microsoftDir, microsoftPinLegacyScanLimit+1)
	if err != nil {
		return errMicrosoftPinBinding
	}
	if fd >= 0 {
		defer unix.Close(fd)
	}
	// Seeing no overlapping drive is evidence only if the listing was complete.
	if len(names) > microsoftPinLegacyScanLimit {
		return errMicrosoftPinScanLimit
	}
	for _, name := range names {
		if err := ctx.Err(); err != nil {
			return err
		}
		key, ok := strings.CutSuffix(name, ".conf")
		if !ok || !validMicrosoftAccount(key) {
			continue
		}
		data, err := readFileAt(fd, name, maxMicrosoftConfigRead)
		if err != nil {
			return errMicrosoftPinBinding
		}
		remotes, _, err := microsoftParseRoots(data, key)
		if err != nil {
			return errMicrosoftPinBinding
		}
		for _, remote := range remotes {
			if remote.DriveID == drive && microsoftKept(env, key, remote) {
				return errMicrosoftPinLegacy
			}
		}
	}
	return nil
}
