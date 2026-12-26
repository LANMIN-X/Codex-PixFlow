// Package mirror maps public, application-owned download requests to alternative
// paths. It must never be used for arbitrary user URLs or credentials.
package mirror

import (
	"net/url"
	"strings"
)

// Raw preserves the exact escaped filename and full Git revision. Callers must
// authenticate responses before accepting content from any third party.
func Raw(raw string) []string {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.Host != "raw.githubusercontent.com" || u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" {
		return nil
	}
	parts := strings.SplitN(strings.TrimPrefix(u.EscapedPath(), "/"), "/", 4)
	if len(parts) != 4 {
		return nil
	}
	for _, p := range parts {
		if p == "" || p == "." || p == ".." {
			return nil
		}
	}
	cdn := "/gh/" + parts[0] + "/" + parts[1] + "@" + parts[2] + "/" + parts[3]
	return []string{raw, "https://gh-proxy.com/" + raw, "https://cdn.jsdelivr.net" + cdn, "https://cdn.jsdmirror.com" + cdn}
}

// Covers includes a second jsDelivr edge and GitHub's rate-limited API.
// Keep the API last, and never select it as the default for a whole gallery.
func Covers(raw string) []string {
	urls := Raw(raw)
	if len(urls) == 0 {
		return nil
	}
	p := strings.SplitN(strings.TrimPrefix(raw, "https://raw.githubusercontent.com/"), "/", 4)
	return append(urls, strings.Replace(urls[2], "cdn.jsdelivr.net", "gcore.jsdelivr.net", 1),
		"https://api.github.com/repos/"+p[0]+"/"+p[1]+"/contents/"+p[3]+"?ref="+p[2])
}
