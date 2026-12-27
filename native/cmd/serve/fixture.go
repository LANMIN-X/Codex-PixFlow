package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"os"
	"slices"
	"strings"
)

const fixtureKey = "offline-local-fixture"
const fixtureModel = "offline-demo"

func sample() []byte {
	im := image.NewNRGBA(image.Rect(0, 0, 128, 96))
	for y := 0; y < 96; y++ {
		for x := 0; x < 128; x++ {
			im.SetNRGBA(x, y, color.NRGBA{byte(2 * x), byte(2 * y), byte((x*71 + y*67) % 251), 255})
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, im); err != nil {
		panic(err)
	}
	return buf.Bytes()
}
func fixture() {
	if len(os.Args) < 2 {
		os.Exit(2)
	}
	switch os.Args[1] {
	case "features":
		fmt.Println("image_generation stable true")
	case "--version":
		fmt.Println("codex-cli offline-fixture")
	case "login":
		if os.Getenv("PIXF_TEST_PREFLIGHT") == "login" {
			fmt.Println("Not logged in to ChatGPT")
			return
		}
		fmt.Println("Logged in using ChatGPT (offline fixture)")
	case "app-server":
		fixtureRPC()
	case "exec":
		if slices.Contains(os.Args, "--help") {
			fmt.Println("--ignore-user-config\n--image-model <MODEL> [possible values: offline-image]")
			return
		}
		prompt, err := io.ReadAll(io.LimitReader(os.Stdin, 1<<20))
		if err != nil || !slices.Contains(os.Args, "--ignore-user-config") {
			os.Exit(2)
		}
		out := json.NewEncoder(os.Stdout)
		if strings.Contains(string(prompt), "fixture-request-refusal") {
			out.Encode(object{"type": "turn.failed", "error": object{"message": "moderation refusal"}})
			os.Exit(1)
		}
		if slices.Contains(os.Args, "--output-last-message") {
			if err := os.WriteFile("answer.txt", []byte("离线模拟回答"), 0600); err != nil {
				os.Exit(1)
			}
		} else {
			data := sample()
			if slices.Contains(os.Args, "-i") {
				// Only the service's own fixed filename is used; the CLI never resolves
				// paths or executes directives supplied inside a prompt.
				if raw, err := os.ReadFile("input0.png"); err == nil {
					data = raw
				}
			}
			out.Encode(object{"type": "item.completed", "item": object{"type": "image_generation", "status": "completed", "result": base64.StdEncoding.EncodeToString(data)}})
		}
		out.Encode(object{"type": "turn.completed", "model": fixtureModel, "usage": object{"input_tokens": 100, "output_tokens": 20}})
	default:
		os.Exit(2)
	}
}
func fixtureRPC() {
	dec, enc := json.NewDecoder(os.Stdin), json.NewEncoder(os.Stdout)
	for {
		var m object
		if dec.Decode(&m) != nil {
			return
		}
		if m["id"] == nil {
			continue
		}
		var result object
		switch m["method"] {
		case "initialize":
			result = object{"userAgent": "pixflow-offline"}
		case "account/read":
			result = object{"account": object{"type": "chatgpt", "email": "offline@example.invalid", "planType": "offline"}}
		case "account/rateLimits/read":
			if os.Getenv("PIXF_TEST_PREFLIGHT") == "network" {
				enc.Encode(object{"id": m["id"], "error": object{"code": -32603, "message": "error sending request: connection timed out"}})
				continue
			}
			result = object{"rateLimits": object{"primary": object{"usedPercent": 25, "windowDurationMins": 300}}}
		case "model/list":
			result = object{"data": []object{{"model": fixtureModel, "displayName": "Offline fixture", "isDefault": true, "supportedReasoningEfforts": []object{{"reasoningEffort": "low"}}}}}
		default:
			os.Exit(2)
		}
		if enc.Encode(object{"id": m["id"], "result": result}) != nil {
			return
		}
	}
}
