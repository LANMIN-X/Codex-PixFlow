package desktop

import (
	"net/http"

	"imageflow/internal/codex"
)

func account(w http.ResponseWriter, r *http.Request) {
	models := r.URL.Path == "/models"
	dir, err := DataDir()
	if err == nil {
		var cli codex.CLI
		cli, err = codex.Discover(dir)
		if err == nil {
			result, err := cli.Query(r.Context(), models)
			if err == nil {
				reply(w, 200, result)
				return
			}
			if codex.ConnectionCode(err) != "" {
				respond(w, nil, err)
				return
			}
		}
	}
	if models {
		fail(w, 503, "无法读取 Codex 模型列表，请刷新重试")
	} else {
		fail(w, 503, "无法读取 Codex 账号信息")
	}
}
