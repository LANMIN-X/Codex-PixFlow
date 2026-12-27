package codex

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"testing"
	"time"
)

func TestMain(m *testing.M) {
	if msg := os.Getenv("PIXF_TEST_JSONL"); msg != "" {
		switch os.Args[1] {
		case "login":
			if login := os.Getenv("PIXF_TEST_LOGIN"); login != "" {
				fmt.Println(login)
				return
			}
			fmt.Println("Logged in using ChatGPT")
		case "app-server":
			dec := json.NewDecoder(os.Stdin)
			enc := json.NewEncoder(os.Stdout)
			for {
				var req object
				if dec.Decode(&req) != nil {
					return
				}
				if req["id"] == nil {
					continue
				}
				reply := object{"id": req["id"], "result": object{}}
				if req["method"] == "account/read" {
					reply["result"] = object{"account": object{"type": "chatgpt"}}
					if msg == "signed-out" {
						reply["result"] = object{"account": nil, "requiresOpenaiAuth": true}
					}
					if msg == "legacy" {
						reply["result"] = object{"account": nil}
					}
				}
				if req["method"] == "account/rateLimits/read" {
					if msg == "stall" {
						time.Sleep(30 * time.Second)
					}
					if msg != "ok" {
						reply["error"] = object{"message": msg, "code": -32603}
					}
				}
				enc.Encode(reply)
			}
		case "exec":
			if os.Args[2] == "--help" {
				fmt.Println("--ignore-user-config")
				return
			}
			fmt.Println(msg)
			if os.Getenv("PIXF_TEST_HANG") != "" {
				time.Sleep(30 * time.Second)
			}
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

func TestPreflight(t *testing.T) {
	exe, err := os.Executable()
	if err != nil {
		t.Fatal(err)
	}
	c := CLI{Path: exe, Dir: t.TempDir()}
	for _, tc := range []struct {
		login, reply string
		want         error
	}{
		{"Not logged in to ChatGPT", "ok", errLogin},
		{"Logged in using an API key", "ok", errLogin},
		{"", "401 Unauthorized", errLogin},
		{"", "signed-out", errLogin},
		{"", "legacy", nil},
		{"", "403 unsupported_country", errRegion},
		{"", "error sending request: connection timed out", errNetwork},
		{"", "method not found", nil},
		{"", "ok", nil},
	} {
		t.Setenv("PIXF_TEST_LOGIN", tc.login)
		t.Setenv("PIXF_TEST_JSONL", tc.reply)
		if err := c.Validate(t.Context(), "", ""); !errors.Is(err, tc.want) {
			t.Errorf("%v: %v", tc, err)
		}
	}
	t.Setenv("PIXF_TEST_JSONL", "stall")
	ctx, cancel := context.WithTimeout(t.Context(), 250*time.Millisecond)
	defer cancel()
	if err := c.Validate(ctx, "", ""); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatal(err)
	}
}
func TestConnectionErrorStopsRetries(t *testing.T) {
	exe, _ := os.Executable()
	c := CLI{Path: exe, Dir: t.TempDir()}
	t.Setenv("CODEX_HOME", c.Dir)
	t.Setenv("PIXF_TEST_HANG", "1")
	for _, msg := range []string{"401 Unauthorized", "error sending request: connection timed out", "Reconnecting... 2/5"} {
		t.Setenv("PIXF_TEST_JSONL", fmt.Sprintf(`{"type":"error","message":%q}`, msg))
		ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
		result, err := c.Run(ctx, Request{Generate: true})
		cancel()
		if !(errors.Is(err, errLogin) || errors.Is(err, errNetwork)) || result.Receipt["denied"] == true {
			t.Fatalf("%s %v %#v", msg, err, result.Receipt)
		}
	}
}
