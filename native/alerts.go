package main

import (
	"context"
	"strconv"

	"github.com/egoist/mygo"
)

// The app badge covers completions since the window lost focus. Each
// workflow tab separately tracks its own unread results in the WebView.
type TaskAlerts struct {
	tray   *mygo.Tray
	unread int
}

func (a *TaskAlerts) setCount(n int) {
	if a.unread == n {
		return
	}
	a.unread = n
	mygo.App.SetBadgeCount(n)
	if a.tray != nil {
		title := ""
		if n > 0 {
			title = strconv.Itoa(n)
		}
		a.tray.SetTitle(title)
	}
}

func (a *TaskAlerts) Finished(ctx context.Context, success, notify, sound, historyError bool) error {
	w := mygo.CallerWindow(ctx)
	if success {
		mygo.RunOnMain(func() {
			if w != nil && !w.IsDestroyed() && (!w.IsFocused() || !w.IsVisible() || w.IsMinimized()) {
				a.setCount(a.unread + 1)
			}
		})
	}
	if !notify {
		return nil
	}
	title, body := "生成完成", "图片已保存，可在生成历史中查看。"
	if !success {
		title, body = "生成失败", "请在任务队列中查看原因。"
	} else if historyError {
		title, body = "原图已保存", "历史记录写入失败，请在任务队列中重试保存。"
	}
	return mygo.NewNotification(mygo.NotificationOptions{
		Title: title, Body: body, Silent: !sound,
	}).ShowContext(ctx)
}
