"""Conservative local alignment of the real-pixel ribbons around ordinary tile seams."""
from bisect import bisect_right
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
from math import ceil, hypot, sqrt

from PIL import Image, ImageChops, ImageFilter, ImageMath

MAX_BAND = 294
MAX_MOVE = 48
# This deliberately limits registration to a narrow ribbon, not either whole tile.
SCALE = .50
LINEAR = Image.Resampling.BILINEAR
CUBIC = Image.Resampling.BICUBIC


def ease(value):
    v = max(0., min(1., value))
    return v*v*(3-2*v)


def overlap(a, b):
    l,t,r,d = max(a[0],b[0]),max(a[1],b[1]),min(a[2],b[2]),min(a[3],b[3])
    return (l,t,r,d) if l<r and t<d else None


def oriented(rect, axis):
    return (rect[1],rect[0],rect[3],rect[2]) if axis else rect


def canonical(image, axis):
    return image.transpose(Image.Transpose.TRANSPOSE) if axis else image


def row_mosaic(images, placements, indices, region, axis):
    """Rebuild a row/column on one side using only projected, color-balanced returns."""
    x,y,X,Y = oriented(region,axis)
    out = Image.new('RGB',(X-x,Y-y))
    cover = Image.new('L',out.size)
    previous = None
    for k in indices:
        q = overlap(region,placements[k])
        if not q:continue
        l,t,r,b = q
        p = placements[k]
        sample = canonical(images[k].crop((l-p[0],t-p[1],r-p[0],b-p[1])),axis)
        L,T,R,B = oriented(q,axis)
        at = L-x,T-y
        common = overlap(oriented(previous,axis),oriented(q,axis)) if previous is not None else None
        if common:
            a,c,e,d = common
            cur=(a-x,c-y,e-x,d-y)
            nxt=(a-L,c-T,e-L,d-T)
            left=out.crop(cur)
            right=sample.crop(nxt)
            # A fixed ownership through a disagreement, with feathering permitted
            # only where sides agree. This avoids two independently varying cuts
            # through a four-return cross.
            width=min(82.,(d-c)*.58)
            gradient=bytes(round(255*ease((v+.5-(d-c-width)/2)/width)) for v in range(d-c))
            soft=Image.frombytes('L',(1,d-c),gradient).resize((e-a,d-c))
            crisp=Image.frombytes('L',(1,d-c),bytes(255*(v*2>=d-c) for v in range(d-c))).resize((e-a,d-c))
            color=ImageChops.difference(left,right).convert('L').filter(ImageFilter.GaussianBlur(1.5))
            agree=color.point([round(255*ease((25-v)/17)) for v in range(256)])
            ramp=Image.composite(soft,crisp,agree)
            sample.paste(Image.composite(right,left,ramp),nxt[:2])
        out.paste(sample,at)
        cover.paste(255,(L-x,T-y,R-x,B-y))
        previous=q
    return out,cover


def track_for(group, routes, region, axis):
    """Use the existing drawable seam; interpolate agreeing paths in a row crossover."""
    n0,a0,n1,a1=oriented(region,axis)
    segments=[]
    for i,j,_,rect in group:
        l,t,r,b=oriented(rect,axis)
        seam=routes.get((i,j))
        samples=[(v,u) if axis else (u,v) for u,v in seam.path] if seam else []
        along=[v for u,v in samples]
        segments.append((l,t,r,b,samples,along))
    track=[]
    for a in range(a0,a1):
        total=value=0.
        for l,t,r,b,points,along in segments:
            if not t<=a<b:continue
            w=min(1.,(a-t+1)/33,(b-a)/33)
            if points:
                k=bisect_right(along,a)
                if k==0:n=points[0][0]
                elif k==len(along):n=points[-1][0]
                else:
                    n1p,a1p=points[k-1];n2p,a2p=points[k]
                    n=n1p+(n2p-n1p)*(a-a1p)/max(1,a2p-a1p)
            else:n=(l+r)/2
            value+=w*n;total+=w
        track.append(value/total-n0 if total else (n1-n0)/2)
    # Smooth only the warp envelope track, not the stored/drawn route.
    return [sum(track[max(0,k-4):k+5])/len(track[max(0,k-4):k+5]) for k in range(len(track))]


