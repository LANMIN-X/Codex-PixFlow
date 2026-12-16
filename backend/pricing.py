"""Estimate reported Codex session usage at OpenAI Standard API rates."""
import re
import time
from urllib.request import Request, urlopen

URL='https://developers.openai.com/api/docs/pricing.md'

def fetch():
    request=Request(URL,headers={'Cache-Control':'no-cache'})
    with urlopen(request,timeout=6) as response:
        return response.read(2_000_000).decode('utf-8')

def standard_table(markdown):
    section=markdown.partition('### Standard pricing data')[2].strip()
    lines=section.split('\n\n',1)[0].splitlines()
    if len(lines)<3 or 'Prices per 1M tokens' not in markdown:
        raise ValueError('官方价格表格式已变化')
    def cells(line):
        return [s.strip() for s in line.strip('|').split('|')]
    headers=cells(lines[0])
    if headers[0]!='Model':raise ValueError('无法识别官方模型列')
    return {row[0]:dict(zip(headers,row)) for row in map(cells,lines[2:]) if len(row)==len(headers)}

def estimate(table,model,usage):
    if model not in table:raise ValueError('官方标准价表未列出该模型')
    cached=usage.get('cached_input_tokens',0)
    written=usage.get('cache_write_input_tokens',0)
    ordinary=usage['input_tokens']-cached-written
    if ordinary<0:raise ValueError('缓存明细超过输入用量')
    # CLI reports totals per exec, not the context length of each API request.
    context='Long' if usage['input_tokens']>272000 else 'Short'
    counts={'input':ordinary,'output':usage['output_tokens'],'cached input':cached,'30m write':written}
    rates={}
    for key,count in counts.items():
        value=table[model].get(f'{context} context {key}','')
        if not re.fullmatch(r'\$\d+(?:\.\d+)?',value):
            if count:raise ValueError('官方价格缺少所需单价')
            continue
        rates[key]=float(value[1:])
    usd=sum(counts[k]*rate for k,rate in rates.items())/1_000_000
    return dict(model=model,context=context,rates=rates,usd=usd)

def quote(steps):
    known=[step for step in steps if step.get('usage')]
    if not known:raise ValueError('未记录分步用量')
    if any(not step.get('model') for step in known):raise ValueError('未记录生成时的模型')
    table=standard_table(fetch())
    parts=[]
    for step in known:
        part=estimate(table,step['model'],step['usage'])
        part.update(stage=step['stage'],default=step['default'])
        parts.append(part)
    return dict(at=int(time.time()*1000),parts=parts,usd=sum(part['usd'] for part in parts))

def image2_rates():
    section=fetch().partition('<a id="image-generation"></a>')[2]
    speed,marker,table=section.partition('### Grouped Pricing Table data')
    if not marker or 'Standard' not in speed:
        raise ValueError('未找到官方图像标准价格表')
    lines=table.strip().split('\n\n',1)[0].splitlines()
    if not lines or lines[0].strip()!='| Model | Modality | Input | Output | Cached input |':
        raise ValueError('图像价格表格式已变化')
    rates={}
    for line in lines[2:]:
        cells=[value.strip() for value in line.strip('|').split('|')]
        if len(cells)!=5 or cells[0]!='gpt-image-2':continue
        for key,value in zip(('input','output','cached'),cells[2:]):
            if re.fullmatch(r'\$\d+(?:\.\d+)?',value):rates[cells[1]+key]=value
    if not {'Imageinput','Imageoutput','Imagecached','Textinput','Textcached'}<=rates.keys():
        raise ValueError('GPT Image 2 单价不完整')
    return dict(rates=rates,at=int(time.time()*1000))
