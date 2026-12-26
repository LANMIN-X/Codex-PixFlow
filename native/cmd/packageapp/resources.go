package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io/fs"
	"maps"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"imageflow/internal/desktop"
	"imageflow/internal/library"
)

const (
	catalogCommit = "e6a98631d4ee511fe4f469e3f1b76242b2fb54b0"
	styleFile     = "style-catalog-pixflow-3.json"
	workflowFile  = "workflows-pixflow-general-2.json"
	sharedLock    = "shared-resources.json"
	bundleLock    = "resources-lock.json"
)

var catalogHashes = map[string]string{
	styleFile:    "99c82e6f9bca0ab18a32361aba01a14bd87b3281f2dd236dc22f73cb47b9d1a8",
	workflowFile: "f58b2460c3d10b01ff926dc35251a922a1da521dab91bae5da1d0ceda6436dc1",
}

type manifest struct {
	SourceCommit    string            `json:"sourceCommit"`
	ResourcesCommit string            `json:"resourcesCommit"`
	Catalogs        map[string]string `json:"catalogs"`
	Files           map[string]string `json:"files"`
}

type lock struct {
	SourceCommit       string            `json:"sourceCommit"`
	ResourcesCommit    string            `json:"resourcesCommit"`
	SHA                map[string]string `json:"sha256"`
	NodeChannel        string            `json:"nodeChannel"`
	NodeVersion        string            `json:"nodeVersion"`
	WorkflowVersion    string            `json:"workflowVersion"`
	StyleVersion       string            `json:"styleVersion"`
	Platform           string            `json:"platform,omitempty"`
	Preview            *bool             `json:"preview,omitempty"`
	ApplicationUpdates *bool             `json:"applicationUpdates,omitempty"`
	NodeUpdates        *bool             `json:"nodeUpdates,omitempty"`
	Signing            string            `json:"nodeSigning,omitempty"`
}
type envelope struct {
	Version   string `json:"version"`
	API       int    `json:"api"`
	Channel   string `json:"channel"`
	Source    string `json:"source"`
	Signature string `json:"signature,omitempty"`
}

