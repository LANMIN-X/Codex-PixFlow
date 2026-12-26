package main

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestRevealActiveAPIKey(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("plaintext fixture")
	}
	home := t.TempDir()
	t.Setenv("FLOW_DATA", home)
	revision := strings.Repeat("a", 32)
	fixture := `{"active":"","profiles":{"":{"key":"fixture-local-only","revision":"` + revision + `","model":"example","quality":"auto"}}}`
	if err := os.WriteFile(filepath.Join(home, "images-api.json"), []byte(fixture), 0600); err != nil {
		t.Fatal(err)
	}
	if value, err := (&Storage{}).RevealAPIKey(revision); err != nil || value != "fixture-local-only" {
		t.Fatal("cannot reveal fixture key", err)
	}
	if value, err := (&Storage{}).RevealAPIKey(strings.Repeat("b", 32)); err == nil || value != "" {
		t.Fatal("stale revision accepted")
	}
}
