package main

import (
	"archive/zip"
	"io"
	"os"
	"path/filepath"
)

type component struct{ Source, Destination, SHA256 string }
type dependency struct {
	URL, SHA256, Prefix string
	Files               []component
}

// Pin both the vendor archive and the exact redistributable subset. Headers,
// import libraries, tools and debug symbols never enter the installation.
var dependencies = []dependency{
	{
		"https://github.com/microsoft/onnxruntime/releases/download/v1.24.4/onnxruntime-win-x64-1.24.4.zip",
		"d2319fddfb6ea4db99ccc4b60c85c517bcd855721f5daa6a06d40d7cb2ee2357",
		"onnxruntime-win-x64-1.24.4/",
		[]component{
			{"lib/onnxruntime.dll", "bin/onnxruntime.dll", "b95efb2113b603bbbf3f191061c5516a871ed546893c820e4f3b7b6c358dbf2a"},
			{"lib/onnxruntime_providers_shared.dll", "bin/onnxruntime_providers_shared.dll", "f2540b89707b47895c2a732bfd04e34a695c580d22301ef44c0f01f09b001673"},
			{"LICENSE", "native/ONNX-Runtime-LICENSE.txt", "c250d6278f0b47a6439fb7592b08b58a55eb9f535aa49a1db63211c3f982b674"},
			{"ThirdPartyNotices.txt", "native/ONNX-ThirdPartyNotices.txt", "fb0af774b4d7cffc5b9d046f2aaeade2f37df2f80abf8033c95dfffcc77a8866"},
			{"Privacy.md", "native/ONNX-Privacy.md", "bfb7712b075f3f07e3ebee5dc2a296d1de32dbf71ad28663f73d1538cb6c3b08"},
		},
	},
	{
		"https://aka.ms/Microsoft.VCLibs.x64.14.00.Desktop.appx",
		"b56a9101f706f9d95f815f5b7fa6efbac972e86573d378b96a07cff5540c5961",
		"",
		[]component{
			{"msvcp140.dll", "bin/msvcp140.dll", "6fdc2c6fc1362c317ed65ae331dda329d4d03826feb8d79d635eaf8ba49764bc"},
			{"msvcp140_1.dll", "bin/msvcp140_1.dll", "6284349a2262b2329aa75aa8559980f9b2775dc5ec3a9e9ecdf55648ac7f625a"},
			{"vcruntime140.dll", "bin/vcruntime140.dll", "d5a99b38807c3df803876ce5f1e71dc43cd7ac2c882582387e550941bc99cd00"},
			{"vcruntime140_1.dll", "bin/vcruntime140_1.dll", "68f948ea61695f85ff24d249077e312abb23267b3adc43679d35d781e9aa0244"},
		},
	},
}

func stageDependency(res string, d dependency) {
	cache := filepath.Join(dist, "qa", "packaging", "cache", d.SHA256)
	if !regular(cache) || digest(cache) != d.SHA256 {
		tmp := filepath.Join(work, d.SHA256)
		command(work, nil, nil, "curl", "--proto", "=https", "--proto-redir", "=https", "--max-time", "240", "--retry", "3", "-fsSL", d.URL, "-o", tmp)
		require(digest(tmp) == d.SHA256, "原生依赖包摘要不符 %s", d.URL)
		mkdir(filepath.Dir(cache))
		must(os.Rename(tmp, cache))
	}
	z, err := zip.OpenReader(cache)
	must(err)
	defer z.Close()
	for _, item := range d.Files {
		f, err := z.Open(d.Prefix + item.Source)
		must(err)
		data, err := io.ReadAll(io.LimitReader(f, 128<<20))
		must(f.Close())
		must(err)
		require(sha(data) == item.SHA256, "原生依赖校验失败 %s", item.Source)
		save(filepath.Join(res, item.Destination), data)
	}
}