func sharedManifest() manifest {
	result := manifest{head(), catalogCommit, maps.Clone(catalogHashes), make(map[string]string)}
	names := command(root, nil, nil, "git", "ls-files", "-z", "--", "VERSION", "BUILD", "frontend", "skills", "licenses", "native/brand/*.svg", "docs/GUIDE.md", "docs/V7.md")
	for _, name := range strings.Split(string(names), "\x00") {
		if name == "" {
			continue
		}
		require(fs.ValidPath(name) && !legacy(name), "非法共享文件 %s", name)
		full := filepath.Join(root, name)
		resolved, err := filepath.EvalSymlinks(full)
		must(err)
		require(full == resolved && regular(full), "资源路径包含链接 %s", full)
		result.Files[name] = digest(full)
	}
	require(result.Files["frontend/workflows.json"] == catalogHashes[workflowFile], "内置模板与固定目录摘要不符")
	for _, name := range []string{"VERSION", "BUILD", "frontend/index.html", "frontend/nodes/library.json", "skills/pixflow/SKILL.md"} {
		require(result.Files[name] != "", "缺少受版本控制的共享资源 %s", name)
	}
	return result
}
func legacy(name string) bool {
	name = strings.ToLower(filepath.ToSlash(name))
	return strings.HasPrefix(name, "backend/") || strings.HasPrefix(name, "runtime/") || strings.HasSuffix(name, ".py") || strings.HasSuffix(name, ".pyc") || strings.HasSuffix(name, ".pyd") || strings.HasSuffix(name, ".whl") || strings.Contains(name, "/python3") || strings.Contains(name, "/libpython")
}
func stage(dest string, mac bool) {
	share := sharedManifest()
	for name := range share.Files {
		copyFile(filepath.Join(root, name), filepath.Join(dest, name))
	}
	extras := map[string]string{"docs/WINDOWS.md": "docs/WINDOWS.md", "native/Depth-LICENSE.txt": "native/Depth-LICENSE.txt"}
	if mac {
		extras = map[string]string{"README.md": "README.md", "native/update.pub": "native/update.pub", "native/Depth-LICENSE.txt": "Depth-LICENSE.txt"}
	}
	for source, target := range extras {
		copyFile(filepath.Join(root, source), filepath.Join(dest, target))
	}
	if os.Getenv("PIXF_CANDIDATE") == "1" {
		save(filepath.Join(dest, "runtime-candidate"), []byte("PixFlow isolated candidate\n"))
	}
	save(filepath.Join(dest, sharedLock), jsonData(share))
}
func nodeEnvelope(res, channel string) envelope {
	version, module, err := desktop.Bundle(res, channel)
	must(err)
	return envelope{version, desktop.NodeAPI, channel, "export default " + module, ""}
}
func versionOf(data []byte) string {
	var h struct{ Version string }
	must(json.Unmarshal(data, &h))
	require(semver.MatchString(h.Version), "目录版本无效 %q", h.Version)
	return h.Version
}
func newer(a, b string) bool {
	require(semver.MatchString(a) && semver.MatchString(b), "版本格式无效")
	x, y := strings.Split(a, "."), strings.Split(b, ".")
	for i := range x {
		p, e := strconv.Atoi(x[i])
		must(e)
		q, e := strconv.Atoi(y[i])
		must(e)
		if p != q {
			return p > q
		}
	}
	return false
}
func verifyNode(path, key string, e envelope) {
	command(native, nil, []byte(e.Source), "node", "verify-nodes.cjs", path, key, e.Channel, e.Version)
}
func signNodes(res, out, key string, mac, release bool) envelope {
	channel := winChannel
	if mac {
		channel = macChannel
	}
	e := nodeEnvelope(res, channel)
	command(native, nil, []byte(e.Source), "node", "--input-type=module", "--check")
	file := filepath.Join(out, "nodes-"+channel+".json")
	if mac {
		baseline := filepath.Join(native, "resources", filepath.Base(file))
		previous := versionOf(read(baseline))
		if e.Version == previous {
			copyFile(baseline, file)
		} else {
			require(newer(e.Version, previous), "节点库版本回退")
			statement := fmt.Sprintf("Codex PixFlow nodes\n%s\n%d\n%s\n%s", channel, e.API, e.Version, e.Source)
			tmp, err := filepath.Rel(native, work)
			must(err)
			e.Signature = strings.TrimSpace(string(command(native, []string{"TMPDIR=" + tmp}, []byte(statement), "swift", "release.swift", "nodes")))
			save(file, jsonData(e))
		}
	} else {
		mode := "preview"
		if release {
			mode = "release"
		}
		mkdir(filepath.Dir(key))
		command(native, nil, jsonData(e), "node", "windows/sign-nodes.cjs", file, key, mode)
		if release {
			require(bytes.Equal(read(key), read(filepath.Join(native, "windows", "update.pub"))), "Windows 更新公钥不匹配")
		}
	}
	verifyNode(file, key, e)
	return e
}
func snapshotResources(res, out string, mac, release bool) {
	mkdir(out)
	metadata := lock{SourceCommit: head(), ResourcesCommit: catalogCommit, SHA: maps.Clone(catalogHashes)}
	for name, want := range catalogHashes {
		for _, ref := range []string{catalogCommit, "resources"} {
			url := "https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/" + ref + "/" + name
			data := command(native, nil, nil, "curl", "--proto", "=https", "--proto-redir", "=https", "--max-time", "45", "--retry", "2", "-fsSL", url)
			require(sha(data) == want, "远端目录与锁定版本不符 %s", url)
			must(library.ValidateCatalog(name, data))
			if name == workflowFile {
				require(bytes.Equal(data, read(filepath.Join(res, "frontend", "workflows.json"))), "包内模板与公开模板不一致")
				metadata.WorkflowVersion = versionOf(data)
			} else {
				metadata.StyleVersion = versionOf(data)
			}
			save(filepath.Join(out, name), data)
		}
	}
	key := filepath.Join(res, "native", "update.pub")
	e := signNodes(res, out, key, mac, release)
	name := "nodes-" + e.Channel + ".json"
	metadata.NodeChannel = e.Channel
	metadata.NodeVersion = e.Version
	copyFile(filepath.Join(out, name), filepath.Join(res, name))
	metadata.SHA[name] = digest(filepath.Join(out, name))
	if !mac {
		preview := !release
		metadata.Platform = "windows-x64"
		metadata.Preview = &preview
		metadata.ApplicationUpdates = &release
		metadata.NodeUpdates = &release
		pub := "preview.pub"
		metadata.Signing = "ephemeral-test-key"
		if release {
			pub = "windows.pub"
			metadata.Signing = "windows-ed25519"
		}
		copyFile(key, filepath.Join(out, pub))
		metadata.SHA[pub] = digest(key)
	}
	data := jsonData(metadata)
	save(filepath.Join(res, bundleLock), data)
	save(filepath.Join(out, bundleLock), data)
}
func resourceRelease(kind, styles string) {
	stage := filepath.Join(work, "release")
	out := filepath.Join(stage, "resources")
	mkdir(out)
	if kind == "nodes" || kind == "resources" {
		signNodes(root, out, filepath.Join(native, "update.pub"), true, true)
		signNodes(root, out, filepath.Join(work, "windows.pub"), false, true)
	}
	for name, want := range catalogHashes {
		if kind != "resources" && !(kind == "styles" && name == styleFile) && !(kind == "workflows" && name == workflowFile) {
			continue
		}
		baseline := command(root, nil, nil, "git", "show", catalogCommit+":"+name)
		require(sha(baseline) == want, "目录基线校验失败 %s", name)
		must(library.ValidateCatalog(name, baseline))
		data := baseline
		if name == workflowFile {
			data = read(filepath.Join(root, "frontend", "workflows.json"))
		} else if styles != "" {
			data = read(styles)
		}
		must(library.ValidateCatalog(name, data))
		if name == workflowFile {
			require(library.CompatibleWorkflows(baseline, data), "新模板集合不兼容")
		}
		require(bytes.Equal(data, baseline) || newer(versionOf(data), versionOf(baseline)), "修改目录后必须递增版本 %s", name)
		save(filepath.Join(out, name), data)
	}
	checksums(stage, filesUnder(stage))
	dest := filepath.Join(dist, "resource-releases", kind+"-"+head()[:7]+"-"+stamp())
	mkdir(filepath.Dir(dest))
	must(os.Rename(stage, dest))
	fmt.Println(dest)
}
