package library

import (
	"context"
	"errors"
	"fmt"
	"image"
	"math"
	"path/filepath"
	"sync"
	"unsafe"

	"github.com/ebitengine/purego"
	"golang.org/x/sys/windows"
)

func compileCore(context.Context, string, string, string) error {
	return errors.New("Windows 不使用 Core ML")
}

// The Windows build is CGO-free. Bind the stable OrtApi v20 C table using
// the slot order in onnxruntime_c_api.h. The x64 DLL is loaded only from the
// app's private bin directory. Keep it loaded for the lifetime of the process.
type ortAPI struct {
	message                        func(uintptr) string
	env                            func(int32, string, *uintptr) uintptr
	session                        func(uintptr, *byte, uintptr, uintptr, *uintptr) uintptr
	run                            func(uintptr, uintptr, *uintptr, *uintptr, uintptr, *uintptr, uintptr, *uintptr) uintptr
	options, runOptions, allocator func(*uintptr) uintptr
	optimize, threads              func(uintptr, int32) uintptr
	inputInfo                      func(uintptr, uintptr, *uintptr) uintptr
	inputName, outputName          func(uintptr, uintptr, uintptr, *uintptr) uintptr
	terminate                      func(uintptr) uintptr
	tensor                         func(uintptr, *int64, uintptr, int32, *uintptr) uintptr
	buffer                         func(uintptr, *unsafe.Pointer) uintptr
	asTensor, shape                func(uintptr, *uintptr) uintptr
	elementType                    func(uintptr, *int32) uintptr
	rank                           func(uintptr, *uintptr) uintptr
	dimensions                     func(uintptr, *int64, uintptr) uintptr
	freeName                       func(uintptr, uintptr) uintptr
	releaseEnv, releaseStatus      func(uintptr)
	releaseSession, releaseValue   func(uintptr)
	releaseRunOptions, releaseInfo func(uintptr)
	releaseShape, releaseOptions   func(uintptr)
}

func loadORT(path string) (*ortAPI, error) {
	if !filepath.IsAbs(path) {
		return nil, errors.New("推理组件路径无效")
	}
	dll, err := windows.LoadLibraryEx(path, 0, windows.LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR|windows.LOAD_LIBRARY_SEARCH_SYSTEM32)
	if err != nil {
		return nil, err
	}
	ok := false
	defer func() {
		if !ok {
			windows.FreeLibrary(dll)
		}
	}()
	entry, err := windows.GetProcAddress(dll, "OrtGetApiBase")
	if err != nil {
		return nil, err
	}
	var getBase func() *[2]uintptr
	purego.RegisterFunc(&getBase, entry)
	base := getBase()
	invalid := errors.New("ONNX Runtime 版本或导出接口不兼容")
	if base == nil || base[0] == 0 {
		return nil, invalid
	}
	var getAPI func(uint32) *[101]uintptr
	purego.RegisterFunc(&getAPI, base[0])
	table := getAPI(20)
	if table == nil {
		return nil, invalid
	}
	api := new(ortAPI)
	for slot, fn := range map[int]any{
		2: &api.message, 3: &api.env, 8: &api.session, 9: &api.run, 10: &api.options, 23: &api.optimize, 24: &api.threads,
		33: &api.inputInfo, 36: &api.inputName, 37: &api.outputName, 39: &api.runOptions, 46: &api.terminate,
		48: &api.tensor, 51: &api.buffer, 55: &api.asTensor, 60: &api.elementType, 61: &api.rank, 62: &api.dimensions, 65: &api.shape,
		76: &api.freeName, 78: &api.allocator, 92: &api.releaseEnv, 93: &api.releaseStatus, 95: &api.releaseSession, 96: &api.releaseValue,
		97: &api.releaseRunOptions, 98: &api.releaseInfo, 99: &api.releaseShape, 100: &api.releaseOptions,
	} {
		if table[slot] == 0 {
			return nil, invalid
		}
		purego.RegisterFunc(fn, table[slot])
	}
	ok = true
	return api, nil
}

