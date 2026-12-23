"""Render Codex's UI layout in logical units as an internal ImageGen reference."""
import io
import os
from pathlib import Path
import re
from collections import Counter
from math import ceil

MIN_SIDE, MAX_SIDE = 300, 2000
TEXT = ('title', 'heading', 'body', 'caption')
SHAPES = {'panel': '#eeeeee', 'button': '#cccccc', 'image': '#dddddd',
          'icon': '#888888', 'line': '#bbbbbb'}
HEX = re.compile(r'#[0-9A-Fa-f]{6}')
FLAT_GUIDE=(
    '仅适用于平面卡片、列表和导航。使用纯色背景、实色矩形（可圆角）、椭圆和单行文字；'
    '遇到依赖照片、复杂图标、渐变或插画的界面，supported=false、items 为空，不用占位替代。'
    '从底到顶排列，每项 x,y,w,h 均用原画布 0–1000 的相对整数坐标。color/background 用 #RRGGBB。'
    'radius、size 分别为原画布的圆角和字号像素值。文字使用 weight 400（常规）或 700（粗），'
    '按 align 对齐，每行单独一项，仅原图有省略时 ellipsis=true。形状项 text 为空，radius 不适用填 0。'
)


def _font(size, bold):
    from PIL import ImageFont
    if os.name == 'nt':
        fonts = Path(os.environ['SystemRoot']) / 'Fonts'
        for name in (('msyhbd.ttc', 'msyh.ttc', 'simsun.ttc') if bold else ('msyh.ttc', 'simsun.ttc')):
            if (fonts/name).is_file():
                return ImageFont.truetype(str(fonts/name), size)
        raise ValueError('请先在 Windows 语言设置中安装简体中文字体')
    return ImageFont.truetype('/System/Library/Fonts/Hiragino Sans GB.ttc', size, index=2 if bold else 0)


def flat_schema():
    string=dict(type='string')
    integer=dict(type='integer')
    def obj(**fields):
        return dict(type='object',properties=fields,required=list(fields),additionalProperties=False)
    item=obj(kind=dict(type='string',enum=['rect','ellipse','text']),x=integer,y=integer,w=integer,h=integer,
             color=string,radius=integer,text=string,size=integer,weight=integer,
             align=dict(type='string',enum=['left','center','right']),ellipsis=dict(type='boolean'))
    return obj(supported=dict(type='boolean'),background=string,items=dict(type='array',items=item))


def flat_items(plan):
    if (not isinstance(plan,dict) or plan.keys()!={'supported','background','items'} or plan['supported'] is not True
            or not isinstance(plan['background'],str) or not HEX.fullmatch(plan['background'])
            or not isinstance(plan['items'],list) or not 1<=len(plan['items'])<=200):
        raise ValueError('精准文字只支持可完整绘制的平面卡片、导航与列表；复杂页面请关闭精准文字')
    fields=set(flat_schema()['properties']['items']['items']['required'])
    for item in plan['items']:
        if (not isinstance(item,dict) or item.keys()!=fields
                or item['kind'] not in ('rect','ellipse','text') or not isinstance(item['color'],str) or not HEX.fullmatch(item['color']) or
                any(type(item[key]) is not int for key in ('x','y','w','h','size','radius','weight')) or
                not (0<=item['x']<item['x']+item['w']<=1000 and 0<=item['y']<item['y']+item['h']<=1000) or
                not isinstance(item['text'],str) or not 0<=item['radius']<=1000):
            raise ValueError('精准文字的元素边界或样式无效')
        if item['kind']=='text' and (not 1<=len(item['text'].strip())<=400 or '\n' in item['text'] or '\r' in item['text'] or
                not 6<=item['size']<=256 or item['weight'] not in (400,700) or item['align'] not in ('left','center','right') or
                type(item['ellipsis']) is not bool):
            raise ValueError('精准文字需要真实字号、常规或粗体，并为每行提供单独文字框')
    return plan['items']


def flat_labels(plan):
    return [item['text'] for item in flat_items(plan) if item['kind']=='text']


