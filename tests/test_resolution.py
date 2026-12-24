"""Offline tests of the bundled tile renderer and its actual generation entry point."""
import base64
import io
import json
import math
import os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import HTTPError
from urllib.request import Request,urlopen

from PIL import Image,ImageChops,ImageDraw,ImageStat

from backend import codex_tile, resolution, resolution_native

ROOT=Path(__file__).resolve().parents[1]


def scene():
    size=(640,384)
    image=Image.frombytes('RGB',size,bytes(v for y in range(size[1]) for x in range(size[0])
        for v in (107+round(x/24+8*math.sin(x*.23)*math.cos(y*.13)),
                  126+round(x/24+8*math.sin(x*.23)*math.cos(y*.13)),
                   95+round(x/24+8*math.sin(x*.23)*math.cos(y*.13)))))
    draw=ImageDraw.Draw(image)
    # Several anchors on each side of each typical seam.
    draw.rectangle((35,25,118,124),fill=(56,77,68))
    draw.ellipse((165,31,229,88),fill=(180,104,82))
    draw.polygon([(274,24),(385,82),(317,136)],fill=(163,123,66))
    draw.rounded_rectangle((467,20,566,103),radius=17,fill=(165,113,90))
    draw.polygon([(37,349),(130,230),(111,355)],fill=(71,133,151))
    draw.ellipse((167,246,223,348),fill=(73,109,151))
    draw.rectangle((295,233,390,356),fill=(177,99,82))
    draw.rounded_rectangle((468,255,592,349),radius=19,fill=(76,115,152))
    # Double high-contrast lines cross vertical and horizontal seams near the four-way center.
    draw.line([(0,111),(639,259)],fill=(30,37,43),width=5)
    draw.line([(0,125),(639,273)],fill=(200,214,210),width=3)
    draw.line([(328,0),(302,383)],fill=(66,57,61),width=4)
    return image


def draw_edit(frame, exposure=0, rate=2, shift=(0,0)):
    changed=frame.point([max(0,min(255,int(v*1.06)+12+exposure)) for v in range(256)]*3)
    changed=changed.resize((frame.width*rate,frame.height*rate),Image.Resampling.LANCZOS)
    return ImageChops.offset(changed,*shift)


def data_url(image):
    return 'data:image/png;base64,'+base64.b64encode(resolution.png(image)).decode()


