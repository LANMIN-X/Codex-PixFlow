"""Depth Anything V2 Small, ONNX Community FP16 export, Apache-2.0. CPU-only worker."""
import hashlib
from pathlib import Path
import sys

REVISION = '4472b7362082ad9968fee890ca0f1e5aca36b93d'
SOURCE = f'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/{REVISION}/onnx/'
FILE = 'model_fp16.onnx'
FILES = {FILE: (49642442, '2df6223f206b5164e21f664ace61dabeb9bb6a49b8b5a3e00510b4807d0f5b04')}


def estimate(source, folder):
    import numpy as np
    import onnxruntime as ort
    from PIL import Image

    path = folder / FILE
    size, expected = FILES[FILE]
    if path.stat().st_size != size:
        raise ValueError('深度模型大小异常')
    model = path.read_bytes()
    if hashlib.sha256(model).hexdigest() != expected:
        raise ValueError('深度模型校验失败')
    opts = ort.SessionOptions()
    # Extended layer normalization fusion is incompatible with this FP16 export on CPU.
    opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
    opts.intra_op_num_threads = 2
    session = ort.InferenceSession(model, sess_options=opts, providers=['CPUExecutionProvider'])
    with Image.open(source) as image:
        if image.size != (518, 392):
            raise ValueError('深度模型输入尺寸异常')
        rgb = np.asarray(image.convert('RGB'), dtype=np.float32) / 255
    normalized = (rgb - np.float32([.485, .456, .406])) / np.float32([.229, .224, .225])
    tensor = np.ascontiguousarray(normalized.transpose(2, 0, 1)[None])
    input_spec = session.get_inputs()[0]
    if input_spec.type == 'tensor(float16)':
        tensor = tensor.astype(np.float16)
    result = session.run(None, {input_spec.name: tensor})[0].squeeze().astype(np.float32)
    if result.shape != (392, 518) or not np.isfinite(result).all() or result.max() <= result.min():
        raise ValueError('深度模型返回无效')
    return np.rint((result - result.min()) * (255 / np.ptp(result))).astype(np.uint8).tobytes()


if __name__ == '__main__':
    try:
        sys.stdout.buffer.write(estimate(Path(sys.argv[1]), Path(sys.argv[2])))
    except Exception as exc:
        sys.exit(str(exc))
