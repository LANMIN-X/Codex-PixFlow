package desktop

import (
	"net/http/httptest"
	"strings"
	"testing"
)

const priceFixture = `Prices per 1M tokens.
### Standard pricing data
| Model | Short context input | Short context output | Short context cached input | Short context 30m write | Long context input | Long context output |
| --- | --- | --- | --- | --- | --- | --- |
| model-a | $2 | $10 | $0.1 | $2.5 | $4 | $20 |

<a id="image-generation"></a>
Standard
### Grouped Pricing Table data
| Model | Modality | Input | Output | Cached input |
| --- | --- | --- | --- | --- |
| gpt-image-2 | Image | $7.00 | $22.00 | $1.50 |
| gpt-image-2 | Text | $4.00 | - | $1.00 |

Batch
### Grouped Pricing Table data
| Model | Modality | Input | Output | Cached input |
| --- | --- | --- | --- | --- |
| gpt-image-2 | Image | $3.50 | $11.00 | $0.75 |
`

func TestImageRatesSelectStandard(t *testing.T) {
	price, err := imageRates(priceFixture)
	if err != nil {
		t.Fatal(err)
	}
	if got := price["rates"].(map[string]string)["Imageoutput"]; got != "$22.00" {
		t.Fatal(got)
	}
	if _, err := imageRates(strings.ReplaceAll(priceFixture, "$22.00", "-")); err == nil {
		t.Fatal("accepted missing image output rate")
	}
}
func TestQuoteCachedInputAndContext(t *testing.T) {
	fetches := 0
	fetch := func() (string, error) { fetches++; return priceFixture, nil }
	step := M{"model": "model-a", "default": true, "stage": "生图", "usage": M{"input_tokens": 1000, "cached_input_tokens": 600, "cache_write_input_tokens": 50, "output_tokens": 123}}
	estimate, err := estimateCost([]any{M{}, step}, fetch)
	if err != nil {
		t.Fatal(err)
	}
	if estimate["usd"] != 0.002115 || fetches != 1 {
		t.Fatal(estimate)
	}
	parts := estimate["parts"].([]M)
	if len(parts) != 1 || parts[0]["default"] != true || parts[0]["stage"] != "生图" || parts[0]["context"] != "Short" {
		t.Fatal(parts)
	}
	for _, n := range []int{272000, 272001} {
		step["usage"] = M{"input_tokens": n, "output_tokens": 250}
		quote, err := estimateCost([]any{step}, fetch)
		if err != nil {
			t.Fatal(err)
		}
		if (quote["parts"].([]M)[0]["context"] == "Long") != (n > 272000) {
			t.Fatal(n)
		}
	}
	for _, invalid := range []M{
		{"input_tokens": 100, "output_tokens": 1, "cached_input_tokens": 101},
		{"input_tokens": 300000, "output_tokens": 1, "cache_write_input_tokens": 1},
		{"input_tokens": 1, "output_tokens": -1},
	} {
		step["usage"] = invalid
		if _, err := estimateCost([]any{step}, fetch); err == nil {
			t.Error("invalid usage or missing price accepted", invalid)
		}
	}
}
func TestPricesUnavailableWithoutNetwork(t *testing.T) {
	s := Service{jobs: map[string]M{"api": {"provider": "api"}, "empty": {}, "model": {"usageSteps": []M{{"usage": M{"input_tokens": 3}}}}}}
	for id, want := range map[string]int{"missing": 404, "api": 503, "empty": 503, "model": 503} {
		w := httptest.NewRecorder()
		s.prices(w, httptest.NewRequest("GET", "/job-price/"+id, nil))
		if w.Code != want {
			t.Fatalf("%s: %d", id, w.Code)
		}
	}
}