class Composition(unittest.TestCase):
    def test_grid_and_no_stretch(self):
        for shape in ((1920,1080),(720,1280),(1800,1800),(2400,650)):
            for n in resolution.TILE_COUNTS:
                (cols,rows),boxes=resolution.split_boxes(shape,n)
                self.assertEqual(cols*rows,n)
                self.assertEqual(boxes[-1][2:],shape)
                for other,i in ((cols,1),(rows,0)):
                    if other==1:continue
                    next_tile=1 if i==1 else cols
                    start=1-i
                    overlap=boxes[0][start+2]-boxes[next_tile][start]
                    self.assertAlmostEqual(overlap/boxes[0][start+2],.25,delta=.015)
        source=scene()
        (_,boxes)=resolution.split_boxes((source.height,source.width),2)
        rotated=source.transpose(Image.Transpose.ROTATE_90)
        frame,crop=resolution.edit_frame(rotated,boxes[0])
        actual=draw_edit(frame).transpose(Image.Transpose.ROTATE_90)
        tile=resolution.align_tile(frame,actual,crop,boxes[0])
        self.assertEqual(tile.image.size,tuple(v*2 for v in frame.size))
        self.assertAlmostEqual(tile.density,2)
        bogus=Image.new('RGB',(1500,301))
        with self.assertRaisesRegex(ValueError,'画幅'):
            resolution.align_tile(frame,bogus,crop,boxes[0])
        with self.assertRaisesRegex(ValueError,'不支持透明'):
            resolution.read_image(resolution.png(Image.new('RGBA',(100,100),(0,0,0,1))))

    def test_join_2_4_8_preserves_rail_and_uses_generated_cores(self):
        source=scene()
        for count in (2,4,8):
            with self.subTest(count=count):
                grid,boxes=resolution.split_boxes(source.size,count)
                tiles=[]
                joins=[]
                for i,box in enumerate(boxes):
                    frame,crop=resolution.edit_frame(source,box)
                    edit=draw_edit(frame,exposure=(i%3-1)*8,shift=(4,-3) if i%2 else (-3,2))
                    tile=resolution.align_tile(frame,edit,crop,box)
                    self.assertAlmostEqual(tile.shift[0],(4 if i%2 else -3)/2,delta=.85)
                    self.assertAlmostEqual(tile.shift[1],(-3 if i%2 else 2)/2,delta=.85)
                    self.assertEqual(tile.density,2)
                    tiles.append(tile)
                    joins.extend(resolution.neighbors(i,tiles,grid))
                result,info=resolution.compose(tiles,source.size,grid,joins)
                self.assertGreater(result.width,1255)
                self.assertLessEqual(result.width,1280)
                self.assertGreater(result.height,745)
                self.assertLessEqual(result.height,768)
                self.assertFalse(info['resourceLimited'])
                l,t,_,_=info['borderTrim']
                ground=draw_edit(source)
                baseline=ground.transform(result.size,Image.Transform.AFFINE,(1,0,l*2,0,1,t*2),Image.Resampling.BICUBIC)
                unedited=source.resize((1280,768),Image.Resampling.LANCZOS).transform(result.size,Image.Transform.AFFINE,
                    (1,0,l*2,0,1,t*2),Image.Resampling.BICUBIC)
                self.assertGreater(min(ImageStat.Stat(ImageChops.difference(result,unedited)).mean),8)
                self.assertLess(max(ImageStat.Stat(ImageChops.difference(result,baseline)).mean),5.5)
                # Check near tile/corner boundaries that a railing stays one line, not a double edge.
                for x in range(140,result.width-120,21):
                    src_x=x/2+l
                    if 301<src_x<332:continue  # The intentional vertical crossing.
                    y=round((111+src_x*148/639-t)*2)
                    def rail(image):
                        dark={j for j in range(y-14,y+15) if sum(image.getpixel((x,j)))<210}
                        return sorted(j for j in dark if j-1 in dark or j+1 in dark)
                    actual,expected=rail(result),rail(baseline)
                    self.assertGreaterEqual(len(actual),len(expected)-4)
                    self.assertLessEqual(len(actual),len(expected)+4)
                    if actual and expected:
                        if max(expected)-min(expected)+1==len(expected):
                            self.assertEqual(max(actual)-min(actual)+1,len(actual),'crossing line gained a second dark edge')
                        self.assertLessEqual(abs((min(actual)+max(actual))-(min(expected)+max(expected))),4)

    def test_blended_bands_use_final_cropped_pixel_coordinates(self):
        from unittest.mock import patch
        size=(360,240)
        bounds=[(4,3,211,239),(148,5,356,237)]
        tile=lambda box:resolution.Tile(Image.new('RGB',(720,480),(45,65,85)),box,2,(0,0),(0,0))
        tiles=[tile(box) for box in bounds]
        image,details=resolution.compose(tiles,size,(2,1),[])
        self.assertEqual(image.size,(704,464))
        self.assertEqual(details['borderTrim'],(4,5,4,3))
        self.assertEqual(details['seamBands'],[(0,288,0,414,464)])
        self.assertEqual(image.getpixel((330,57)),(45,65,85))
        with patch.object(resolution,'MAX_PIXELS',352*232):
            image,details=resolution.compose(tiles,size,(2,1),[])
        self.assertEqual(image.size,(352,232))
        self.assertTrue(details['resourceLimited'])
        self.assertEqual(details['seamBands'],[(0,144,0,207,232)])

    def test_bad_overlap_is_rejected_and_corners_are_normalized(self):
        size=(200,200)
        (cols,rows),boxes=resolution.split_boxes(size,4)
        tiles=[]
        joins=[]
        for i,box in enumerate(boxes):
            l,t,r,b=box
            tile=resolution.Tile(Image.new('RGB',(r-l,b-t),(156+i*12,155+i*10,150+i*9)),box,1,(-l,-t),(0,0))
            tiles.append(tile)
            joins.extend(resolution.neighbors(i,tiles,(cols,rows)))
        output,_=resolution.compose(tiles,size,(cols,rows),joins)
        self.assertEqual(output.getextrema(),((174,174),(170,170),(163,164)))
        (left,right)=resolution.split_boxes((320,200),2)[1]
        a=Image.new('RGB',(left[2],200),'white')
        b=Image.new('RGB',(right[2]-right[0],200),'white')
        ImageDraw.Draw(a).line((0,92,a.width,92),fill='black',width=7)
        ImageDraw.Draw(b).line((0,114,b.width,114),fill='black',width=7)
        with self.assertRaisesRegex(resolution.JoinError,'高反差'):
            list(resolution.neighbors(1,[resolution.Tile(a,left,1,(0,0),(0,0)),
                resolution.Tile(b,right,1,(-right[0],0),(0,0))],(2,1)))


    def test_only_registered_side_neighbors_can_trigger_a_retry(self):
        from unittest.mock import patch
        size=(240,240)
        grid,boxes=resolution.split_boxes(size,4)
        colors=[(70,80,90),(112,99,80),(110,110,60),(140,93,112)]
        tiles=[]
        for (l,t,r,b),color in zip(boxes,colors):
            photo=Image.new('RGB',(r-l,b-t),color)
            tiles.append(resolution.Tile(photo,(l,t,r,b),1,(-l,-t),(0,0)))
        checked=[]
        def compare(a,b,region):
            checked.append(a)
            bad=(a is tiles[1] and b is tiles[2]) or (a is tiles[2] and b is tiles[1])
            return (0,0,0),'对角线未对齐' if bad else None,0.
        with patch.object(resolution,'measure_seam',side_effect=compare):
            self.assertEqual(resolution.assess_sides(2,tiles[2],tiles[:2],[True,True],grid)[0],[])
            self.assertEqual(checked,[tiles[0]])
            self.assertEqual(resolution.assess_sides(2,tiles[2],tiles[:2],[False,True],grid)[0],[])
            output,info,restored,issues=resolution.stitch(tiles,tiles,size,grid)
        self.assertEqual(info['outputSize'],size)
        self.assertFalse(restored)
        self.assertEqual(issues,{(1,2):'对角线未对齐'})
        self.assertEqual(output.getpixel((2,2)),colors[0])

    def test_best_effort_coverage_and_color_with_no_source_fill(self):
        size=(360,200)
        grid,boxes=resolution.split_boxes(size,2)
        colors=[(22,44,66),(190,165,140)]
        safe=[resolution.grid_tile((240,160),Image.new('RGB',shape,color),(5,0,235,160),box)
              for shape,color,box in zip(((320,680),(780,300)),colors,boxes)]
        left=safe[0]
        clipped=resolution.Tile(left.image,(60,*left.bounds[1:]),left.density,left.origin,left.shift)
        result,info,restored,issues=resolution.stitch([clipped,safe[1]],safe,size,grid)
        self.assertEqual(set(restored),{0})
        self.assertEqual(set(issues),{(0,1)})
        self.assertIn('颜色',issues[0,1])
        self.assertEqual(info['borderTrim'],(0,0,0,0))
        self.assertAlmostEqual(result.width/result.height,size[0]/size[1],delta=.02)
        self.assertEqual(result.getpixel((1,result.height//2)),colors[0])
        self.assertEqual(result.getpixel((result.width-2,result.height//2)),colors[1])
        self.assertTrue(all(low>=min(a,b)-1 and high<=max(a,b)+1 for (low,high),a,b in zip(result.getextrema(),*colors)))
        self.assertTrue(all(abs(result.getpixel((x+1,result.height//2))[0]-result.getpixel((x,result.height//2))[0])<12
                            for x in range(result.width-1)))


    def test_neighbor_guide_exact_coordinates_and_untrusted_corner(self):
        boxes=[(0,0,180,136),(140,0,320,136),(0,104,180,240),(140,104,320,240)]
        crop=(17,10,197,146)
        grid=(2,2)
        frame_size=(200,160)
        world=Image.new('RGB',(320,240))
        world.putdata([(25+x//2,50+y//2,75+(x+y)//4) for y in range(240) for x in range(320)])
        earlier=[resolution.Tile(world.crop(b),b,1,(-b[0],-b[1]),(0,0),score)
                 for b,score in zip(boxes,(.88,.97,.92))]
        fn=resolution.neighbor_guide
        self.assertEqual(fn(0,boxes[0],crop,frame_size,frame_size,boxes,[],[],grid),(None,[]))
        data,bands=fn(3,boxes[-1],crop,frame_size,frame_size,boxes,earlier,[True]*3,grid)
        guide=Image.open(io.BytesIO(data))
        self.assertEqual(guide.mode,'RGBA')
        self.assertEqual(guide.size,frame_size)
        self.assertEqual(bands,[dict(side='左侧',fromIndex=2,rect=(17,10,57,146)),
                                dict(side='上侧',fromIndex=1,rect=(17,10,197,42))])
        self.assertEqual(guide.getpixel((30,87)),(*world.getpixel((153,181)),255))
        self.assertEqual(guide.getpixel((130,22)),(*world.getpixel((253,116)),255))
        self.assertEqual(guide.getpixel((30,22)),(*world.getpixel((153,116)),255))
        self.assertEqual(guide.getpixel((120,90)),(0,0,0,0))
        self.assertEqual(guide.getpixel((13,24)),(0,0,0,0))
        self.assertEqual(guide.getchannel('A').getbbox(),(17,10,197,146))

        # Retrying only the left failure never receives the upper piece. Fractions
        # round toward the intersection even when frame PNG was downsampled.
        d,b=fn(3,boxes[-1],crop,frame_size,(100,80),boxes,earlier,[True]*3,grid,{2})
        self.assertEqual(b,[dict(side='左侧',fromIndex=2,rect=(9,5,28,73))])
        self.assertEqual(Image.open(io.BytesIO(d)).getchannel('A').getbbox(),(9,5,28,73))
        self.assertEqual(fn(3,boxes[-1],crop,frame_size,frame_size,boxes,earlier,[True,True,False],grid,{2}),(None,[]))

        # Incompatible corner colors: only the higher-confidence top edge survives.
        earlier[2].image=Image.new('RGB',earlier[2].image.size,(4,240,30))
        d,b=fn(3,boxes[-1],crop,frame_size,frame_size,boxes,earlier,[True]*3,grid)
        self.assertEqual(b,[dict(side='上侧',fromIndex=1,rect=(17,10,197,42))])
        self.assertEqual(Image.open(io.BytesIO(d)).getchannel('A').getbbox(),(17,10,197,42))



FAKE_CLI = ('''#!{python}\n''' if os.name == 'nt' else '''#!/bin/sh
""":"
exec "{python}" -B "$0" "$@"
":"""
''') + '''import hashlib,importlib.util,json,os,pathlib,sys,time,uuid
if os.environ.get('PIXFLOW_FIXTURE_SITE'):
    sys.path[:0]=[os.environ['PIXFLOW_FIXTURE_RESOURCES'],os.environ['PIXFLOW_FIXTURE_SITE']]
from PIL import Image
fixture=importlib.util.spec_from_file_location('resolution_fixture',{fixture!r})
f=importlib.util.module_from_spec(fixture)
fixture.loader.exec_module(f)
root=pathlib.Path(__file__).parent
if 'features' in sys.argv:print('image_generation_animation   under development   true')
elif '--help' in sys.argv:print('--ignore-user-config')
elif 'login' in sys.argv:print('Logged in using ChatGPT')
elif '--version' in sys.argv:print('isolated fixture')
elif sys.argv[1]=='app-server':
    for line in sys.stdin:
        obj=json.loads(line)
        if 'id' not in obj:continue
        method=obj['method']
        if method=='account/read':body=dict(account=dict(type='chatgpt',planType='plus'))
        elif method=='account/rateLimits/read':body=dict(rateLimits=dict())
        elif method=='model/list':body=dict(data=[dict(model='fixture-model',displayName='Fixture',isDefault=True,supportedReasoningEfforts=[])])
        else:body=dict()
        print(json.dumps(dict(id=obj['id'],result=body)),flush=True)
elif sys.argv[1]=='exec':
    assert sys.argv.count('-i') in (2,3) and '--enable' in sys.argv and '--ephemeral' in sys.argv
    payload=sys.stdin.read().splitlines()
    assert 'ONE still-image edit' in payload[0] and 'without another call' in payload[0]
    prompt=json.loads(payload[-1])
    assert '高清重绘图 1' in prompt['prompt'] and '低分全景' in prompt['prompt']
    assert '只输出图 1 对应的裁片' in prompt['prompt']
    assert prompt['referenced_image_paths']==[sys.argv[i+1] for i,v in enumerate(sys.argv) if v=='-i']
    assert not prompt['transparent_background'] and 'gif' not in prompt
    refs=[pathlib.Path(p) for p in prompt['referenced_image_paths']]
    sheet=Image.open(refs[0])
    focus='原有焦平面与景深' in prompt['prompt']
    if focus:
        assert '焦外前景与背景' in prompt['prompt'] and '不要锐化虚焦处' in prompt['prompt']
    info=dict(main=hashlib.sha256(refs[0].read_bytes()).hexdigest(),overview=hashlib.sha256(refs[1].read_bytes()).hexdigest(),refs=len(refs),keepFocus=focus)
    info.update(native='原位重制：' in prompt['prompt'],fixedPixels='回图固定为' in prompt['prompt'],inputSize=sheet.size)
    if len(refs)==3:
        guide=Image.open(refs[2]);alpha=guide.getchannel('A')
        assert guide.mode=='RGBA' and guide.size==sheet.size and alpha.getbbox() and guide.getpixel((guide.width//2,guide.height//2))[3]==0
        assert '图 3 不是重绘目标' in prompt['prompt']
        assert ('对焦与虚焦程度只以图 1 为准' if focus else '块中心正常高清重绘') in prompt['prompt']
        info['guideSize']=guide.size
    else:
        assert '图 3' not in prompt['prompt']
    with (root/'inputs.jsonl').open('a') as log:print(json.dumps(info),file=log)
    counter=root/'calls'
    i=len(counter.read_text()) if counter.exists() else 0
    with counter.open('a') as file:file.write('x')
    thread=uuid.uuid4().hex
    place=pathlib.Path(os.environ['CODEX_HOME'])/'generated_images'/thread
    place.mkdir(parents=True)
    path=place/'fixture.png'
    source=Image.open(prompt['referenced_image_paths'][0]).convert('RGB')
    overview=Image.open(prompt['referenced_image_paths'][1]);assert overview.width<=640 and overview.height<=640
    print(json.dumps(dict(type='thread.started',thread_id=thread)),flush=True)
    def marked(name):
        flag=root/name
        return flag.exists() and str(i) in flag.read_text().split(',')
    if marked('disconnect'):
        print(json.dumps(dict(type='turn.failed',error=dict(message='stream disconnected before completion'))),flush=True)
        sys.exit(1)
    if marked('missing'):
        print(json.dumps(dict(type='turn.failed',error=dict(message='No fixture image returned'))),flush=True)
        sys.exit(1)
    if marked('text-only'):
        print(json.dumps(dict(type='item.completed',item=dict(type='agent_message',text='private fixture text'))),flush=True)
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=7,output_tokens=2))),flush=True)
        sys.exit(0)
    if marked('generic-no-file'):
        print(json.dumps(dict(type='item.completed',item=dict(type='tool_call',tool='image_generation'))),flush=True)
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=7,output_tokens=2))),flush=True)
        sys.exit(0)
    if marked('refusal'):
        print(json.dumps(dict(type='item.completed',item=dict(type='agent_message',phase='final_answer',
                    text='I can’t generate that image. private fixture text'))),flush=True)
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=7,output_tokens=2))),flush=True)
        sys.exit(0)
    if marked('moderation'):
        # An early file or claimed path isn't permission to keep a denied output.
        f.draw_edit(source,rate=2).save(path,format='PNG')
        print(json.dumps(dict(type='item.completed',item=dict(type='image_generation',status='failed',
                    error=dict(code='moderation_blocked',message='do not show private fixture text')))),flush=True)
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=7,output_tokens=2))),flush=True)
        sys.exit(0)
    if marked('rate-limit'):
        print(json.dumps(dict(type='turn.failed',error=dict(message='429 rate_limit; do not show private fixture text'))),flush=True)
        sys.exit(1)
    if marked('broken-image'):
        path.write_bytes(bytes.fromhex('89504e470d0a1a0a2d2d2d'))
        print(json.dumps(dict(type='item.completed',item=dict(type='image_generation',saved_path=str(path)))),flush=True)
        sys.exit(0)
    if marked('delayed-image'):
        # Modern exec hides the artifact path and the worker can write inside
        # the per-attempt working directory after the command exits.
        target=pathlib.Path.cwd()/'generated_images'
        target.mkdir()
        path=target/'local-tile.png'
        staged=target/'pending-image'
        f.draw_edit(source,rate=2).save(staged,format='PNG')
        pid=os.fork()
        if pid==0:
            os.close(1); os.close(2)
            time.sleep(.3)
            staged.replace(path)
            os._exit(0)
        print(json.dumps(dict(type='item.completed',item=dict(type='tool_call',tool='image_generation'))),flush=True)
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=21,output_tokens=3))),flush=True)
        sys.exit(0)
    if marked('shift-one'):f.draw_edit(source,rate=2,shift=(1,0)).save(path)
    elif marked('wrong-native-size'):f.draw_edit(source,rate=3).save(path)
    elif marked('wrong-ratio'):Image.new('RGB',(500,1100),(1,7,20)).save(path)
    elif (root/'same-framing').exists():f.draw_edit(source,rate=2).save(path)
    elif marked('misalign'):Image.new('RGB',(source.width*2,source.height*2),(1,7,20)).save(path)
    elif marked('weak'):Image.new('RGB',(source.width*2,source.height*2),(74,91,70)).save(path)
    else:
        rate=root/'pixel-ratio'
        f.draw_edit(source,exposure=(i%3-1)*6,rate=int(rate.read_text()) if rate.exists() else 2,shift=(3,-2)).save(path)
    with (root/'fixture-returns.jsonl').open('a') as out:
        print(json.dumps(dict(call=i,sha256=hashlib.sha256(path.read_bytes()).hexdigest())),file=out)
    print(json.dumps(dict(type='item.completed',item=dict(type='image_generation',saved_path=str(path)))),flush=True)
    gate=root/'gate'
    if gate.is_dir() and (not (root/'hold-only').exists() or marked('hold-only')):
        (gate/('ready-'+str(i))).touch()
        deadline=time.monotonic()+11
        while not (gate/('release-'+str(i))).exists():
            assert time.monotonic()<deadline,'mock call kept open too long'
            time.sleep(.025)
    print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=21,output_tokens=3))),flush=True)
else:sys.exit(1)
'''


class EdgeFusion(unittest.TestCase):
    @staticmethod
    def wire(size,shift=0):
        im=Image.new('RGB',size,(232,232,232))
        points=[(260+round(10*(1-math.cos(y*math.pi/150)))+shift,y) for y in range(size[1])]
        ImageDraw.Draw(im).line(points,fill=(20,20,20),width=5)
        return im

    @staticmethod
    def tile(im,box):
        l,t,_,_=box
        return resolution.Tile(im.crop(box),box,1,(-l,-t),(0,0))

    @staticmethod
    def segments(im,y):
        vals=[im.getpixel((x,y))[0] for x in range(245,310)]
        return sum(v<170 and (not i or vals[i-1]>=170) for i,v in enumerate(vals))

    def test_curved_displaced_contours_use_one_unsoftened_source(self):
        size=(540,320)
        boxes=[(0,0,340,320),(200,0,540,320)]
        for transpose in (False,True):
            for gap in (8,12,16):
                with self.subTest(transpose=transpose,gap=gap):
                    ims=[self.wire(size),self.wire(size,gap)]
                    actual_boxes=boxes
                    actual_size=size
                    grid=(2,1)
                    if transpose:
                        ims=[i.transpose(Image.Transpose.TRANSPOSE) for i in ims]
                        actual_boxes=[(t,l,b,r) for l,t,r,b in boxes]
                        actual_size=size[::-1]
                        grid=(1,2)
                    tiles=[self.tile(im,box) for im,box in zip(ims,actual_boxes)]
                    previous,prior=resolution.compose(tiles,actual_size,grid,[],conflicts={(0,1):'mismatch'})
                    once,info=resolution.compose(tiles,actual_size,grid,[],conflicts={(0,1):'mismatch'},edge_aware=True)
                    self.assertEqual(once.size,previous.size)
                    self.assertEqual(info['seamBands'],prior['seamBands'])
                    trace,=info['seamPaths']
                    self.assertGreater(len({pt[1 if transpose else 0] for pt in trace}),5)
                    if transpose:
                        once=once.transpose(Image.Transpose.TRANSPOSE)
                        previous=previous.transpose(Image.Transpose.TRANSPOSE)
                    self.assertGreater(sum(self.segments(previous,y)==2 for y in range(10,310,5)),15)
                    for y in range(10,310,5):
                        self.assertEqual(self.segments(once,y),1)
                        self.assertEqual(min(once.getpixel((x,y))[0] for x in range(245,310)),20)

    def test_matched_defocus_and_in_focus_edges_keep_previous_pixels(self):
        from PIL import ImageFilter

        base=self.wire((540,320))
        draw=ImageDraw.Draw(base)
        draw.rectangle((205,170,320,300),fill=(50,85,130))
        defocus=base.crop((0,160,540,320)).filter(ImageFilter.GaussianBlur(12))
        base.paste(defocus,(0,160))
        boxes=[(0,0,340,320),(200,0,540,320)]
        tiles=[self.tile(base,b) for b in boxes]
        previous,_=resolution.compose(tiles,base.size,(2,1),[])
        once,info=resolution.compose(tiles,base.size,(2,1),[],edge_aware=True)
        self.assertIsNone(ImageChops.difference(previous,once).getbbox())
        self.assertNotIn('seamPaths',info)
        self.assertLess(once.getpixel((268,145))[0],235)

    def test_four_way_crossing_and_resource_guard(self):
        from unittest.mock import patch

        size=(360,360)
        grid=(2,2)
        boxes=[(0,0,230,230),(130,0,360,230),(0,130,230,360),(130,130,360,360)]
        tiles=[]
        for direction,box in enumerate(boxes):
            im=Image.new('RGB',size,(232,232,232))
            shift=(direction%2)*10
            draw=ImageDraw.Draw(im)
            draw.line([(163+shift+round(y/18),y) for y in range(size[1])],fill=(25,25,25),width=6)
            shift=(direction//2)*12
            draw.line([(x,167+shift-round(x/27)) for x in range(size[0])],fill=(25,25,25),width=6)
            tiles.append(self.tile(im,box))
        with patch.object(resolution,'MAX_PIXELS',260*260):
            image,details=resolution.compose(tiles,size,grid,[],edge_aware=True)
        self.assertTrue(details['resourceLimited'])
        self.assertEqual(image.size,(260,260))
        self.assertEqual(image.mode,'RGB')
        # Bicubic sampling can ring along the line; verify that the smooth
        # central overlap has no holes, unilateral dark corners, or extra lines.
        for point in [(100,100),(109,109),(111,146),(145,112),(146,146)]:
            self.assertTrue(all(227<=c<=238 for c in image.getpixel(point)),image.getpixel(point))
        self.assertEqual(len(details['seamBands']),4)
        for band,path in zip(details['seamBands'],details['seamPaths']):
            self.assertIsNotNone(path)
            _,l,t,r,b=band
            self.assertTrue(all(l<=x<=r and t<=y<=b for x,y in path))
        for cut in [image.crop((98,109,165,110)),image.crop((109,98,110,165))]:
            values=list(cut.convert('L').tobytes())
            self.assertEqual(sum(v<160 and (not i or values[i-1]>=160) for i,v in enumerate(values)),1)
        with self.assertRaisesRegex(ValueError,'不支持透明'):
            resolution.read_image(resolution.png(Image.new('RGBA',(100,100),(0,0,0,1))))


class LocalFlow(unittest.TestCase):
    @staticmethod
    def overlap_scene():
        size=(700,400)
        scene=Image.new('RGB',size,(192,189,176))
        draw=ImageDraw.Draw(scene)
        for y,n in [(33,4),(133,-14),(245,23),(317,-17),(391,3)]:
            draw.line([(0,y+20),(236,y-61),(418,y+n),(700,y-21)],fill=(35,32,42),width=6)
        for x,y,r,col in [(272,68,22,(103,49,91)),(338,181,19,(40,88,128)),(381,267,16,(168,111,63)),
                          (435,313,27,(50,96,79)),(293,377,21,(46,69,91))]:
            draw.ellipse((x-r,y-r,x+r,y+r),outline=col,width=5)
        return scene

    @staticmethod
    def run_pair(a,b,grid=(2,1),local=False):
        if grid==(2,1):boxes=[(0,0,435,400),(265,0,700,400)]
        else:boxes=[(0,0,400,435),(0,265,400,700)]
        return resolution.compose([EdgeFusion.tile(a,boxes[0]),EdgeFusion.tile(b,boxes[1])],
                                  a.size,grid,[],edge_aware=True,local_alignment=local)

    def test_local_matches_reduce_known_error_and_never_touch_tile_cores(self):
        from backend import resolution_overlap
        if resolution_overlap.bundled_core() is None:
            self.skipTest('requires the optional bundled C seam core')
        im=self.overlap_scene()
        edit=im.transform(im.size,Image.Transform.AFFINE,(1,0,-12,0,1,6),Image.Resampling.BICUBIC,fillcolor=im.getpixel((1,1)))
        for k in (0,1):
            a,b=(v.transpose(Image.Transpose.TRANSPOSE) for v in (im,edit)) if k else (im,edit)
            grid=(1,2) if k else (2,1)
            raw,initial=self.run_pair(a,b,grid)
            output,meta=self.run_pair(a,b,grid,local=True)
            self.assertGreater(meta['localSeamMatches'],50)
            self.assertEqual(meta['seamBands'],initial['seamBands'])
            self.assertEqual(meta['seamPaths'],initial['seamPaths'])
            diff=ImageChops.difference(output,raw)
            self.assertIsNotNone(diff.getbbox())
            x,t,r,y=diff.getbbox()
            self.assertTrue(265<=(t if k else x)<=(y if k else r)<=435)
            estimate=im.transform(im.size,Image.Transform.AFFINE,(1,0,-6,0,1,3),Image.Resampling.BICUBIC)
            if k:estimate=estimate.transpose(Image.Transpose.TRANSPOSE)
            region=(35,315,375,385) if k else (315,35,385,375)
            def difference(result):
                return sum(ImageStat.Stat(ImageChops.difference(result.crop(region),estimate.crop(region))).mean)
            self.assertLess(difference(output),difference(raw)*.98)

    def test_low_confidence_and_flat_patches_keep_original_fusion(self):
        a=self.overlap_scene()
        for left,right in ((a,a),(Image.new('RGB',a.size,(100,93,77)),Image.new('RGB',a.size,(143,120,119)))):
            raw,_=self.run_pair(left,right)
            output,meta=self.run_pair(left,right,local=True)
            self.assertEqual(meta['localSeamMatches'],0)
            self.assertEqual(output.tobytes(),raw.tobytes())


class NativeAssembly(unittest.TestCase):
    def test_native_core_bytes_and_conflicting_overlap(self):
        size=(540,320)
        boxes=[(0,0,340,320),(200,0,540,320)]
        samples=[EdgeFusion.wire(size),EdgeFusion.wire(size,12)]
        tiles=[resolution_native.NativeTile(image,box,box) for image,box in zip(samples,boxes)]
        from unittest.mock import patch
        # The native compositor must never fall through to a geometric resampler.
        with patch.object(resolution.Tile,'warp',side_effect=AssertionError('warped returned pixels')), \
             patch('backend.resolution_overlap.refine',side_effect=AssertionError('strict changed local coordinates')):
            result,info=resolution_native.compose(tiles,size,(2,1))
        self.assertEqual(info['outputSize'],size)
        self.assertEqual(info['borderTrim'],(0,0,0,0))
        self.assertEqual(info['seamBands'],[(0,200,0,340,320)])
        self.assertTrue(info['seamPaths'][0])
        for rect,image in zip(((0,0,200,320),(340,0,540,320)),samples):
            self.assertEqual(result.crop(rect).tobytes(),image.crop(rect).tobytes())
        for y in range(10,310,5):
            self.assertEqual(EdgeFusion.segments(result,y),1)
            for x in range(200,340):
                self.assertIn(result.getpixel((x,y)),[im.getpixel((x,y)) for im in samples])
        # Matching soft foreground stays soft, including inside a shared region.
        from PIL import ImageFilter
        blurred=samples[0].filter(ImageFilter.GaussianBlur(14))
        identical=[resolution_native.NativeTile(blurred,b,b) for b in boxes]
        same,_=resolution_native.compose(identical,size,(2,1))
        self.assertEqual(same.tobytes(),blurred.tobytes())
        # Small tonal differences can feather; conflicting RGBs may not be mixed.
        for gap,mixed in ((10,True),(45,False)):
            pair=[Image.new('RGB',size,(120+n*gap,)*3) for n in (0,1)]
            same,_=resolution_native.compose([resolution_native.NativeTile(im,b,b) for im,b in zip(pair,boxes)],size,(2,1))
            self.assertEqual(any(120<same.getpixel((x,40))[0]<120+gap for x in range(200,340)),mixed)

    def test_first_geometry_fractional_and_all_adaptive_tiers(self):
        # Source variation is only resampled to make the synthetic model response;
        # use the same pure integer output mapping and compose for every tier.
        from random import Random
        rng=Random(78450)
        source=Image.new('RGB',(1152,864),(212,195,162))
        draw=ImageDraw.Draw(source)
        for y in range(6,source.height,31):
            for x in range(6,source.width,31):
                hue=tuple(rng.randrange(24,160) for _ in range(3))
                draw.rounded_rectangle((x,y,x+rng.randrange(10,25),y+rng.randrange(10,25)),4,fill=hue)
        for tier,flipped in ((2,False),(4,True),(8,False),(16,False),(24,True),(32,False)):
            im=source.transpose(Image.Transpose.TRANSPOSE) if flipped else source
            grid,boxes=resolution.split_boxes(im.size,tier)
            pieces=[]
            lattice=None
            for index,box in enumerate(boxes):
                frame,crop=resolution.edit_frame(im,box)
                gcd=math.gcd(*frame.size)
                native=tuple(v*max(gcd+1,290*gcd//min(frame.size))//gcd for v in frame.size)
                photo=frame.resize(native,Image.Resampling.LANCZOS).point([min(i+4,255) for i in range(256)]*3)
                lattice=lattice or resolution_native.Lattice(im.size,frame.size,photo.size)
                with self.subTest(tier=tier,index=index):
                    piece=lattice.tile(frame,photo,crop,box)
                    pieces.append(piece)
            joined,details=resolution_native.compose(pieces,lattice.size,grid)
            self.assertEqual(joined.size,lattice.size)
            self.assertFalse(details['resourceLimited'])
            for index,piece in enumerate(pieces):
                l,t,r,b=piece.bounds
                inner=(l+(r-l)//2,t+(b-t)//2)
                self.assertEqual(joined.getpixel(inner),piece.photo.getpixel((inner[0]-l+piece.cut[0],inner[1]-t+piece.cut[1])))

    def test_blurry_corner_rejects_even_identical_geometry_before_any_request(self):
        source=scene()
        grid,boxes=resolution.split_boxes(source.size,16)
        # A broad locally flat corner is surrounded by identifiable structure
        # elsewhere. The original case image is intentionally not a fixture.
        l,t,r,b=boxes[0]
        source.paste((112,123,111),(l,t,r+35,b+35))
        frame,crop=resolution.edit_frame(source,boxes[0])
        unit=math.gcd(*frame.size)
        native=tuple((1536*unit//max(frame.size))*v//unit for v in frame.size)
        perfect=frame.resize(native,Image.Resampling.LANCZOS)
        g=resolution_native.Lattice(source.size,frame.size,perfect.size)
        with self.assertRaises(resolution_native.PositionError) as got:
            g.tile(frame,perfect,crop,boxes[0])
        self.assertEqual(got.exception.code,resolution_native.SOURCE_EVIDENCE)
        self.assertIn(0,resolution_native.preflight(source,boxes))
        self.assertIn(2,resolution_native.compatible_smaller_counts(source,16))
        self.assertIsNone(resolution_native.preflight(source,boxes,lambda:True))
        blank=Image.new('RGB',source.size,(114,96,40))
        self.assertEqual(resolution_native.compatible_smaller_counts(blank,16),[])

    def test_geometry_guard_rejects_scale_shift_flat_and_safety_cap(self):
        import PIL.ImageOps
        from unittest.mock import patch
        source=scene()
        _,boxes=resolution.split_boxes(source.size,2)
        for box in boxes:
            frame,crop=resolution.edit_frame(source,box)
            valid=draw_edit(frame)
            lattice=resolution_native.Lattice(source.size,frame.size,valid.size)
            self.assertTrue(resolution_native.verify_position(frame,valid,crop))
            for i,j in ((1,0),(0,-1),(2,-2),(-5,4)):
                with self.assertRaisesRegex(ValueError,'回图轮廓'):
                    lattice.tile(frame,ImageChops.offset(valid,i,j),crop,box)
            zoomed=PIL.ImageOps.expand(valid,4).resize(valid.size,Image.Resampling.LANCZOS)
            with self.assertRaisesRegex(ValueError,'回图轮廓'):lattice.tile(frame,zoomed,crop,box)
            bogus=valid.resize((valid.width+4,valid.height+4))
            with self.assertRaisesRegex(ValueError,'首块锁定'):lattice.tile(frame,bogus,crop,box)
            with self.assertRaisesRegex(ValueError,'回图轮廓'):
                lattice.tile(frame,Image.new('RGB',valid.size,'white'),crop,box)
            with patch.object(resolution,'MAX_PIXELS',100000):
                with self.assertRaisesRegex(ValueError,'不会缩小回图'):
                    resolution_native.Lattice(source.size,frame.size,valid.size)
        expected=Image.new('RGB',(256,320),'black')
        exif=expected.getexif();exif[274]=8
        out=io.BytesIO();expected.save(out,'PNG',exif=exif)
        with self.assertRaisesRegex(ValueError,'不会旋转'):resolution.read_image(out.getvalue(),native=True)


class LegacyFocusCheckpoint(unittest.TestCase):
    def test_signed_old_checkpoint_keeps_prompt_stitch_and_missing_count(self):
        from unittest.mock import patch
        from backend import resolution_checkpoint

        source=scene()
        image=resolution.png(source)
        grid,boxes=resolution.split_boxes(source.size,2)
        j=dict(id='f0'*16,state='running')
        request=dict(resolution=dict(tiles=2,neighborGuide=False),refs=[data_url(source)],_resolution_resume=True)
        expected={}
        with tempfile.TemporaryDirectory() as root:
            j.update(folder=str(Path(root).resolve()),time=1)
            with patch.dict(os.environ,{'FLOW_DATA':root,'FLOW_CODEX':str(Path(root)/'not-a-real-cli')}):
                from backend import generation
            checkpoints=resolution_checkpoint.Checkpoints(root)
            data=checkpoints.start(j['id'],request,image,source.size,grid,legacy=True)
            data['legacy']=False  # Old ordinary jobs also used v1.
            frame,_=resolution.edit_frame(source,boxes[0])
            placed=draw_edit(frame,shift=(0,0))
            block=dict(side='1 行 1 列',accepted=True,placement='grid',reason='旧配准失败', selectedAttempt=1,returnedSize=list(placed.size),
                       attempts=[dict(number=1,placement='grid',issues=[])])
            checkpoints.accept(data,0,resolution.png(placed),block)
            proof=checkpoints.get(j['id'])
            self.assertEqual(proof['algorithm'],resolution_checkpoint.LEGACY_ALGORITHM)
            self.assertEqual(checkpoints.plan(proof),dict(accepted=1,total=2,remaining=1,maxCalls=3,legacy=False))
            def fake_run(job,params,reports,*,receive,stage,receipt):
                expected.update(prompt=params['prompt'],refs=len(params['refs']),stage=stage)
                other,_=resolution.edit_frame(source,boxes[1])
                receive(resolution.png(draw_edit(other,shift=(0,0))))
            with patch.object(generation,'DATA',Path(root)),patch.object(generation,'resolution_checkpoints',checkpoints),patch.object(generation,'resolution_previews',{}),                 patch.object(generation,'save_result') as save,patch.object(generation,'run',side_effect=fake_run) as mock,                 patch.object(resolution,'stitch',wraps=resolution.stitch) as stitch:
                generation.run_resolution(j,request,[])
                mock.assert_called_once()
                save.assert_called_once()
                self.assertEqual(stitch.call_args.kwargs,{'edge_aware':False,'local_alignment':False})
            self.assertEqual(expected['refs'],2)
            self.assertEqual(expected['stage'],'重绘 · 1 行 2 列' if grid==(2,1) else '重绘 · 2 行 1 列')
            self.assertIn('用真实、清晰的细节重新渲染',expected['prompt'])
            self.assertNotIn('原有焦平面',expected['prompt'])
            self.assertEqual(j['resolution']['stats']['retries'],0)


class CodexTileEvents(unittest.TestCase):
    def test_typed_and_generic_image_outcomes(self):
        def run(*events,exit_code=0):
            return codex_tile.TileResponse('\n'.join(json.dumps(i) for i in events).encode(),b'',exit_code)
        turn=dict(type='turn.completed',usage=dict(input_tokens=8123,output_tokens=35))
        generic=dict(type='item.completed',item=dict(type='tool_call',tool='image_generation'))
        old=dict(type='item.completed',item=dict(type='image_generation',saved_path='picture.png',
                                                status='completed'))
        rejected=dict(type='item.completed',item=dict(type='image_generation',status='failed',
                                failure=dict(type='usageLimitExceeded',limitId='image_gen')))
        wrapped=dict(type='turn.failed',error=dict(message=json.dumps(dict(error=dict(code='content_policy_violation',
                                                                                  message='private fixture text')))))
        self.assertEqual(run(turn).missing().code,'no-image')
        self.assertEqual(run(generic,turn).missing().code,'tool-result-unavailable')
        self.assertEqual(run(old,turn).missing().code,'missing-file')
        self.assertEqual(run(old,turn).paths,['picture.png'])
        self.assertEqual(run(rejected,turn).missing().code,'quota')
        for event,code in ((wrapped,'moderation'),
              (dict(type='error',message='connection reset'),'network'),
              (dict(type='turn.failed',error=dict(code='authentication_error')),'auth'),
              (dict(type='error',error=dict(statusCode=429)),'rate-limit'),
              (dict(type='item.completed',item=dict(type='image_generation',status='failed')),'tool-failed')):
            with self.subTest(code=code):
                response=run(event,turn)
                self.assertEqual(response.missing().code,code)
                self.assertNotIn('private fixture text',str(response.missing()))
        self.assertEqual(run(exit_code=1).missing().code,'request-failed')
        self.assertEqual(run({'type':[]},{'type':'item.completed','item':{'type':{}}}).missing().code,'request-failed')
        failed_then_refused=run(dict(type='error',message='image generation returned no image data'),
            dict(type='item.completed',item=dict(type='agent_message',text="I can't generate this image.")),turn)
        self.assertEqual(failed_then_refused.missing().code,'refusal')
        operational=run(dict(type='item.completed',item=dict(type='agent_message',
           text='Unable to generate an image because the tool is unavailable.')),turn)
        self.assertEqual(operational.missing().code,'no-image')


class RoundTrip(unittest.TestCase):
    def test_checkpoint_restarts_and_only_submits_missing_tiles(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            cli=root/'codex-fixture'
            cli.write_text(FAKE_CLI.format(python=sys.executable,fixture=str(Path(__file__).resolve())),encoding='utf8')
            cli.chmod(0o700)
            env=dict(os.environ,FLOW_DATA=str(root/'data'),FLOW_CODEX=str(cli),CODEX_HOME=str(root/'codex'),
                     NO_BROWSER='1',PORT='0',PYTHONPATH=str(ROOT),PYTHONDONTWRITEBYTECODE='1')
            (root/'text-only').write_text('2,3')
            (root/'delayed-image').write_text('0')

            def launch():
                server=subprocess.Popen([sys.executable,'-B','server.py','--desktop'],cwd=ROOT,env=env,
                                        stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
                url=server.stdout.readline().decode().strip()
                self.assertRegex(url,r'^http://127\.0\.0\.1:\d+$')
                def api(path,payload=None):
                    body=None if payload is None else json.dumps(payload).encode()
                    with urlopen(Request(url+'/'+path,data=body,headers={'Origin':url,'Content-Type':'application/json'}),timeout=6) as reply:
                        return json.load(reply)
                return server,api

            def wait(api,id,state):
                deadline=time.monotonic()+25
                while time.monotonic()<deadline:
                    info=next(j for j in api('jobs/'+id)['items'] if j['id']==id)
                    if info['state'] not in ('waiting','running'):
                        self.assertEqual(info['state'],state,info.get('msg'))
                        return info
                    time.sleep(.05)
                self.fail('Isolated resolution job did not finish')

            def check_calls(n):self.assertEqual(len((root/'calls').read_text()),n)

            def reject(api,payload,status=409):
                with self.assertRaises(HTTPError) as caught:api('resolution/resume',payload)
                self.assertEqual(caught.exception.code,status)
                if status==409:
                    self.assertEqual(json.loads(caught.exception.read())['code'],'resolution-resume-stale')

            req=dict(resolution=dict(tiles=4),alpha=False,refs=[data_url(scene())],prompt='分块重绘',
                     workflow=dict(tabId='d93599ed-2111-43a4-b4c4-3579e9a78003',nodeId=1,name='同名工作流'))
            server,api=launch()
            try:
                id=api('run',req)['id']
                j=wait(api,id,'error'); check_calls(3)
                self.assertEqual(j['resolutionResume'],dict(accepted=2,total=4,remaining=2,maxCalls=6,legacy=False))
                self.assertEqual(j['resolutionResumeOptions'],dict(model='',effort='',imageModel=''))
                self.assertEqual(j['resolution']['blocks'][-1]['failureCode'],'no-image')
                attempts=[b['attempts'][-1] for b in j['resolution']['blocks']]
                self.assertEqual(attempts[0]['codex'],dict(turnCompleted=True,imageTool='attempted',exitCode=0))
                self.assertEqual(attempts[-1]['codex'],dict(turnCompleted=True,imageTool='not-observed',exitCode=0))
                data=json.loads((root/'data'/'resolution-checkpoints'/id/'manifest.json').read_text())['data']
                from backend.resolution_checkpoint import SMART_ALGORITHM
                self.assertEqual(data['algorithm'],SMART_ALGORITHM)
                self.assertTrue(data['focusProtection'])
                self.assertTrue(all(j['keepFocus'] for j in map(json.loads,(root/'inputs.jsonl').read_text().splitlines())))
                self.assertEqual(data['lastStop']['code'],'no-image')
                self.assertEqual(data['lastStop']['index'],2)
                self.assertNotIn('private fixture text',j['msg'])
                self.assertNotIn('image',j)
                self.assertEqual(len(j['usageSteps']),3)
                self.assertEqual(len(list((root/'data'/'resolution-checkpoints'/id).glob('tile-*'))),2)
                # Reproduce the production bug: still running the same server that
                # created this resolution with tuple grid/size, not a restart.
                revision=j['resolutionResumeRevision']
                self.assertRegex(revision,r'^[0-9a-f]{64}$')
                confirm=dict(id=id,remaining=2,maxCalls=6,revision=revision)
                reject(api,dict(confirm,remaining=3,maxCalls=9))
                check_calls(3)
                same_process=api('resolution/resume',confirm)
                self.assertEqual((same_process['accepted'],same_process['remaining']),(2,2))
                reject(api,confirm)  # No double-submit while queued/running.
                j=wait(api,id,'error'); check_calls(4)
                self.assertEqual(j['resolutionResume']['remaining'],2)
                self.assertNotEqual(j['resolutionResumeRevision'],revision)
                reject(api,confirm)  # Same counts but a previous attempt's confirmation.
                check_calls(4)
            finally:
                server.stdin.close();server.wait(timeout=10);server.stdout.close()

            server,api=launch()
            try:
                restored=wait(api,id,'error')
                self.assertEqual(restored['resolutionResume']['accepted'],2)
                confirm=dict(id=id,remaining=2,maxCalls=6,revision=restored['resolutionResumeRevision'])
                reject(api,dict(confirm,remaining=4,maxCalls=12))
                reject(api,dict(id=id,remaining=2,maxCalls=6))
                check_calls(4)
                tile=root/'data'/'resolution-checkpoints'/id/'tile-00'
                saved=tile.read_bytes();tile.write_bytes(saved+b'invalid')
                reject(api,confirm,status=400)
                check_calls(4)
                self.assertNotIn('resolutionResume',wait(api,id,'error'))
                tile.write_bytes(saved)
                expected_source=restored['resolutionResumeSource']
                reject(api,dict(confirm,canvas=dict(source='0'*64,views=[])),status=400)
                check_calls(4)
                views=[[2,'a'*64],[4,'b'*64]]
                confirm['canvas']=dict(source=expected_source,views=views)
                (root/'gate').mkdir()
                (root/'hold-only').write_text('4')
                def submit():
                    try:return api('resolution/resume',confirm)
                    except HTTPError as error:return error.code
                with ThreadPoolExecutor(2) as pool:
                    outcomes=[f.result() for f in [pool.submit(submit),pool.submit(submit)]]
                self.assertEqual(sum(outcome==409 for outcome in outcomes),1)
                admitted=next(r for r in outcomes if isinstance(r,dict))
                self.assertEqual((admitted['id'],admitted['accepted'],admitted['remaining']),(id,2,2))
                with self.assertRaises(HTTPError) as blocked:api('run',req)
                self.assertIn('已有任务在运行或排队',json.loads(blocked.exception.read())['error'])
                (root/'gate'/'release-4').touch()
                j=wait(api,id,'done');check_calls(6)
                self.assertIn('image',j)
                self.assertEqual(len(j['usageSteps']),6)
                self.assertEqual(j['usage']['input_tokens'],21*4+7*2)
                self.assertEqual(j['usage']['output_tokens'],3*4+2*2)
                canvas=j['resolutionCanvas']
                self.assertEqual((canvas['tabId'],canvas['nodeId'],canvas['source'],canvas['views']),
                                 (req['workflow']['tabId'],1,expected_source,views))
                self.assertNotIn('resolutionResume',j)
                self.assertFalse((root/'data'/'resolution-checkpoints'/id).exists())
                for failing,code in [('rate-limit','rate-limit'),('broken-image','invalid-image')]:
                    n=len((root/'calls').read_text());(root/failing).write_text(str(n))
                    bad=wait(api,api('run',req)['id'],'error');check_calls(n+1)
                    self.assertEqual(bad['resolution']['blocks'][0]['failureCode'],code)
                    self.assertNotIn('private fixture text',bad['msg'])
                    self.assertEqual('resolutionResume' in bad,code=='invalid-image')
                    self.assertNotIn('image',bad)
                for failing,code in [('generic-no-file','tool-result-unavailable'),('refusal','refusal'),('moderation','moderation')]:
                    # Independent jobs; a previous refusal remains terminal for its own node/source.
                    req['workflow']['nodeId']+=1
                    n=len((root/'calls').read_text());(root/failing).write_text(str(n+1))
                    bad=wait(api,api('run',req)['id'],'error');check_calls(n+2)
                    self.assertEqual(bad['resolution']['blocks'][1]['failureCode'],code)
                    self.assertNotIn('private fixture text',json.dumps(bad,ensure_ascii=False))
                    self.assertNotIn('image',bad)
                    self.assertTrue((root/'data'/'resolution-checkpoints'/bad['id']/'tile-00').is_file())
                    if failing=='generic-no-file':
                        self.assertEqual(bad['resolutionResume']['accepted'],1)
                    else:
                        self.assertNotIn('resolutionResume',bad)
                        with self.assertRaises(HTTPError):
                            api('resolution/resume',dict(id=bad['id'],remaining=3,maxCalls=9))
                        check_calls(n+2)
            finally:
                server.stdin.close();server.wait(timeout=10);server.stdout.close()

    def test_disconnect_before_first_tile_can_be_retried_after_restart(self):
        from backend import resolution_checkpoint
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            cli=root/'codex-fixture'
            cli.write_text(FAKE_CLI.format(python=sys.executable,fixture=str(Path(__file__).resolve())),encoding='utf8')
            cli.chmod(0o700)
            env=dict(os.environ,FLOW_DATA=str(root/'data'),FLOW_CODEX=str(cli),CODEX_HOME=str(root/'codex'),
                     NO_BROWSER='1',PORT='0',PYTHONPATH=str(ROOT),PYTHONDONTWRITEBYTECODE='1')
            work=dict(tabId='d93599ed-2111-43a4-b4c4-3579e9a78003',nodeId=1,name='模拟网络中断')
            request=dict(resolution=dict(tiles=2),alpha=False,refs=[data_url(scene())],prompt='分块重绘',workflow=work)
            def launch():
                server=subprocess.Popen([sys.executable,'-B','server.py','--desktop'],cwd=ROOT,env=env,
                       stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
                url=server.stdout.readline().decode().strip()
                def api(path,payload=None):
                    body=None if payload is None else json.dumps(payload).encode()
                    with urlopen(Request(url+'/'+path,data=body,headers={'Origin':url,'Content-Type':'application/json'}),timeout=6) as reply:
                        return json.load(reply)
                return server,api
            def close(s):
                s.stdin.close()
                s.wait(timeout=8)
                s.stdout.close()
            def wait(api,id,state):
                for _ in range(400):
                    j=next(r for r in api('jobs/'+id)['items'] if r['id']==id)
                    if j['state'] not in ('waiting','running'):
                        self.assertEqual(j['state'],state,j.get('msg'))
                        return j
                    time.sleep(.05)
                self.fail('simulated first-block network state did not finish')
            (root/'disconnect').write_text('0')
            s,api=launch()
            try:
                jid=api('run',request)['id']
                fail=wait(api,jid,'error')
                self.assertEqual(fail['resolution']['blocks'][0]['failureCode'],'network')
                self.assertEqual(fail['resolutionResume'],dict(accepted=0,total=2,remaining=2,maxCalls=4,legacy=False))
                self.assertEqual((root/'calls').read_text(),'x')
                store=resolution_checkpoint.Checkpoints(root/'data')
                rec=store.get(jid)
                self.assertEqual(rec['lastStop']['code'],'network')
                self.assertEqual(rec['accepted'],[])
                self.assertEqual(store.original(rec),resolution.png(scene()))
            finally:
                close(s)
            s,api=launch()
            try:
                plan=wait(api,jid,'error')
                payload=dict(id=jid,remaining=2,maxCalls=4,revision=plan['resolutionResumeRevision'])
                with self.assertRaises(HTTPError) as invalid:
                    api('resolution/resume',dict(payload,maxCalls=6))
                self.assertEqual(invalid.exception.code,409)
                self.assertEqual((root/'calls').read_text(),'x')
                (root/'gate').mkdir()
                (root/'hold-only').write_text('1')
                ok=api('resolution/resume',payload)
                self.assertEqual(ok['accepted'],0)
                with self.assertRaises(HTTPError):
                    api('resolution/resume',payload)
                (root/'gate'/'release-1').touch()
                done=wait(api,jid,'done')
                self.assertEqual((root/'calls').read_text(),'xxx')
                self.assertEqual(done['resolution']['assemblyMethod'],'v7')
                self.assertTrue(done['resolution']['focusProtection'])
                self.assertNotIn('resolutionResume',done)
                self.assertFalse(store.directory(jid).exists())
            finally:
                close(s)

    def test_legacy_native_checkpoint_reopens_only_missing(self):
        from backend import resolution_checkpoint

        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            cli=root/'codex-fixture'
            cli.write_text(FAKE_CLI.format(python=sys.executable,fixture=str(Path(__file__).resolve())),encoding='utf8')
            cli.chmod(0o700)
            env=dict(os.environ,FLOW_DATA=str(root/'data'),FLOW_CODEX=str(cli),CODEX_HOME=str(root/'codex'),
                     NO_BROWSER='1',PORT='0',PYTHONPATH=str(ROOT),PYTHONDONTWRITEBYTECODE='1')
            source=scene()
            req=dict(resolution=dict(tiles=4,nativePaste=True,neighborGuide=True),alpha=False,refs=[data_url(source)],prompt='原位重制',
                     workflow=dict(tabId='d93599ed-2111-43a4-b4c4-3579e9a78003',nodeId=1,name='原位工作流'))
            (root/'same-framing').touch()
            def launch():
                server=subprocess.Popen([sys.executable,'-B','server.py','--desktop'],cwd=ROOT,env=env,
                       stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
                url=server.stdout.readline().decode().strip()
                self.assertRegex(url,r'^http://127\.0\.0\.1:\d+$')
                def api(path,payload=None):
                    body=None if payload is None else json.dumps(payload).encode()
                    with urlopen(Request(url+'/'+path,data=body,headers={'Origin':url,'Content-Type':'application/json'}),timeout=6) as reply:
                        return json.load(reply)
                return server,api,url
            def wait(api,id,state):
                deadline=time.monotonic()+25
                while time.monotonic()<deadline:
                    info=next(j for j in api('jobs/'+id)['items'] if j['id']==id)
                    if info['state'] not in ('waiting','running'):
                        self.assertEqual(info['state'],state,info.get('msg'))
                        return info
                    time.sleep(.05)
                self.fail('Isolated native resolution job did not finish')
            def close(server):
                server.stdin.close();server.wait(timeout=10);server.stdout.close()
            def calls(n):self.assertEqual(len((root/'calls').read_text()),n)

            # Seed a real signed native record exactly as a previous release
            # saved it; the new run endpoint cannot create another native task.
            c=resolution_checkpoint.Checkpoints(root/'data')
            c.root.parent.mkdir()
            id='1'*32
            grid,boxes=resolution.split_boxes(source.size,4)
            frame,crop=resolution.edit_frame(source,boxes[0])
            returned=draw_edit(frame,rate=2)
            lattice=resolution_native.Lattice(source.size,frame.size,returned.size)
            piece=lattice.tile(frame,returned,crop,boxes[0])
            snap=c.start(id,req,resolution.png(source),source.size,grid)
            self.assertEqual(snap['algorithm'],resolution_checkpoint.NATIVE_ALGORITHM)
            saved=resolution.png(returned)
            first=dict(accepted=True,nativeRect=piece.bounds,placement='native',side='1 行 1 列',
                       returnedSize=returned.size,selectedAttempt=1,attempts=[dict(state='usable',placement='native',issues=[])])
            c.accept(snap,0,saved,first)
            j=dict(id=id,folder=str((root/'data').resolve()),state='error',time=1,prompt=req['prompt'],alpha=False,
                   msg='旧版的原位任务已中断',workflow=req['workflow'],
                   resolution=dict(tiles=4,grid=grid,sourceSize=source.size,blocks=[first],neighborGuide=True,nativePaste=True))
            (root/'data'/(id+'.json')).write_text(json.dumps(j))
            plan=dict(accepted=1,total=4,remaining=3,maxCalls=3,legacy=False,nativePaste=True)
            # Fixture call 0 has the wrong locked dimensions on the missing block.
            (root/'wrong-native-size').write_text('0')

            server,api,url=launch()
            try:
                def confirm(j):
                    plan=j['resolutionResume']
                    return dict(id=id,remaining=plan['remaining'],maxCalls=plan['maxCalls'],
                                revision=j['resolutionResumeRevision'],canvas=dict(source=j['resolutionResumeSource'],views=[]))
                restart=wait(api,id,'error')
                previous=confirm(restart)
                with self.assertRaises(HTTPError) as wrong:api('resolution/resume',dict(previous,maxCalls=9))
                self.assertEqual(wrong.exception.code,409)
                self.assertFalse((root/'calls').exists())
                self.assertEqual(api('resolution/resume',previous)['accepted'],1)
                wrong=wait(api,id,'error');calls(1)
                self.assertIn('首块锁定',wrong['msg'])
                self.assertEqual(c.tile(c.get(id),0),saved)
                self.assertEqual(wrong['resolutionResume'],plan)
                with self.assertRaises(HTTPError) as older:api('resolution/resume',previous)
                self.assertEqual(older.exception.code,409)
                calls(1)
                api('resolution/resume',confirm(wrong))
                done=wait(api,id,'done');calls(4)
                self.assertTrue(done['resolutionCanvas']['nativePaste'])
                self.assertTrue(done['resolution']['nativePaste'])
                self.assertEqual(done['resolution']['stats'],dict(firstPass=4,tiles=4,retries=0,guidedCalls=3))
                self.assertEqual(done['resolution']['outputSize'],[1280,768])
                self.assertEqual([b['placement'] for b in done['resolution']['blocks']],['native']*4)
                with urlopen(url+'/'+done['image'],timeout=5) as response:
                    image=Image.open(io.BytesIO(response.read()))
                    l,t,r,b=done['resolution']['blocks'][0]['nativeRect']
                    ref=resolution.read_image(saved,native=True)
                    # Exact native core bytes, including the first tile restored from disk.
                    box=resolution.split_boxes(source.size,4)[1][0]
                    _,(x,y,*_)=resolution.edit_frame(source,box)
                    self.assertEqual(image.crop((20,20,64,64)).tobytes(),ref.crop((20+x*2,20+y*2,64+x*2,64+y*2)).tobytes())
                logs=[json.loads(x) for x in (root/'inputs.jsonl').read_text().splitlines()]
                self.assertEqual([x['refs'] for x in logs],[3,3,3,3])
                self.assertTrue(all(x['keepFocus'] and x['native'] for x in logs))
                self.assertTrue(all(x['fixedPixels'] for x in logs))
                self.assertEqual(len({x['inputSize'][0] for x in logs}),1)
                self.assertEqual(len({x['overview'] for x in logs}),1)
                self.assertFalse(c.directory(id).exists())

                simple=dict(req,resolution=dict(tiles=2,nativePaste=True,neighborGuide=False))
                prompt_only=wait(api,api('run',simple)['id'],'done')
                width,height=prompt_only['resolution']['outputSize']
                self.assertTrue(1269<=width<=1280 and 757<=height<=768)
                self.assertEqual(prompt_only['resolution']['assemblyMethod'],'v7')
                self.assertNotIn('nativePaste',prompt_only['resolution'])
                self.assertFalse(any(json.loads(x)['native'] for x in (root/'inputs.jsonl').read_text().splitlines()[4:]))
                calls(6)
                (root/'refusal').write_text('7')
                stopped=wait(api,api('run',simple)['id'],'error')
                self.assertEqual(stopped['resolution']['blocks'][-1]['failureCode'],'refusal')
                self.assertNotIn('resolutionResume',stopped)
                calls(8)
            finally:
                close(server)

    def test_real_queue_with_mock_2_4_8_and_refusals(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d)
            cli=root/'codex-fixture'
            cli.write_text(FAKE_CLI.format(python=sys.executable,fixture=str(Path(__file__).resolve())),encoding='utf8')
            cli.chmod(0o700)
            env=dict(os.environ,FLOW_DATA=str(root/'data'),FLOW_CODEX=str(cli),
                     CODEX_HOME=str(root/'codex'),NO_BROWSER='1',PORT='0',PYTHONPATH=str(ROOT),PYTHONDONTWRITEBYTECODE='1')
            with subprocess.Popen([sys.executable,'-B','server.py','--desktop'],cwd=ROOT,env=env,
                                  stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL) as server:
                try:
                    self.run_server_checks(server.stdout.readline().decode().strip(),root)
                finally:
                    server.stdin.close()
                    server.wait(timeout=10)

    def run_server_checks(self,url,root):
        self.assertRegex(url,r'^http://127\.0\.0\.1:\d+$')

        def api(path,payload=None):
            body=None if payload is None else json.dumps(payload).encode()
            with urlopen(Request(url+'/'+path,data=body,headers={'Origin':url,'Content-Type':'application/json'}),timeout=5) as reply:
                return json.load(reply)

        def wait(job,expected):
            deadline=time.monotonic()+25
            while time.monotonic()<deadline:
                record=next(j for j in api('jobs/'+job['id'])['items'] if j['id']==job['id'])
                if record['state'] not in ('waiting','running'):
                    self.assertEqual(record['state'],expected,record.get('msg'))
                    return record
                if record.get('image'):
                    self.assertEqual(len(record['resolution']['blocks']),record['resolution']['tiles'])
                time.sleep(.07)
            self.fail('Timed out waiting for isolated job')

        original=scene()
        req=dict(resolution=dict(tiles=2),prompt='分块重绘',refs=[data_url(original)],alpha=False)
        for patch,keyword in ((dict(provider='api'),'仅支持 Codex'),(dict(resolution=dict(mode='local',target='2x')),'旧版工作流'),
                              (dict(resolution=dict(tiles=3)),'2、4、8'),(dict(refs=req['refs']*2),'支持一张')):
            with self.assertRaises(HTTPError) as caught:
                api('run',dict(req,**patch))
            self.assertIn(keyword,json.loads(caught.exception.read())['error'])
        with self.assertRaises(HTTPError) as caught:api('run',dict(req,resolution=dict(tiles=2,neighborGuide='true')))
        self.assertIn('静态原图',json.loads(caught.exception.read())['error'])
        self.assertFalse((root/'calls').exists())

        blocked=api('resolution/preflight',dict(size=[3840,2160],tiles=4))
        self.assertFalse(blocked['eligible']);self.assertEqual(blocked['compatibleCounts'],[16,24,32])
        self.assertTrue(api('resolution/preflight',dict(size=[3840,2160],tiles=16))['eligible'])
        with self.assertRaises(HTTPError) as upfront:
            api('run',dict(req,refs=[data_url(Image.new('RGB',(3840,2160)))],resolution=dict(tiles=4)))
        self.assertIn('未提交任何新生图',json.loads(upfront.exception.read())['error'])
        self.assertFalse((root/'calls').exists())

        def inputs():return [json.loads(line) for line in (root/'inputs.jsonl').read_text().splitlines()]

        total=0
        for count in (2,4,8):
            record=wait(api('run',dict(req,resolution=dict(tiles=count))),'done')
            total+=count
            self.assertEqual(len((root/'calls').read_text()),total)
            self.assertEqual(len(record['usageSteps']),count)
            self.assertTrue(all(b['accepted'] and b['returnedSize'] for b in record['resolution']['blocks']))
            self.assertEqual(record['resolution']['stats'],dict(firstPass=count,tiles=count,retries=0,guidedCalls=0))
            self.assertEqual(record['usage'],dict(input_tokens=21*count,output_tokens=3*count))
            with urlopen(url+'/'+record['image'],timeout=5) as image:
                result=Image.open(io.BytesIO(image.read()))
                self.assertEqual(list(result.size),record['resolution']['outputSize'])
                self.assertGreater(result.width,1255)

        disabled=inputs()[2:6]
        assert all(i['refs']==2 for i in disabled)
        gate=root/'gate'
        gate.mkdir()
        started=api('run',dict(req,resolution=dict(tiles=4,neighborGuide=True)))
        watched='jobs/'+started['id']

        def draft_after(index,ordinal):
            deadline=time.monotonic()+8
            while time.monotonic()<deadline:
                j=next(j for j in api(watched)['items'] if j['id']==started['id'])
                draft=j.get('resolutionPreview')
                if draft and draft['received']==ordinal:
                    self.assertEqual(draft['slots'],list(range(ordinal)))
                    self.assertNotIn('image',j)
                    self.assertNotIn('usageSteps',j)
                    self.assertFalse(j['resolution']['blocks'][-1]['accepted'])
                    self.assertTrue((gate/('ready-'+str(index))).exists())
                    self.assertFalse((gate/('release-'+str(index))).exists())
                    self.assertEqual(len((root/'calls').read_text()),index+1)
                    self.assertNotIn('resolutionPreview',json.loads((root/'data'/(start_id+'.json')).read_text()))
                    thumbnail=url+'/resolution-preview/'+start_id+'/'+str(ordinal-1)+'.jpg'
                    with urlopen(thumbnail,timeout=5) as response:
                        self.assertEqual(response.headers['Content-Type'],'image/jpeg')
                        self.assertEqual(response.headers['Cache-Control'],'no-store')
                        picture=Image.open(io.BytesIO(response.read()))
                        self.assertLessEqual(max(picture.size),512)
                    return thumbnail
                time.sleep(.05)
            self.fail('Draft was not published before usage')

        start_id=started['id']
        previews=[]
        for index in range(total,total+4):
            previews.append(draft_after(index,index-total+1))
            (gate/('release-'+str(index))).touch()
        done=wait(started,'done')
        self.assertNotIn('resolutionPreview',done)
        self.assertIn('image',done)
        self.assertEqual(len(done['usageSteps']),4)
        enabled=inputs()[total:total+4]
        self.assertEqual([(a['main'],a['overview']) for a in enabled],[(a['main'],a['overview']) for a in disabled])
        self.assertEqual([a['refs'] for a in enabled],[2,3,3,3])
        self.assertEqual(done['resolution']['stats'],dict(firstPass=4,tiles=4,retries=0,guidedCalls=3))
        self.assertEqual([b['side'] for b in done['resolution']['blocks'][3]['attempts'][0]['neighborBands']],['左侧','上侧'])
        for address in previews:
            with self.assertRaises(HTTPError) as gone:urlopen(address,timeout=5)
            self.assertEqual(gone.exception.code,404)
        total+=4

        gate.rename(root/'held-gate')
        # The second cell requires two additional calls, then passes and no other
        # cells are restarted. Observe the bound via real CLI invocations.
        (root/'misalign').write_text(f'{total+1},{total+2}')
        done=wait(api('run',dict(req,resolution=dict(tiles=8,neighborGuide=True))),'done')
        blocks=done['resolution']['blocks']
        self.assertEqual([len(b['attempts']) for b in blocks],[1,3,1,1,1,1,1,1])
        self.assertFalse(blocks[0]['attempts'][0].get('neighborBands'))
        self.assertEqual([a['neighborBands'] for a in blocks[1]['attempts']],[blocks[1]['attempts'][0]['neighborBands']]*3)
        self.assertEqual(done['resolution']['stats']['retries'],2)
        self.assertEqual(done['resolution']['stats']['firstPass'],7)
        self.assertEqual(blocks[1]['selectedAttempt'],3)
        self.assertFalse(done['resolution']['degraded'])
        self.assertEqual(len(done['usageSteps']),10)
        total+=10
        self.assertEqual(len((root/'calls').read_text()),total)
        # Three incompatible returns. Use the better first image (not the last
        # reply), keep the first cell, and still finish the remaining cells.
        (root/'weak').write_text(str(total+1))
        (root/'misalign').write_text(f'{total+2},{total+3}')
        degraded=wait(api('run',dict(req,resolution=dict(tiles=4,neighborGuide=True))),'done')
        self.assertNotIn('warning',degraded)
        # Same-shaped but photometrically poor pieces still exercise bounded retry selection.
        # Native V7 did the final registration, not the old degraded/grid renderer.
        self.assertEqual(degraded['resolution']['assemblyMethod'],'v7')
        self.assertFalse(any(i['kind']=='grid' for i in degraded['resolution']['issues']))
        self.assertEqual(degraded['resolution']['blocks'][1]['placement'],'grid')
        self.assertEqual(degraded['resolution']['blocks'][1]['selectedAttempt'],1)
        self.assertEqual(len(degraded['resolution']['blocks'][-1]['attempts']),1)
        self.assertEqual([a['fromIndex'] for a in degraded['resolution']['blocks'][3]['attempts'][0]['neighborBands']],[2])
        self.assertTrue(all(b['accepted'] for b in degraded['resolution']['blocks']))
        self.assertIn('image',degraded)
        self.assertEqual(len(degraded['usageSteps']),6)
        total+=6
        self.assertEqual(len((root/'calls').read_text()),total)

        # When the base request fails, do not retry a transport failure or
        # produce a complete-looking composition without real pixels.
        (root/'missing').write_text(str(total))
        failed=wait(api('run',dict(req,resolution=dict(tiles=8))),'error')
        self.assertNotIn('image',failed)
        self.assertNotIn('resolutionPreview',failed)
        self.assertIn('1 行 1 列',failed['msg'])
        self.assertIn('未提交剩余分块',failed['msg'])
        self.assertEqual(len(list((root/'data').glob('*.png'))),6)
        self.assertFalse(list((root/'data').glob('*.jpg')))
        total+=1
        self.assertEqual(len((root/'calls').read_text()),total)

        (root/'held-gate').rename(gate)
        started=api('run',dict(req,resolution=dict(tiles=2)))
        start_id=started['id']
        watched='jobs/'+start_id
        canceled_preview=draft_after(total,1)
        api('cancel',dict(id=start_id))
        canceled=wait(started,'cancel')
        self.assertNotIn('image',canceled)
        self.assertNotIn('resolutionPreview',canceled)
        with self.assertRaises(HTTPError) as gone:urlopen(canceled_preview,timeout=5)
        self.assertEqual(gone.exception.code,404)

        # Larger tiers exercise all actual queue steps and the two-digit thumbnail route.
        (root/'same-framing').touch()
        total+=1
        portrait=scene().resize((720,960))
        for count,expected_grid in ((16,[4,4]),(24,[4,6]),(32,[4,8])):
            with self.subTest(count=count):
                target=total+count-1
                (root/'hold-only').write_text(str(target))
                started=api('run',dict(req,refs=[data_url(portrait)],resolution=dict(tiles=count)))
                start_id=started['id']
                watched='jobs/'+start_id
                # Existing fixture files can add timing variation; no partial final during the held last tile.
                deadline=time.monotonic()+40
                while not (gate/('ready-'+str(target))).exists() and time.monotonic()<deadline:
                    time.sleep(.06)
                thumbnail=draft_after(target,count)
                for invalid_index in (32,99):
                    with self.assertRaises(HTTPError) as wrong_slot:
                        urlopen(url+'/resolution-preview/'+start_id+'/'+str(invalid_index)+'.jpg',timeout=5)
                    self.assertEqual(wrong_slot.exception.code,404)
                (gate/('release-'+str(target))).touch()
                final=wait(started,'done')
                result=final['resolution']
                self.assertEqual(result['grid'],expected_grid)
                self.assertEqual(len(final['usageSteps']),count)
                self.assertEqual(len(result['blocks']),count)
                self.assertTrue(all(len(b['attempts'])==1 and b['accepted'] for b in result['blocks']))
                self.assertEqual(result['stats']['retries'],0)
                w,h=result['outputSize']
                self.assertLessEqual(w*h,resolution.MAX_PIXELS)
                self.assertTrue(result['seamBands'])
                self.assertTrue(all(0<=x<X<=w and 0<=y<Y<=h for _,x,y,X,Y in result['seamBands']))
                saved=json.loads((root/'data'/(start_id+'.json')).read_text())
                self.assertEqual(saved['resolution']['seamBands'],result['seamBands'])
                with self.assertRaises(HTTPError) as gone:urlopen(thumbnail,timeout=5)
                self.assertEqual(gone.exception.code,404)
                total+=count
                self.assertEqual(len((root/'calls').read_text()),total)

        # Unexpected model geometry cannot be known before the first response.
        # The exact rejected blob must be saved; remaining/refused blocks must
        # not be dispatched, no legacy final, and accepted originals remain intact.
        (root/'wrong-ratio').write_text(str(total+1))
        failed=wait(api('run',dict(req,resolution=dict(tiles=4))),'error')
        self.assertNotIn('image',failed);self.assertIn('不使用兼容拼合',failed['msg'])
        self.assertEqual(len((root/'calls').read_text()),total+2)
        self.assertEqual(failed['resolution']['rawArchive']['saved'],1)
        rawdir=root/'data'/failed['resolution']['rawArchive']['relativeDir']
        reject=list(rawdir.glob('V7拒收-*.json'));self.assertEqual(len(reject),1)
        meta=json.loads(reject[0].read_text());self.assertFalse(meta['accepted'])
        import hashlib
        self.assertEqual(meta['sha256'],hashlib.sha256((rawdir/meta['file']).read_bytes()).hexdigest())
        receipts=[json.loads(x) for x in (root/'fixture-returns.jsonl').read_text().splitlines()]
        self.assertEqual(meta['sha256'],next(q['sha256'] for q in receipts if q['call']==total+1))
        self.assertFalse((rawdir/'V7合成报告.json').exists())


if __name__=='__main__':
    unittest.main()
