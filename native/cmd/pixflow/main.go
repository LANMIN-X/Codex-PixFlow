package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"imageflow/internal/agent"
	"io"
	"os"
	"path/filepath"
)

func run() error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	exe, err = filepath.EvalSymlinks(exe)
	if err != nil {
		return err
	}
	root := filepath.Dir(filepath.Dir(exe))
	_, err = os.Stat(filepath.Join(root, "runtime-candidate"))
	if err != nil && !os.IsNotExist(err) {
		return err
	}
	addr, err := agent.Address(err == nil)
	if err != nil {
		return err
	}
	client := agent.Client{Address: addr}
	if len(os.Args) < 2 {
		return errors.New("用法 pixflow <schema|tabs|inspect|apply|mcp|install-agent|uninstall-agent|其他操作> [--stdin] [--tab ID]")
	}
	action := os.Args[1]
	flags := flag.NewFlagSet("pixflow", flag.ContinueOnError)
	stdin := flags.Bool("stdin", false, "从标准输入读取 JSON 参数")
	tab := flags.String("tab", "", "目标标签 ID")
	if err := flags.Parse(os.Args[2:]); err != nil {
		return err
	}
	if flags.NArg() > 0 {
		return errors.New("未知参数")
	}
	var result any
	switch action {
	case "mcp":
		return client.Serve(os.Stdin, os.Stdout)
	case "install-agent", "uninstall-agent":
		result, err = agent.Manage(root, action == "install-agent")
	default:
		params := agent.Object{}
		if *stdin {
			data, e := io.ReadAll(io.LimitReader(os.Stdin, agent.Limit+1))
			if e != nil {
				return e
			}
			if len(data) > agent.Limit {
				return errors.New("请求超过 16 MiB")
			}
			dec := json.NewDecoder(bytes.NewReader(data))
			dec.UseNumber()
			if !json.Valid(data) || dec.Decode(&params) != nil || params == nil {
				return errors.New("参数须为 JSON 对象")
			}
		}
		if *tab != "" {
			params["tabId"] = *tab
		}
		result, err = client.Call(agent.Object{"action": action, "params": params})
	}
	if err != nil {
		return err
	}
	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	enc.SetEscapeHTML(false)
	return enc.Encode(result)
}
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "PixFlow 操作失败，", err)
		os.Exit(1)
	}
}
