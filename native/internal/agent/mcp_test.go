package agent

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
)

func TestStdioProtocol(t *testing.T) {
	messages := []string{
		`{"jsonrpc":"2.0","method":"initialize","id":9007199254740993,"params":{"protocolVersion":"2024-11-05"}}`,
		`{"jsonrpc":"2.0","method":"notifications/initialized"}`,
		`?`,
		`{"jsonrpc":"2.0","method":"tools/list","id":2}`,
		`{"jsonrpc":"2.0","method":"tools/call","params":{"name":"pixflow_discover","arguments":{"action":"apply"}},"id":3}`,
	}
	var output bytes.Buffer
	if err := (Client{}).Serve(strings.NewReader(strings.Join(messages, "\n")), &output); err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimSpace(output.String()), "\n")
	if len(lines) != 4 {
		t.Fatal(output.String())
	}
	for i, want := range []string{"9007199254740993", "-32700", "pixflow_discover", "isError"} {
		if !json.Valid([]byte(lines[i])) || !strings.Contains(lines[i], want) {
			t.Error(lines[i])
		}
	}
}
