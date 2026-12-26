package main

import (
	"bytes"
	"fmt"
	"io/fs"
	"maps"
	"path/filepath"
	"strings"
)

func verifyResources(res string, mac, release bool) manifest {
	var share manifest
	var meta lock
	loadJSON(filepath.Join(res, sharedLock), &share)
	loadJSON(filepath.Join(res, bundleLock), &meta)
	require(commitID.MatchString(share.SourceCommit) && meta.SourceCommit == share.SourceCommit && share.ResourcesCommit == catalogCommit && meta.ResourcesCommit == catalogCommit && maps.Equal(share.Catalogs, catalogHashes), "资源提交或目录摘要不一致")
	for name, want := range catalogHashes {
		require(meta.SHA[name] == want, "目录锁不一致 %s", name)
	}
	for name, want := range share.Files {
		require(fs.ValidPath(name) && !strings.ContainsAny(name, "\\:") && !legacy(name), "异常共享文件名 %s", name)
		require(digest(filepath.Join(res, name)) == want, "共享文件校验失败 %s", name)
	}
	require(share.Files["frontend/workflows.json"] == catalogHashes[workflowFile] && strings.TrimSpace(string(read(filepath.Join(res, "VERSION")))) == version, "模板或应用版本不符")
	require(meta.WorkflowVersion == versionOf(read(filepath.Join(res, "frontend", "workflows.json"))) && semver.MatchString(meta.StyleVersion), "目录版本不符")
	public := filepath.Join(res, "native", "update.pub")
	macKey := read(filepath.Join(native, "update.pub"))
	channel := macChannel
	if mac {
		require(bytes.Equal(read(public), macKey) && regular(filepath.Join(res, "bin", "pixflow")) && !regular(filepath.Join(res, "windows-release")), "Mac 公钥、应用身份或 CLI 不正确")
	} else {
		channel = winChannel
		require(meta.Platform == "windows-x64" && meta.Preview != nil && *meta.Preview != release && meta.ApplicationUpdates != nil && *meta.ApplicationUpdates == release && meta.NodeUpdates != nil && *meta.NodeUpdates == release, "Windows 应用或节点更新策略不符")
		key := read(public)
		require(!bytes.Equal(bytes.TrimSpace(key), bytes.TrimSpace(macKey)), "Windows 不应使用 Mac 公钥")
		official := read(filepath.Join(native, "windows", "update.pub"))
		releaseMarker := filepath.Join(res, "windows-release")
		pub := "preview.pub"
		if release {
			pub = "windows.pub"
			require(!regular(filepath.Join(res, "runtime-candidate")) && strings.TrimSpace(string(read(releaseMarker))) == winRev && meta.Signing == "windows-ed25519" && bytes.Equal(key, official), "Windows 正式版身份或密钥不正确")
		} else {
			require(!regular(releaseMarker) && meta.Signing == "ephemeral-test-key" && !bytes.Equal(bytes.TrimSpace(key), bytes.TrimSpace(official)), "Windows 预览版身份或密钥不正确")
		}
		require(sha(key) == meta.SHA[pub] && regular(filepath.Join(res, "bin", "pixflow.exe")), "Windows 公钥或 CLI 不正确")
		for _, archive := range dependencies {
			for _, item := range archive.Files {
				file := filepath.Join(res, item.Destination)
				require(regular(file) && digest(file) == item.SHA256, "缺少或损坏 Windows 原生组件 %s", item.Destination)
			}
		}
	}
	for _, name := range filesUnder(res) {
		require(!legacy(name), "存在旧运行时文件 %s", name)
		low := strings.ToLower(name)
		if mac {
			require(!strings.HasSuffix(low, ".dll") && !strings.HasSuffix(low, ".exe") && !strings.HasPrefix(low, "nodes-pixflow-windows-"), "Mac 包混入 Windows 资源 %s", name)
		} else {
			require(!strings.HasSuffix(low, ".dylib") && !strings.HasSuffix(low, "pixdepth") && low != "update-darwin-arm64.json" && low != "nodes-pixflow-3.json", "Windows 包混入 Mac 资源 %s", name)
		}
	}
	e := nodeEnvelope(res, channel)
	name := "nodes-" + channel + ".json"
	file := filepath.Join(res, name)
	require(meta.NodeChannel == channel && meta.NodeVersion == e.Version && meta.SHA[name] == digest(file), "节点库签名快照与资源锁不符")
	verifyNode(file, public, e)
	return share
}

func verifyDesktop() {
	mac := filepath.Join(dist, appName+".app", "Contents", "Resources")
	archive := filepath.Join(dist, winName+"-preview.zip")
	checksum := strings.Fields(string(read(strings.TrimSuffix(archive, ".zip") + ".sha256")))
	require(len(checksum) == 2 && checksum[1] == filepath.Base(archive), "ZIP 外部校验文件无效")
	dest := filepath.Join(work, "preview")
	unpack(archive, checksum[0], dest)
	win := filepath.Join(dest, "Resources")
	want := sharedManifest()
	for _, res := range []string{mac, win} {
		got := verifyResources(res, res == mac, false)
		require(got.SourceCommit == want.SourceCommit && maps.Equal(got.Files, want.Files), "构建与当前源码提交不符 %s", res)
		side := "windows-resources"
		if res == mac {
			side = "mac-resources"
		}
		snapshot := filepath.Join(dist, side)
		var meta lock
		loadJSON(filepath.Join(res, bundleLock), &meta)
		require(bytes.Equal(read(filepath.Join(res, bundleLock)), read(filepath.Join(snapshot, bundleLock))), "资源候选与包内清单不同")
		for name, hash := range meta.SHA {
			require(fs.ValidPath(name) && filepath.Base(name) == name && digest(filepath.Join(snapshot, name)) == hash, "资源候选校验失败 %s", name)
		}
	}
	require(regular(filepath.Join(dest, appName+".exe")), "缺少 Windows 宿主")
	require(regular(filepath.Join(mac, "..", "MacOS", "PixDepth")) && regular(filepath.Join(mac, "..", "MacOS", "ImageFlow")), "缺少 Mac 宿主或推理组件")
	fmt.Printf("核对 %d 个共享文件，源码提交 %s\n", len(want.Files), want.SourceCommit)
}
