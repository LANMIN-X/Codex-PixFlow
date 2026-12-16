package main

import (
	"github.com/ebitengine/purego/objc"
	"github.com/egoist/mygo"
)

// WebKit reports both wheels and trackpads in pixels. AppKit still has the
// gesture and momentum phases before it forwards the event to WKWebView.
func setupScrollSource(w *mygo.Window) {
	const scrollMask = 1 << 22 // NSEventMaskScrollWheel
	window, web := objc.ID(w.NativeHandle()), objc.ID(w.Page().NativeHandle())
	events := objc.ID(objc.GetClass("NSEvent"))
	sel := objc.RegisterName
	target, phase, momentum := sel("window"), sel("phase"), sel("momentumPhase")
	var known, lastWheel bool
	w.Page().OnDidFinishLoad(func() { known = false })
	handler := objc.NewBlock(func(_ objc.Block, event objc.ID) objc.ID {
		if event.Send(target) != window {
			return event
		}
		wheel := event.Send(phase) == 0 && event.Send(momentum) == 0
		if !known || wheel != lastWheel {
			// Send directly before this wheel event, without deferring to the next run loop.
			code := "window.pixFlowMouseWheel=false"
			if wheel {
				code = "window.pixFlowMouseWheel=true"
			}
			script := objc.ID(objc.GetClass("NSString")).Send(sel("stringWithUTF8String:"), code+"\x00")
			web.Send(sel("evaluateJavaScript:completionHandler:"), script, 0)
			known, lastWheel = true, wheel
		}
		return event
	})
	monitor := events.Send(sel("addLocalMonitorForEventsMatchingMask:handler:"), uintptr(scrollMask), uintptr(handler))
	handler.Release()
	w.OnClosed(func() { events.Send(sel("removeMonitor:"), monitor) })
}
