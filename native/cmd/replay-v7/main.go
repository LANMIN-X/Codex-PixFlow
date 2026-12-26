// Command replay-v7 authenticates and assembles local tile returns only.
package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"imageflow/internal/resolution"
	"os"
	"os/signal"
)

func main() {
	var opts resolution.ReplayOptions
	fixture := flag.Bool("fixture", false, "使用确定性的中性原图与裁片")
	n := flag.Int("tiles", 16, "中性样例的块数")
	flag.StringVar(&opts.Layout, "layout", "", "拼接说明.json 或 input.json")
	flag.StringVar(&opts.Source, "source", "", "清单没有原图路径时，指定原图文件")
	flag.StringVar(&opts.Out, "out", "", "尚不存在的输出目录")
	flag.StringVar(&opts.LegacyCanvas, "legacy-canvas", "", "按历史 map 和 size 重放裁窗")
	flag.BoolVar(&opts.NoGuard, "no-guard", false, "关闭虚焦保护")
	flag.BoolVar(&opts.KeepPure, "keep-pure", false, "另存保护前的拼合结果")
	flag.Parse()
	if flag.NArg() == 3 && opts.Layout == "" && opts.Source == "" && opts.Out == "" {
		opts.Layout, opts.Source, opts.Out = flag.Arg(0), flag.Arg(1), flag.Arg(2)
	} else if flag.NArg() != 0 {
		flag.Usage()
		os.Exit(2)
	}
	if *fixture {
		if *n <= 0 {
			flag.Usage()
			os.Exit(2)
		}
		opts.Fixture = *n
	}
	if opts.Out == "" || (!*fixture && opts.Layout == "") {
		flag.Usage()
		os.Exit(2)
	}
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	receipt, err := resolution.Replay(ctx, opts)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	json.NewEncoder(os.Stdout).Encode(receipt)
}
