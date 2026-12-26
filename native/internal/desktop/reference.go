package desktop

import (
	"io"
	"mime"
	"net/http"
	"strconv"

	"imageflow/internal/picture"
)

// A batch import must not decode all full-resolution originals concurrently.
var decodeSlot = make(chan struct{}, 1)

func reference(w http.ResponseWriter, r *http.Request) {
	typ, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || (typ != "image/png" && typ != "image/jpeg" && typ != "image/webp") {
		fail(w, 403, "请选择 PNG、JPEG 或 WebP 静态图片")
		return
	}
	limit := 2000
	if raw := r.Header.Get("X-Image-Limit"); raw != "" {
		limit, err = strconv.Atoi(raw)
		if err != nil || limit < 256 || limit > 4096 {
			fail(w, 400, "参考图长边上限无效")
			return
		}
	}
	select {
	case decodeSlot <- struct{}{}:
		defer func() { <-decodeSlot }()
	case <-r.Context().Done():
		return
	}
	data, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 512<<20))
	if _, large := err.(*http.MaxBytesError); large {
		fail(w, 413, "图片文件超过 512 MiB，请缩小后再导入")
		return
	}
	if err != nil {
		fail(w, 400, "图片上传不完整，请重新载入")
		return
	}
	if len(data) == 0 {
		fail(w, 400, "图片文件为空")
		return
	}
	out, err := picture.Reference(data, limit)
	if err != nil {
		fail(w, 400, err.Error())
		return
	}
	headers(w)
	w.Header().Set("Content-Type", "image/webp")
	w.Header().Set("Content-Length", strconv.Itoa(len(out)))
	w.Write(out)
}
