package resolution

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"regexp"
	"runtime"
	"time"

	"imageflow/internal/picture"
)

const indexName = "拼接说明.json"
const rawFolder = "重构原片"

func extension(b []byte) (string, error) {
	switch {
	case bytes.HasPrefix(b, []byte("\x89PNG\r\n\x1a\n")) && bytes.HasSuffix(b, []byte("IEND\xaeB\x60\x82")):
		return "png", nil
	case bytes.HasPrefix(b, []byte("\xff\xd8\xff")) && bytes.HasSuffix(b, []byte("\xff\xd9")):
		return "jpg", nil
	case len(b) >= 12 && string(b[:4]) == "RIFF" && string(b[8:12]) == "WEBP" && int(binary.LittleEndian.Uint32(b[4:]))+8 == len(b):
		return "webp", nil
	}
	return "", errors.New("原片编码不支持或文件不完整")
}
func geometry(raw []byte) (M, error) {
	cfg, fmtName, err := image.DecodeConfig(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	return M{"filePixelSize": pair{cfg.Width, cfg.Height}, "exifOrientation": picture.Orientation(raw, fmtName)}, nil
}
func rawName(i, cols int, ext string) string {
	return fmt.Sprintf("%02d-r%02d-c%02d.%s", i+1, i/cols+1, i%cols+1, ext)
}
func archiveDir(folder, id string, create bool) (*os.Root, error) {
	if !jobPattern.MatchString(id) {
		return nil, os.ErrInvalid
	}
	root, err := rootAt(folder)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	group, err := sub(root, rawFolder, create, false, false)
	if err != nil {
		return nil, err
	}
	defer group.Close()
	return sub(group, id, create, false, false)
}

type archive struct {
	root     *os.Root
	manifest M
	exists   bool
	digest   string
}

func (a *archive) close() { a.root.Close() }
func (a *archive) info() M {
	saved, total := len(list(a.manifest["tiles"])), number(a.manifest["tileCount"])
	return M{"relativeDir": rawFolder + "/" + str(a.manifest["jobId"]), "saved": saved, "total": total, "complete": a.manifest["status"] == "complete", "hasAllSelected": saved == total}
}
func (a *archive) save(state string) error {
	if a.exists {
		old, err := read(a.root, indexName, 4<<20)
		if err != nil {
			return err
		}
		if sha(old) != a.digest {
			return errors.New("拼接清单已变化，未覆盖")
		}
	}
	a.manifest["status"] = state
	a.manifest["savedCount"] = len(list(a.manifest["tiles"]))
	b, err := json.MarshalIndent(a.manifest, "", "  ")
	if err != nil {
		return err
	}
	b = append(b, '\n')
	if len(b) > 4<<20 {
		return errors.New("原片清单过大")
	}
	if err = write(a.root, indexName, b, a.exists); err != nil {
		return err
	}
	a.exists = true
	a.digest = sha(b)
	return nil
}
func sameFields(a, b M) bool {
	normalized := clone(b)
	actual := clone(a)
	for k, v := range normalized {
		if old, ok := actual[k]; !ok || !reflect.DeepEqual(old, v) {
			return false
		}
	}
	return true
}
func openArchive(job M, c *checkpoint, raw []byte) (*archive, error) {
	d := c.data
	ext, err := extension(raw)
	if err != nil {
		return nil, err
	}
	g, err := geometry(raw)
	if err != nil {
		return nil, err
	}
	src := merge(merge(g, obj(d["source"])), M{"file": "原图." + ext})
	base := M{"version": 1, "jobId": d["job"], "createdAt": job["time"], "algorithm": d["algorithm"], "grid": d["grid"], "tileCount": d["tiles"], "neighborGuide": d["neighborGuide"], "source": src}
	if d["algorithm"] == smart {
		base["focusProtection"] = d["focusProtection"]
	}
	root, err := archiveDir(str(job["folder"]), str(d["job"]), true)
	if err != nil {
		return nil, err
	}
	ok := false
	defer func() {
		if !ok {
			root.Close()
		}
	}()
	a := &archive{root: root, manifest: base}
	prev, err := read(root, indexName, 4<<20)
	if err == nil {
		var old M
		if json.Unmarshal(prev, &old) != nil || !sameFields(old, base) || list(old["tiles"]) == nil || len(list(old["tiles"])) > len(list(d["accepted"])) {
			return nil, errors.New("同名原片目录里的清单与当前任务不符，未覆盖")
		}
		base["tiles"] = old["tiles"]
		a.exists = true
		a.digest = sha(prev)
	} else if os.IsNotExist(err) {
		dir, err := root.Open(".")
		if err != nil {
			return nil, err
		}
		names, err := dir.Readdirnames(-1)
		dir.Close()
		if err != nil {
			return nil, err
		}
		for _, name := range names {
			if name != src["file"] && !temporaryName.MatchString(name) {
				return nil, errors.New("同名原片目录里有其他文件，未覆盖")
			}
		}
		base["tiles"] = []any{}
	} else {
		return nil, err
	}
	if err = immutable(root, str(src["file"]), raw); err != nil {
		return nil, err
	}
	if !a.exists {
		if err = a.save("receiving"); err != nil {
			return nil, err
		}
	}
	ok = true
	return a, nil
}

var temporaryName = regexp.MustCompile(`^\.pixflow-write-[0-9a-f]{32}$`)

func (a *archive) capture(i int, raw []byte, c *checkpoint, p plan, placement M) error {
	rows := list(a.manifest["tiles"])
	if i > len(rows) || i >= len(list(c.data["accepted"])) {
		return errors.New("原片进度不一致")
	}
	entry := obj(list(c.data["accepted"])[i])
	b := obj(entry["block"])
	if sha(raw) != entry["sha256"] || number(entry["bytes"]) != len(raw) {
		return errors.New("原片与本机检查点内容不符")
	}
	ext, err := extension(raw)
	if err != nil {
		return err
	}
	name := rawName(i, p.Grid[0], ext)
	attempt := number(b["selectedAttempt"])
	f := p.Frames[i]
	box := p.Boxes[i]
	geometry, err := geometry(raw)
	if err != nil {
		return err
	}
	record := merge(geometry, M{"index": i, "row": i/p.Grid[0] + 1, "column": i%p.Grid[0] + 1, "file": name, "bytes": len(raw), "sha256": sha(raw), "sourceBox": rect(box), "inputFrameSize": dims(f), "inputFrameOrigin": pair{f.Min.X, f.Min.Y}, "inputCrop": rect(box.Sub(f.Min)), "returnedSize": b["returnedSize"], "selectedAttempt": attempt, "attemptCount": len(list(b["attempts"])), "receivedAt": obj(list(b["attempts"])[attempt-1])["endedAt"]})
	if i < len(rows) {
		old := obj(rows[i])
		if !sameFields(old, record) || obj(old["acceptedPlacement"])["kind"] != b["placement"] {
			return errors.New("已归档裁片的位置或来源不同，未覆盖")
		}
	} else {
		record["acceptedPlacement"] = placement
	}
	if err = immutable(a.root, name, raw); err != nil {
		return err
	}
	if i == len(rows) {
		a.manifest["tiles"] = append(rows, record)
		if err = a.save("receiving"); err != nil {
			a.manifest["tiles"] = rows
			return err
		}
	}
	return nil
}
func (a *archive) rejected(i, attempt int, raw []byte, f image.Rectangle, sz pair, why string) error {
	ext, err := extension(raw)
	if err != nil {
		return err
	}
	stem := fmt.Sprintf("V7拒收-%02d-%d-%s", i+1, attempt, sha(raw))
	name := stem + "." + ext
	if err = immutable(a.root, name, raw); err != nil {
		return err
	}
	note := M{"accepted": false, "file": name, "sha256": sha(raw), "reason": why, "inputFrameOrigin": pair{f.Min.X, f.Min.Y}, "inputFrameSize": dims(f), "returnedSize": sz, "index": i, "attempt": attempt}
	b, err := json.MarshalIndent(note, "", " ")
	if err != nil {
		return err
	}
	return immutable(a.root, stem+".json", append(b, '\n'))
}
func (a *archive) assembled(details M, placements []M) error {
	rows := list(a.manifest["tiles"])
	if len(rows) != number(a.manifest["tileCount"]) || len(rows) != len(placements) {
		return errors.New("原片不齐，不能标为拼接完成")
	}
	for i, row := range rows {
		obj(row)["finalPlacement"] = placements[i]
	}
	summary := M{}
	for _, k := range []string{"outputSize", "borderTrim", "resourceLimited", "seamBands", "seamPaths", "localSeamMatches", "assemblyMethod", "assemblyVersion", "focusProtection", "focusTriggered", "focusSourceFraction", "focusSourceWeighted"} {
		if val, ok := details[k]; ok {
			summary[k] = val
		}
	}
	if details["assemblyMethod"] == "v7" {
		summary["report"] = "V7合成报告.json"
	}
	a.manifest["assembly"] = summary
	return a.save("assembled")
}
func (e *Engine) Finish(j M, data []byte) error {
	id := str(j["id"])
	name := str(j["image"])
	if !regexp.MustCompile(`^(?:[0-9]{8}\+?[0-9]{13}|[0-9a-f]{32})\.png$`).MatchString(name) {
		return errors.New("成图名称与归档状态不符")
	}
	root, err := archiveDir(str(j["folder"]), id, false)
	if err != nil {
		return err
	}
	defer root.Close()
	b, err := read(root, indexName, 4<<20)
	if err != nil {
		return err
	}
	a := archive{root: root, digest: sha(b), exists: true}
	if json.Unmarshal(b, &a.manifest) != nil || a.manifest["jobId"] != id || a.manifest["status"] != "assembled" {
		return errors.New("成图与归档状态不符")
	}
	a.manifest["output"] = M{"file": name, "bytes": len(data), "sha256": sha(data)}
	if err = a.save("complete"); err != nil {
		return err
	}
	if cfg := obj(j["resolution"]); cfg != nil {
		cfg["rawArchive"] = a.info()
	}
	return nil
}
func (e *Engine) export(id string) (M, error) {
	root, err := rootAt(e.dir)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	b, err := read(root, id+".json", 32<<20)
	if err != nil {
		return nil, err
	}
	var j M
	if json.Unmarshal(b, &j) != nil || j["id"] != id {
		return nil, errors.New("任务记录无效")
	}
	c, err := e.openCheckpoint(id, false)
	if err != nil {
		return nil, err
	}
	defer c.close()
	if policyStop(j, c.data)["exportable"] != true {
		return nil, errors.New("该任务没有可导出的审核中止分块")
	}
	folder := str(j["folder"])
	dest, err := rootAt(folder)
	if err != nil {
		return nil, err
	}
	defer dest.Close()
	p, err := split(size(obj(c.data["source"])["size"]), number(c.data["tiles"]))
	if err != nil {
		return nil, err
	}
	tmp := ".pixflow-partial-" + token()
	f, err := dest.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return nil, err
	}
	defer dest.Remove(tmp)
	err = zipPartial(f, c, p)
	if err == nil {
		err = f.Sync()
	}
	if closeErr := f.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return nil, err
	}
	n := len(list(c.data["accepted"]))
	stem := fmt.Sprintf("重构分块-%dof%d-%s", n, len(p.Boxes), id[:12])
	for seq := 1; seq <= 1000; seq++ {
		name := stem + ".zip"
		if seq > 1 {
			name = fmt.Sprintf("%s-%d.zip", stem, seq)
		}
		if err = publish(dest, tmp, name); os.IsExist(err) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if err = flushDir(dest); err != nil {
			return nil, err
		}
		path := filepath.Join(folder, name)
		revealed := false
		if runtime.GOOS == "darwin" {
			ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
			defer cancel()
			revealed = exec.CommandContext(ctx, "/usr/bin/open", "-R", path).Run() == nil
		}
		return M{"saved": n, "path": path, "revealed": revealed}, nil
	}
	return nil, errors.New("同名导出文件过多，请整理保存目录后再试")
}
func zipPartial(f *os.File, c *checkpoint, p plan) error {
	z := zip.NewWriter(f)
	rows := []M{}
	for i, item := range list(c.data["accepted"]) {
		raw, err := c.checked(i)
		if err != nil {
			return err
		}
		ext, err := extension(raw)
		if err != nil {
			return err
		}
		name := rawName(i, p.Grid[0], ext)
		w, err := z.CreateHeader(&zip.FileHeader{Name: name, Method: zip.Store})
		if err != nil {
			return err
		}
		if _, err = w.Write(raw); err != nil {
			return err
		}
		frame := p.Frames[i]
		rows = append(rows, M{"file": name, "row": i/p.Grid[0] + 1, "column": i%p.Grid[0] + 1, "sourceBox": rect(p.Boxes[i]), "frameOrigin": pair{frame.Min.X, frame.Min.Y}, "frameSize": dims(frame), "returnedSize": obj(obj(item)["block"])["returnedSize"], "bytes": len(raw), "sha256": sha(raw)})
	}
	w, err := z.CreateHeader(&zip.FileHeader{Name: "分块坐标.json", Method: zip.Store})
	if err != nil {
		return err
	}
	if err = json.NewEncoder(w).Encode(M{"status": "partial", "sourceSize": p.Size, "grid": p.Grid, "savedCount": len(rows), "tileCount": len(p.Boxes), "tiles": rows}); err != nil {
		return err
	}
	return z.Close()
}
