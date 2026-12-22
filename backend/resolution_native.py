"""Opt-in source-anchored native pixel assembly; never compensate a returned tile."""
from dataclasses import dataclass
from math import ceil, gcd, sqrt

from . import resolution


class PositionError(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


SOURCE_EVIDENCE = 'native-source-evidence'
RETURN_ALIGNMENT = 'native-return-alignment'


def source_evidence_error():
    return PositionError(SOURCE_EVIDENCE,'原图裁片的可靠轮廓不足，无法确认原位；常见于虚焦或大面积纯色')


@dataclass(frozen=True)
class Lattice:
    source: tuple
    frame: tuple
    returned: tuple

    def __post_init__(self):
        fw, fh = self.frame
        rw, rh = self.returned
        if min(rw, rh) < 256 or rw * fh != rh * fw:
            raise ValueError(f'原位重制的回图尺寸过小或画幅不符（{rw} × {rh}），不会缩放或旋转')
        w, h = self.size
        if max(w, h) > resolution.MAX_EDGE or w * h > resolution.MAX_PIXELS:
            raise ValueError(f'原生合图 {w} × {h} 超过安全上限；请选择较少分块，不会缩小回图')

    @property
    def size(self):
        return tuple(map(self.pixel, self.source))

    def pixel(self, value):
        # One deterministic rounding lattice across all frames, including outside
        # source padding. Translating by a complete frame is integral exactly.
        return (2 * value * self.returned[0] + self.frame[0]) // (2 * self.frame[0])

    def tile(self, frame, photo, crop, box):
        if frame.size != self.frame or photo.size != self.returned:
            w, h = self.returned
            a, b = photo.size
            raise ValueError(f'回图为 {a} × {b}，与首块锁定的 {w} × {h} 不一致；不会缩放或旋转')
        contour = source_contours(frame, crop, photo.size)
        if not return_aligned(photo, contour):
            raise PositionError(RETURN_ALIGNMENT,'回图轮廓未能对上原图固定坐标，未使用此回图')
        placements = tuple(map(self.pixel, box))
        x, y = self.pixel(box[0] - crop[0]), self.pixel(box[1] - crop[1])
        cut = tuple(v - unpad for v, unpad in zip(placements, (x, y, x, y)))
        if not (0 <= cut[0] < cut[2] <= photo.width and 0 <= cut[1] < cut[3] <= photo.height):
            raise ValueError('裁片不能覆盖固定坐标；不会缩放补边')
        return NativeTile(photo, placements, cut)


@dataclass(frozen=True)
class NativeTile:
    photo: object
    bounds: tuple  # final canvas pixels
    cut: tuple     # returned native pixels

    def guide(self, box, lattice):
        # This adapter is only for the optional thumbnail guide sent to ImageGen,
        # never consumed by the final compositor.
        p = lattice.returned[0] / lattice.frame[0]
        return resolution.Tile(self.photo, box, p, (self.cut[0] - p * box[0], self.cut[1] - p * box[1]), (0, 0), 1)


@dataclass(frozen=True)
class Contours:
    width: int
    sigma: float
    step: int
    parts: list


def source_contours(frame, crop, analysis_size):
    """Extract the same source-only evidence used before comparing a return."""
    from PIL import Image, ImageFilter

    w, h = analysis_size
    scale = w / frame.width
    sigma = max(1.15, min(4.5, scale * .7))
    a = frame.convert('L').resize(analysis_size, Image.Resampling.BICUBIC).filter(ImageFilter.GaussianBlur(sigma)).tobytes()
    step = max(1, min(4, round(sigma)))
    margin = 4 + step
    l, t, r, d = (round(v * scale) for v in crop)
    l, t, r, d = max(l, margin), max(t, margin), min(r, w - margin), min(d, h - margin)
    if min(r - l, d - t) < 24:
        raise source_evidence_error()

    def derivative(data, p):
        return data[p + step] - data[p - step], data[p + step*w] - data[p - step*w]

    # Coherent, spatially spread anchors: a flat tile or one ambiguous line
    # cannot verify both axes. Use smoothed *source* edges, not new texture.
    scan = max(1, ceil(sqrt((r-l)*(d-t)/185000)))
    parts = [[] for _ in range(9)]
    for y in range(t, d, scan):
        for x in range(l, r, scan):
            p = y*w+x
            dx, dy = derivative(a, p)
            if abs(dx)+abs(dy) >= 14:
                parts[(3*(y-t)//(d-t))*3 + 3*(x-l)//(r-l)].append((p, dx, dy))
    parts = [pts[::max(1, ceil(len(pts)/180))] for pts in parts if len(pts) >= 18]
    points = [point for pts in parts for point in pts]
    if len(parts) < 3 or len(points) < 72:
        raise source_evidence_error()
    xx, yy, xy = (sum(q[k] * q[j] for q in points) for k, j in ((1,1),(2,2),(1,2)))
    if xx*yy-xy*xy < .043*(xx+yy)**2:
        raise source_evidence_error()
    xs, ys = zip(*[(p % w, p // w) for p, _, _ in points])
    if max(xs)-min(xs) < (r-l)*.38 or max(ys)-min(ys) < (d-t)*.38:
        raise source_evidence_error()
    return Contours(w,sigma,step,parts)


def return_aligned(photo, contours):
    from PIL import ImageFilter

    w, step, parts = contours.width, contours.step, contours.parts
    b = photo.convert('L').filter(ImageFilter.GaussianBlur(contours.sigma)).tobytes()
    points = [point for pts in parts for point in pts]

    def derivative(p):
        return b[p+step]-b[p-step], b[p+step*w]-b[p-step*w]

    def scores(pts):
        energy = sum(x*x + y*y for _, x, y in pts)
        def score(dx, dy):
            dot = other = 0
            offset = dx + dy*w
            for p, x, y in pts:
                X, Y = derivative(p+offset)
                dot += x*X + y*Y
                other += X*X + Y*Y
            return dot / sqrt(energy*other) if other else -1.
        return score

    def stationary(score, threshold, gain, subpixel):
        center = score(0, 0)
        if center < threshold:
            return False
        tested = {(x, y): score(x, y) for x, y in ((-1,0),(1,0),(0,-1),(0,1),
                  (-2,0),(2,0),(0,-2),(0,2),(-2,-2),(2,-2),(-2,2),(2,2))}
        if max(tested.values()) > center+gain:
            return False
        for u, v in ((1,0),(0,1)):
            before, after = tested[-u,-v], tested[u,v]
            curvature = before+after-2*center
            if curvature < -.012 and abs(.5*(before-after)/curvature) > subpixel:
                return False
        return True

    if not stationary(scores(points), .91, .008, .46):
        return False
    # The same test in separate regions catches re-framing that can produce a
    # good global score at zero (e.g. opposing corner shifts from a zoom).
    return all(stationary(scores(part), .85, .014, .64) for part in parts)


def verify_position(frame, photo, crop):
    # Kept as a boolean helper for geometry tests and offline comparison.
    try:
        contours = source_contours(frame,crop,photo.size)
    except PositionError:
        return False
    return return_aligned(photo,contours)


def _probe_sizes(frame):
    # These are strictly local analysis sizes, not parameters sent to Codex.
    # Check structural evidence at two scales because the real return size is unknown.
    # Either weak measurement means the source cannot be verified reliably in this mode.
    unit = gcd(*frame.size)
    x,y = (n//unit for n in frame.size)
    for long_edge in (1536,1024):
        k = long_edge//max(x,y)
        yield (x*k,y*k)


def preflight(source, boxes, cancelled=lambda:False):
    # Source-only proof. Return None if the queue was cancelled.
    impossible=[]
    for i,box in enumerate(boxes):
        if cancelled():
            return None
        frame,crop=resolution.edit_frame(source,box)
        for size in _probe_sizes(frame):
            try:
                source_contours(frame,crop,size)
            except PositionError:
                impossible.append(i)
                break
    return impossible


def compatible_smaller_counts(source,count,cancelled=lambda:False):
    options=[]
    for smaller in (2,4,8):
        if smaller>=count or cancelled():
            break
        try:
            _,boxes=resolution.split_boxes(source.size,smaller)
        except ValueError:
            continue
        if preflight(source,boxes,cancelled)==[]:
            options.append(smaller)
    return options


def _feather(samples, weights):
    from PIL import Image, ImageMath
    keys = tuple(range(len(samples)))
    masks = {f'w{i}': mask.convert('F') for i, mask in enumerate(weights)}
    def blend(p):
        return 0.5 + sum(p[f'v{i}'] * p[f'w{i}'] for i in keys) / sum(p[f'w{i}'] for i in keys)
    def channel(c):
        args = {**masks, **{f'v{i}': im.getchannel(c).convert('F') for i, im in enumerate(samples)}}
        if hasattr(ImageMath, 'lambda_eval'):
            return ImageMath.lambda_eval(blend, **args).convert('L')
        a, b = '+'.join(f'v{i}*w{i}' for i in keys), '+'.join(f'w{i}' for i in keys)
        return ImageMath.eval(f'0.5+({a})/({b})', **args).convert('L')
    return Image.merge('RGB', [channel(c) for c in 'RGB'])


def compose(tiles, size, grid):
    """Put original decoded returned pixels in non-overlap areas, unchanged."""
    from PIL import Image, ImageChops, ImageFilter
    if (len(tiles) != grid[0]*grid[1] or min(size) < 32 or max(size) > resolution.MAX_EDGE or
            size[0]*size[1] > resolution.MAX_PIXELS):
        raise ValueError('原位裁片数量或最终画布超出安全范围')
    placements = [item.bounds for item in tiles]
    images = [item.photo.crop(item.cut) for item in tiles]
    if any(im.size != (r-l, b-t) for im, (l,t,r,b) in zip(images, placements)):
        raise ValueError('原位裁片不能覆盖固定坐标')
    pairs = list(resolution.seam_pairs(placements, grid))
    routes = {}
    for i,j,axis,region in pairs:
        x,y,X,Y = region
        crops = [tuple(v - placements[k][p%2] for p,v in enumerate(region)) for k in (i,j)]
        profile = resolution.edge_seam(images[i],images[j],crops,region,axis)
        if profile:
            routes[i,j] = profile
        else:
            path = [((x+X)//2,y),((x+X)//2,Y)] if axis == 0 else [(x,(y+Y)//2),(X,(y+Y)//2)]
            # This fallback only chooses a tile when a pixel actually disagrees.
            routes[i,j] = resolution.EdgeSeam(region,axis,path,None)

    xs = sorted({0,size[0],*(x for a,_,b,_ in placements for x in (a,b))})
    ys = sorted({0,size[1],*(y for _,a,_,b in placements for y in (a,b))})
    output = Image.new('RGB',size)
    true_paths = set()
    thresholds = [0]*23+[255]*233
    for t,b in zip(ys,ys[1:]):
        for l,r in zip(xs,xs[1:]):
            rect = (l,t,r,b)
            choices = [i for i,p in enumerate(placements) if resolution.intersection(p,rect)==rect]
            if not choices:
                raise ValueError('固定裁片覆盖存在空洞，未合成；不会使用原图填补')
            samples = [images[i].crop((l-placements[i][0],t-placements[i][1],r-placements[i][0],b-placements[i][1]))
                       for i in choices]
            if len(samples) == 1:
                output.paste(samples[0],(l,t))
                continue
            weights = [resolution.feather_weights(placements,grid,i,rect) for i in choices]
            owners = [w.copy() for w in weights]
            risk = None
            for a,i in enumerate(choices):
                for other,j in enumerate(choices[a+1:],a+1):
                    difference = ImageChops.difference(samples[a],samples[other]).split()
                    mismatch = ImageChops.lighter(ImageChops.lighter(*difference[:2]),difference[2]).point(thresholds)
                    if (route := routes.get((i,j))) and route.mask is not None:
                        extra, _ = route.inside(rect)
                        if extra is not None:
                            mismatch = ImageChops.lighter(mismatch,extra.point([0]*24+[255]*232))
                    if not mismatch.getbbox():
                        continue
                    # Include nearby contour pixels; then choose ONE actual return
                    # in that region. Never average two displaced lines/colors.
                    mismatch = mismatch.filter(ImageFilter.MaxFilter(3))
                    risk = mismatch if risk is None else ImageChops.lighter(risk,mismatch)
                    if route is not None:
                        side = route.owner(rect)
                        owners[a].paste(0,mask=ImageChops.multiply(mismatch,ImageChops.invert(side)))
                        owners[other].paste(0,mask=ImageChops.multiply(mismatch,side))
                        true_paths.add((i,j))
            patch = _feather(samples,weights)
            if risk is not None:
                # At an inconsistent four-way crossing, fall back to the greatest
                # direct weight, but still pick only one real tile.
                winner = samples[0].copy()
                top = Image.new('L',risk.size)
                for owner, weight, image in zip(owners,weights,samples):
                    vote = owner.point([0]+[255]*255)
                    priority = ImageChops.add(weight.point([v//2 for v in range(256)]),vote.point([0]+[128]*255))
                    select = ImageChops.subtract(priority,top).point([0]+[255]*255)
                    winner.paste(image,mask=select)
                    top = ImageChops.lighter(top,priority)
                patch = Image.composite(winner,patch,risk)
            output.paste(patch,(l,t))
    return output,dict(borderTrim=(0,0,0,0),resourceLimited=False,outputSize=size,
        seamBands=[(axis,*region) for _,_,axis,region in pairs],
        seamPaths=[routes[i,j].path if (i,j) in true_paths else None for i,j,_,_ in pairs])
