package library

import (
	"math"
	"testing"
)

func TestONNXNormalization(t *testing.T) {
	for i := 0; i < 256; i++ {
		for _, avg := range []float32{.485, .456, .406} {
			f := (float32(i)/255 - avg) / .225
			if math.Abs(float64(fromHalf(toHalf(f))-f)) > .001 {
				t.Fatal(i, f)
			}
		}
	}
	depth, e := normalizeDepth([]float32{1, 2, 3})
	if e != nil || depth[0] != 0 || depth[1] != 128 || depth[2] != 255 {
		t.Fatal(depth, e)
	}
	for _, v := range [][]float32{{1, 1}, {1, float32(math.NaN())}, {1, float32(math.Inf(1))}} {
		if _, err := normalizeDepth(v); err == nil {
			t.Fatal(v)
		}
	}
}
