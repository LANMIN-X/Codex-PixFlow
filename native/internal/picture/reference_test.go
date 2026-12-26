package picture

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"testing"
)

func TestOrientation(t *testing.T) {
	src := image.NewNRGBA(image.Rect(0, 0, 3, 2))
	for i := 0; i < 6; i++ {
		src.SetNRGBA(i%3, i/3, color.NRGBA{R: byte('a' + i), A: 255})
	}
	for i, want := range []string{"abcdef", "cbafed", "fedcba", "defabc", "adbecf", "daebfc", "fcebda", "cfbead"} {
		got := orient(src, i+1)
		var pixels []byte
		for j := 0; j < len(got.Pix); j += 4 {
			pixels = append(pixels, got.Pix[j])
		}
		if string(pixels) != want {
			t.Errorf("orientation %d: %s", i+1, pixels)
		}
	}
}

func TestReferenceRoundTrip(t *testing.T) {
	src := image.NewNRGBA(image.Rect(0, 0, 512, 256))
	for i := 0; i < len(src.Pix); i += 4 {
		src.Pix[i], src.Pix[i+3] = 200, 128
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, src); err != nil {
		t.Fatal(err)
	}
	data, err := Reference(buf.Bytes(), 256)
	if err != nil {
		t.Fatal(err)
	}
	frame, name, err := image.Decode(bytes.NewReader(data))
	if err != nil || name != "webp" || frame.Bounds().Size() != image.Pt(256, 128) {
		t.Fatalf("invalid thumbnail %s %v", name, err)
	}
	_, _, _, a := frame.At(4, 4).RGBA()
	if a != 128*257 {
		t.Fatalf("alpha %d", a)
	}
	same, err := Reference(data, 256)
	if err != nil || !bytes.Equal(same, data) {
		t.Fatal("original WebP changed", err)
	}
	for _, n := range []int{255, 4097} {
		if _, err := Reference(data, n); err == nil {
			t.Fatalf("limit %d", n)
		}
	}
}

func TestRejectAnimatedAndTruncatedInput(t *testing.T) {
	for _, data := range [][]byte{nil, []byte("RIFF....WEBPANIM\x00\x00\x00\x00"), []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\x08acTL........XXXX")} {
		if _, err := Reference(data, 2000); err == nil {
			t.Error("accepted invalid still")
		}
	}
}