var runtimeMu sync.Mutex
var ort *ortAPI

func runtimeAPI(path string) (*ortAPI, error) {
	runtimeMu.Lock()
	defer runtimeMu.Unlock()
	if ort != nil {
		return ort, nil
	}
	api, err := loadORT(path)
	if err == nil {
		ort = api
	}
	return api, err
}

func (a *ortAPI) check(status uintptr) error {
	if status == 0 {
		return nil
	}
	defer a.releaseStatus(status)
	return fmt.Errorf("ONNX Runtime %s", a.message(status))
}

func (a *ortAPI) infer(ctx context.Context, model []byte, scene *image.NRGBA) ([]byte, error) {
	var env, opts, session, alloc, inName, outName, info, shape, input, output, runOpts, outShape uintptr
	if err := a.check(a.env(3, "PixFlow", &env)); err != nil {
		return nil, err
	}
	defer a.releaseEnv(env)
	if err := a.check(a.options(&opts)); err != nil {
		return nil, err
	}
	defer a.releaseOptions(opts)
	// ORT_ENABLE_BASIC avoids unsupported FP16 layer normalization fusions on CPU.
	if err := a.check(a.optimize(opts, 1)); err != nil {
		return nil, err
	}
	if err := a.check(a.threads(opts, 2)); err != nil {
		return nil, err
	}
	if err := a.check(a.session(env, &model[0], uintptr(len(model)), opts, &session)); err != nil {
		return nil, err
	}
	defer a.releaseSession(session)
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if err := a.check(a.allocator(&alloc)); err != nil {
		return nil, err
	}
	if err := a.check(a.inputName(session, 0, alloc, &inName)); err != nil {
		return nil, err
	}
	defer func() { _ = a.check(a.freeName(alloc, inName)) }()
	if err := a.check(a.outputName(session, 0, alloc, &outName)); err != nil {
		return nil, err
	}
	defer func() { _ = a.check(a.freeName(alloc, outName)) }()
	if err := a.check(a.inputInfo(session, 0, &info)); err != nil {
		return nil, err
	}
	defer a.releaseInfo(info)
	if err := a.check(a.asTensor(info, &shape)); err != nil {
		return nil, err
	}
	if shape == 0 {
		return nil, errors.New("深度模型输入类型异常")
	}
	var datatype int32
	if err := a.check(a.elementType(shape, &datatype)); err != nil {
		return nil, err
	}
	dims := [4]int64{1, 3, modelH, modelW}
	if err := a.check(a.tensor(alloc, &dims[0], 4, datatype, &input)); err != nil {
		return nil, err
	}
	defer a.releaseValue(input)
	var buf unsafe.Pointer
	if err := a.check(a.buffer(input, &buf)); err != nil {
		return nil, err
	}
	const count = modelW * modelH
	const fp32, fp16 = 1, 10
	var full []float32
	var half []uint16
	switch datatype {
	case fp32:
		full = unsafe.Slice((*float32)(buf), 3*count)
	case fp16:
		half = unsafe.Slice((*uint16)(buf), 3*count)
	default:
		return nil, errors.New("深度模型输入精度不受支持")
	}
	for c, mean := range []float32{.485, .456, .406} {
		std := [3]float32{.229, .224, .225}
		for i := 0; i < count; i++ {
			v := (float32(scene.Pix[4*i+c])/255 - mean) / std[c]
			if datatype == fp16 {
				half[c*count+i] = toHalf(v)
			} else {
				full[c*count+i] = v
			}
		}
	}
	if err := a.check(a.runOptions(&runOpts)); err != nil {
		return nil, err
	}
	defer a.releaseRunOptions(runOpts)
	stopped := make(chan struct{})
	stop := context.AfterFunc(ctx, func() { defer close(stopped); _ = a.check(a.terminate(runOpts)) })
	status := a.run(session, runOpts, &inName, &input, 1, &outName, 1, &output)
	if !stop() {
		<-stopped
	}
	if output != 0 {
		defer a.releaseValue(output)
	}
	if err := a.check(status); err != nil {
		return nil, err
	}
	if output == 0 {
		return nil, errors.New("深度模型返回为空")
	}
	if err := a.check(a.shape(output, &outShape)); err != nil {
		return nil, err
	}
	defer a.releaseShape(outShape)
	var rank uintptr
	if err := a.check(a.rank(outShape, &rank)); err != nil {
		return nil, err
	}
	bad := errors.New("深度模型返回尺寸或类型无效")
	if rank < 2 || rank > 4 {
		return nil, bad
	}
	if err := a.check(a.dimensions(outShape, &dims[0], rank)); err != nil {
		return nil, err
	}
	if dims[rank-1] != modelW || dims[rank-2] != modelH {
		return nil, bad
	}
	for _, d := range dims[:rank-2] {
		if d != 1 {
			return nil, bad
		}
	}
	if err := a.check(a.elementType(outShape, &datatype)); err != nil {
		return nil, err
	}
	if err := a.check(a.buffer(output, &buf)); err != nil {
		return nil, err
	}
	switch datatype {
	case fp32:
		full = unsafe.Slice((*float32)(buf), count)
	case fp16:
		full = make([]float32, count)
		for i, v := range unsafe.Slice((*uint16)(buf), count) {
			full[i] = fromHalf(v)
		}
	default:
		return nil, bad
	}
	return normalizeDepth(full)
}

