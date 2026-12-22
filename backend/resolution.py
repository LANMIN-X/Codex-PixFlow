"""Register and join actual image edits. No output pixel is filled from the source."""
import io
import math
from dataclasses import dataclass
from statistics import median

MAX_PIXELS = 32000000
MAX_EDGE = 12000
TILE_COUNTS = (2,4,8,16,24,32)


def read_image(data, *, native=False):
    from PIL import Image, ImageOps

    try:
        with Image.open(io.BytesIO(data), formats=('PNG', 'JPEG', 'WEBP')) as source:
            if getattr(source, 'n_frames', 1) != 1:
                raise ValueError('分块重绘仅支持静态图片')
            if source.width * source.height > MAX_PIXELS or max(source.size) > MAX_EDGE:
                raise ValueError('图片最多 3200 万像素，且长边不得超过 12000 像素')
            if native and (source.getexif().get(274,1) != 1 or source.mode not in ('RGB','RGBA','L','LA','P')):
                raise ValueError('原位重制不会旋转回图或转换非 RGB 色彩空间')
            image = source if native else ImageOps.exif_transpose(source)
            if ('A' in image.getbands() or 'transparency' in image.info) and image.convert('RGBA').getchannel('A').getextrema()[0] < 255:
                raise ValueError('分块重绘暂不支持透明图片，请先合成到不透明背景')
            if profile := image.info.get('icc_profile'):
                if native:
                    # Check a small neutral+RGB palette, not the returned image.
                    # Reject non-sRGB inputs rather than change core pixels.
                    try:
                        from PIL import ImageChops, ImageCms
                    except ImportError as error:
                        raise ValueError('无法确认回图为 sRGB，原位重制不会转换色彩') from error
                    try:
                        probe = Image.new('RGB',(8,8))
                        probe.putdata([(r,g,b) for r in (0,85,170,255) for g in (0,85,170,255) for b in (0,85,170,255)])
                        preview = ImageCms.profileToProfile(probe,io.BytesIO(profile),ImageCms.createProfile('sRGB'),outputMode='RGB')
                        if max(upper for _,upper in ImageChops.difference(probe,preview).getextrema()) > 2:
                            raise ValueError('回图不是 sRGB，原位重制不会转换色彩')
                    except (ImageCms.PyCMSError, OSError, TypeError) as error:
                        raise ValueError('无法确认回图为 sRGB，原位重制不会转换色彩') from error
                    result = image.convert('RGB')
                    result.info.pop('icc_profile',None)
                    return result
                try:
                    from PIL import ImageCms
                except ImportError:
                    pass
                else:
                    try:
                        colors = image if image.mode in ('CMYK', 'L', 'RGB') else image.convert('RGB')
                        return ImageCms.profileToProfile(colors,io.BytesIO(profile),ImageCms.createProfile('sRGB'),outputMode='RGB')
                    except (ImageCms.PyCMSError,OSError,ValueError):
                        pass
            converted = image.convert('RGB')
            converted.info.pop('icc_profile', None)
            return converted
    except (OSError, Image.DecompressionBombError, SyntaxError) as error:
        raise ValueError('无法读取静态图片') from error


def png(image):
    out = io.BytesIO()
    image.save(out, 'PNG', compress_level=3)
    return out.getvalue()


def reference_png(frame, limit=1536):
    from PIL import Image

    miniature = frame.copy()
    miniature.thumbnail((limit, limit), Image.Resampling.LANCZOS)
    return png(miniature)


def preview_tile(candidate, frame_size, crop):
    """Small generated-only draft, without registration or blending."""
    from PIL import Image

    width, height = candidate.size
    fw, fh = frame_size
    draft = candidate
    if abs(math.log(width * fh / (height * fw))) < .12:
        l, t, r, b = (round(v * scale) for v, scale in zip(crop, (width/fw,height/fh)*2))
        if r > l and b > t:
            draft = candidate.crop((l,t,r,b))
    if draft is candidate:
        draft = candidate.copy()
    draft.thumbnail((512,512), Image.Resampling.BILINEAR)
    out = io.BytesIO()
    draft.save(out, 'JPEG', quality=82)
    return out.getvalue()


