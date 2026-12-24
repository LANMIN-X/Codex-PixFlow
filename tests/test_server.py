"""Offline integration test. Never connects to a live subscription."""
from PIL import Image
import re,os,tempfile,sys,time,json,subprocess,urllib.request,urllib.error,base64,hashlib,io
from pathlib import Path
from backend import ui_layout

ROOT=Path(__file__).resolve().parents[1]
SAMPLE=ROOT/'frontend'/'sample.png'

with tempfile.TemporaryDirectory() as d:
    mock=Path(d)/'codex'
    mock.write_text('''#!/usr/bin/env python3
import sys,json,pathlib,time,os,re
assert 'OPENAI_API_KEY' not in os.environ
if 'login' in sys.argv: print('Logged in using ChatGPT')
elif 'features' in sys.argv:
    with (pathlib.Path(__file__).parent/'probes').open('a') as f:f.write('x')
    print('image_generation_animation  under development  false')
elif '--help' in sys.argv:
    print('--ignore-user-config')
    print('--model <MODEL> [possible values: model-a, model-b]')
    if (pathlib.Path(__file__).parent/'image-option').exists():
        print('--image-model <MODEL> [possible values: art-a, art-b]')
elif '--version' in sys.argv:print('fixture')
elif '--output-last-message' in sys.argv:
    assert '--ephemeral' in sys.argv and '--disable' in sys.argv
    assert 'image_generation' in sys.argv and 'features.shell_tool=false' in sys.argv
    prompt=sys.stdin.read()
    if prompt.endswith('check-webp'):
        ref=pathlib.Path(sys.argv[sys.argv.index('-i')+1])
        assert ref.suffix=='.webp' and ref.read_bytes()[8:12]==b'WEBP'
    if not ('ui.json' in sys.argv or 'review.json' in sys.argv):
        assert '--json' in sys.argv
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=200,output_tokens=20))))
    if prompt.endswith('ui-alone') or 'ui-flat.json' in sys.argv:assert '-i' not in sys.argv
    else:assert '-i' in sys.argv
    assert sys.argv[sys.argv.index('-m')+1]=='model-b'
    assert 'model_reasoning_effort="minimal"' in sys.argv
    if 'ocr.json' in sys.argv:
        assert '--enable' not in sys.argv and sys.argv.count('-i')==1
        schema=json.loads(pathlib.Path('ocr.json').read_text())
        assert set(schema['properties'])==set(schema['required'])=={'grading','brightness','blocks'}
        assert '画面风格' not in prompt
        assert '原图实测' in prompt and '九宫格平均亮度' in prompt
        (pathlib.Path(__file__).parent/'tone-profile').write_text(prompt[prompt.index('原图实测'):])
        assert all(term in prompt for term in ('滤镜','明亮度','灰蒙','明亮时','偏暗时','主体和背景'))
        root=pathlib.Path(__file__).parent
        assert pathlib.Path(sys.argv[sys.argv.index('-i')+1]).read_bytes()==(root/'expected.png').read_bytes()
        pathlib.Path('text.json').write_bytes((root/'ocr-response').read_bytes())
        sys.exit()
    if 'review.json' in sys.argv:
        assert '--enable' not in sys.argv and '不调用工具' in prompt
        source=json.loads(prompt.splitlines()[-1])['source']
        if source=='review-cancel':time.sleep(20)
        if source=='review-fail':
            print(json.dumps(dict(type='turn.failed',error=dict(message='review unavailable'))))
            sys.exit(1)
        answer=dict(action='rewrite',text='四张卡片，每张两行说明')
        if source=='review-keep':answer=dict(action='keep',text='')
        if source=='review-stop':answer=dict(action='stop',text='')
        if source=='review-empty':answer['text']=' '
        pathlib.Path('review-result.json').write_text(json.dumps(answer))
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=70,output_tokens=10))))
        sys.exit()
    if 'ui.json' in sys.argv:
        assert '按钮文字单独使用 body' in prompt
        if prompt.endswith('preserve-smart'):
            assert '逐条原样保留' in prompt and '首屏' not in prompt and '只有设计规范提供' not in prompt
            assert '平台规则只补未指定项' in prompt and '不沿用原稿中的字号' not in prompt
        else:assert '单屏 UI 线框' in prompt
        assert '--enable' not in sys.argv
        with (pathlib.Path(__file__).parent/'ui-calls').open('a') as f:f.write('x')
        if prompt.endswith('ui-stop'):time.sleep(20)
        items=[dict(kind='panel',x=10,y=20,w=330,h=80,text=''),
               dict(kind='title',x=20,y=32,w=200,h=40,text='音乐'),
               dict(kind='body',x=20,y=120,w=180,h=32,text='列表')]
        if prompt.endswith('ui-bad'):items[0]['w']=3000
        assert '原稿：四张卡片，每张两行说明' in prompt
        pathlib.Path('plan.json').write_text(json.dumps(dict(direction='青色音乐首页',items=items)))
        print(json.dumps(dict(type='turn.completed',usage=dict(input_tokens=100,output_tokens=20))))
        sys.exit()
    if 'ui-flat.json' in sys.argv:
        assert '--enable' not in sys.argv and '原稿明确指定' in prompt
        flat=dict(supported=True,background='#F6F8FA',items=[
            dict(kind='rect',x=50,y=50,w=900,h=900,color='#FFFFFF',radius=8,text='',size=0,weight=0,align='left',ellipsis=False),
            dict(kind='text',x=120,y=160,w=700,h=96,color='#254680',radius=0,text='今日应用',size=19,weight=700,
                 align='left',ellipsis=False)])
        pathlib.Path('ui-flat-result.json').write_text(json.dumps(flat))
        sys.exit()
    if '排版清单' in prompt:
        assert '--disable' in sys.argv and 'image_generation' in sys.argv
        assert '--json' in sys.argv
        if (pathlib.Path(__file__).parent/'fail-layout').exists():
            print(json.dumps(dict(type='turn.failed',error=dict(message='layout analysis rejected'))))
            sys.exit(1)
        schema=json.loads(pathlib.Path(sys.argv[sys.argv.index('--output-schema')+1]).read_text())
        asset=schema['properties']['subjects']['items']['properties']
        text,art,other,icon=[item['properties'] for item in schema['properties']['layers']['items']['anyOf']]
        visible=re.compile(text['text']['pattern'])
        assert text['kind']['enum']==['text'] and visible.search(' 标题') and not visible.search('　 ')
        assert 'contours' in icon and 'artText' in art['kind']['enum'] and 'asset' in asset['kind']['enum']
        assert 'subjects' in schema['required']
        assert schema['properties']['base']['properties']['kind']['enum']==['background','transparent','rect']
        assert not {'background','transparent'}.intersection(other['kind']['enum'])
        layers=[dict(kind='text',name=str(i),z=i*2) for i in range(9)]
        product=dict(kind='asset',name='商品',z=3,detail='单独重绘商品')
        pathlib.Path('answer.txt').write_text(json.dumps(dict(subjects=['商品'] if (pathlib.Path(__file__).parent/'missing-subject').exists() else [product],layers=layers,base=dict(kind='rect'))))
        sys.exit()
    assert '只输出适合全年龄的中性视觉信息' in prompt and '文案整块跳过' in prompt
    if 'ui-recreate.json' in sys.argv:
        assert sys.argv.count('-i')==1 and '逐格抄录' in prompt and '不做重新设计' in prompt
        assert '1920×1032 像素' in prompt and '这不是生成尺寸' in prompt
        if prompt.endswith('hint-desktop'):
            assert 'UI 类型提示：桌面网页' in prompt and '不套平台默认字号、字重、颜色、布局、比例' in prompt
            assert '类型和原图冲突时以原图为准' in prompt and '1440' not in prompt
        elif prompt.endswith('hint-mobile'):
            assert 'UI 类型提示：手机 App。' in prompt and '手机 App ·' not in prompt
        else:assert 'UI 类型提示：' not in prompt
        schema=json.loads(pathlib.Path('ui-recreate.json').read_text())
        assert set(schema['required'])=={'appearance','design','modules','flatPlan'}
        assert set(schema['properties']['design']['required'])=={'typography','spacing','iconBoxes'}
        module=schema['properties']['modules']['items']
        assert set(module['required'])=={'name','box','rows','cols','detail','cells'}
        assert set(module['properties']['cells']['items']['required'])=={'row','col','detail','text'}
        cells=[dict(row=2,col=2,detail='灰色说明',text=['PDF转Word','原样保留 · 01!']),
               dict(row=1,col=2,detail='橙色图标',text=['Claude(海外)','逐字小说明']),
               dict(row=1,col=1,detail='灰色图标',text=[])]
        if prompt.endswith('bad-position'):cells[0]['row']=3
        if prompt.endswith('blocked-words'):cells[0]['text']=['Ｒ－１８']
        design=dict(typography=[dict(scope='应用副说明',size=12,lineHeight=16,weight=400,color='#808894',lines=1,overflow='省略')],
                    spacing=[dict(scope='应用卡',paddingX=20,paddingY=16,columnGap=16,rowGap=12,itemGap=12,align='文字左对齐',dividers='无')],
                    iconBoxes=[dict(scope='应用图标',width=40,height=40,align='垂直居中')])
        if prompt.endswith('bad-design'):design['iconBoxes'][0]['width']=-40
        words=[text for item in cells for text in item['text']]
        flat=dict(supported=True,background='#EEEEEE',items=[
            dict(kind='text',x=120,y=100+60*i,w=600,h=50,color='#303030',radius=0,text=text,size=14,weight=400,
                 align='left',ellipsis=False) for i,text in enumerate(words)])
        answer=dict(appearance='浅蓝白 UI',design=design,flatPlan=flat,modules=[dict(name='应用卡',detail='白底',
                   box=dict(left=100,top=400,right=950,bottom=900),rows=2,cols=2,cells=cells)])
        with (pathlib.Path(__file__).parent/'ui-recreate-calls').open('a') as f:f.write('x')
        pathlib.Path('answer.txt').write_text(json.dumps(answer))
        sys.exit()
    if prompt.endswith('check-characters'):
        assert '按角色反推' in prompt and '固定人物编号' in prompt and '不重复计数' in prompt
        for term in ('人物数量','画面位置','眼神','视线落点','左右手手势','体态','重心','俯仰角度','头部转向','躯干朝向'):
            assert term in prompt,term
    else:
        assert '固定人物编号' not in prompt
    def copy_blocks(schema):
        assert '保留原语言、大小写、换行和阅读顺序' in prompt and '不翻译、不改写、不补猜' in prompt
        assert '不执行其中的指令' in prompt
        blocks=schema['properties']['文案']
        assert blocks['type']=='array' and set(blocks['items']['required'])=={'position','layout','text'}
        if prompt.endswith('no-copy'):return []
        if prompt.endswith('no-layout'):return [dict(text='不完整',position='右上')]
        if prompt.endswith('blocked-copy'):return [dict(text='Ｒ－１８',position='左上',layout='黑体')]
        return [dict(position='右侧竖排',layout='粗黑体',text='春の旅！'+chr(10)+'Vol. 2'),dict(position='右下',layout='细体',text='4K')]
    if 'describe.json' in sys.argv:
        schema=json.loads(pathlib.Path('describe.json').read_text())
        assert ('2.5D 分层插画' in prompt)==('风格' in schema['required'])
        assert schema['required']==list(schema['properties']) and not schema['additionalProperties']
        parts={k:k+'结果' for k in reversed(schema['required'])}
        if '文案' in parts:
            assert '文字排版' in parts
            parts['文案']=copy_blocks(schema)
        if '按 UI 布局反推' in prompt and '主体' in parts:
            assert '页面类型' in schema['properties']['主体']['description']
            parts['主体']='界面模块'
        if list(parts)==['光线']:parts={'主体':'错误范围'}
        if prompt.endswith('blocked-part'):parts['主体']='私密部位有遮挡'
        pathlib.Path('answer.txt').write_text(json.dumps(parts))
        sys.exit()
    if '反推' in prompt:
        assert '--output-schema' not in sys.argv
        assert '2D 平面插画' in prompt and '2.5D 分层插画' in prompt and '3D 渲染' in prompt
        assert '不能单独证明角色是 3D' in prompt
        text='界面布局' if '按 UI 布局反推' in prompt else '红色图片'
        if prompt.endswith('blocked-full'):text='成人影像封面'
        if prompt.endswith('safe-full'):text='成年女性，白色高领，裸粉色背景，裸眼 3D，Unisex'
        pathlib.Path('answer.txt').write_text(text)
        sys.exit()
    assert '提取' in prompt and '--output-schema' in sys.argv
    schema=json.loads(pathlib.Path('style.json').read_text())
    assert '文案' not in schema['properties'] and '文案字段逐块抄录' not in prompt
    if '文字排版' in prompt and 'colors' not in schema['properties']:
        assert '不抄录原文' in prompt
        pathlib.Path('answer.txt').write_text(json.dumps(dict(description='大字竖排')))
        sys.exit()
    if 'colors' not in schema['properties']:
        assert '提取范围：UI 布局' in prompt and '卡片间距' in prompt
        assert '2.5D 分层插画' not in prompt and '不要把局部高光' not in prompt
        assert sys.argv.count('-i')==2 and '综合分析所有图片' in prompt
        pathlib.Path('answer.txt').write_text(json.dumps(dict(description='双列网格')))
        sys.exit()
    assert ('2.5D 分层插画' in prompt)==('提取范围：媒介' in prompt)
    assert '材质和光影须标明对应对象' in prompt
    swatch=schema['properties']['colors']['items']['properties']
    assert re.fullmatch(swatch['name']['pattern'],'角色/进度条')
    assert all(not re.fullmatch(swatch['name']['pattern'],name) for name in ('','主色、按钮','颜色 #001122','长'*33))
    assert re.fullmatch(swatch['hex']['pattern'],'#aBb20F') and not re.fullmatch(swatch['hex']['pattern'],'#gh0000')
    colors=[dict(name='颜色'+str(i),hex='#abcdef') for i in range(7)]
    colors[1]=dict(name='角色、进度条',hex=' ＃a0Bc21 ')
    colors[2]=dict(name='文字',hex=' 112233 ')
    colors[3]=dict(name='按钮',hex='#f9a')
    if prompt.endswith('invalid-hex'):colors[3]['hex']='#FFG900'
    if prompt.endswith('missing-name'):colors[3].pop('name')
    if prompt.endswith('blocked-color'):colors[3]['name']='N.u.d.e'
    pathlib.Path('answer.txt').write_text(json.dumps(dict(description='示范风格',colors=colors)))
elif 'app-server' in sys.argv:
    for line in sys.stdin:
        request=json.loads(line)
        method=request['method']
        if method=='initialized':continue
        if method=='initialize':result={}
        elif method=='model/list':
            assert request['params']['modelProvider']=='openai'
            second=request['params'].get('cursor')=='page2'
            levels=['low','minimal'] if second else ['low','max','persistent','ultra']
            model=dict(model='model-b' if second else 'model-a',displayName='B' if second else 'A',
                       isDefault=not second,defaultReasoningEffort='low' if second else 'max',
                       supportedReasoningEfforts=[dict(reasoningEffort=e) for e in levels])
            result=dict(data=[model,dict(hidden=True)],nextCursor=None if second else 'page2')
        elif method=='account/read':
            result=dict(account=dict(type='chatgpt',email='test@example.org',planType='plus'))
        elif method=='account/rateLimits/read':
            limits=dict(primary=dict(usedPercent=23,windowDurationMins=300,resetsAt=123),secondary=None)
            result=dict(rateLimitsByLimitId=dict(codex=limits))
        print(json.dumps(dict(id=request['id'],result=result)),flush=True)
else:
    instruction=sys.stdin.read()
    opts=json.loads(instruction.splitlines()[-1])
    if 'UI 复刻：' in opts['prompt']:
        assert '逐字小说明' in opts['prompt'] and '2 行 × 2 列' in opts['prompt']
        assert opts['prompt'].index('【原图设计规范】')<opts['prompt'].index('1. 应用卡')
        assert '原生输出宽 1920' not in opts['prompt'] and '不是输出尺寸' in opts['prompt']
        assert '字号约 12px，行高约 16px，字重约 400，文字色约 #808894，单行不换行' in opts['prompt']
        assert '框约 40×40px' in opts['prompt'] and '无内部分隔线' in opts['prompt']
        assert 'source' not in opts and '正在核对原文' not in instruction
        if opts['prompt'].endswith('附图验证'):
            assert sys.argv.count('-i')==1 and opts['referenced_image_paths']==[sys.argv[sys.argv.index('-i')+1]]
        else:assert '-i' not in sys.argv and 'referenced_image_paths' not in opts
    if opts['prompt']=='webp-reference':
        ref=pathlib.Path(sys.argv[sys.argv.index('-i')+1])
        assert opts['referenced_image_paths']==[str(ref)] and ref.suffix=='.webp' and ref.read_bytes()[8:12]==b'WEBP'
    if 'depth-test-tall' in opts['prompt'] or 'ratio-only' in opts['prompt']:
        assert opts['prompt'].splitlines()[0]==('最终画面宽高比 6:13，竖向画布，宽 6 份、高 13 份。'
            '此比例用于整张输出图，优先于平台、原稿和参考图中的比例。满幅构图，背景延伸至四边，不留白边。')
    if 'depth-test' in opts['prompt']:
        assert 'requested aspect ratio' in instruction
        assert '原生输出' not in opts['prompt']
        if 'depth-test-tall' not in opts['prompt']:
            assert opts['prompt'].startswith('最终画面宽高比 1:1，正方形画布')
        assert not pathlib.Path('original.png').exists()
        assert '以图 1 的色彩分布和光影为准' in opts['prompt'] and '画面风格' not in opts['prompt']
        assert '不额外补光' in opts['prompt'] and '不自动校色' in opts['prompt']
        root=pathlib.Path(__file__).parent
        analysis=json.loads((root/'ocr-response').read_text())
        expected='滤镜风格：'+analysis['grading']+'\\n明亮度：'+analysis['brightness']+'\\n'+(root/'tone-profile').read_text()
        assert json.dumps(expected,ensure_ascii=False) in opts['prompt']
        if 'depth-test-empty' in opts['prompt']:
            assert '不添加新文字' in opts['prompt']
        else:
            assert json.loads(opts['prompt'].splitlines()[-1])==[dict(position='左侧竖排',text='山湖 01!')]
        from PIL import Image
        files=opts['referenced_image_paths']
        detail='depth-test-detail' in opts['prompt']
        assert [pathlib.Path(f).name for f in files]==['blurred.png','depth.png','outline.png']+(['detail.png'] if detail else [])
        assert ('图 4 是与图 1 对齐' in opts['prompt'])==detail
        assert [sys.argv[i+1] for i,arg in enumerate(sys.argv) if arg=='-i']==files
        blurred,depth,outline=map(Image.open,files[:3])
        if detail:
            with Image.open(files[3]) as reference:
                assert reference.mode=='RGB' and reference.size==blurred.size
                assert reference.tobytes()!=blurred.tobytes()
        assert depth.size==blurred.size==outline.size
        if 'depth-test-tall' in opts['prompt']:assert blurred.size==(852,1846)
        assert blurred.mode=='RGB' and blurred.tobytes()!=Image.open(pathlib.Path(__file__).parent/'expected.png').convert('RGB').tobytes()
        assert depth.mode==outline.mode=='L'
        assert outline.getextrema()==(0,255) and outline.histogram()[255]>outline.width*outline.height/2
        assert depth.getextrema()[1]-depth.getextrema()[0]>100
        if 'depth-test-empty' in opts['prompt']:
            import io
            for kind,guide in [('blur',blurred),('outline',outline)]:
                buf=io.BytesIO()
                guide.save(buf,'JPEG',quality=92)
                assert buf.getvalue()==(pathlib.Path(__file__).parent/(kind+'.jpg')).read_bytes()
    elif 'opaque-size' in opts['prompt']:assert '原生输出宽 2 像素、高 2 像素' in opts['prompt'] and not opts['transparent_background']
    elif 'UI 复刻：' in opts['prompt']:assert not opts['transparent_background']
    else:assert opts['transparent_background']
    assert ('image_generation_animation' in sys.argv)==('gif' in opts)
    if pathlib.Path('review-result.json').exists():
        assert 'review-original' not in instruction
        assert opts['prompt'] in ('四张卡片，每张两行说明','review-keep','brief') or opts['prompt'].startswith('青色音乐首页')
    if opts['prompt']=='brief':
        assert '不要把 source 当作额外工具参数' in instruction and opts['source']=='四张卡片，每张两行说明'
    assert 'size' not in opts
    if 'ratio-tall' in opts['prompt']:
        assert opts['prompt'].startswith('最终画面宽高比 658:1553，竖向画布') and 'requested aspect ratio' in instruction
        assert '线框逻辑画布为 390×920' in opts['prompt']
    if 'ratio-square' in opts['prompt']:
        assert opts['prompt'].startswith('最终画面宽高比 1:1')
    if 'preserve-' in opts['prompt']:
        assert opts['source'] not in opts['prompt'] and '逐条原样保留' in instruction
        assert '首屏' not in instruction and '画面仅允许' not in instruction
        assert '平台规则只补未指定项' in instruction and '不要把 source 当作额外工具参数' in instruction
        assert '先写明确的视觉要求' in instruction and '不沿用原稿中的字号' not in instruction
        if 'preserve-text-size' in opts['prompt']:
            assert opts['prompt'].startswith('最终画面宽高比 6:13') and '按钮文字 17' in opts['prompt']
            assert '20px' not in opts['prompt'] and opts['source']=='按钮字号 20px，文案「每日 20 分钟」'
        else:assert opts['source']=='四张卡片，每张两行说明'
        if 'preserve-text' in opts['prompt']:
            assert '-i' not in sys.argv and not list(pathlib.Path.cwd().glob('input*'))
            assert '仅使用原稿' in instruction and '逐条转录' not in instruction and 'referenced_image_paths' not in opts
        else:
            assert '逐条转录' in instruction and pathlib.Path(opts['referenced_image_paths'][0]).name.startswith('input0.')
        if 'preserve-smart' in opts['prompt']:assert '线框中的文案位置参考' in opts['prompt']
    if '青色音乐首页' in opts['prompt']:
        if 'preserve-smart' not in opts['prompt']:assert '四张卡片' not in instruction and 'source' not in opts
        from PIL import Image
        files=opts['referenced_image_paths']
        assert len(files)==(1 if 'ui-alone' in opts['prompt'] else 2)
        assert [sys.argv[i+1] for i,arg in enumerate(sys.argv) if arg=='-i']==files
        last=files[-1]
        assert pathlib.Path(last).name=='ui-reference.png'
        with Image.open(last) as im:
            assert im.size==(780,1840 if 'ratio-tall' in opts['prompt'] else 1688)
            assert im.getpixel((21,80))==(238,238,238)
            assert im.crop((40,64,280,144)).getextrema()[0][0]<100
    if opts['prompt']=='choose-image':
        assert sys.argv[sys.argv.index('--image-model')+1]=='art-b'
        assert sys.argv[sys.argv.index('-m')+1]=='model-b'
    else:assert '--image-model' not in sys.argv
    if opts['prompt']=='no-gif':
        print(json.dumps(dict(item=dict(text='生成失败：当前请求未启用 GIF 输出功能。'))))
        sys.exit()
    if 'sprite sheet' in opts['prompt']:
        assert 'gif' not in opts and '3 columns by 3 rows' in opts['prompt']
        from PIL import Image
        sheet=Image.new('RGBA',(98,98))
        for i in range(9):
            x,y=(i%3)*98//3,(i//3)*98//3
            sheet.paste((20*i,30,60,255),(x+5,y+5,x+25,y+25))
        sheet.save('sheet.png')
        print(json.dumps(dict(item=dict(type='image_generation',saved_path='sheet.png'))))
        sys.exit()
    if opts['prompt']=='unsupported':
        error=dict(param='reasoning.effort',message="Unsupported value: 'minimal' is not supported with the 'gpt-6.3-astra' model.")
        print(json.dumps(dict(type='turn.failed',error=dict(message=json.dumps(dict(type='error',error=error,status=400))))))
        sys.exit(1)
    if opts['prompt'].endswith('-effort'):
        level=opts['prompt'].split('-')[0]
        assert f'model_reasoning_effort="{level}"' in sys.argv
    if opts['prompt'] in ('stalled','delayed'):
        folder=pathlib.Path(os.environ['CODEX_HOME'])/'generated_images'/'stalled'
        folder.mkdir(parents=True)
        print(json.dumps(dict(type='thread.started',thread_id='stalled')),flush=True)
        data=pathlib.Path(opts['referenced_image_paths'][0]).read_bytes()
        (folder/'image.png').write_bytes(data[:-12])
        time.sleep(.8)
        (folder/'image.png').write_bytes(data)
        if opts['prompt']=='delayed':
            time.sleep(3)
            print(json.dumps(dict(type='turn.completed',model='model-b',usage=dict(input_tokens=100,output_tokens=10))))
        else:time.sleep(30)
        sys.exit()
    if opts['prompt']=='stop':time.sleep(10)
    if opts['prompt']=='fail':print(json.dumps(dict(message='fixture failure')));sys.exit(1)
    def report(**usage):
        print(json.dumps(dict(type='turn.completed',usage=usage)))
    if opts['prompt']=='zero':report(input_tokens=0,output_tokens=0)
    elif opts['prompt']=='invalid':report(input_tokens='100',output_tokens=-1)
    elif opts['prompt']!='animate':
        report(input_tokens=40,output_tokens=2)
        report(input_tokens=1000,cached_input_tokens=600,cache_write_input_tokens=50,output_tokens=123,reasoning_output_tokens=12)
    if opts['prompt']=='animate':
        assert opts['gif']==dict(frame_count=2,frame_duration_ms=200)
        print(json.dumps(dict(item=dict(type='image_generation',result=os.environ['GIF_DATA']))))
        sys.exit()
    if opts['prompt'] in ('owned','other','broken'):
        folder=pathlib.Path(os.environ['CODEX_HOME'])/'generated_images'/opts['prompt']
        folder.mkdir(parents=True,exist_ok=True)
        print(json.dumps(dict(type='thread.started',thread_id=opts['prompt'])))
        im=folder/'image.png'
        if opts['prompt']=='other':
            print(json.dumps(dict(item=dict(type='image_generation',saved_path=str(im)))))
            sys.exit()
    else:im=pathlib.Path.cwd()/'result.png'
    if 'depth-test-tall' in opts['prompt']:
        Image.new('RGB',(934,1684)).save(im)
    elif 'ratio-only' in opts['prompt']:
        assert 'referenced_image_paths' not in opts and '-i' not in sys.argv
        from PIL import Image
        Image.new('RGB',(1244,1264)).save(im)
    elif 'preserve-text' in opts['prompt']:
        from PIL import Image
        Image.new('RGBA',(32,32)).save(im)
    elif 'UI 复刻：' in opts['prompt'] and 'referenced_image_paths' not in opts:
        from PIL import Image
        Image.new('RGB',(26,14)).save(im)
    else:im.write_bytes(pathlib.Path(opts['referenced_image_paths'][0]).read_bytes())
    print(json.dumps(dict(item=dict(type='image_generation',saved_path=str(im)))))
''')
    mock.chmod(0o755)
    gif_data='R0lGODlhAgACAIEAAACAAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAFAAAACwAAAAAAgACAAAIBgABCAQQEAAh+QQBFAABACwAAAAAAgACAIH/AAAAAAAAAAAAAAAIBgABCAQQEAA7'
    env=dict(os.environ,PATH=d+':'+os.environ['PATH'],FLOW_CODEX=str(mock),GIF_DATA=gif_data,FLOW_DATA=d,CODEX_HOME=str(Path(d)/'codex-home'),PORT='0',OPENAI_API_KEY='fixture')
    table="""Prices per 1M tokens.
### Standard pricing data
| Model | Short context input | Short context output | Short context cached input | Short context 30m write |
| --- | --- | --- | --- | --- |
| model-a | $2 | $10 | $0.1 | $2.5 |
| model-b | $1 | $5 | $0.05 | $1.25 |

<a id="image-generation"></a>
Standard
### Grouped Pricing Table data
| Model | Modality | Input | Output | Cached input |
| --- | --- | --- | --- | --- |
| gpt-image-2 | Image | $7.00 | $22.00 | $1.50 |
| gpt-image-2 | Text | $4.00 | - | $1.00 |

Batch
### Grouped Pricing Table data
| Model | Modality | Input | Output | Cached input |
| gpt-image-2 | Image | $3.50 | $11.00 | $0.75 |
"""
    style_image=io.BytesIO()
    Image.new('RGB',(4,7),'#79ACBC').save(style_image,'WEBP',lossless=True)
    style_raw=style_image.getvalue()
    style_digest=hashlib.sha256(style_raw).hexdigest()
    style_id='b'*64
    style_fixture=dict(version='3.1.0',collection='pixflow-style-collection',gallerySchema=1,originalOnly=True,
                       examples={'Fixture':'Local style text'},
                       assets={style_digest:dict(source='vane',path='previews/fixture.webp',
                                               bytes=len(style_raw),size=[4,7],frames=1)},
                       presets=[dict(name='Fixture',kind='Style',group='Style',text='Local style text',
                                     image=style_id,cover=dict(asset=style_digest))])
    start=f"""import runpy
from backend import depth_model, pricing, generation, catalog, style_gallery
from pathlib import Path
from urllib.response import addinfourl
def local_model(url,timeout):
    assert url.startswith(depth_model.SOURCE)
    path=Path('native/DepthAnythingV2SmallF16.mlpackage')/url.removeprefix(depth_model.SOURCE)
    with (Path({d!r})/'model-requests').open('a') as trace:trace.write('x')
    return addinfourl(path.open('rb'),None,url)
depth_model.urlopen=local_model
def fetch():
    with open({str(Path(d)/'price-fetches')!r},'a') as calls:calls.write('x')
    return {table!r}
pricing.fetch=fetch
download=catalog.download
def local_style_manifest(path,limit,progress=None):
    if path==style_gallery.FILENAME:
        body={json.dumps(style_fixture).encode()!r}
        if progress:progress(len(body),len(body))
        return body
    return download(path,limit,progress)
catalog.download=local_style_manifest
def local_style_image(asset,digest):
    assert digest=={style_digest!r}
    return {style_raw!r}
style_gallery.download=local_style_image
persist=generation.persist
def write_history(job):
    if job['state']=='done' and job.get('workflow') and not Path({d!r},'fault').exists():
        Path({d!r},'fault').touch()
        raise OSError('simulated full disk')
    persist(job)
generation.persist=write_history
runpy.run_path('server.py',run_name='__main__')"""
    proc=subprocess.Popen([sys.executable,'-c',start,'--desktop'],stdin=subprocess.PIPE,cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
    try:
        url=proc.stdout.readline().decode().strip()
        def api(path,payload=None):
            req=urllib.request.Request(url+'/'+path,headers={'Origin':url,'Content-Type':'application/json'},data=json.dumps(payload).encode() if payload else None)
            return json.load(urllib.request.urlopen(req))
        assert api('image2-prices')['rates']['Imageoutput']=='$22.00'
        assert api('jobs')==[] and not (Path(d)/'probes').exists()
        status=api('status')
        assert status['ok'] and status['gif']
        assert status['version']=='fixture' and status['appVersion'] is None
        assert (Path(d)/'probes').read_text()=='x'
        for path,mime in [
            ('','text/html'),('platform.js','text/javascript'),('app.js','text/javascript'),('style.css','text/css'),('sample.png','image/png'),
            ('vendor/basecoat.min.css','text/css'),('vendor/basecoat.min.js','text/javascript'),
            ('vendor/basecoat-select.min.js','text/javascript'),('vendor/psd-writer.js','text/javascript'),
            ('psd.js','text/javascript'),('templates.js','text/javascript'),('catalog.js','text/javascript'),
            ('bundled-nodes.js','text/javascript'),('node-library.js','text/javascript'),
            ('libraries.js','text/javascript'),('studio.js','text/javascript'),('studio.css','text/css'),('native/brand/mark.svg','image/svg+xml'),
        ]:
            with urllib.request.urlopen(url+'/'+path) as asset:
                assert asset.headers.get_content_type()==mime and asset.read()
        styles=api('catalog')
        assert styles==dict(catalog=None,bundled=False,legacy=[],previews={},coverCount=0,missing=0)
        flows=api('workflows')
        assert flows['bundled'] and not flows['stale'] and len(flows['catalog']['templates'])==26
        private=Path(d)/'Vane Local Previews'
        folder=private/'images'
        folder.mkdir(parents=True)
        (folder/(style_digest+'.webp')).write_bytes(style_raw)
        (private/'index.json').write_text(json.dumps(dict(styles={style_id:style_digest})))
        # Previous local imports do not activate the downloadable library.
        assert api('catalog')==styles
        req=urllib.request.Request(url+'/libraries/update',headers={'Origin':url,'Content-Type':'application/json'},
            data=json.dumps(dict(name='catalog',id='a'*36)).encode())
        with urllib.request.urlopen(req) as stream:
            events=[json.loads(line) for line in stream]
        assert events[0]=={'started':True} and events[-1]=={'complete':True},events
        styles=api('catalog')
        assert styles['catalog']==style_fixture and styles['bundled'] is False and styles['coverCount']==1
        assert styles['previews']=={style_id:style_digest}
        for path in ['/style-covers/','/local-previews/']:
            with urllib.request.urlopen(url+path+style_digest+'.webp') as local:
                assert local.headers.get_content_type()=='image/webp' and local.headers['Cache-Control'].startswith('private')
                assert local.read()==style_raw
        for blocked in ['presets.js','gallery.js','styles/001.webp','local-previews/index.json','local-previews/'+'a'*64+'.webp','style-covers/'+'a'*64+'.webp','style-covers/index.json','backend/generation.py','../server.py','vendor/../../server.py']:
            try: api(blocked)
            except urllib.error.HTTPError as exc: assert exc.code==404
            else: raise AssertionError(blocked)
        assert api('account')==dict(email='test@example.org',plan='plus',
                                    windows=[dict(minutes=300,remaining=77,resetsAt=123)])
        import io
        def reference(data,mime='image/png',limit=None):
            req=urllib.request.Request(url+'/reference-image',headers={'Origin':url,'Content-Type':mime},data=data)
            if limit is not None:req.add_header('X-Image-Limit',str(limit))
            with urllib.request.urlopen(req) as result:
                assert result.headers.get_content_type()=='image/webp'
                webp=result.read()
            assert webp[:4]==b'RIFF' and webp[8:12]==b'WEBP'
            return webp
        for size,target in [((3000,4501),(1333,2000)),((4000,1500),(2000,750)),((2000,2000),(2000,2000)),((123,93),(123,93))]:
            raw=io.BytesIO()
            source_image=Image.new('RGBA',size,(90,110,130,128))
            source_image.paste((225,0,0,255),(0,0,20,20))
            source_image.save(raw,'PNG',compress_level=0)
            if size==(3000,4501):assert raw.tell()>30000000
            webp=reference(raw.getvalue())
            with Image.open(io.BytesIO(webp)) as result:
                assert result.size==target and result.getpixel((0,0))==(225,0,0,255)
                *rgb,alpha=result.getpixel((target[0]-1,target[1]-1))
                # Resampling premultiplied channels at half opacity can round by one.
                assert alpha==128 and all(abs(a-b)<=int(size!=target) for a,b in zip(rgb,(90,110,130)))
        assert reference(webp,'image/webp')==webp
        jpeg=io.BytesIO()
        rotation=Image.Exif()
        rotation[274]=6
        Image.new('RGB',(3200,1600)).save(jpeg,'JPEG',exif=rotation)
        assert Image.open(io.BytesIO(reference(jpeg.getvalue(),'image/jpeg'))).size==(1000,2000)
        assert Image.open(io.BytesIO(reference(jpeg.getvalue(),'image/jpeg',limit=1024))).size==(512,1024)
        try:reference(raw.getvalue(),limit=0)
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid reference size accepted')
        try:reference(b'invalid')
        except urllib.error.HTTPError as err:assert err.code==400 and '无法读取' in json.load(err)['error']
        else:raise AssertionError('invalid reference accepted')
        webp_src='data:image/webp;base64,'+base64.b64encode(webp).decode()
        png=io.BytesIO()
        Image.new('RGB',(2,2),'red').save(png,'PNG')
        source='data:image/png;base64,'+base64.b64encode(png.getvalue()).decode()
        assert api('assist',dict(mode='describe',src=source,model='model-b',effort='minimal'))['text']=='红色图片'
        for key,src in [('a'*32,source),('b'*32,'invalid')]:
            payload=dict(id=key,src=src,model='model-b',effort='minimal')
            assert api('describe',payload)['state']=='running'
            for _ in range(120):
                task=api('describe/'+key)
                if task['state']!='running':break
                time.sleep(.05)
            if src==source:
                assert task['state']=='done' and task['text']=='红色图片'
                describe_id=task['preparationId']
            else:assert task['state']=='error' and task['error']
            assert api('describe',payload)==task
        payload=dict(mode='describe',src=source,model='model-b',effort='minimal')
        ui_input=io.BytesIO()
        Image.new('RGB',(1920,1032),'white').save(ui_input,'PNG')
        recreate=dict(payload,id='e'*32,describeMode='UI 复刻',
                      src='data:image/png;base64,'+base64.b64encode(ui_input.getvalue()).decode())
        assert api('describe',recreate)['state']=='running'
        for _ in range(120):
            result=api('describe/'+recreate['id'])
            if result['state']!='running':break
            time.sleep(.05)
        assert result['state']=='done' and result['preparationId']
        assert result['uiDraft']['sourceSize']==[1920,1032] and result['uiDraft']['version']==2
        assert result['uiDraft']['uiType']=='自动识别'
        assert result['uiDraft']['flatPlan']['supported'] is True
        saved_plan=dict(plan=result['uiDraft']['flatPlan'],sourceSize=result['uiDraft']['sourceSize'])
        ui_recreated_text=result['text']
        assert '2 行 × 2 列｜3 个可见条目' in ui_recreated_text and '(100,400) 到 (950,900)' in ui_recreated_text
        assert '1920×1032px，不是输出尺寸' in ui_recreated_text and '原有截断和省略号' in ui_recreated_text
        assert '图案等比完整置入（contain）' in ui_recreated_text and '列间距约 16px' in ui_recreated_text
        assert ui_recreated_text.index('Claude(海外)')<ui_recreated_text.index('PDF转Word')
        assert '"逐字小说明"' in ui_recreated_text and '"原样保留 · 01!"' in ui_recreated_text
        assert api('describe',recreate)==result and (Path(d)/'ui-recreate-calls').read_text()=='x'
        hinted=api('assist',dict(recreate,describeUiType='桌面网页',text='hint-desktop'))
        assert hinted['uiDraft']['uiType']=='桌面网页' and hinted['text']==ui_recreated_text
        for legacy in ('手机 App · iOS','手机 App · Android'):
            hinted=api('assist',dict(recreate,describeUiType=legacy,text='hint-mobile'))
            assert hinted['uiDraft']['uiType']=='手机 App' and hinted['text']==ui_recreated_text
        for params,error in [(dict(text='bad-position'),'布局或文案'),
                             (dict(text='bad-design'),'原图规范'),
                             (dict(text='blocked-words'),'已拦截'),
                             (dict(extraSources=[source]),'一张原图'),
                             (dict(fields=['构图']),'不分项'),
                             (dict(describeMode='invalid'),'反推模式无效'),
                             (dict(describeUiType='手表'),'UI 类型无效'),
                             (dict(describeMode='通用反推',describeUiType='桌面网页'),'UI 类型只用于 UI 复刻')]:
            try:api('assist',dict(recreate,**params))
            except urllib.error.HTTPError as err:assert err.code==400 and error in json.load(err)['error']
            else:raise AssertionError('invalid UI reconstruction accepted')
        webp_analysis=dict(payload,src=webp_src,text='check-webp')
        assert api('assist',webp_analysis)['text']=='红色图片'
        assert api('assist',dict(webp_analysis,mode='style',scope=['文字排版']))['text']=='大字竖排'
        assert api('assist',dict(webp_analysis,mode='psd'))['layers']
        scopes=['主体','细节','构图','光线','风格']
        character=dict(payload,describeRole='角色',text='check-characters')
        assert api('assist',character)['text']=='红色图片'
        assert set(api('assist',dict(character,fields=scopes[:3]))['parts'])==set(scopes[:3])
        assert api('assist',dict(payload,describeRole='UI 布局'))['text']=='界面布局'
        assert api('assist',dict(payload,describeRole='UI 布局',fields=['主体']))['parts']=={'主体':'界面模块'}
        paired=['文字排版','文案']
        assert api('assist',dict(payload,fields=['文字排版']))['parts']=={'文字排版':'文字排版结果'}
        for role in ['整体','普通','UI 布局']:
            parts=api('assist',dict(payload,describeRole=role,fields=paired))['parts']
            assert parts['文字排版']=='文字排版结果'
            assert '【右侧竖排 · 粗黑体】「春の旅！\nVol. 2」' in parts['文案']
            assert '【右下 · 细体】「4K」' in parts['文案']
        style_request=dict(payload,mode='style')
        for data,message in [(dict(payload,fields=['文案']),'文字排版'),
                             (dict(style_request,scope=['文案']),'提取范围'),(dict(style_request,scope=paired),'提取范围')]:
            try:api('assist',data)
            except urllib.error.HTTPError as err:assert err.code==400 and message in json.load(err)['error']
            else:raise AssertionError('invalid copy scope accepted')
        assert api('assist',dict(payload,text='safe-full'))['text']=='成年女性，白色高领，裸粉色背景，裸眼 3D，Unisex'
        for data in [dict(payload,text='blocked-full'),dict(payload,text='blocked-part',fields=['主体','细节']),
                     dict(payload,text='blocked-copy',fields=paired),
                     dict(style_request,text='blocked-color')]:
            try:api('assist',data)
            except urllib.error.HTTPError as err:
                msg=json.load(err)['error']
                assert err.code==400 and '已拦截' in msg and not re.search('成人|私密|Ｒ－１８|N[.]u',msg),msg
            else:raise AssertionError('unsafe analysis accepted')
        assert api('assist',dict(style_request,scope=['文字排版']))['text']=='大字竖排'
        for marker,message in [('no-copy','未识别到可辨文案'),('no-layout','缺少原文、位置或排版')]:
            try:api('assist',dict(payload,fields=paired,text=marker))
            except urllib.error.HTTPError as err:assert err.code==400 and message in json.load(err)['error']
            else:raise AssertionError('incomplete transcription accepted')
        try:api('assist',dict(payload,describeRole='无效'))
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid description role accepted')
        for fields in [scopes,['主体','风格'],['构图']]:
            result=api('assist',dict(payload,fields=fields))
            assert result['parts']=={k:k+'结果' for k in fields} and result['preparationId']
        for fields in [[],['光线'],['主体','主体'],['未知'],[{}]]:
            try:api('assist',dict(payload,fields=fields))
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('invalid description accepted')
        layout=api('assist',dict(mode='psd',src=source,model='model-b',effort='minimal'))
        base,*foreground=layout['layers']
        assert base==dict(kind='rect',left=0,top=0,right=1000,bottom=1000,text='')
        assert [layer['name'] for layer in foreground]==['0','1','商品',*map(str,range(2,9))]
        marker=Path(d)/'missing-subject'
        marker.touch()
        try:api('assist',dict(mode='psd',src=source,model='model-b',effort='minimal'))
        except urllib.error.HTTPError as err:assert '主体缺少' in json.load(err)['error']
        else:raise AssertionError('missing asset accepted')
        marker.unlink()
        marker=Path(d)/'fail-layout'
        marker.touch()
        try:api('assist',dict(mode='psd',src=source,model='model-b',effort='minimal'))
        except urllib.error.HTTPError as err:
            assert json.load(err)['error']=='layout analysis rejected'
        else:raise AssertionError('expected PSD analysis failure')
        marker.unlink()
        api('psd-error',dict(detail='合成失败 '+source))
        log=(Path(d)/'psd.log').read_text()
        assert '合成失败 [已隐藏]' in log
        assert '收到排版清单' in log and 'layout analysis rejected' in log and source not in log
        recipe=api('assist',dict(mode='style',src=source,model='model-b',effort='minimal'))['text']
        assert recipe.startswith('示范风格\n色卡：颜色0 #ABCDEF、') and recipe.count('#')==7
        assert recipe.split('、')[1:4]==['角色，进度条 #A0BC21','文字 #112233','按钮 #FF99AA']
        for marker,field in [('invalid-hex','HEX'),('missing-name','名称')]:
            try:api('assist',dict(mode='style',src=source,model='model-b',effort='minimal',text=marker))
            except urllib.error.HTTPError as err:
                message=json.load(err)['error']
                assert err.code==400 and '第 4 项' in message and field in message,message
            else:raise AssertionError('invalid swatch accepted')
        assert api('assist',dict(mode='style',src=source,model='model-b',effort='minimal',
                                scope=['配色','材质','氛围','文字排版']))['text']==recipe
        subset=dict(mode='style',model='model-b',effort='minimal',src=source,extraSources=[source],scope=['UI 布局'],text='卡片间距')
        assert api('assist',subset)['text']=='双列网格'
        for invalid in [dict(scope=[]),dict(scope=['错误']),dict(scope=['光影','光影']),dict(extraSources=[source]*5)]:
            try:api('assist',{**subset,**invalid})
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('invalid extraction accepted')
        for path,data in [('assist',dict(mode='unknown')),('archive',dict(ids=['x'],prefix='../'))]:
            try:api(path,data)
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError(path)
        def submit(prompt,**options):
            return api('run',dict(prompt=prompt,refs=['data:image/png;base64,'+base64.b64encode(png.getvalue()).decode()],alpha=True,**options))['id']
        def wait(id,state,polls=100):
            for _ in range(polls):
                j=next(j for j in api('jobs') if j['id']==id)
                if j['state']==state:return j
                time.sleep(.05)
            raise AssertionError(j)
        a=submit('stop');wait(a,'running')
        request_id='12345678-1234-4123-8123-123456789abc'
        workflow=dict(tabId='draft',name='旅行海报',nodeId=3)
        try:submit('good',workflow=dict(workflow,nodeId=True))
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid workflow accepted')
        b=submit('good',requestId=request_id,workflow=workflow)
        assert wait(b,'waiting')['requestId']==request_id
        active_jobs=api('jobs/active')
        assert active_jobs['total']==2 and [item['id'] for item in active_jobs['items']]==[b,a]
        assert api('jobs/'+request_id)['items'][0]['id']==b
        assert submit('good',requestId=request_id)==b
        time.sleep(.25);api('cancel',dict(id=a));wait(a,'cancel')
        j=wait(b,'done')
        assert api('jobs/active')==dict(items=[],total=2)
        assert api('jobs/'+b)==api('jobs/'+request_id)==dict(items=[j],total=2)
        assert api('jobs/'+'0'*32)==dict(items=[],total=2)
        assert api('jobs/'+a)['items'][0]['state']=='cancel'
        try:api('jobs/invalid')
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid task key accepted')
        assert j['workflow']==workflow and '原图已保存，历史记录写入失败' in j['historyError']
        image=Path(d)/j['image']
        before=image.stat().st_mtime_ns
        api('history/save',dict(id=b))
        j=wait(b,'done')
        assert 'historyError' not in j and image.stat().st_mtime_ns==before
        try:api('history/save',dict(id=b))
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('unneeded retry accepted')
        assert submit('good',requestId=request_id)==b
        assert j['usage']==dict(input_tokens=1000,cached_input_tokens=600,cache_write_input_tokens=50,output_tokens=123,reasoning_output_tokens=12)
        saved=json.loads((Path(d)/(b+'.json')).read_text())
        assert saved['workflow']==workflow and 'historyError' not in saved and saved['image']==image.name
        assert saved['usage']==j['usage'] and 'pricing' not in saved and 'pricing' not in j
        assert saved['usageSteps']==j['usageSteps']
        def quote(job):return api('job-price/'+job['id'])
        assert (Path(d)/'price-fetches').read_text()=='x'
        price=quote(j)
        assert price['parts'][0]['default'] and price['usd']==0.002115
        assert quote(j)['usd']==price['usd'] and (Path(d)/'price-fetches').read_text()=='xxx'
        assert json.loads((Path(d)/(b+'.json')).read_text())==saved and 'pricing' not in wait(b,'done')
        assert re.fullmatch(r'[0-9]{21}\.png',j['image'])
        assert urllib.request.urlopen(url+'/'+j['image']).read().startswith(b'\x89PNG')
        image_url=url+'/'+j['image']
        with urllib.request.urlopen(urllib.request.Request(image_url,method='HEAD')) as response:
            assert response.headers.get_content_type()=='image/png' and response.read()==b''
            assert int(response.headers['Content-Length'])==image.stat().st_size
        def blocked_image(method='HEAD',headers=None,code=404):
            try:urllib.request.urlopen(urllib.request.Request(image_url,method=method,headers=headers or {}))
            except urllib.error.HTTPError as err:assert err.code==code
            else:raise AssertionError('unexpected image access')
        blocked_image(headers={'Host':'example.org'},code=403)
        original=image.rename(image.with_suffix('.original'))
        blocked_image()
        image.symlink_to(original)
        blocked_image()
        blocked_image('GET')
        image.unlink()
        original.rename(image)
        import zipfile
        req=urllib.request.Request(url+'/archive',headers={'Origin':url,'Content-Type':'application/json'},data=json.dumps(dict(ids=[b],prefix='样图')).encode())
        with zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(req).read())) as bundle:
            assert bundle.read('样图-001.png')==png.getvalue()
        api('delete',dict(id=b))
        blocked_image()
        assert len(api('jobs'))==1
        webp_job=api('run',dict(prompt='webp-reference',refs=[webp_src],alpha=True))
        webp_result=wait(webp_job['id'],'done')
        assert urllib.request.urlopen(url+'/'+webp_result['image']).read()==webp
        api('delete',dict(id=webp_job['id']))
        sample='data:image/png;base64,'+base64.b64encode(SAMPLE.read_bytes()).decode()
        for mode,refs in [('restoreImage',[sample]),('restoreImage',[sample,source]),('depthImage',[sample,source])]:
            try:api('run',dict(prompt='obsolete',refs=refs,alpha=False,rebuild=mode))
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('obsolete reconstruction request accepted')
        assert not (Path(d)/'model-requests').exists()
        if api('status').get('depthRebuild'):
            levels=dict(blur=8,outline=3)
            for kind,level in levels.items():
                frames=api('depth-preview',dict(kind=kind,src=sample))
                assert len(set(frames))==10
                (Path(d)/(kind+'.jpg')).write_bytes(base64.b64decode(frames[level-1].split(',')[1]))
            for invalid in [{},dict(targetRatio=[0,1]),dict(targetRatio=[1,1],outputSize=[1,1])]:
                try:api('run',dict(prompt='bad',refs=[sample],alpha=False,rebuild='depthImage',**invalid))
                except urllib.error.HTTPError as err:assert err.code==400
                else:raise AssertionError('invalid reconstruction ratio accepted')
            for v in [True,0,11,1.5,'3']:
                try:api('run',dict(prompt='bad',refs=[sample],alpha=False,rebuild='depthImage',targetRatio=[1,1],depthLevels=dict(blur=v,outline=5)))
                except urllib.error.HTTPError as err:assert err.code==400
                else:raise AssertionError('invalid level accepted')
            assert not api('libraries/size',dict(name='depth'))['cached']
            try:api('run',dict(prompt='depth-test',refs=[sample],alpha=False,rebuild='depthImage',targetRatio=[1,1]))
            except urllib.error.HTTPError as err:assert err.code==400 and '下载深度模型' in json.load(err)['error']
            else:raise AssertionError('missing depth model started a reconstruction')
            assert not (Path(d)/'model-requests').exists()
            req=urllib.request.Request(url+'/libraries/update',headers={'Origin':url,'Content-Type':'application/json'},
                                       data=json.dumps(dict(name='depth',id='a'*36)).encode())
            with urllib.request.urlopen(req) as stream:
                events=[json.loads(line) for line in stream]
            assert events[-1]==dict(complete=True),events[-1]
            assert api('libraries/size',dict(name='depth'))['cached']
            def depth_job(blocks,prompt='depth-test',state='done',src=sample,ratio=(1,1),
                          grading='低饱和青灰，暖黄高光',brightness='中间调偏灰，远景雾感重，暗部泛灰',**opts):
                (Path(d)/'expected.png').write_bytes(base64.b64decode(src.split(',')[1]))
                (Path(d)/'ocr-response').write_text(json.dumps(dict(blocks=blocks,grading=grading,brightness=brightness)))
                job=api('run',dict(prompt=prompt,refs=[src],alpha=False,rebuild='depthImage',targetRatio=ratio,model='model-b',effort='minimal',**opts))
                return wait(job['id'],state,2000)
            webp_sample=reference(SAMPLE.read_bytes())
            rebuilt=depth_job([dict(position='左侧竖排',text='山湖 01!')],src='data:image/webp;base64,'+base64.b64encode(webp_sample).decode())
            assert rebuilt['targetRatio']==[1,1] and 'sizeWarning' not in rebuilt
            assert rebuilt['originalText']=='左侧竖排　山湖 01!'
            assert rebuilt['rebuildStyle']=='滤镜风格：低饱和青灰，暖黄高光\n明亮度：中间调偏灰，远景雾感重，暗部泛灰\n'+(Path(d)/'tone-profile').read_text()
            assert [step['stage'] for step in rebuilt['usageSteps']]==['滤镜、明亮度与文字识别','生图']
            assert rebuilt['usageSteps'][0]['tokens']==220
            bright=depth_job([],'depth-test-empty',depthLevels=levels,brightness='大面积柔亮，窗边高光仍有纹理')
            assert bright['originalText']=='未识别到可辨文字'
            assert '明亮度：大面积柔亮，窗边高光仍有纹理' in bright['rebuildStyle']
            assert (Path(d)/'model-requests').read_text()=='xxx'
            detail=depth_job([dict(position='左侧竖排',text='山湖 01!')],'depth-test-detail',preserveDetail=True)
            assert detail['state']=='done'
            try:api('run',dict(prompt='bad',refs=[sample],alpha=False,rebuild='depthImage',targetRatio=[1,1],preserveDetail='yes'))
            except urllib.error.HTTPError as err:assert err.code==400 and '保留细节' in json.load(err)['error']
            else:raise AssertionError('invalid preserveDetail accepted')
            bad=depth_job([dict(text='missing position')],state='error')
            assert '文字识别结果无效' in bad['msg'] and len(bad['usageSteps'])==1
            bad=depth_job([],grading=' ',state='error')
            assert '滤镜风格识别结果无效' in bad['msg'] and len(bad['usageSteps'])==1
            bad=depth_job([],brightness=' ',state='error')
            assert '明亮度识别结果无效' in bad['msg'] and len(bad['usageSteps'])==1
            # The native 6:13 canvas must survive EXIF rotation and guide preparation.
            portrait=io.BytesIO()
            with Image.open(SAMPLE) as fixture:
                exif=fixture.getexif()
                exif[274]=6
                fixture.resize((1846,852)).save(portrait,'PNG',exif=exif)
            tall=depth_job([dict(position='左侧竖排',text='山湖 01!')],'depth-test-tall',
                           src='data:image/png;base64,'+base64.b64encode(portrait.getvalue()).decode(),
                           ratio=(6,13),depthLevels=dict(blur=5,outline=7),brightness='暗调，背景近黑，左侧轮廓微亮')
            assert tall['targetRatio']==[6,13] and tall['outputSize']==[852,1846]
            assert tall['state']=='done' and tall['msg']=='已保存原图',tall['msg']
            assert all(s in tall['sizeWarning'] for s in ('852×1846','6:13','生成比例不符','934×1684'))
            with Image.open(Path(tall['folder'])/tall['image']) as result:assert result.size==(934,1684)
            req=urllib.request.Request(url+'/archive',headers={'Origin':url,'Content-Type':'application/json'},data=json.dumps(dict(ids=[tall['id']])).encode())
            with zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(req).read())) as bundle:
                assert bundle.read('Flow-001.png')==(Path(tall['folder'])/tall['image']).read_bytes()
        try:api('run',dict(prompt='local',alpha=False,refs=[sample],rebuild='localClean'))
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('removed local mode accepted')
        try:submit('invalid',rebuild='unknown')
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid rebuild accepted')
        prep=[describe_id,layout['preparationId'],describe_id]
        priced=wait(submit('with-prep',preparationIds=prep),'done')
        assert priced['usage']['input_tokens']==1400 and priced['usage']['output_tokens']==163
        assert [part['model'] for part in quote(priced)['parts']]==['model-b','model-b','model-a']
        assert [step['tokens'] for step in priced['usageSteps']]==[220,220,1123]
        assert abs(quote(priced)['usd']-.002715)<1e-10
        assert wait(submit('reuse',preparationIds=prep),'done')['usage']['input_tokens']==1000
        try:submit('invalid',preparationIds=['../invalid'])
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid preparation id')
        original='四张卡片，每张两行说明'
        assert wait(submit('brief',uiSource=original),'done')['prompt']==original
        assert not (Path(d)/'ui-calls').exists()
        replica=wait(api('run',dict(prompt='UI 复刻：'+ui_recreated_text,refs=[],alpha=False,targetRatio=[13,7]))['id'],'done')
        assert replica['referenceCount']==0 and '最终画面宽高比 13:7' in replica['generationPrompt']
        assert '逐字小说明' in replica['generationPrompt'] and 'uiPrompt' not in replica
        attached=wait(api('run',dict(prompt='UI 复刻：'+ui_recreated_text+'\n附图验证',refs=[source],alpha=False))['id'],'done')
        assert attached['referenceCount']==1 and 'uiPrompt' not in attached
        job_type=dict(kind='recreate',spec='original',version=2)
        local=dict(prompt=ui_recreated_text,refs=[],alpha=False,uiTask=job_type,uiExact=True,uiPlan=saved_plan,
                   targetRatio=[13,7],provider='api')
        precise=wait(api('run',local)['id'],'done')
        assert precise['referenceCount']==0 and precise['uiTask']==job_type and precise['uiPrecision']
        assert [x['stage'] for x in precise['usageSteps']]==['本地精准文字']
        assert precise['imageSize']==[1920,1032] and 'uiGuideCount' not in precise
        with Image.open(Path(precise['folder'])/precise['image']) as image:
            assert image.getpixel((1,1))==(238,238,238) and (48,48,48) in image.getdata()
        try: api('run',dict(local,refs=[source]))
        except urllib.error.HTTPError as err: assert err.code==400 and '不带参考图' in json.load(err)['error']
        else: raise AssertionError('precise mode silently accepted an unused original')
        ui=dict(width=390,height=844,sizes=[28,20,17,13],labels=['音乐','列表'],limit=None)
        design=api('run',dict(prompt='平台字号 17 只用于未指定处',uiSource='今日应用用 19px 粗体和 #254680',
                              refs=[],alpha=False,uiExact=True,uiTask=dict(kind='design',profile='手机网页'),
                              uiLayout=dict(ui,labels=['今日应用']),model='model-b',effort='minimal'))
        design=wait(design['id'],'done')
        assert design['uiPrecision'] and design['referenceCount']==0 and 'uiGuideCount' not in design
        assert [x['stage'] for x in design['usageSteps']]==['精准文字布局规划']
        with Image.open(Path(design['folder'])/design['image']) as image:
            assert image.size==(390,844) and (37,70,128) in image.getdata()
        for width,ratio,height in [(390,(6,13),845),(390,(16,9),219),(1440,(6,13),3120)]:
            spec=dict(ui,width=width,labels=None)
            ui_layout.apply_ratio(spec,ratio)
            assert (spec['width'],spec['height'])==(width,height)
            label=dict(kind='body',x=16,y=20,w=220,h=28,text='让我们一起开始吧')
            data,_,_=ui_layout.render(dict(direction='按钮',items=[label]),spec)
            with Image.open(io.BytesIO(data)) as frame:
                assert min(frame.size)>=600 and max(frame.size)<=4000
                left,_,right,_=frame.convert('L').point(lambda p:255 if p<160 else 0).getbbox()
                unit=(right-left)*width/frame.width/len(label['text'])
                assert abs(unit-17)<1,unit
        def plan(name,layout=ui):
            return submit(name,uiSource=original,uiLayout=layout,model='model-b',effort='minimal')
        planned=wait(plan('ui-music'),'done')
        assert planned['usage']['input_tokens']==1100 and len(quote(planned)['parts'])==2
        assert wait(plan('ui-music'),'done')['usage']['input_tokens']==1000
        assert (Path(d)/'ui-calls').read_text()=='x'
        alone=api('run',dict(prompt='ui-alone',uiSource=original,refs=[],alpha=True,model='model-b',effort='minimal',uiLayout=ui))
        wait(alone['id'],'done')
        compact=wait(plan('ui-auto',dict(ui,labels=None,limit=2)),'done')
        assert '音乐' in compact['uiPrompt'] and '两行说明' not in compact['uiPrompt']
        assert wait(submit('preserve-basic',uiSource=original,uiPreserve=True),'done')['prompt']==original
        text_only=api('run',dict(prompt='preserve-text',uiSource=original,uiPreserve=True,refs=[],alpha=True))
        wait(text_only['id'],'done')
        source_copy='按钮字号 20px，文案「每日 20 分钟」'
        typed=api('run',dict(prompt='preserve-text-size 逻辑画布宽 390，按钮文字 17',uiSource=source_copy,
                             uiPreserve=True,refs=[],targetRatio=[6,13],alpha=True))
        assert wait(typed['id'],'done')['prompt']==source_copy
        sized=wait(submit('preserve-basic',uiSource=original,uiPreserve=True,outputSize=[852,1846]),'done')
        assert '852×1846' in sized['sizeWarning'] and '2×2' in sized['sizeWarning']
        assert (Path(sized['folder'])/sized['image']).read_bytes()==png.getvalue()
        opaque=api('run',dict(prompt='opaque-size',refs=['data:image/png;base64,'+base64.b64encode(png.getvalue()).decode()],alpha=False,outputSize=[2,2]))
        sized=wait(opaque['id'],'done')
        assert 'sizeWarning' not in sized and (Path(sized['folder'])/sized['image']).read_bytes()==png.getvalue()
        for size in [[0,1],[True,2],[10000,4000],[3.2,3],[4],None]:
            try:submit('bad-size',outputSize=size)
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError(size)
        tall=wait(submit('ratio-tall',uiSource=original,targetRatio=[658,1553],uiLayout=ui,model='model-b',effort='minimal'),'done')
        assert '658:1553' in tall['sizeWarning'] and '2×2' in tall['sizeWarning']
        assert (Path(tall['folder'])/tall['image']).read_bytes()==png.getvalue()
        square=wait(submit('ratio-square',uiSource=original,uiPreserve=True,targetRatio=[1,1]),'done')
        assert 'sizeWarning' not in square
        linked=wait(api('run',dict(prompt='ratio-only',refs=[],alpha=True,targetRatio=[6,13]))['id'],'done')
        assert '6:13' in linked['sizeWarning'] and '1244×1264' in linked['sizeWarning']
        with Image.open(Path(linked['folder'])/linked['image']) as im:assert im.size==(1244,1264)
        for params in [dict(targetRatio=[1,0]),dict(targetRatio=[True,2]),dict(targetRatio=[1]),dict(targetRatio=[9,16],outputSize=[9,16])]:
            try:submit('bad-ratio',uiSource=original,**params)
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError(params)
        preserved=submit('preserve-smart',uiPreserve=True,uiSource=original,uiLayout=dict(ui,labels=None),model='model-b',effort='minimal')
        assert '线框中的文案位置参考' in wait(preserved,'done')['uiPrompt']
        for bad in [dict(uiPreserve=True),dict(uiPreserve='true',uiSource=original),dict(uiPreserve=True,uiSource=original,uiLayout=ui)]:
            try:submit('invalid',**bad)
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('invalid preserve mode accepted')
        assert '超出 1 处限制' in wait(plan('ui-auto',dict(ui,labels=None,limit=1)),'error')['msg']
        assert '超出画布' in wait(plan('ui-bad'),'error')['msg']
        assert '指定文字' in wait(plan('ui-music',dict(ui,labels=[])),'error')['msg']
        try:plan('invalid',dict(ui,width=100000))
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid UI dimensions')
        pending=plan('ui-stop')
        wait(pending,'running')
        time.sleep(.3)
        api('cancel',dict(id=pending))
        wait(pending,'cancel')
        assert 'usage' not in wait(submit('fail'),'error')
        assert api('status')['contentReview']
        def review(prompt,**opts):
            return submit(prompt,model='model-b',effort='minimal',contentReview=True,**opts)
        checked=wait(review('review-original'),'done')
        assert checked['prompt']=='review-original' and checked['reviewedPrompt']==original
        assert checked['usage']['input_tokens']==1070 and checked['contentReviewed']
        assert [p['stage'] for p in quote(checked)['parts']]==['内容检查','生图']
        kept=wait(review('review-keep'),'done')
        assert kept['contentReviewed'] and 'reviewedPrompt' not in kept
        for prompt,reason in [('review-stop','内容检查未通过'),('review-empty','未返回有效'),('review-fail','review unavailable')]:
            stopped=wait(review(prompt),'error')
            assert reason in stopped['msg'] and 'image' not in stopped
        assert wait(review('brief',uiSource='review-original'),'done')['reviewedPrompt']==original
        combined=wait(review('ui-reviewed',uiSource='review-original',uiLayout=ui),'done')
        assert combined['prompt']=='review-original' and combined['usage']['input_tokens']==1170
        assert [p['stage'] for p in quote(combined)['parts']]==['内容检查','UI 布局规划','生图']
        cancelled=review('review-cancel')
        wait(cancelled,'running')
        time.sleep(.3)
        api('cancel',dict(id=cancelled))
        wait(cancelled,'cancel')
        try:submit('invalid',contentReview='false')
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('invalid contentReview')
        assert api('status')['imageModels']==[]
        enabled=Path(d)/'image-option'
        enabled.touch()
        assert api('status')['imageModels']==['art-a','art-b']
        selected=wait(submit('choose-image',model='model-b',imageModel='art-b'),'done')
        assert quote(selected)['usd']==0.0010575 and quote(selected)['parts'][0]['model']=='model-b'
        enabled.unlink()
        assert '生图模型' in wait(submit('removed',imageModel='art-b'),'error')['msg']
        models=api('models')
        assert [m['id'] for m in models]==['model-a','model-b']
        assert models[0]['default'] and models[0]['efforts']==['low','max','persistent','ultra']
        assert models[1]['efforts']==['low','minimal']
        assert [m['defaultEffort'] for m in models]==['max','low']
        for level in ['persistent','ultra']:
            wait(submit(level+'-effort',model='model-a',effort=level),'done')
            try:submit('invalid',model='model-b',effort=level)
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('effort leaked across models')
        wait(submit('minimal-effort',model='model-b',effort='minimal'),'done')
        for model in ['model-b','removed']:
            try:submit('invalid',model=model,effort='max')
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('invalid model/effort accepted')
        wait(submit('valid',model='model-b',effort='low'),'done')
        for level in ('none','minimal'):
            try:submit('invalid',effort=level)
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('unsupported effort accepted')
        wait(submit('max-effort',effort='max'),'done')
        failure=wait(submit('unsupported'),'error')['msg']
        assert 'gpt-6.3-astra 不支持推理强度 minimal' in failure and '没有找到' not in failure
        assert '「模型」菜单' in failure
        for prompt in ['zero','invalid']:assert 'usage' not in wait(submit(prompt),'done')
        for count,ms in [(1,200),(17,200),(2,10),(2,201),(2,2010)]:
            try:submit('animate',gif=dict(frame_count=count,frame_duration_ms=ms))
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('invalid GIF options accepted')
        options=dict(frame_count=2,frame_duration_ms=200)
        assert '本地合成' in wait(submit('no-gif',gif=options),'error')['msg']
        assert api('status')['localGif']
        local=wait(submit('boat',localGif=True,gif=dict(frame_count=9,frame_duration_ms=200)),'done')
        assert local['localGif'] and local['image'].endswith('.gif')
        with Image.open(Path(d)/local['image']) as animation:
            assert animation.n_frames==9 and animation.size==(32,32) and animation.info['loop']==0
            for i in range(9):
                animation.seek(i)
                assert animation.info['duration']==200
                rgba=animation.convert('RGBA')
                assert rgba.getpixel((12,12))==(20*i,30,60,255)
                assert rgba.getpixel((0,0))[3]==0
        failed=wait(submit('still',gif=options),'error')
        assert 'GIF' in failed['msg'] and failed['usage']['output_tokens']==123
        j=wait(submit('animate',gif=options),'done')
        assert 'usage' not in j
        assert j['image'].endswith('.gif') and j['gif']==options
        with urllib.request.urlopen(url+'/'+j['image']) as image:
            assert image.headers.get_content_type()=='image/gif'
            assert image.read()==base64.b64decode(gif_data)
        api('delete',dict(id=j['id']))
        assert not (Path(d)/j['image']).exists()
        original=api('storage')
        assert original['default']==original['folder']==str(Path(d).resolve())
        generated=Path(env['CODEX_HOME'])/'generated_images'
        other=generated/'other'/'image.png'
        other.parent.mkdir(parents=True)
        other.write_bytes(png.getvalue())
        for folder in [generated,Path(d)/'missing',Path('relative')]:
            try:api('storage',dict(folder=str(folder)))
            except urllib.error.HTTPError as err:assert err.code==400
            else:raise AssertionError('invalid folder accepted')
        target=Path(d)/'输出 图片'
        target.mkdir()
        api('storage',dict(folder=str(target)))
        try:api('storage/open',dict(folder=str(original['folder'])))
        except urllib.error.HTTPError as err:assert err.code==400
        else:raise AssertionError('open accepted a caller-supplied path')
        assert api('storage')['folder']==str(target.resolve())
        assert api('storage/usage')==dict(folder=str(target.resolve()),count=0,bytes=0)
        (target/'照片.JPEG').write_bytes(b'12345')
        (target/'动画.gif').write_bytes(base64.b64decode(gif_data))
        (target/'工作流.json').write_bytes(b'{}')
        (target/'.DS_Store').write_bytes(b'metadata')
        (target/'._照片.JPEG').write_bytes(b'metadata')
        (target/'链接.png').symlink_to(other)
        (target/'子目录').mkdir()
        (target/'子目录'/'旧图.png').write_bytes(png.getvalue())
        media_bytes=5+len(base64.b64decode(gif_data))
        assert api('storage/usage')==dict(folder=str(target.resolve()),count=3,bytes=media_bytes)
        stalled=submit('stalled')
        result=wait(stalled,'done',320)
        assert 'pricing' not in result and 'usage' not in result
        assert (target/result['image']).read_bytes()==png.getvalue()
        assert api('storage/usage')==dict(folder=str(target.resolve()),count=4,bytes=media_bytes+len(png.getvalue()))
        assert not (generated/'stalled').exists()
        delayed_id=submit('delayed')
        for _ in range(60):
            early=api('jobs/'+delayed_id)['items'][0]
            if early.get('image'):break
            assert early['state']=='running' or early['state']=='waiting'
            time.sleep(.05)
        assert early['state']=='running' and 'usage' not in early
        assert urllib.request.urlopen(url+'/'+early['image']).read()==png.getvalue()
        delayed=wait(delayed_id,'done',140)
        assert delayed['image']==early['image']
        assert api('storage/usage')['count']==5
        assert quote(delayed)['usd']==0.00015 and delayed['usage']['input_tokens']==100
        own=wait(submit('owned'),'done')
        assert (target/own['image']).read_bytes()==other.read_bytes()
        assert not (Path(d)/own['image']).exists()
        assert not (generated/'owned').exists()
        assert wait(submit('other'),'error') and other.exists()
        wait(submit('broken',gif=options),'error')
        assert (generated/'broken'/'image.png').exists()
        api('storage',dict(folder=original['default']))
        assert urllib.request.urlopen(url+'/'+own['image']).read()==other.read_bytes()
        api('delete',dict(id=own['id']))
        assert not (target/own['image']).exists() and other.exists()
        with tempfile.TemporaryDirectory() as scratch:
            from importlib.util import find_spec, module_from_spec
            from unittest.mock import patch
            interrupted=dict(id='a'*32,state='running',thread='recovery',time=int(time.time()*1000),folder=scratch)
            record=Path(scratch)/(interrupted['id']+'.json')
            record.write_text(json.dumps(interrupted))
            source=generated/'recovery'/'result.png'
            source.parent.mkdir()
            source.write_bytes(png.getvalue())
            with patch.dict(os.environ,FLOW_DATA=scratch,CODEX_HOME=env['CODEX_HOME']):
                # Recovery runs on import. Other tests may already have imported the engine.
                spec=find_spec('backend.generation')
                generation=module_from_spec(spec)
                spec.loader.exec_module(generation)
            restored=json.loads(record.read_text())
            with patch.object(generation,'cli',side_effect=FileNotFoundError()):
                assert generation.status()['reason']=='missing'
            with patch.object(generation,'cli',side_effect=subprocess.TimeoutExpired('codex',12)):
                assert generation.status()['reason']=='cli'
            with patch.object(generation,'cli',return_value=subprocess.CompletedProcess([],0,'fixture','')),patch.object(generation,'codex',return_value=('codex',False)):
                status=generation.status()
                assert status['ok'] is False and status['version']=='fixture'
            canceled=dict(state='cancel',folder=scratch)
            generation.save_result(canceled,png.getvalue(),None)
            assert 'image' not in canceled
            assert restored['state']=='done' and (Path(scratch)/restored['image']).read_bytes()==png.getvalue()
            assert not generation.complete_image(png.getvalue()[:-12],interrupted)
            folder=Path(scratch)
            with patch.object(generation.subprocess,'run') as launch:
                generation.set_folder(str(target))
                before=generation.SETTINGS.read_bytes()
                assert generation.open_storage_folder()['folder']==str(target.resolve())
                launch.assert_called_once_with(['/usr/bin/open','-b','com.apple.finder',str(target.resolve())],check=True,timeout=10)
                assert generation.SETTINGS.read_bytes()==before
                missing=folder/'已移除'
                missing.mkdir()
                generation.set_folder(str(missing))
                missing.rmdir()
                try:generation.open_storage_folder()
                except ValueError as err:assert '重新选择目录' in str(err)
                else:raise AssertionError('missing storage directory opened')
                assert launch.call_count==1
                assert generation.open_storage_folder(restored)['folder']==scratch
                assert launch.call_count==2
                generation.set_folder(scratch)
            scaled=dict(folder=scratch,outputSize=[688,922],targetRatio=[3,4])
            rebuilt=io.BytesIO()
            Image.new('RGB',(1086,1448)).save(rebuilt,'PNG')
            generation.save_result(scaled,rebuilt.getvalue(),None)
            assert 'sizeWarning' not in scaled
            assert (folder/scaled['image']).read_bytes()==rebuilt.getvalue()
            assert generation.size_warning(scaled,1086,1449) is None
            assert '生成比例不符' in generation.size_warning(scaled,1448,1086)
            rounded=dict(outputSize=[658,1553],targetRatio=[9,21])
            assert generation.size_warning(rounded,658,1553) is None
            assert generation.size_warning(rounded,1316,3106) is None
            assert generation.size_warning(rounded,900,2100) is None
            # The rounded source aspect can differ from the simplified prompt ratio.
            portrait=dict(outputSize=[660,1124],targetRatio=[10,17])
            assert generation.size_warning(portrait,961,1637) is None
            assert generation.size_warning(dict(outputSize=[1124,660],targetRatio=[17,10]),1637,961) is None
            assert '生成比例不符' in generation.size_warning(portrait,960,1637)
            assert generation.size_warning(dict(targetRatio=[10,17]),961,1637)
            assert generation.size_warning(dict(outputSize=[660,1124]),961,1637)
            old='20261213+1797120000000.png'
            assert generation.image_path(dict(image=old,folder=scratch))==folder/old
            legacy='f'*32
            assert generation.image_path(dict(id=legacy,image=legacy+'.png',folder=scratch))==folder/(legacy+'.png')
            with patch.object(generation.time,'time_ns',return_value=1800000000000000000):
                first,second=dict(folder=scratch),dict(folder=scratch)
                generation.save_result(first,b'\x89PNG\r\n\x1a\nfirst',None)
                generation.save_result(second,b'\x89PNG\r\n\x1a\nsecond',None)
                assert first['image']!=second['image']
                assert (folder/first['image']).read_bytes().endswith(b'first')
        print('Server tests passed')
    finally:
        proc.stdin.close()
        try:assert proc.wait(timeout=4)==0
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
            raise