def render_flat(plan, logical, output=None):
    from PIL import Image, ImageDraw, ImageFont
    items=flat_items(plan)
    for dimensions in (logical,output or logical):
        if (not isinstance(dimensions,(list,tuple)) or len(dimensions)!=2 or
                any(type(v) is not int or not 32<=v<=4096 for v in dimensions) or dimensions[0]*dimensions[1]>12000000):
            raise ValueError('精准文字画布须为 32–4096 像素，总计不超过 1200 万像素')
    width,height=logical
    w,h=output or logical
    if abs(w*height/(h*width)-1)>.015:raise ValueError('精准文字必须保持原布局比例；请选择原比例或关闭精准文字')
    scale=min(w/width,h/height)
    left,top=(w-width*scale)/2,(h-height*scale)/2
    canvas=Image.new('RGB',(w,h),plan['background'])
    draw=ImageDraw.Draw(canvas)
    fonts={}
    for i,item in enumerate(items,1):
        x,y,bw,bh=(item[k]/1000 for k in ('x','y','w','h'))
        x,y=left+x*width*scale,top+y*height*scale
        bw,bh=bw*width*scale,bh*height*scale
        box=x,y,x+bw-1,y+bh-1
        if item['kind']=='rect':
            draw.rounded_rectangle(box,radius=min(item['radius']*scale,bw/2,bh/2),fill=item['color'])
        elif item['kind']=='ellipse':
            draw.ellipse(box,fill=item['color'])
        else:
            key=(item['weight'],max(1,round(item['size']*scale)))
            if key not in fonts:
                fonts[key]=_font(key[1], key[0]==700)
            font=fonts[key]
            text=item['text']
            if font.getlength(text)>bw:
                if not item['ellipsis'] or font.getlength('…')>bw:
                    raise ValueError(f'第 {i} 个文字框过窄；精准文字不会缩字或自动换行')
                text=text.rstrip('…')
                while text and font.getlength(text+'…')>bw:text=text[:-1]
                text+='…'
            anchor,dx={'left':('lm',0),'center':('mm',bw/2),'right':('rm',bw)}[item['align']]
            bounds=font.getbbox(text,anchor=anchor)
            if bounds[1]<-bh/2 or bounds[3]>bh/2:raise ValueError(f'第 {i} 个文字框过矮；精准文字不会压缩字号')
            draw.text((x+dx,y+bh/2),text,font=font,fill=item['color'],anchor=anchor)
    output_png=io.BytesIO()
    canvas.save(output_png,format='PNG')
    return output_png.getvalue()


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
    fields = dict(kind=dict(type='string', enum=[*SHAPES, *TEXT]), text=dict(type='string'),color=dict(type='string'))
    for k in ('x', 'y', 'w', 'h'):
        fields[k] = dict(type='integer')
    for k in ('size','weight'):
        fields[k]=dict(type='integer')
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
        if not isinstance(item, dict) or set(item) not in ({'kind','x','y','w','h','text'},
                                                            {'kind','x','y','w','h','text','size','weight','color'}):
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
        size,weight,color=(item.get('size',0),item.get('weight',0),item.get('color',''))
        if (type(size) is not int or not 0<=size<=256 or type(weight) is not int or not 0<=weight<=900 or
                not isinstance(color,str) or color and not HEX.fullmatch(color)):
            raise ValueError(f'UI 第 {i} 个文字样式无效')
        size=size or spec['sizes'][TEXT.index(kind)]
        bold=weight>=600 if weight else kind in ('title','heading')
        key=(size,bold)
        if key not in fonts:
            fonts[key] = _font(max(1,round(scale*size)), bold)
        labels.append(text)
        # Keep type sizes fixed. Never let a long label bleed into the next control.
        font = fonts[key]
        if font.getlength(text) > scale*w:
            raise ValueError(f'UI 第 {i} 个文本框过窄，请精简文字或重新规划')
        draw.text((x*scale,(y+h/2)*scale),text,anchor='lm',font=font,fill=color or ('#555555' if kind=='caption' else '#222222'))
    if spec['labels'] is not None and Counter(labels) != Counter(spec['labels']):
        raise ValueError('布局文案与指定文字不一致，已停止生图，请重新规划')
    if spec['limit'] is not None and len(labels) > spec['limit']:
        raise ValueError(f"UI 规划含 {len(labels)} 处文字，超出 {spec['limit']} 处限制，已停止生图，请重新规划")
    out = io.BytesIO()
    image.save(out, format='PNG')
    return out.getvalue(), direction.strip(), labels