def features(gray, valid, cx, cy, rx, ry, margin):
    w,h=gray.size
    g=gray.tobytes()
    # Pick spatially distributed anchors, not just the strongest line in the patch.
    result=[]
    l=max(margin+1,cx-rx);r=min(w-margin-1,cx+rx+1)
    t=max(margin+1,cy-ry);b=min(h-margin-1,cy+ry+1)
    if r-l<16 or b-t<18:return None
    step=max(2,ceil(max(r-l,b-t)/13))
    for y in range(t,b,step):
        for x in range(l,r,step):
            n=y*w+x
            if not valid[n]:continue
            # Choose the strongest of four adjacent pixel centers. This also
            # keeps thin in-focus lines after reduction of the analysis image.
            best=None;peak=0
            for i in (n,n+1,n+w,n+w+1):
                dx,dy=g[i+1]-g[i-1],g[i+w]-g[i-w]
                strength=abs(dx)+abs(dy)
                if strength>peak:
                    best=(i,dx,dy);peak=strength
            if peak>=12:result.append(best)
    if len(result)<22:return None
    mx={p[0]%w for p in result};my={p[0]//w for p in result}
    if max(mx)-min(mx)<(r-l)*.35 or max(my)-min(my)<(b-t)*.35:return None
    xx=sum(dx*dx for _,dx,dy in result);yy=sum(dy*dy for _,dx,dy in result)
    xy=sum(dx*dy for _,dx,dy in result)
    if xx+yy==0 or (xx*yy-xy*xy)/(xx+yy)**2<.024:return None
    return result,xx+yy


def score(w, feature, g, valid, dx, dy):
    points,energy=feature
    n=dy*w+dx
    cross=power=loss=0
    for i,sx,sy in points:
        q=i+n
        if not valid[q]:
            loss+=1
            continue
        x,y=g[q+1]-g[q-1],g[q+w]-g[q-w]
        cross+=sx*x+sy*y
        power+=x*x+y*y
    if not power or loss>len(points)*.05 or not .30<power/energy<3.4:return -1.
    return cross/sqrt(energy*power)


def locate(gray, feature, dest, valid, limit, hint=None):
    w,_=gray.size
    start=score(w,feature,dest,valid,0,0)
    if start>.89:return None
    scores={}
    def calc(x,y):
        if -limit<=x<=limit and -limit<=y<=limit and (x,y) not in scores:
            scores[x,y]=score(w,feature,dest,valid,x,y)
    coarse=3 if limit>=8 else 2
    if hint is None:
        choices=sorted({-limit,0,limit,*range(-limit,limit+1,coarse)})
        for y in choices:
            for x in choices:calc(x,y)
        peaks=[]
        for p in sorted(scores,key=scores.get,reverse=True):
            if all(max(abs(p[0]-q[0]),abs(p[1]-q[1]))>=coarse+1 for q in peaks):peaks.append(p)
            if len(peaks)==5:break
    else:
        hx,hy=hint
        # Independently evaluate the opposite direction at the same rough
        # locations, including plausible competitors, not just the guess.
        choices=sorted({-limit,0,limit,*range(-limit,limit+1,coarse+1)})
        for y in choices:
            for x in choices:calc(x,y)
        peaks=[hint,max(scores,key=scores.get)]
    calc(0,0)
    for x,y in peaks:
        for j in range(y-coarse+1,y+coarse):
            for i in range(x-coarse+1,x+coarse):calc(i,j)
    x,y=max(scores,key=scores.get);best=scores[x,y]
    alt=max((v for (a,b),v in scores.items() if max(abs(a-x),abs(b-y))>=4),default=-1)
    if (max(abs(x),abs(y))>=limit or hypot(x,y)<1.45 or best<.77 or
            best-start<.155 or best-alt<.038):
        return None
    return x,y,best,best-start,best-alt


def motions(first, second, clip, track):
    w,h=first.size
    if w<53 or h<72:return [],None
    small=(max(36,round(w*SCALE)),max(48,round(h*SCALE)))
    sw,sh=small
    sx,sy=sw/w,sh/h
    a,b=(im.convert('L').resize(small,CUBIC).filter(ImageFilter.GaussianBlur(.95)) for im in (first,second))
    a_bytes,b_bytes=a.tobytes(),b.tobytes()
    safe=clip.resize(small,LINEAR).point([0]*250+[255]*6).tobytes()
    limit=min(round(MAX_MOVE*min(sx,sy)),max(3,round(sw*.19)))
    step=max(15,min(36,round(sw*.25)))
    radius_x=max(14,min(30,round(sw*.30)))
    radius_y=max(17,min(41,round(sw*.41)))
    centers=list(range(limit+8,sh-limit-8,step))
    estimates={}
    for cy in centers:
        at=round(cy/sy)
        cx=max(limit+10,min(sw-limit-10,round(track[at]*sx)))
        f=features(a,safe,cx,cy,radius_x,radius_y,limit)
        if f is None:continue
        # Lightweight reject of bands where no one has moved.
        other=locate(a,f,b_bytes,safe,limit)
        if other is None:continue
        x,y,s,g,uniqueness=other
        # Rebuild anchors from the second tile (not the first tile just reversed).
        rev=features(b,safe,cx+x,cy+y,radius_x,radius_y,limit)
        if rev is None:continue
        peer=locate(b,rev,a_bytes,safe,limit,(-x,-y))
        if peer is None:continue
        u,v,rs,rg,_=peer
        close=hypot(u+x,v+y)
        if close>2.25:continue
        dx=(x-u)/(2*sx);dy=(y-v)/(2*sy)
        if hypot(dx,dy)>MAX_MOVE or hypot(dx,dy)<2.5:continue
        # Positive radiometric gain on held-back samples around the center,
        # after ignoring a mild exposure bias. Texture similarity alone is
        # not sufficient to justify moving pixels.
        changes=[]
        baseline=[]
        for by in range(max(limit+2,cy-radius_y+2),min(sh-limit-2,cy+radius_y-2),3):
            for bx in range(max(limit+2,cx-radius_x+2),min(sw-limit-2,cx+radius_x-2),3):
                k=by*sw+bx
                if safe[k] and safe[k+y*sw+x]:
                    baseline.append(a_bytes[k]-b_bytes[k])
                    changes.append(a_bytes[k]-b_bytes[k+y*sw+x])
        if len(changes)<36:continue
        from statistics import median
        m0,m1=median(baseline),median(changes)
        before=sum(abs(v-m0) for v in baseline)/len(baseline)
        after=sum(abs(v-m1) for v in changes)/len(changes)
        if before<3.1 or (before-after)<max(1.25,before*.16) or abs(m1)>30 or after>max(11,before*.78):continue
        confidence=(.72+.28*ease((min(s,rs)-.78)/.15))*max(.67,1-close*.1)
        estimates[cy]=(dx,dy,confidence,min(g,rg),min(s,rs),uniqueness,before-after)
    accepted=[]
    for n,cy in enumerate(centers):
        if cy not in estimates:continue
        dx,dy,q,g,s,u,photo=estimates[cy]
        # Isolated distant peaks need additional evidence. Otherwise a pixel
        # region is allowed to keep the earlier edge-aware fusion unchanged.
        neighbors=[estimates[p] for p in centers[max(0,n-2):n+3] if p!=cy and p in estimates]
        agree=any(hypot(v[0]-dx,v[1]-dy)<max(7.,hypot(dx,dy)*.33) for v in neighbors)
        if agree or (s>.87 and g>.27 and u>.048 and photo>=2.3):
            accepted.append((cy/sy,dx,dy,q))
    return accepted,step/sy


def interpolate(anchors, spacing, y):
    before,after=None,None
    for a in anchors:
        if a[0]<=y:before=a
        if a[0]>y:
            after=a;break
    if before and after and after[0]-before[0]<=spacing*1.51 and hypot(before[1]-after[1],before[2]-after[2])<=12:
        t=(y-before[0])/(after[0]-before[0])
        dx,dy,q=(v+(w-v)*t for v,w in zip(before[1:],after[1:]))
        return dx,dy,q
    best=min((a for a in (before,after) if a),key=lambda a:abs(y-a[0]))
    q=best[3]*ease((spacing*.83-abs(y-best[0]))/(spacing*.62))
    return best[1],best[2],q


@lru_cache(maxsize=1)
def bundled_core():
    # Never look through PATH or accept a library path from a workflow.
    import ctypes
    library=Path(__file__).resolve().with_name('pixflow_resolution_overlap.dylib')
    if not library.is_file():return None
    try:
        core=ctypes.CDLL(str(library)).pixflow_overlap_v1
    except (AttributeError,OSError):
        return None
    core.argtypes=(ctypes.c_int,ctypes.c_int,ctypes.c_float,ctypes.c_char_p,ctypes.c_char_p,ctypes.c_char_p,
                   ctypes.POINTER(ctypes.c_float),ctypes.POINTER(ctypes.c_float),ctypes.POINTER(ctypes.c_uint8))
    core.restype=ctypes.c_int
    return core


def dense_field(first, second, clip):
    core=bundled_core()
    if core is None:return None
    import ctypes
    w,h=first.size
    scale=min(.65,sqrt(1300000/(w*h)))
    sw,sh=max(30,round(w*scale)),max(40,round(h*scale))
    n=sw*sh
    if n>1400000:return None
    a,b=(im.convert('L').resize((sw,sh),CUBIC).tobytes() for im in (first,second))
    c=clip.resize((sw,sh),LINEAR).tobytes()
    dx=(ctypes.c_float*n)();dy=(ctypes.c_float*n)();mask=(ctypes.c_uint8*n)()
    matches=core(sw,sh,min(MAX_MOVE,w*.177)*min(sw/w,sh/h),a,b,c,dx,dy,mask)
    if matches<25:return None
    sx,sy=sw/w,sh/h
    def sample(x,y):
        i=min(sw-1,round(x*sx));j=min(sh-1,round(y*sy))
        k=i+j*sw
        return dx[k]/sx,dy[k]/sy,min(1.,mask[k]/159.)
    confidence=Image.frombytes('L',(sw,sh),bytes(mask)).resize((w,h),LINEAR)
    return sample,confidence,matches


def bands(first, second, coverage, track):
    """Decode matches into two opposed, fading sampling maps and a bounded mix."""
    w,h=first.size
    dense=dense_field(first,second,coverage)
    if dense:
        sample,trusted,matches=dense
    elif bundled_core() is not None:
        return None
    else:
        anchors,step=motions(first,second,coverage,track)
        if not anchors:return None
        sample=lambda x,y:interpolate(anchors,step,y)
        trusted=Image.frombytes('L',(1,h),bytes(round(255*sample(0,y)[2]) for y in range(h))).resize((w,h))
        matches=len(anchors)
    crossfade=min(max(28,w*.38),97)
    # The established path still controls the fallback. Within a verified
    # stretch, pull the crossfade toward the overlap center so that the
    # earlier edge-following route does not carry a hard notch into the mix.
    track=[.44*x+.56*w/2 for x in track]
    def lattice(x,y):
        a,b,q=sample(x,y)
        toward=track[min(h-1,y)]
        f=ease((x-toward+crossfade)/(2*crossfade))
        edge=ease((min(x,w-x)-2)/max(16,min(48,w*.19)))*ease((min(y,h-y)-2)/26)
        # Never manufacture pixels by sampling outside the actual overlap.
        bound=min(1.,max(0,min(x,y,w-x,h-y)-2)/max(2,abs(a),abs(b)))
        # Confidence taper in each direction is shared by both warps.
        q*=edge*bound
        return (x-f*a*q,y-f*b*q,x+(1-f)*a*q,y+(1-f)*b*q)
    xs=sorted({0,w,*range(0,w,9)})
    ys=sorted({0,h,*range(0,h,9)})
    meshes=[[],[]]
    blend=bytearray(w*h)
    near=range(w)
    for y,center in enumerate(track):
        n=y*w
        blend[n:n+w]=bytes(round(255*ease((x-center+crossfade)/(2*crossfade))) for x in near)
    rim=max(15,min(47,w*.19))
    rim_x=Image.frombytes('L',(w,1),bytes(round(255*ease((min(x,w-1-x)-3)/rim)) for x in near)).resize((w,h))
    rim_y=Image.frombytes('L',(1,h),bytes(round(255*ease((min(y,h-1-y)-3)/28)) for y in range(h))).resize((w,h))
    for y,Y in zip(ys,ys[1:]):
        for x,X in zip(xs,xs[1:]):
            mapping=[lattice(*p) for p in ((x,y),(x,Y),(X,Y),(X,y))]
            for k in range(2):
                meshes[k].append(((x,y,X,Y),tuple(v for point in mapping for v in point[k*2:k*2+2])))
    warped=[im.transform((w,h),Image.Transform.MESH,mesh,CUBIC) for im,mesh in zip((first,second),meshes)]
    # Where block tests find a stable motion, verify dense agreement before
    # replacing the baseline. Swell the accepted edge just a little so both
    # displaced contours are treated together.
    def rough(a,b):
        return ImageChops.difference(a,b).convert('L').filter(ImageFilter.GaussianBlur(3))
    pre=rough(first,second)
    post=rough(*warped)
    gain=ImageChops.subtract(pre,post)
    def spread(im, maximum):
        shape=(max(8,w//3),max(8,h//3))
        return im.resize(shape,LINEAR).filter(ImageFilter.MaxFilter(maximum)).filter(
            ImageFilter.GaussianBlur(1.7)).resize((w,h),LINEAR)
    allow=spread(gain.point([round(255*ease((v-.65)/7.2)) for v in range(256)]),7)
    acceptable=post.point([round(255*ease((35-v)/20)) for v in range(256)])
    # Only sharp source features support motion. Matching large soft ramps
    # in defocus (or illumination shifts on the same surface) is not evidence.
    sharp=[ImageChops.difference(gray,gray.filter(ImageFilter.GaussianBlur(2.2)))
           for gray in (im.convert('L') for im in (first,second))]
    focus=ImageChops.lighter(*sharp)
    focus=spread(focus.point([round(255*ease((v-3.0)/11)) for v in range(256)]),7)
    conf=trusted.point([round(255*ease((v-12)/137)) for v in range(256)])
    conf=spread(conf,9) if dense else conf
    useful=ImageChops.darker(conf,ImageChops.darker(ImageChops.lighter(allow,conf.point(
        [round(v*.70) for v in range(256)])),acceptable))
    safe_rim=ImageChops.multiply(rim_x,rim_y)
    used=ImageChops.multiply(safe_rim,ImageChops.multiply(useful,focus))
    if dense:
        # A transparent 'floor' in the previous pixel-level gate can leave the
        # old hard cut between the two confirmed contour positions. Permit a
        # softly bounded stretch around enough mutually checked anchors.
        along=max(5,round(h/22))
        some=trusted.point([0]*52+[255]*204).resize((1,along),Image.Resampling.BOX)
        some=some.filter(ImageFilter.GaussianBlur(1.35))
        beam=some.point([round(221*ease((v-5)/21)) for v in range(256)]).resize((w,h),LINEAR)
        # Avoid moving or introducing color steps in unmatched soft regions:
        # terminal contours must remain sharp, and a dense anchor must be near.
        close=spread(conf,11)
        fine=spread(focus,13).point([round(255*ease((v-23)/143)) for v in range(256)])
        clean=post.point([round(255*ease((55-v)/30)) for v in range(256)])
        floor=ImageChops.multiply(safe_rim,ImageChops.multiply(beam,ImageChops.multiply(
            ImageChops.darker(close,fine),clean)))
        used=ImageChops.lighter(used,floor)
    used=ImageChops.multiply(used,coverage.filter(ImageFilter.MinFilter(7)))
    if used.getextrema()[1]<64:return None
    soft=Image.frombytes('L',(w,h),bytes(blend))
    # Cross-fade tone, but let agreeing edges share detail and conflicting
    # edges mostly come from one real return. Never blur the final image.
    crisp=soft.point([round(255*(v**2.7)/(v**2.7+(255-v)**2.7)) for v in range(256)])
    detail=Image.composite(soft,crisp,post.point([round(255*ease((25-v)/18)) for v in range(256)]))
    lo=[im.filter(ImageFilter.GaussianBlur(7.6)) for im in warped]
    w0=soft.convert('F');w1=detail.convert('F')
    def channel(c):
        a,b=(im.getchannel(c).convert('F') for im in warped)
        x,y=(im.getchannel(c).convert('F') for im in lo)
        return ImageMath.lambda_eval(lambda f:f['x']+(f['y']-f['x'])*f['w0']/255+
            (f['a']-f['x'])+((f['b']-f['y'])-(f['a']-f['x']))*f['w1']/255,
            a=a,b=b,x=x,y=y,w0=w0,w1=w1).convert('L')
    return Image.merge('RGB',[channel(c) for c in 'RGB']),used,matches


def refine(result, images, placements, grid, pairs, routes):
    """Refine bands from both directions. A second band must win rather than stack warps."""
    if not pairs:return 0
    groups=defaultdict(list)
    cols,rows=grid
    for i,j,axis,rect in pairs:
        key=(axis,i//cols if axis else i%cols)
        groups[key].append((i,j,axis,rect))
    # Reserve high-confidence seam contributions without a full-sized mask
    # for a job that never has meaningful displacement.
    ownership=None
    improved=0
    for (axis,border),group in groups.items():
        boxes=[oriented(q,axis) for _,_,_,q in group]
        left=max(box[0] for box in boxes);right=min(box[2] for box in boxes)
        if right-left<53:continue
        if right-left>MAX_BAND:
            left=(left+right-MAX_BAND)//2;right=left+MAX_BAND
        start=min(q[1] for q in boxes);end=max(q[3] for q in boxes)
        # A narrow strip only. Keeping the rest of the generated atlas untouched
        # is also the memory bound: at most MAX_BAND × one full image dimension.
        rect=oriented((left,start,right,end),axis)
        a,A=row_mosaic(images,placements,[i for i,j,k,b in group],rect,axis)
        b,B=row_mosaic(images,placements,[j for i,j,k,b in group],rect,axis)
        clip=ImageChops.multiply(A,B)
        if not clip.getbbox():continue
        track=track_for(group,routes,rect,axis)
        try:
            repaired=bands(a,b,clip,track)
        except (MemoryError,OSError):
            # The enhancement must never discard a valid legacy composite.
            continue
        if repaired is None:continue
        if ownership is None:ownership=Image.new('L',result.size)
        patch,confidence,n=repaired
        patch,confidence=canonical(patch,axis),canonical(confidence,axis)
        previous=ownership.crop(rect)
        # Prefer the first reliable normal at a crossing, with continuous
        # transition at its edge; no compounded changes to one contour.
        confidence=ImageChops.multiply(confidence,previous.point([255-v for v in range(256)]))
        result.paste(patch,rect[:2],confidence)
        ownership.paste(ImageChops.lighter(previous,confidence),rect[:2])
        improved+=n
    return improved
