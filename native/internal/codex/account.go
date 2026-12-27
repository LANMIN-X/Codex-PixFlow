package codex

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"time"
)

type object = map[string]any

var errRPC = errors.New("Codex 请求失败")
var errAccountUnavailable = errors.New("账号信息暂不可用")

type session struct {
	input  *json.Encoder
	output *json.Decoder
	id     int
}

func (s *session) request(method string, params object, out any) error {
	s.id++
	if err := s.input.Encode(object{"id": s.id, "method": method, "params": params}); err != nil {
		return err
	}
	for {
		var message struct {
			ID     json.RawMessage
			Method string
			Result json.RawMessage
			Error  json.RawMessage
		}
		if err := s.output.Decode(&message); err != nil {
			return err
		}
		var id int
		if message.Method != "" || json.Unmarshal(message.ID, &id) != nil || id != s.id {
			continue
		}
		if len(message.Error) > 0 && string(message.Error) != "null" {
			var detail object
			if json.Unmarshal(message.Error, &detail) == nil {
				msg := diagnosticText(detail, 0)
				if _, err := connectionFailure(msg); err != nil {
					return err
				}
				if timeoutFailure.MatchString(msg) {
					return errNetwork
				}
			}
			return errRPC
		}
		if len(message.Result) == 0 || string(message.Result) == "null" {
			return errors.New("Codex 未返回结果")
		}
		return json.Unmarshal(message.Result, out)
	}
}

func (cli CLI) Query(ctx context.Context, models bool) (any, error) {
	ctx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()
	cmd := command(ctx, cli.Dir, cli.Path, "app-server")
	stdin, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	defer stdin.Close()
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	defer stdout.Close()
	if err = cmd.Start(); err != nil {
		return nil, err
	}
	defer func() { cancel(); cmd.Wait() }()
	s := session{input: json.NewEncoder(stdin), output: json.NewDecoder(io.LimitReader(stdout, 32<<20))}
	var initResult json.RawMessage
	if err = s.request("initialize", object{"clientInfo": object{"name": "imageflow", "version": "0.1"}}, &initResult); err != nil {
		return nil, err
	}
	if err = s.input.Encode(object{"method": "initialized"}); err != nil {
		return nil, err
	}
	if models {
		return s.models()
	}
	return s.account()
}

func (s *session) models() ([]object, error) {
	params := object{"modelProvider": "openai", "includeHidden": false}
	seen := map[string]bool{}
	var models []object
	for {
		var page struct {
			Data []struct {
				Model, DisplayName        string
				IsDefault, Hidden         bool
				DefaultReasoningEffort    *string
				SupportedReasoningEfforts []struct{ ReasoningEffort string }
			}
			NextCursor string
		}
		if err := s.request("model/list", params, &page); err != nil {
			return nil, err
		}
		for _, item := range page.Data {
			if item.Hidden {
				continue
			}
			if item.Model == "" || item.SupportedReasoningEfforts == nil {
				return nil, errors.New("模型信息不完整")
			}
			levels := []string{}
			for _, effort := range item.SupportedReasoningEfforts {
				levels = append(levels, effort.ReasoningEffort)
			}
			models = append(models, object{"id": item.Model, "name": item.DisplayName, "default": item.IsDefault, "efforts": levels, "defaultEffort": item.DefaultReasoningEffort})
		}
		if page.NextCursor == "" {
			break
		}
		if seen[page.NextCursor] {
			return nil, errors.New("Codex 模型列表分页异常")
		}
		seen[page.NextCursor] = true
		params["cursor"] = page.NextCursor
	}
	if len(models) == 0 {
		return nil, errors.New("Codex 未返回可用模型")
	}
	return models, nil
}

type window struct {
	UsedPercent                  *float64
	WindowDurationMins, ResetsAt *int64
}
type limits struct{ Primary, Secondary *window }

func (s *session) account() (object, error) {
	var result struct {
		RequiresOpenaiAuth bool
		Account            *struct {
			Type            string
			Email, PlanType *string
		}
	}
	if err := s.request("account/read", object{}, &result); err != nil {
		return nil, err
	}
	if result.Account == nil && result.RequiresOpenaiAuth || result.Account != nil && result.Account.Type == "apiKey" {
		return nil, errLogin
	}
	windows := []object{}
	var rates struct {
		RateLimits          limits
		RateLimitsByLimitId map[string]limits
	}
	// Some CLI releases provide the account but do not expose quota windows.
	err := s.request("account/rateLimits/read", object{}, &rates)
	if ConnectionCode(err) != "" {
		return nil, err
	}
	if result.Account == nil || result.Account.Type != "chatgpt" {
		return nil, errAccountUnavailable
	}
	if err == nil {
		bucket := rates.RateLimits
		if len(rates.RateLimitsByLimitId) > 0 {
			bucket = rates.RateLimitsByLimitId["codex"]
		}
		for _, w := range []*window{bucket.Primary, bucket.Secondary} {
			if w != nil && w.UsedPercent != nil {
				windows = append(windows, object{"minutes": w.WindowDurationMins, "remaining": max(0, min(100, 100-*w.UsedPercent)), "resetsAt": w.ResetsAt})
			}
		}
	}
	return object{"email": result.Account.Email, "plan": result.Account.PlanType, "windows": windows}, nil
}
