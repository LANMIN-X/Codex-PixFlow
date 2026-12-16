"""Render Codex's UI layout in logical units as an internal ImageGen reference."""
import io
from collections import Counter
from math import ceil

MIN_SIDE, MAX_SIDE = 300, 2000
TEXT = ('title', 'heading', 'body', 'caption')
SHAPES = {'panel': '#eeeeee', 'button': '#cccccc', 'image': '#dddddd',
          'icon': '#888888', 'line': '#bbbbbb'}


def validate(spec):
    if not isinstance(spec, dict) or set(spec) != {'width', 'height', 'sizes', 'labels', 'limit'}:
        raise ValueError('智能 UI 规划参数无效')
    if any(type(spec[k]) is not int or not MIN_SIDE <= spec[k] <= MAX_SIDE for k in ('width', 'height')):
        raise ValueError('UI 画布尺寸无效')
    sizes, labels = spec['sizes'], spec['labels']
    limit = spec['limit']
    if limit is not None and (type(limit) is not int or not 1 <= limit <= 100 or labels is not None):
        raise ValueError('UI 文案数量限制无效')
    if not isinstance(sizes, list) or len(sizes) != 4 or any(type(v) is not int or not 10 <= v <= 48 for v in sizes):
        raise ValueError('UI 字号无效')
    if labels is not None and (not isinstance(labels, list) or len(labels) > 100 or
                               any(not isinstance(v, str) or not 1 <= len(v) <= 100 for v in labels)):
        raise ValueError('智能 UI 规划最多支持 100 行指定文字，每行最多 100 字')


def apply_ratio(spec, ratio):
    w, h = ratio
    if round(MAX_SIDE * min(w,h) / max(w,h)) < MIN_SIDE:
        raise ValueError('此比例超出线框尺寸范围，请关闭智能 UI 规划')
    spec['height'] = round(spec['width'] * h / w)


def schema():
    fields = dict(kind=dict(type='string', enum=[*SHAPES, *TEXT]), text=dict(type='string'))
    for k in ('x', 'y', 'w', 'h'):
        fields[k] = dict(type='integer')
    item = dict(type='object', properties=fields, required=list(fields), additionalProperties=False)
    return dict(type='object', required=['direction', 'items'], additionalProperties=False,
                properties=dict(direction=dict(type='string'), items=dict(type='array', minItems=1, maxItems=160, items=item)))


def render(layout, spec):
    from PIL import Image, ImageDraw, ImageFont
    width, height = spec['width'], spec['height']
    items = layout.get('items') if isinstance(layout, dict) else None
    if not isinstance(items, list) or not 1 <= len(items) <= 160:
        raise ValueError('智能 UI 规划没有返回有效的界面元素')
    direction = layout.get('direction')
    if not isinstance(direction,str) or not 1 <= len(direction.strip()) <= 1200:
        raise ValueError('UI 规划缺少有效的视觉设计说明')
    # Fit the raster, keeping the platform's logical width and type scale intact.
    scale = 2 * min(MAX_SIDE / max(width, height), max(1, MIN_SIDE / min(width, height)))
    image = Image.new('RGB', (round(width * scale), round(height * scale)), 'white')
    draw = ImageDraw.Draw(image)
    fonts = {}
    labels = []
    for i, item in enumerate(items, 1):
        if not isinstance(item, dict) or set(item) != {'kind','x','y','w','h','text'}:
            raise ValueError(f'UI 第 {i} 个元素缺少属性')
        kind, text = item['kind'], item['text']
        x, y, w, h = (item[k] for k in ('x', 'y', 'w', 'h'))
        if (any(type(v) is not int for v in (x, y, w, h)) or min(x, y) < 0 or
                min(w, h) < 1 or x+w > width or y+h > height):
            raise ValueError(f'UI 第 {i} 个元素超出画布，请重新规划')
        if not isinstance(kind, str) or not isinstance(text, str):
            raise ValueError(f'UI 第 {i} 个元素格式无效')
        if kind in SHAPES:
            box = (int(x*scale), int(y*scale), ceil((x+w)*scale)-1, ceil((y+h)*scale)-1)
            draw.rounded_rectangle(box, radius=min(w,h,16)*scale/2, fill=SHAPES[kind])
            if kind == 'image':
                stroke = max(1, round(scale))
                draw.line(box, fill='#bbbbbb', width=stroke)
                draw.line((box[0],box[3],box[2],box[1]), fill='#bbbbbb', width=stroke)
            continue
        if kind not in TEXT or not text.strip() or len(text)>100 or '\n' in text:
            raise ValueError(f'UI 第 {i} 个文字元素无效')
        if kind not in fonts:
            weight = 'Medium' if kind in ('title','heading') else 'Light'
            fonts[kind] = ImageFont.truetype(f'/System/Library/Fonts/STHeiti {weight}.ttc',
                                            round(scale*spec['sizes'][TEXT.index(kind)]), index=1)
        labels.append(text)
        # Keep type sizes fixed. Never let a long label bleed into the next control.
        font = fonts[kind]
        if font.getlength(text) > scale*w:
            raise ValueError(f'UI 第 {i} 个文本框过窄，请精简文字或重新规划')
        draw.text((x*scale,(y+h/2)*scale), text, anchor='lm', font=font, fill='#555555' if kind=='caption' else '#222222')
    if spec['labels'] is not None and Counter(labels) != Counter(spec['labels']):
        raise ValueError('布局文案与指定文字不一致，已停止生图，请重新规划')
    if spec['limit'] is not None and len(labels) > spec['limit']:
        raise ValueError(f"UI 规划含 {len(labels)} 处文字，超出 {spec['limit']} 处限制，已停止生图，请重新规划")
    out = io.BytesIO()
    image.save(out, format='PNG')
    return out.getvalue(), direction.strip(), labels