def split_boxes(size, count):
    """Choose grid shape from the source aspect, with approximately 25% shared overlap."""
    w, h = size

    def span(edge, cells):
        return math.ceil(edge / (1 + .75 * (cells - 1)))

    def score(grid):
        cols, rows = grid
        ratio = span(w, cols) / span(h, rows)
        # Usual ImageGen shapes are common frame ratios, not pixel-size promises.
        fit = min(abs(math.log(ratio / fmt)) for fmt in (1, 1.5, 2 / 3))
        return (fit + .15 * abs(math.log(ratio)),
                0 if (cols >= rows if w >= h else rows >= cols) else 1)

    cols, rows = min(((c, count // c) for c in range(1, count+1) if count % c == 0), key=score)

    def sections(edge, cells):
        width = span(edge, cells)
        return [(s, s + width) for s in (round(i * (edge - width) / max(1, cells - 1)) for i in range(cells))]

    boxes = [(l, t, r, b) for t, b in sections(h, rows) for l, r in sections(w, cols)]
    if min(boxes[0][2:]) < 64:
        raise ValueError('分块裁片太窄，请减少分块或选较大的原图')
    return (cols, rows), boxes


def edit_frame_geometry(size, box):
    l, t, r, b = box
    w, h = r - l, b - t
    sizes = []
    for x, y in ((1, 1), (3, 2), (2, 3)):
        unit = max((w + x - 1) // x, (h + y - 1) // y)
        sizes.append((x * unit, y * unit))
    fw, fh = min(sizes, key=math.prod)

    def origin(start, end, extent, frame):
        return (extent - frame) // 2 if frame > extent else max(0, min((start + end - frame) // 2, extent - frame))

    return origin(l,r,size[0],fw),origin(t,b,size[1],fh),fw,fh


def edit_frame(base, box):
    """Use a familiar render aspect. Any padding is outside the actual output support."""
    from PIL import Image
    l,t,r,b=box
    x,y,fw,fh=edit_frame_geometry(base.size,box)
    rx, ry = max(0, x), max(0, y)
    crop = base.crop((rx, ry, min(x + fw, base.width), min(y + fh, base.height)))
    if crop.size != (fw, fh):
        left, top = rx - x, ry - y
        right, bottom = left + crop.width, top + crop.height
        frame = Image.new('RGB', (fw, fh))
        frame.paste(crop, (left, top))
        if left:
            frame.paste(crop.crop((0, 0, 1, crop.height)).resize((left, crop.height)), (0, top))
        if right < fw:
            frame.paste(crop.crop((crop.width - 1, 0, crop.width, crop.height)).resize((fw - right, crop.height)), (right, top))
        if top:
            frame.paste(frame.crop((0, top, fw, top + 1)).resize((fw, top)), (0, 0))
        if bottom < fh:
            frame.paste(frame.crop((0, bottom - 1, fw, bottom)).resize((fw, fh - bottom)), (0, bottom))
        crop = frame
    return crop, (l - x, t - y, r - x, b - y)


def translation(frame, generated, box, density, origin, guess=None):
    """Bounded signed-gradient correlation at the known crop position."""
    from PIL import Image, ImageFilter

    scale = min(1, (336 if guess is None else 768) / max(frame.size))
    w, h = (max(1, round(edge * scale)) for edge in frame.size)
    limit = max(1,math.floor(min(w,h)*.035)) if guess is None else 3
    gx,gy = (0,0) if guess is None else (round(guess[0]*w/frame.width),round(guess[1]*h/frame.height))
    inset = max(abs(gx),abs(gy))+limit+2
    l, t, r, b = (round(v * n / d) for v, n, d in zip(box, (w, h, w, h), frame.size * 2))
    l, t, r, b = max(l, inset), max(t, inset), min(r, w - inset), min(b, h - inset)
    if r - l < 12 or b - t < 12:
        raise ValueError('可对齐的区域太小，请试较少分块')

    def pixels(image):
        return image.filter(ImageFilter.GaussianBlur(.85)).tobytes()

    source = pixels(frame.convert('L').resize((w, h), Image.Resampling.LANCZOS))
    # Uniform geometry only: do not stretch a landscape return into a portrait crop.
    output = pixels(generated.convert('L').transform((w,h), Image.Transform.AFFINE,
        (density*frame.width/w,0,origin[0],0,density*frame.height/h,origin[1]), Image.Resampling.BICUBIC))
    samples = [[], [], [], []]
    for y in range(t, b):
        for x in range(l, r):
            i = y * w + x
            dx, dy = source[i+1] - source[i-1], source[i+w] - source[i-w]
            if abs(dx) + abs(dy) >= 13:
                samples[(2*y >= t+b)*2 + (2*x >= l+r)].append((i,dx,dy))
    samples = [part[::max(1,math.ceil(len(part)/144))] for part in samples if len(part) >= 12]
    if len(samples) < 2 or sum(map(len,samples)) < 36:
        raise ValueError('原图缺少可对齐的轮廓，请试较少分块')

    def correlation(points, delta):
        src_energy = out_energy = dot = 0
        for i,sx,sy in points:
            i += delta
            x,y = output[i+1] - output[i-1], output[i+w] - output[i-w]
            dot += sx*x + sy*y
            src_energy += sx*sx + sy*sy
            out_energy += x*x + y*y
        return dot / math.sqrt(src_energy*out_energy) if out_energy else -1

    points = [point for part in samples for point in part]
    scores = {(x,y):correlation(points,x+y*w) for y in range(gy-limit,gy+limit+1) for x in range(gx-limit,gx+limit+1)}
    x,y = max(scores,key=scores.get)
    best = scores[x,y]
    next_best = max((v for (i,j),v in scores.items() if max(abs(i-x),abs(j-y)) >= 3),default=-1)
    if (best < .81 or (guess is None and best-next_best < .014) or max(abs(x-gx),abs(y-gy)) == limit or
            min(correlation(part,x+y*w) for part in samples) < .64):
        raise ValueError('回图轮廓与原图不匹配，请试较少分块或重新生成')

    for top,bottom in ((t,(t+b)//2),((t+b)//2,b)):
        for left,right in ((l,(l+r)//2),((l+r)//2,r)):
            diff = [output[(j+y)*w+i+x]-source[j*w+i] for j in range(top,bottom,4) for i in range(left,right,4)]
            offset = median(diff)
            if sum(abs(d-offset) for d in diff)/len(diff) > 17 or abs(offset) > 38:
                raise ValueError('回图局部内容偏离原图')

    def subpixel(a,b):
        before,after = scores[x-a,y-b],scores[x+a,y+b]
        curve = before-2*best+after
        return max(-.5,min(.5,.5*(before-after)/curve)) if curve < -1e-5 else 0

    return ((x+subpixel(1,0))*frame.width/w,(y+subpixel(0,1))*frame.height/h,best)


def intersection(a,b):
    l,t,r,d = max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])
    return (l,t,r,d) if r>l and d>t else None


@dataclass
class Tile:
    image: object
    bounds: tuple
    density: float
    origin: tuple
    shift: tuple
    confidence: float = 0.

    def warp(self, corner, shape, a, d):
        from PIL import Image
        l,t=corner
        q = self.density
        x,y = self.origin
        return self.image.transform(shape,Image.Transform.AFFINE,(a*q,0,l*q+x,0,d*q,t*q+y),Image.Resampling.BICUBIC)


def align_tile(frame, generated, crop, box):
    from PIL import Image

    if min(generated.size) < 256:
        raise ValueError('回图尺寸过小')
    candidates = [generated]
    if frame.width != frame.height and (frame.width > frame.height) != (generated.width > generated.height):
        # Try correcting orientation, never stretch the returned pixels.
        candidates = [generated.transpose(Image.Transpose.ROTATE_90),generated.transpose(Image.Transpose.ROTATE_270)]
    elif frame.width==frame.height and generated.width==generated.height:
        candidates.extend(generated.transpose(angle) for angle in (Image.Transpose.ROTATE_90,Image.Transpose.ROTATE_270))
    issue = '回图画幅与裁片不符，未拉伸或补画'
    matches=[]

    def mapped(photo,q,origin,dx,dy,confidence=0.):
        ox=origin[0]+(crop[0]-box[0]+dx)*q
        oy=origin[1]+(crop[1]-box[1]+dy)*q
        valid=intersection(box,((1-ox)/q,(1-oy)/q,(photo.width-1-ox)/q,(photo.height-1-oy)/q))
        return Tile(photo,valid,q,(ox,oy),(round(dx,2),round(dy,2)),confidence) if valid else None

    def refined(photo,q,origin,dx,dy,coarse):
        try:
            dx2,dy2,confidence=translation(frame,photo,crop,q,origin,(dx,dy))
            if math.hypot(dx2-dx,dy2-dy) <= 2.5:
                result=mapped(photo,q,origin,dx2,dy2,confidence)
                if result:return result
        except ValueError:
            pass
        return mapped(photo,q,origin,dx,dy,coarse)

    for photo in candidates:
        if abs(photo.width*frame.height/(photo.height*frame.width)-1) > .028:
            continue
        normal = min(photo.width/frame.width,photo.height/frame.height)
        for change in (1,.985,1.015,.97,1.03):
            q=normal*change
            origin=((photo.width-q*frame.width)/2,(photo.height-q*frame.height)/2)
            try:
                dx,dy,score=translation(frame,photo,crop,q,origin)
            except ValueError as error:
                issue=str(error)
                if '原图缺少' in issue:break
                continue
            tile=mapped(photo,q,origin,dx,dy)
            if tile is None:continue
            matches.append((score-abs(1-change),(photo,q,origin,dx,dy,score)))
            if change==1 and photo is generated and score>=.88:return refined(photo,q,origin,dx,dy,score)
            if change==1:break
    if matches:return refined(*max(matches,key=lambda item:item[0])[1])
    raise ValueError(issue)


def grid_tile(frame_size, photo, crop, box):
    """Place actual pixels at the known crop, at one uniform scale.

    A matching frame retains its nominal framing and padding offsets. When
    the model used a different shape, center-crop to cover the tile, without
    stretching the picture, rotating it blindly, or filling from the source.
    """
    w,h=photo.size
    if min(w,h)<32:
        raise ValueError('裁片的有效像素太少')
    fw,fh=frame_size
    l,t,r,b=box
    if abs(w*fh/(h*fw)-1)<=.028:
        q=min((w-2)/fw,(h-2)/fh)
        x=(w-q*fw)/2+crop[0]*q
        y=(h-q*fh)/2+crop[1]*q
    else:
        q=min((w-2)/(r-l),(h-2)/(b-t))
        x=(w-q*(r-l))/2
        y=(h-q*(b-t))/2
    return Tile(photo,box,q,(x-l*q,y-t*q),(0.,0.))


def measure_seam(a,b,region):
    """Compare the same world pixels, ignoring fine texture but not crossing edges."""
    from PIL import ImageFilter

    l,t,r,d = region
    factor = min(2.,288/max(r-l,d-t))
    shape = (max(8,round((r-l)*factor)),max(8,round((d-t)*factor)))
    sa,sb = (item.warp((l,t),shape,(r-l)/shape[0],(d-t)/shape[1]).filter(ImageFilter.GaussianBlur(1.15)) for item in (a,b))
    w,h = shape
    aa,bb = (im.convert('L').tobytes() for im in (sa,sb))
    sxx=syy=cross=strong=0
    values=[[],[],[]]
    ca,cb=sa.tobytes(),sb.tobytes()
    for y in range(2,h-2,2):
        for x in range(2,w-2,2):
            i=y*w+x
            ax,ay=aa[i+1]-aa[i-1],aa[i+w]-aa[i-w]
            bx,by=bb[i+1]-bb[i-1],bb[i+w]-bb[i-w]
            if max(abs(ax)+abs(ay),abs(bx)+abs(by)) >= 23:
                sxx += ax*ax+ay*ay
                syy += bx*bx+by*by
                cross += ax*bx+ay*by
                strong += 1
            for c in range(3):
                values[c].append(ca[i*3+c]-cb[i*3+c])
    correlation=(cross/math.sqrt(sxx*syy) if sxx and syy else 0.) if strong>=9 else 1.
    bias=tuple(median(v) for v in values)
    color=max(map(abs,bias))
    residual=max(sum(abs(n-mid) for n in v)/len(v) for v,mid in zip(values,bias))
    severity=(1-correlation)+color/100+residual/30
    if correlation<.68:
        return bias,'重叠处的高反差边缘接不上',severity
    if color>50 or residual>17:
        return bias,'重叠颜色或细节不一致',severity
    return bias,None,severity


def seam(a,b,region):
    bias,reason,_=measure_seam(a,b,region)
    if reason:raise ValueError(reason)
    return bias


def assess_sides(index, tile, earlier, registered, grid):
    """Retry only real left/up shared edges against an already registered tile."""
    cols,_=grid
    r,c=divmod(index,cols)
    near=([index-1] if c else [])+([index-cols] if r else [])
    conflicts=[]
    severity=0.
    for i in near:
        if not registered[i]:continue
        source=earlier[i]
        shared=intersection(source.bounds,tile.bounds)
        if shared is None or min(shared[2]-shared[0],shared[3]-shared[1])<8:
            reason,score='没有足够的共边重叠区域',4.
        else:
            _,reason,score=measure_seam(source,tile,shared)
        severity+=score
        if reason:conflicts.append((i,reason))
    return conflicts,severity


def neighbor_guide(index, box, crop, frame_size, input_size, boxes, tiles, trusted, grid, only=None):
    """Map trustworthy RGBA overlap strips from completed neighbors into image 1 coordinates."""
    from PIL import Image

    cols,_=grid
    row,col=divmod(index,cols)
    nearby=([('左侧',index-1)] if col else [])+([('上侧',index-cols)] if row else [])
    fw,fh=frame_size
    iw,ih=input_size
    sx,sy=fw/iw,fh/ih
    fx,fy=box[0]-crop[0],box[1]-crop[1]
    candidates=[]
    for side,i in nearby:
        if not trusted[i] or (only is not None and i not in only):continue
        tile=tiles[i]
        expected=intersection(box,boxes[i])
        shared=intersection(expected,tile.bounds) if expected else None
        if shared is None:continue
        l,t,r,b=shared
        area=(r-l)*(b-t)/((expected[2]-expected[0])*(expected[3]-expected[1]))
        if min(r-l,b-t)<10 or area<.72:continue
        x,y=max(0,math.ceil((l-fx)/sx)),max(0,math.ceil((t-fy)/sy))
        X,Y=min(iw,math.floor((r-fx)/sx)),min(ih,math.floor((b-fy)/sy))
        if min(X-x,Y-y)<6:continue
        # Sort by confidence, then coverage. Ties prefer the immediate left side.
        candidates.append((tile.confidence,area,side,i,shared,(x,y,X,Y)))
    if not candidates:return None,[]
    candidates.sort(key=lambda c:(c[0],c[1],c[2]=='左侧'),reverse=True)
    if len(candidates)==2:
        high,other=candidates
        corner=intersection(high[4],other[4])
        if corner is None or min(corner[2]-corner[0],corner[3]-corner[1])<8:
            candidates=candidates[:1]
        else:
            _,mismatch,_=measure_seam(tiles[high[3]],tiles[other[3]],corner)
            if mismatch:candidates=candidates[:1]

    output=Image.new('RGBA',input_size)
    bands=[]
    for _,_,side,i,_,(x,y,X,Y) in reversed(candidates):
        # The source is the generated tile, never the input photo. Use the exact
        # registered affine at these input coordinates; nothing covers the center.
        strip=tiles[i].warp((fx+x*sx,fy+y*sy),(X-x,Y-y),sx,sy)
        output.paste(strip,(x,y))
        bands.append(dict(side=side,fromIndex=i,rect=(x,y,X,Y)))
    bands.sort(key=lambda v:v['side']!='左侧')
    return png(output),bands


def neighbors(index, tiles, grid, on_conflict=None):
    """Check both shared edges and corners, optionally recording poor joins."""
    cols,_ = grid
    row,col=divmod(index,cols)
    for prior,tile in enumerate(tiles[:index]):
        y,x=divmod(prior,cols)
        if abs(x-col)>1 or abs(y-row)>1:continue
        shared=intersection(tiles[index].bounds,tile.bounds)
        try:
            if shared is None or min(shared[2]-shared[0],shared[3]-shared[1]) < 8:
                raise ValueError('没有足够的重叠区域')
            yield prior,index,seam(tile,tiles[index],shared)
        except ValueError as error:
            issue=JoinError(prior,index,str(error))
            if on_conflict is None:raise issue from error
            on_conflict(issue)


class JoinError(ValueError):
    def __init__(self,first,second,message):
        self.first,self.second=first,second
        super().__init__(message)


def balance(count, links):
    """Solve relative RGB offsets across the grid without propagating a chain of casts."""
    edges=[[] for _ in range(count)]
    for i,j,delta in links:
        edges[i].append((j,tuple(-v for v in delta)))
        edges[j].append((i,delta))
    colors=[[0.,0.,0.] for _ in edges]
    for _ in range(30):
        for i,adjacent in enumerate(edges):
            if adjacent:colors[i]=[sum(colors[j][c]+bias[c] for j,bias in adjacent)/len(adjacent) for c in range(3)]
    mean=[sum(v[c] for v in colors)/count for c in range(3)]
    offsets=[tuple(max(-32,min(32,round(v-mid))) for v,mid in zip(color,mean)) for color in colors]
    for i,j,delta in links:
        if max(abs(offsets[j][c]-offsets[i][c]-delta[c]) for c in range(3))>11:
            raise JoinError(i,j,'接缝色差无法同时校正')
    return offsets


class CoverageError(ValueError):
    def __init__(self,reason,indices=()):
        self.indices=indices
        super().__init__(reason)


def stitch(tiles, placed, size, grid, *, edge_aware=False, local_alignment=False):
    """Blend already-generated pieces; recover geometric coverage without generating again."""
    tiles=list(tiles)
    restored={}
    grid_boxes=[tile.bounds for tile in placed]
    while True:
        conflicts={}
        def conflict(issue):
            conflicts[(issue.first,issue.second)]=str(issue)
        links=[edge for i in range(len(tiles)) for edge in neighbors(i,tiles,grid,conflict)]
        try:
            result,details=compose(tiles,size,grid,links,conflicts=conflicts,grid_boxes=grid_boxes,edge_aware=edge_aware,local_alignment=local_alignment)
        except CoverageError as issue:
            available=[i for i,tile in enumerate(tiles) if tile is not placed[i]]
            if not available:raise
            retry=[i for i in available if i in issue.indices] or available
            for i in retry:
                tiles[i]=placed[i]
                restored[i]=str(issue)
        else:
            return result,details,restored,conflicts


def seam_pairs(placements, grid):
    # Actual post-registration rectangles and clipping used by the feathering weights.
    cols,rows=grid
    for i,box in enumerate(placements):
        row,col=divmod(i,cols)
        for neighbor,axis,exists in ((i+1,0,col+1<cols),(i+cols,1,row+1<rows)):
            if exists and (shared:=intersection(box,placements[neighbor])):
                yield i,neighbor,axis,shared


@dataclass
class EdgeSeam:
    region: tuple
    axis: int
    path: list
    mask: object

    def inside(self, rect):
        """Sample the analysis mask and rasterize the same path that the preview draws."""
        from PIL import Image

        l,t,r,b=self.region
        x,y,X,Y=rect
        w,h=self.mask.size
        extent=((x-l)*w/(r-l),(y-t)*h/(b-t),(X-l)*w/(r-l),(Y-t)*h/(b-t))
        risk=self.mask.transform((X-x,Y-y),Image.Transform.EXTENT,extent,Image.Resampling.BILINEAR)
        if not risk.getbbox():return None,None
        return risk,self.owner(rect)

    def owner(self,rect):
        from PIL import Image, ImageDraw

        l,t,r,b=self.region
        x,y,X,Y=rect
        side=Image.new('L',(X-x,Y-y))
        cut=[(a-x,c-y) for a,c in self.path]
        # Left/upper tile owns this side, including the cut itself.
        corners=[(l-x,b-y),(l-x,t-y)] if self.axis==0 else [(r-x,t-y),(l-x,t-y)]
        ImageDraw.Draw(side).polygon([*cut,*corners],fill=255)
        return side


def edge_seam(a,b,crops,rect,axis):
    """Cut in a quiet corridor instead of averaging displaced contours."""
    from PIL import Image, ImageChops, ImageFilter

    l,t,r,d=rect
    width,height=r-l,d-t
    if min(width,height)<5:return None
    scale=min(1.,432/max(width,height))
    size=(max(5,round(width*scale)),max(5,round(height*scale)))
    # Blur only temporary analysis images. The compositor still uses native-pixel edits.
    gray=[v.resize(size,Image.Resampling.BICUBIC,box=crop).convert('L').filter(ImageFilter.GaussianBlur(.55))
          for v,crop in zip((a,b),crops)]
    diff=ImageChops.difference(*gray)
    edge=ImageChops.lighter(*(ImageChops.subtract(v.filter(ImageFilter.MaxFilter(3)),
        v.filter(ImageFilter.MinFilter(3))) for v in gray))
    hard=ImageChops.multiply(diff.point([0]*15+[255]*241),edge.point([0]*22+[255]*234))
    if not hard.getbbox():return None
    core=hard.filter(ImageFilter.MaxFilter(5))
    mask=ImageChops.lighter(core,core.filter(ImageFilter.GaussianBlur(1.5)))
    # An avoidance halo bridges the gap between two nearby displaced lines.
    avoid=core.filter(ImageFilter.MaxFilter(9))
    if axis:
        avoid=avoid.transpose(Image.Transpose.TRANSPOSE)
        diff=diff.transpose(Image.Transpose.TRANSPOSE)
    cols,rows=avoid.size
    if cols<5:return None
    lo,hi=max(1,round(cols*.18)),min(cols-1,round(cols*.82))
    gap=hi-lo
    if gap<2:return None
    forbidden=avoid.tobytes()
    cost=diff.tobytes()
    mid=(cols-1)/2
    center=[22*abs(x-mid)/max(1,gap) for x in range(lo,hi)]
    prev=[float('inf')]*gap
    trail=[]
    for y in range(rows):
        base=y*cols+lo
        step=[]
        parent=[]
        for u in range(gap):
            pixel=base+u
            local=forbidden[pixel]*1.4+min(65,cost[pixel])*.8+center[u]
            if not y:
                pos,best=u,0
            else:
                pos,best=u,prev[u]
                if u and prev[u-1]+2<best:pos,best=u-1,prev[u-1]+2
                if u+1<gap and prev[u+1]+2<best:pos,best=u+1,prev[u+1]+2
            step.append(local+best);parent.append(pos)
        trail.append(parent)
        prev=step
    pos=min(range(gap),key=prev.__getitem__)
    track=[]
    for y in range(rows-1,-1,-1):
        track.append(lo+pos)
        pos=trail[y][pos]
    track.reverse()
    indices=sorted({round(i*(rows-1)/min(63,rows-1)) for i in range(min(64,rows))})
    short_width=(r-l,d-t)[axis]
    long_height=(d-t,r-l)[axis]
    path=[]
    for i in indices:
        short=round((track[i]+.5)*short_width/cols)
        along=round(i*long_height/(rows-1))
        path.append((l+short,t+along) if axis==0 else (l+along,t+short))
    # World-pixel steps can collapse after quantization; the path still covers both ends.
    path=list(dict.fromkeys(path))
    return EdgeSeam(rect,axis,path,mask)


def protected_overlap(samples, weights, cutouts):
    """Select one real tile near a disagreeing contour, feather only outside that mask."""
    from PIL import ImageChops

    if not cutouts:return None,None
    scores=[w.convert('L') for w in weights]
    risk=None
    for i,j,mask,side in cutouts:
        risk=ImageChops.lighter(risk,mask) if risk is not None else mask
        scores[i]=ImageChops.multiply(scores[i],side.point([8]*255+[255]))
        scores[j]=ImageChops.multiply(scores[j],side.point([255]+[8]*255))
    winner=samples[0].copy()
    confidence=scores[0]
    for score,sample in zip(scores[1:],samples[1:]):
        better=ImageChops.subtract(score,confidence).point([0]+[255]*255)
        winner.paste(sample,mask=better)
        confidence=ImageChops.lighter(confidence,score)
    return winner,risk


def feather_weights(placements,grid,index,rect):
    from PIL import Image, ImageChops

    cols,rows=grid
    row,col=divmod(index,cols)
    ax,ay,bx,by=placements[index]
    left=placements[index-1][2] if col else ax
    right=placements[index+1][0] if col+1<cols else bx
    top=placements[index-cols][3] if row else ay
    bottom=placements[index+cols][1] if row+1<rows else by

    def axis(start,end,low,high,left_end,right_start):
        fade = lambda x:.5-.5*math.cos(math.pi*max(0.,min(1.,x)))
        return bytes(round(255*min(
            fade((i+.5-low)/(left_end-low)) if left_end>low else 1,
            fade((high-i-.5)/(high-right_start)) if high>right_start else 1)) for i in range(start,end))

    x,y,X,Y=rect
    w,h=X-x,Y-y
    hor=Image.frombytes('L',(w,1),axis(x,X,ax,bx,left,right)).resize((w,h))
    ver=Image.frombytes('L',(1,h),axis(y,Y,ay,by,top,bottom)).resize((w,h))
    # Positive partition weights prevent holes even where four feather zones meet.
    return ImageChops.multiply(hor,ver).point([1,*range(1,256)])


def compose(tiles, size, grid, links, *, conflicts=None, grid_boxes=(), edge_aware=False, local_alignment=False):
    """Compose responsive cores; only blend pixels shared by the generated crops."""
    from PIL import Image, ImageChops, ImageFilter, ImageMath

    cols,rows=grid
    w,h=size
    l=max(tiles[i].bounds[0] for i in range(0,len(tiles),cols))
    r=min(tiles[i].bounds[2] for i in range(cols-1,len(tiles),cols))
    t=max(tile.bounds[1] for tile in tiles[:cols])
    b=min(tile.bounds[3] for tile in tiles[-cols:])
    if (l>w*.035 or t>h*.035 or w-r>w*.035 or h-b>h*.035) or r<=l or b<=t:
        # Only send out-of-frame tile(s) back to the known grid coordinates.
        outer=[i for i,tile in enumerate(tiles) if
                (i%cols==0 and tile.bounds[0]>w*.035) or
                (i%cols==cols-1 and w-tile.bounds[2]>w*.035) or
                (i<cols and tile.bounds[1]>h*.035) or
                (i>=len(tiles)-cols and h-tile.bounds[3]>h*.035)]
        raise CoverageError('配准位置会裁掉过多画面',outer)
    capacity = min(tile.density for tile in tiles)
    density = min(capacity,MAX_EDGE/max(r-l,b-t),math.sqrt(MAX_PIXELS/((r-l)*(b-t))))
    outw,outh=math.floor((r-l)*density),math.floor((b-t)*density)
    if min(outw,outh)<32:raise ValueError('回图的可用原生像素不足')

    placements=[]
    for i,tile in enumerate(tiles):
        x0,y0,x1,y1=tile.bounds
        place=(max(0,math.ceil((x0-l)*density-1e-8)),max(0,math.ceil((y0-t)*density-1e-8)),
               min(outw,math.floor((x1-l)*density+1e-8)),min(outh,math.floor((y1-t)*density+1e-8)))
        if place[2]<=place[0] or place[3]<=place[1]:
            raise CoverageError('配准位置没有可用像素', (i,))
        placements.append(place)

    xs=sorted({0,outw,*(x for a,_,b,_ in placements for x in (a,b))})
    ys=sorted({0,outh,*(y for _,a,_,b in placements for y in (a,b))})
    cells=[]
    for t0,t1 in zip(ys,ys[1:]):
        for l0,l1 in zip(xs,xs[1:]):
            rect=(l0,t0,l1,t1)
            choices=[i for i,p in enumerate(placements) if intersection(p,rect)==rect]
            if not choices:
                x,y=l+(l0+l1)/(2*density),t+(t0+t1)/(2*density)
                covers=[i for i,(a,c,b,d) in enumerate(grid_boxes) if a<=x<=b and c<=y<=d]
                raise CoverageError('配准位置在分块之间留下空洞',covers)
            cells.append((rect,choices))

    while True:
        try:colors_by_tile=balance(len(tiles),links)
        except JoinError as error:
            if conflicts is None:raise
            pair=(error.first,error.second)
            conflicts[pair]=str(error)
            # Do not propagate an incompatible color correction to other seams.
            links=[link for link in links if link[:2]!=pair]
        else:break

    images=[]
    lows=[]
    for tile,place,colors in zip(tiles,placements,colors_by_tile):
        x0,y0,x1,y1=place
        sampled=tile.warp((l+x0/density,t+y0/density),(x1-x0,y1-y0),1/density,1/density)
        if any(colors):
            sampled=Image.merge('RGB',[ch.point([max(0,min(255,v+offset)) for v in range(256)])
                                        for ch,offset in zip(sampled.split(),colors)])
        images.append(sampled)
        lows.append(sampled.filter(ImageFilter.GaussianBlur(12)))

    pairs=list(seam_pairs(placements,grid))
    routes={}
    if edge_aware:
        for i,j,axis,region in pairs:
            x,y,X,Y=region
            crops=[(x-placements[k][0],y-placements[k][1],X-placements[k][0],Y-placements[k][1]) for k in (i,j)]
            if route:=edge_seam(images[i],images[j],crops,region,axis):
                routes[i,j]=route

    result=Image.new('RGB',(outw,outh))
    for rect,choices in cells:
        l0,t0,l1,t1=rect
        boxes=[(l0-placements[i][0],t0-placements[i][1],l1-placements[i][0],t1-placements[i][1]) for i in choices]
        samples=[images[i].crop(box) for i,box in zip(choices,boxes)]
        if len(choices)==1:
            result.paste(samples[0],(l0,t0))
            continue
        low=[lows[i].crop(box) for i,box in zip(choices,boxes)]
        alpha={f'w{i}':feather_weights(placements,grid,tile,rect).convert('F') for i,tile in enumerate(choices)}
        disputed=[(i,j) for j,b in enumerate(choices) for i,a in enumerate(choices[:j])
                  if conflicts and (a,b) in conflicts]
        keys=range(len(choices))

        def combine(a):
            normal=[a[f'w{i}'] for i in keys]
            sharp=[v*v*v*v for v in normal]
            # On a disputed overlap, favor the locally dominant high-frequency
            # contributor rather than doubling both contours. Low tones still feather.
            initial=sharp.copy()
            for i,j in disputed:
                x,y=initial[i],initial[j]
                sharp[i]=sharp[i]*x/(x+y)
                sharp[j]=sharp[j]*y/(x+y)
            loft=[a[f'l{i}'] for i in keys]
            high=[a[f'p{i}']-loft[i] for i in keys]
            return sum(l*v for l,v in zip(loft,normal))/sum(normal)+sum(k*v for k,v in zip(high,sharp))/sum(sharp)

        def evaluate(**args):
            if hasattr(ImageMath,'lambda_eval'):return ImageMath.lambda_eval(combine,**args)
            # Older Pillow also supports passing in precomputed floating weights.
            if disputed:
                sharp=[ImageMath.eval('w*w*w*w',w=alpha[f'w{i}']) for i in keys]
                initial=sharp.copy()
                for i,j in disputed:
                    a,b=initial[i],initial[j]
                    sharp[i]=ImageMath.eval('weight*a/(a+b)',weight=sharp[i],a=a,b=b)
                    sharp[j]=ImageMath.eval('weight*b/(a+b)',weight=sharp[j],a=a,b=b)
                args.update({f's{i}':v for i,v in enumerate(sharp)})
                weight=[f's{i}' for i in keys]
            else:weight=[f'w{i}*w{i}*w{i}*w{i}' for i in keys]
            wide='+'.join(f'w{i}' for i in keys)
            tight='+'.join(weight)
            low_term='+'.join(f'l{i}*w{i}' for i in keys)
            high_term='+'.join(f'(p{i}-l{i})*{weight[i]}' for i in keys)
            return ImageMath.eval(f'({low_term})/({wide})+({high_term})/({tight})',**args)

        channels=[evaluate(**alpha,
            **{f'p{i}':p.getchannel(c).convert('F') for i,p in enumerate(samples)},
            **{f'l{i}':p.getchannel(c).convert('F') for i,p in enumerate(low)}).convert('L') for c in 'RGB']
        patch=Image.merge('RGB',channels)
        if routes:
            cutouts=[]
            for j,tile in enumerate(choices):
                for i,prior in enumerate(choices[:j]):
                    if route:=routes.get((prior,tile)):
                        risk,side=route.inside(rect)
                        if risk is not None:cutouts.append((i,j,risk,side))
            if cutouts:
                winner,risk=protected_overlap(samples,[alpha[f'w{i}'] for i in keys],cutouts)
                patch=Image.composite(winner,patch,risk)
        result.paste(patch,(l0,t0))
    crop=(round(l,2),round(t,2),round(w-r,2),round(h-b,2))
    details={'borderTrim':crop,'resourceLimited':density<capacity-1e-6,
             'outputSize':result.size,'seamBands':[(axis,*rect) for _,_,axis,rect in pairs]}
    if local_alignment:
        from . import resolution_overlap
        details['localSeamMatches']=resolution_overlap.refine(result,images,placements,grid,pairs,routes)
    if routes:
        details['seamPaths']=[routes[i,j].path if (i,j) in routes else None for i,j,_,_ in pairs]
    return result,details