func (m *Manager) estimate(ctx context.Context, scene *image.NRGBA) ([]byte, error) {
	if scene.Bounds() != image.Rect(0, 0, modelW, modelH) || scene.Stride != 4*modelW {
		return nil, errors.New("深度模型输入尺寸异常")
	}
	model, err := readFile(filepath.Join(m.modelPath(), onnx.name), onnx.size)
	if err != nil {
		return nil, err
	}
	if len(model) != onnx.size || digest(model) != onnx.sha {
		return nil, ErrModel
	}
	a, err := runtimeAPI(m.tool())
	if err != nil {
		return nil, err
	}
	return a.infer(ctx, model, scene)
}

func normalizeDepth(src []float32) ([]byte, error) {
	lo, hi := float32(math.MaxFloat32), float32(-math.MaxFloat32)
	for _, v := range src {
		if math.IsNaN(float64(v)) || math.IsInf(float64(v), 0) {
			return nil, errors.New("深度模型返回非有限值")
		}
		lo = min(lo, v)
		hi = max(hi, v)
	}
	if hi <= lo {
		return nil, errors.New("深度模型返回无效")
	}
	out := make([]byte, len(src))
	for i, v := range src {
		out[i] = byte(math.RoundToEven((float64(v) - float64(lo)) * 255 / (float64(hi) - float64(lo))))
	}
	return out, nil
}

// The normalized 8-bit RGB samples have magnitude below 3. Values closest
// to the three channel means are still normal half-precision numbers.
func toHalf(v float32) uint16 {
	bits := math.Float32bits(v)
	sign := uint16(bits>>16) & 0x8000
	magnitude := bits & 0x7fffffff
	if magnitude == 0 {
		return sign
	}
	rounded := magnitude + 0xfff + ((magnitude >> 13) & 1)
	return sign | uint16((rounded-0x38000000)>>13)
}
func fromHalf(v uint16) float32 {
	exp := int((v >> 10) & 31)
	sign := uint32(v&0x8000) << 16
	mantissa := uint32(v & 1023)
	switch exp {
	case 0:
		value := float32(mantissa) / (1 << 24)
		if sign != 0 {
			return -value
		}
		return value
	case 31:
		return math.Float32frombits(sign | 0x7f800000 | mantissa<<13)
	default:
		return math.Float32frombits(sign | (uint32(exp+112) << 23) | mantissa<<13)
	}
}
