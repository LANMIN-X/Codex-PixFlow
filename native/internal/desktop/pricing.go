package desktop

import (
	"context"
	"io"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

const pricingURL = "https://developers.openai.com/api/docs/pricing.md"

var priceUSD = regexp.MustCompile(`^\$[0-9]+(?:\.[0-9]+)?$`)

func fetchPrices(ctx context.Context) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, pricingURL, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("Cache-Control", "no-cache")
	client := http.Client{Timeout: 6 * time.Second}
	unavailable := problem("无法获取 OpenAI 实时价格")
	response, err := client.Do(req)
	if err != nil {
		return "", unavailable
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return "", unavailable
	}
	const limit = 2_000_000
	raw, err := io.ReadAll(io.LimitReader(response.Body, limit+1))
	if err != nil || len(raw) > limit || !utf8.Valid(raw) {
		return "", unavailable
	}
	return strings.ReplaceAll(string(raw), "\r\n", "\n"), nil
}

func priceRows(section string) [][]string {
	text, _, _ := strings.Cut(strings.TrimSpace(section), "\n\n")
	rows := [][]string{}
	for _, line := range strings.Split(text, "\n") {
		row := strings.Split(strings.Trim(strings.TrimSpace(line), "|"), "|")
		for i := range row {
			row[i] = strings.TrimSpace(row[i])
		}
		rows = append(rows, row)
	}
	return rows
}

type priceTable map[string]map[string]string

func standardRates(markdown string) (priceTable, error) {
	_, section, ok := strings.Cut(markdown, "### Standard pricing data")
	rows := priceRows(section)
	if !ok || len(rows) < 3 || !strings.Contains(markdown, "Prices per 1M tokens") {
		return nil, problem("官方价格表格式已变化")
	}
	header := rows[0]
	if header[0] != "Model" {
		return nil, problem("无法识别官方模型列")
	}
	table := priceTable{}
	for _, row := range rows[2:] {
		if len(row) != len(header) {
			continue
		}
		item := map[string]string{}
		for i, field := range header {
			item[field] = row[i]
		}
		table[row[0]] = item
	}
	return table, nil
}

func imageRates(markdown string) (M, error) {
	_, section, _ := strings.Cut(markdown, `<a id="image-generation"></a>`)
	speed, section, ok := strings.Cut(section, "### Grouped Pricing Table data")
	if !ok || !strings.Contains(speed, "Standard") {
		return nil, problem("未找到官方图像标准价格表")
	}
	rows := priceRows(section)
	if len(rows) < 3 || strings.Join(rows[0], "|") != "Model|Modality|Input|Output|Cached input" {
		return nil, problem("图像价格表格式已变化")
	}
	rates := map[string]string{}
	for _, row := range rows[2:] {
		if len(row) != 5 || row[0] != "gpt-image-2" {
			continue
		}
		for i, key := range []string{"input", "output", "cached"} {
			value := row[i+2]
			if priceUSD.MatchString(value) {
				rates[row[1]+key] = value
			}
		}
	}
	for _, name := range []string{"Imageinput", "Imageoutput", "Imagecached", "Textinput", "Textcached"} {
		if rates[name] == "" {
			return nil, problem("GPT Image 2 单价不完整")
		}
	}
	return M{"rates": rates, "at": time.Now().UnixMilli()}, nil
}

func pricePart(table priceTable, step M) (M, error) {
	model := str(step["model"])
	entry := table[model]
	if entry == nil {
		return nil, problem("官方标准价表未列出该模型")
	}
	usage := obj(step["usage"])
	input, output := num(usage["input_tokens"]), num(usage["output_tokens"])
	cached, written := 0, 0
	if has(usage, "cached_input_tokens") {
		cached = num(usage["cached_input_tokens"])
	}
	if has(usage, "cache_write_input_tokens") {
		written = num(usage["cache_write_input_tokens"])
	}
	if min(input, output, cached, written) < 0 {
		return nil, problem("用量明细无效")
	}
	if cached > input || written > input-cached {
		return nil, problem("缓存明细超过输入用量")
	}
	// Codex reports an aggregate for this step, not each request's context.
	band := "Short"
	if input > 272000 {
		band = "Long"
	}
	rates := map[string]float64{}
	total := 0.0
	for _, item := range []struct {
		key string
		n   int
	}{{"input", input - cached - written}, {"output", output}, {"cached input", cached}, {"30m write", written}} {
		value := entry[band+" context "+item.key]
		if !priceUSD.MatchString(value) {
			if item.n != 0 {
				return nil, problem("官方价格缺少所需单价")
			}
			continue
		}
		rate, err := strconv.ParseFloat(value[1:], 64)
		if err != nil {
			return nil, problem("官方价格表格式已变化")
		}
		rates[item.key] = rate
		total += float64(item.n) * rate
	}
	if math.IsInf(total, 0) {
		return nil, problem("用量明细无效")
	}
	return M{"model": model, "context": band, "rates": rates, "usd": total / 1_000_000, "stage": step["stage"], "default": step["default"]}, nil
}

func estimateCost(steps []any, fetch func() (string, error)) (M, error) {
	var known []M
	for _, raw := range steps {
		step := obj(raw)
		if len(obj(step["usage"])) == 0 {
			continue
		}
		if str(step["model"]) == "" {
			return nil, problem("未记录生成时的模型")
		}
		known = append(known, step)
	}
	if len(known) == 0 {
		return nil, problem("未记录分步用量")
	}
	markdown, err := fetch()
	if err != nil {
		return nil, err
	}
	table, err := standardRates(markdown)
	if err != nil {
		return nil, err
	}
	parts := make([]M, 0, len(known))
	total := 0.0
	for _, step := range known {
		part, err := pricePart(table, step)
		if err != nil {
			return nil, err
		}
		parts = append(parts, part)
		total += part["usd"].(float64)
	}
	if math.IsInf(total, 0) {
		return nil, problem("用量明细无效")
	}
	return M{"at": time.Now().UnixMilli(), "parts": parts, "usd": total}, nil
}

func (s *Service) prices(w http.ResponseWriter, r *http.Request) {
	fetch := func() (string, error) { return fetchPrices(r.Context()) }
	var result M
	var err error
	if r.URL.Path == "/image2-prices" {
		var markdown string
		markdown, err = fetch()
		if err == nil {
			result, err = imageRates(markdown)
		}
	} else {
		id := strings.TrimPrefix(r.URL.Path, "/job-price/")
		s.mu.Lock()
		j, found := s.jobs[id]
		api := j["provider"] == "api"
		steps := arr(clone(M{"steps": j["usageSteps"]})["steps"])
		s.mu.Unlock()
		if !found {
			fail(w, 404, "未找到生成记录")
			return
		}
		if api {
			fail(w, 503, "API 任务以对应服务的账单为准")
			return
		}
		result, err = estimateCost(steps, fetch)
	}
	if err != nil {
		fail(w, 503, err.Error())
		return
	}
	reply(w, 200, result)
}
