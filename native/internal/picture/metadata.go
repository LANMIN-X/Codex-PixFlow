package picture

import (
	"bytes"
	"compress/zlib"
	"encoding/binary"
	"io"
)

type metadata struct {
	orientation int
	animated    bool
	profile     []byte
}

const maxProfile = 16 << 20

func orientation(data []byte) int {
	data = bytes.TrimPrefix(data, []byte("Exif\x00\x00"))
	if len(data) < 8 {
		return 1
	}
	var order binary.ByteOrder
	switch string(data[:2]) {
	case "II":
		order = binary.LittleEndian
	case "MM":
		order = binary.BigEndian
	default:
		return 1
	}
	if order.Uint16(data[2:]) != 42 {
		return 1
	}
	offset := int(order.Uint32(data[4:]))
	if offset < 8 || offset > len(data)-2 {
		return 1
	}
	n := int(order.Uint16(data[offset:]))
	records := data[offset+2:]
	for ; n > 0 && len(records) >= 12; n-- {
		if order.Uint16(records) == 274 && order.Uint16(records[2:]) == 3 && order.Uint32(records[4:]) == 1 {
			if v := int(order.Uint16(records[8:])); v >= 1 && v <= 8 {
				return v
			}
		}
		records = records[12:]
	}
	return 1
}

func jpegInfo(data []byte) metadata {
	m := metadata{orientation: 1}
	var parts [256][]byte
	count := 0
	for len(data) >= 4 && data[0] == 0xff {
		if data[1] == 0xff {
			data = data[1:]
			continue
		}
		marker := data[1]
		if marker == 0xda || marker == 0xd9 {
			break
		}
		size := int(binary.BigEndian.Uint16(data[2:]))
		if size < 2 || size > len(data)-2 {
			break
		}
		block := data[4 : 2+size]
		data = data[2+size:]
		switch marker {
		case 0xe1:
			if bytes.HasPrefix(block, []byte("Exif\x00\x00")) {
				m.orientation = orientation(block)
			}
		case 0xe2:
			if len(block) >= 14 && bytes.HasPrefix(block, []byte("ICC_PROFILE\x00")) {
				parts[block[12]] = block[14:]
				count = int(block[13])
			}
		}
	}
	for i := 1; i <= count; i++ {
		if parts[i] == nil || len(m.profile)+len(parts[i]) > maxProfile {
			m.profile = nil
			break
		}
		m.profile = append(m.profile, parts[i]...)
	}
	return m
}

func pngProfile(data []byte) []byte {
	i := bytes.IndexByte(data, 0)
	if i < 1 || i+2 >= len(data) || data[i+1] != 0 {
		return nil
	}
	reader, err := zlib.NewReader(bytes.NewReader(data[i+2:]))
	if err != nil {
		return nil
	}
	defer reader.Close()
	profile, err := io.ReadAll(io.LimitReader(reader, maxProfile+1))
	if err != nil || len(profile) > maxProfile {
		return nil
	}
	return profile
}

func inspect(data []byte, format string) metadata {
	m := metadata{orientation: 1}
	switch format {
	case "jpeg":
		return jpegInfo(data[2:])
	case "png":
		for data = data[8:]; len(data) >= 12; {
			size := int(binary.BigEndian.Uint32(data))
			if size > len(data)-12 {
				break
			}
			block := data[8 : 8+size]
			switch string(data[4:8]) {
			case "acTL":
				m.animated = true
			case "eXIf":
				m.orientation = orientation(block)
			case "iCCP":
				m.profile = pngProfile(block)
			}
			data = data[12+size:]
		}
	case "webp":
		for data = data[12:]; len(data) >= 8; {
			size := int(binary.LittleEndian.Uint32(data[4:]))
			padded := size + size%2
			if padded > len(data)-8 {
				break
			}
			block := data[8 : 8+size]
			switch string(data[:4]) {
			case "ANIM", "ANMF":
				m.animated = true
			case "VP8X":
				m.animated = m.animated || len(block) > 0 && block[0]&2 != 0
			case "EXIF":
				m.orientation = orientation(block)
			case "ICCP":
				if size <= maxProfile {
					m.profile = block
				}
			}
			data = data[8+padded:]
		}
	}
	return m
}

// ICCP precedes the image payload in an extended WebP container.
func insertProfile(data, profile []byte) []byte {
	n := len(profile)
	out := make([]byte, len(data)+8+n+n%2)
	copy(out, data[:30])
	out[20] |= 0x20
	copy(out[30:], "ICCP")
	binary.LittleEndian.PutUint32(out[34:], uint32(n))
	copy(out[38:], profile)
	copy(out[38+n+n%2:], data[30:])
	binary.LittleEndian.PutUint32(out[4:], uint32(len(out)-8))
	return out
}
func Orientation(data []byte, format string) int {
	if len(data) < 12 {
		return 1
	}
	return inspect(data, format).orientation
}
func ICC(data []byte, format string) []byte {
	if len(data) < 12 {
		return nil
	}
	return inspect(data, format).profile
}
func AttachICC(webp, profile []byte) []byte {
	if len(webp) < 30 || string(webp[12:16]) != "VP8X" || len(profile) == 0 {
		return webp
	}
	return insertProfile(webp, profile)
}
