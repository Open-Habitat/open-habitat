//go:build linux

package cli

import (
	"bufio"
	"encoding/json"
	"errors"
	"net"
	"testing"
	"time"

	"github.com/open-habitat/open-habitat/internal/browserhost"
	"github.com/open-habitat/open-habitat/internal/wsframe"
)

func TestBrowserSelectionUsesNativeInput(t *testing.T) {
	for _, tc := range []struct {
		name, text string
		refused    bool
	}{
		{"text", "<b>ä 🦊</b>\n", false},
		{"clear", "", false},
		{"person-control", "do not retry", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			server, client := net.Pipe()
			defer server.Close()
			defer client.Close()
			client.SetDeadline(time.Now().Add(5 * time.Second))
			server.SetDeadline(time.Now().Add(5 * time.Second))
			type request struct {
				ID     int            `json:"id"`
				Method string         `json:"method"`
				Params map[string]any `json:"params"`
			}
			requests := make(chan []request, 1)
			go func() {
				var seen []request
				defer func() { requests <- seen }()
				r := bufio.NewReader(server)
				count := 1
				if tc.text == "" {
					count = 2
				}
				for i := 0; i < count; i++ {
					f, err := wsframe.ReadFrame(r, 1<<20, true)
					if err != nil {
						return
					}
					var req request
					if json.Unmarshal(f.Payload, &req) != nil {
						return
					}
					seen = append(seen, req)
					reply := map[string]any{"id": req.ID, "result": map[string]any{}}
					if tc.refused {
						reply = map[string]any{"id": req.ID, "error": map[string]any{"message": browserhost.PersonTookControl}}
					}
					b, _ := json.Marshal(reply)
					if _, err := server.Write(wsframe.AppendFrame(nil, wsframe.OpText, b, false)); err != nil {
						return
					}
				}
			}()
			c := &browserCDP{conn: client, reader: bufio.NewReader(client)}
			err := c.replaceBrowserSelection(tc.text)
			if tc.refused {
				var cli *cliError
				if !errors.As(err, &cli) || cli.code != "browser_person_took_control" {
					t.Fatalf("control refusal: %v", err)
				}
			} else if err != nil {
				t.Fatal(err)
			}
			seen := <-requests
			if tc.text != "" {
				if len(seen) != 1 || seen[0].Method != "Input.insertText" || seen[0].Params["text"] != tc.text {
					t.Fatalf("native text insertion: %+v", seen)
				}
			} else {
				if len(seen) != 2 {
					t.Fatalf("clear events: %+v", seen)
				}
				for i, kind := range []string{"keyDown", "keyUp"} {
					if seen[i].Method != "Input.dispatchKeyEvent" || seen[i].Params["type"] != kind || seen[i].Params["key"] != "Backspace" {
						t.Fatalf("native deletion: %+v", seen)
					}
				}
			}
		})
	}
}
