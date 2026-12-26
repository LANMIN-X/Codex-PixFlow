package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"maps"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// Generate throwaway keys and sign the real staged node definitions. Neither
// the vendor downloads nor the macOS or Windows signing key are needed.
func testResources(t *testing.T, mac, release bool, res, snapshot string) {
	t.Helper()
	stage(res, mac)
	mkdir(snapshot)
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	must(err)
	channel := winChannel
	if mac {
		channel = macChannel
	}
	e := nodeEnvelope(res, channel)
	message := fmt.Sprintf("Codex PixFlow nodes\n%s\n%d\n%s\n%s", channel, e.API, e.Version, e.Source)
	e.Signature = base64.StdEncoding.EncodeToString(ed25519.Sign(priv, []byte(message)))
	name := "nodes-" + channel + ".json"
	save(filepath.Join(res, name), jsonData(e))
	save(filepath.Join(snapshot, name), jsonData(e))
	key := []byte(base64.StdEncoding.EncodeToString(pub) + "\n")
	save(filepath.Join(res, "native", "update.pub"), key)
	meta := lock{SourceCommit: head(), ResourcesCommit: catalogCommit, SHA: maps.Clone(catalogHashes), NodeChannel: channel, NodeVersion: e.Version, WorkflowVersion: versionOf(read(filepath.Join(res, "frontend", "workflows.json"))), StyleVersion: "3.1.2"}
	meta.SHA[name] = sha(jsonData(e))
	if mac {
		save(filepath.Join(native, "update.pub"), key)
		save(filepath.Join(res, "bin", "pixflow"), []byte("fixture"))
		save(filepath.Join(res, "..", "MacOS", "ImageFlow"), []byte("fixture"))
		save(filepath.Join(res, "..", "MacOS", "PixDepth"), []byte("fixture"))
	} else {
		save(filepath.Join(res, "bin", "pixflow.exe"), []byte("fixture"))
		save(filepath.Join(res, "..", appName+".exe"), []byte("fixture"))
		preview := !release
		meta.Platform = "windows-x64"
		meta.Preview = &preview
		meta.NodeUpdates = &release
		meta.ApplicationUpdates = &release
		keyName := "preview.pub"
		meta.Signing = "ephemeral-test-key"
		if release {
			keyName = "windows.pub"
			meta.Signing = "windows-ed25519"
			save(filepath.Join(native, "windows", "update.pub"), key)
			save(filepath.Join(res, "windows-release"), []byte(winRev))
		}
		meta.SHA[keyName] = sha(key)
		save(filepath.Join(snapshot, keyName), key)
	}
	save(filepath.Join(res, bundleLock), jsonData(meta))
	save(filepath.Join(snapshot, bundleLock), jsonData(meta))
}

func TestDualPlatformResources(t *testing.T) {
	oldNative, oldRoot, oldDist, oldWork, oldVersion, oldName, oldDeps := native, root, dist, work, version, winName, dependencies
	t.Cleanup(func() {
		native, root, dist, work, version, winName, dependencies = oldNative, oldRoot, oldDist, oldWork, oldVersion, oldName, oldDeps
	})
	const styleStub = `{"version":"3.1.2"}`
	originalHash := catalogHashes[styleFile]
	catalogHashes[styleFile] = sha([]byte(styleStub))
	t.Cleanup(func() { catalogHashes[styleFile] = originalHash })
	t.Setenv("PIXF_CANDIDATE", "")
	root = absolute("../../..")
	work = t.TempDir()
	dist = filepath.Join(work, "dist")
	// The public-key fixtures live under a temporary native directory. Never
	// replace any key in the real checkout.
	native = filepath.Join(work, "build-tools")
	copyFile(filepath.Join(root, "native", "verify-nodes.cjs"), filepath.Join(native, "verify-nodes.cjs"))
	copyFile(filepath.Join(root, "native", "windows", "update.pub"), filepath.Join(native, "windows", "update.pub"))
	version = strings.TrimSpace(string(read(filepath.Join(root, "VERSION"))))
	winName = "test"
	dependencies = nil
	mac := filepath.Join(dist, appName+".app", "Contents", "Resources")
	windows := filepath.Join(work, "windows", "Resources")
	testResources(t, true, false, mac, filepath.Join(dist, "mac-resources"))
	testResources(t, false, false, windows, filepath.Join(dist, "windows-resources"))
	first := verifyResources(mac, true, false)
	second := verifyResources(windows, false, false)
	if !maps.Equal(first.Files, second.Files) || first.SourceCommit != second.SourceCommit {
		t.Fatal("shared resources diverged")
	}
	for _, file := range []string{"frontend/app.js", "frontend/workflows.json", "frontend/nodes/library.json", "nodes-pixflow-windows-1.json", "native/update.pub"} {
		path := filepath.Join(windows, file)
		old := read(path)
		save(path, []byte("changed"))
		rejected(t, "", func() { verifyResources(windows, false, false) })
		save(path, old)
	}
	var meta lock
	path := filepath.Join(windows, bundleLock)
	original := read(path)
	for _, mutate := range []func(*lock){
		func(l *lock) { l.NodeChannel = macChannel },
		func(l *lock) { l.ApplicationUpdates = nil },
		func(l *lock) { l.NodeUpdates = new(true) },
		func(l *lock) { l.SourceCommit = strings.Repeat("0", 40) },
		func(l *lock) { l.SHA[styleFile] = "wrong" },
	} {
		loadJSON(path, &meta)
		mutate(&meta)
		save(path, jsonData(meta))
		rejected(t, "", func() { verifyResources(windows, false, false) })
		save(path, original)
	}
	archive := filepath.Join(dist, winName+"-preview.zip")
	sum := pack(filepath.Dir(windows), archive)
	for _, side := range []string{"mac-resources", "windows-resources"} {
		save(filepath.Join(dist, side, styleFile), []byte(styleStub))
		copyFile(filepath.Join(root, "frontend", "workflows.json"), filepath.Join(dist, side, workflowFile))
	}
	verifyDesktop()
	unpack(archive, sum, filepath.Join(work, "roundtrip"))
	verifyResources(filepath.Join(work, "roundtrip", "Resources"), false, false)
	release := filepath.Join(work, "release", "Resources")
	testResources(t, false, true, release, filepath.Join(work, "release-assets"))
	verifyResources(release, false, true)
	rejected(t, "", func() { verifyResources(release, false, false) })
	save(filepath.Join(release, "runtime-candidate"), []byte("unexpected"))
	rejected(t, "", func() { verifyResources(release, false, true) })
	if _, err := os.Stat(filepath.Join(mac, "runtime")); !os.IsNotExist(err) {
		t.Fatal("embedded interpreter directory")
	}
}
