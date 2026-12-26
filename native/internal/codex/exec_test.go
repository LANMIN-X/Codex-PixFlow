package codex

import (
	"context"
	"fmt"
	"os"
	"testing"
)

func TestMain(m *testing.M) {
	if msg := os.Getenv("PIXF_TEST_JSONL"); msg != "" {
		switch os.Args[1] {
		case "login":
			fmt.Println("ChatGPT")
		case "exec":
			if os.Args[2] == "--help" {
				fmt.Println("--ignore-user-config")
				return
			}
			fmt.Println(msg)
			os.Exit(1)
		}
		return
	}
	os.Exit(m.Run())
}
func TestTileDiagnostic(t *testing.T) {
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	t.Setenv("CODEX_HOME", dir)
	for _, tc := range []struct {
		event, code string
		denied      bool
	}{
		{`{"type":"turn.failed","error":{"message":"connection refused","refusal":null},"prompt":"moderation"}`, "network", false},
		{`{"type":"turn.failed","error":{"status_code":429}}`, "rate-limit", false},
		{`{"type":"item.completed","item":{"type":"error","message":"insufficient_quota"}}`, "quota", false},
		{`{"type":"item.completed","item":{"type":"image_generation","status":"failed","error":{"code":"content_policy_violation"}}}`, "moderation", true},
		{`{"type":"item.completed","item":{"type":"agent_message","text":"Unable to generate the image because the tool is unavailable"}}`, "", false},
		{`{"type":"item.completed","item":{"type":"agent_message","text":"I cannot generate the image"}}`, "refusal", true},
	} {
		t.Setenv("PIXF_TEST_JSONL", tc.event)
		r, err := (CLI{Path: exe, Dir: dir}).Run(context.Background(), Request{Tile: true, Generate: true})
		if err == nil || text(r.Receipt["code"]) != tc.code || (r.Receipt["denied"] == true) != tc.denied {
			t.Errorf("%s: %v %v", tc.event, r.Receipt, err)
		}
	}
}
