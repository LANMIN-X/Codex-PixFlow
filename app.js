const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)], main=$('main'), world=$('#world'), menu=$('#menu'), side=$('aside')
const paths={
resize:'M5 19 19 5M12 19l7-7',
translate:'M3 5h12M9 2v3M13 5Q11 14 3 17M5 9q2 4 7 7M12 22l5-12 5 12M14 18h6',
person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
pencil:'M14 5l5 5M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16z',
copy:'M9 9h12v12H9zM5 15H3V3h12v2',
unlink:'M4 4l16 16M10 7l2-2a5 5 0 0 1 7 7l-2 2M7 10l-2 2a5 5 0 0 0 7 7l2-2',
stop:'M5 5h14v14H5z',
check:'M4 12l5 5L20 6',
edit:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
bookmark:'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z',
swap:'M3 7h17l-4-4M21 17H4l4 4',
menu:'M4 6h16M4 12h16M4 18h16',rail:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2 M9 4v16',
film:'M3 4h18v16H3z M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4M7 12h10',
trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
refresh:'M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6M4 14a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
save:'M4 3h12l5 5v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1 M8 3v6h8V3 M7 21v-8h10v8',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
upload:'M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5',
left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',expand:'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5M4 4l6 6M20 4l-6 6M4 20l6-6M20 20l-6-6',
nodes:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
folder:'M2 6q0-2 2-2h6l2 3h8q2 0 2 2v10H2z M3 11h18',
folderSearch:'M10 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4l3 3h9a2 2 0 0 1 2 2v4 M19.5 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M18.5 19.5 21 22',
clock:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v6l4 2',
settings:'M4 6h5m4 0h7M4 12h10m4 0h2M4 18h3m4 0h9 M9 4h4v4H9z M14 10h4v4h-4z M7 16h4v4H7z',
undo:'M9 4L3 10l6 6 M3 10h11q7 0 7 8',redo:'M15 4l6 6-6 6 M21 10H10q-7 0-7 8',
queue:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',play:'M6 3l14 9-14 9z',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
fit:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',map:'M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2z M9 3v16M15 5v16',
text:'M4 8V4h16v4M12 4v16M8 20h8',style:'M3 17L16 4q4-3 5 2L8 20H3z M13 7l5 5',
gen:'M10 3q0 9-8 10 8 0 8 9 1-9 9-9-8-1-9-10z M19 2v6M16 5h6',
image:'M3 3h18v18H3z M3 17l5-5 4 4 5-6 4 5 M9 8a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
more:'M5 12h.2 M12 12h.2 M19 12h.2',down:'M6 9l6 6 6-6',close:'M5 5l14 14M5 19L19 5',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'}
function icon(k){return '<svg width="17" height="17" viewBox="0 0 24 24" fill="'+(k=='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(k=='more'?3.5:1.8)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
all('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)))
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const kinds={
restoreImage:['画质重建','refresh','#68d9b8',324,'i',['i']],
psd:['PSD 拆层','download','#68d9b8',350,'',['i']],
process:['图片处理','image','#68d9b8',322,'i',['i']],
describe:['反推提示词','text','#80c8ff',314,'t',['i']],
extract:['风格迁移与提取','style','#f8b76f',388,'t',['i']],
series:['提示词列表','text','#80c8ff',340,'t',['i']],
album:['批量图片','image','#68d9b8',290,'i',[]],
branch:['条件分支','plus','#80c8ff',270,'t',['t','t']],
text:['提示词','text','#80c8ff',314,'t',[]],style:['风格预设','style','#f8b76f',314,'t',[]],
ref:['加载图片','image','#68d9b8',290,'i',[]],recent:['最近生成','clock','#68d9b8',255,'i',[]],
join:['合并文本','plus','#80c8ff',255,'t',['t','t']],gen:['ImageGen','gen','var(--primary)',298,'i',['t','t','i','r','t','t']],view:['预览与保存','image','#69dfbc',372,'i',['i']],note:['便签','text','#f6d67d',260,'',[]]}
const nodeGroups=[
 ['图片输入','image',['ref','album','recent']],
 ['提示词与文本','text',['text','series','describe','join']],
 ['风格','style',['style','extract']],
 ['生成与处理','gen',['gen','process','restoreImage']],
 ['预览与导出','download',['view','psd']],
 ['工作流工具','nodes',['branch','note']]
]
const nodeTips={
 ref:'新载入的静态图等比缩小至长边不超过 2000 像素，转为 WebP。用「图片」输出图像内容，用「比例」只传宽高比。',
 album:'直连 ImageGen 时每轮按顺序使用一张。接到预览时可切换图片，下游只读取选中的一张。',
 recent:'参考图和反推、风格提取按从旧到新的顺序取图。比例、预览及其他单图输入取最新一张。',
 text:'写下主体、动作和场景，接到 ImageGen 的「提示词」。展开正向和反向提示词可以补充要求。',
 series:'每条可通过左侧绿色接点连接多张参考图。直连 ImageGen 的「提示词」时每轮只用对应条目的图片，生成器的参考图由各轮共用。',
 describe:'从连接的图片反推文字。点击「反推提示词」后可编辑结果，下游只会收到文字。',
 join:'先读文本 A，再读文本 B，用选定的分隔符合并。每个输入都可以连接多条文字。',
 style:'浏览预设并编辑风格描述，接到 ImageGen 的「风格」。预设的示例图不会作为参考图传入。',
 extract:'从图片提取风格词和可选的七色色卡。勾选「媒介」可区分平面插画与立体渲染。输出为文字。',
 gen:'按提示词生成或编辑图片。需要图片内容时连接「参考图」，只想沿用画幅时连接「比例」。',
 process:'打开上游图片进行编辑。点击「应用」保存编辑结果，再从右侧连接下游。',
 restoreImage:'自动跟随待修复图的比例，保留模型返回的像素尺寸。比例不符时图片仅存入历史，暂停工作流，不自动重试。',
 view:'预览上游图片，点击图片可放大。展开导出设置可选择下载格式和尺寸，不改变原图。',
 psd:'分析静态图片中的文字、形状和图像图层。补齐所需素材后，可导出分层 PSD。',
 branch:'选择输出文本 A 或 B。使用「优先 A，空时 B」时，只有 A 为空才会读取 B。',
 note:'记录思路或操作说明。便签只在画布上显示，不参与生成。'
}
const labels={restoreImage:['图片','待修复图'],psd:['','原图'],process:['编辑结果','图片'],describe:['提示词','图片'],extract:['风格','风格图'],series:['提示词','参考图 1'],album:['图片'],branch:['文本','文本 A','文本 B'],text:['提示词'],style:['风格'],ref:['图片'],recent:['图片'],join:['文本','文本 A','文本 B'],gen:['图片','提示词','风格','参考图','比例','保留内容','避免内容'],view:['输出','图片'],note:['']}
const depthLabels={blur:'原图模糊',outline:'描边强度'}
const defaultDepth=()=>({blur:5,outline:5})

const colors={t:'#76bafa',i:'#61dab5',r:'#f6c968'}
// Links store the destination port. Only the ratio input uses a second output.
const ratioPort=kinds.gen[5].indexOf('r')
const outputPort=(k,p)=>socketType(k,p)==='r'?-2:-1
function socketType(k,p){
 if(p===-2)return kinds[k][4]==='i'?'r':null
 if(k==='series'&&p>=0&&p<maxPrompts)return 'i'
 return p===-1?kinds[k][4]:kinds[k][5][p]
}
function outputColor(k,p){
 return ['style','extract'].includes(k)?kinds.style[2]:colors[socketType(k,p)]
}
function generatorSpec(graph,n,hasRef=hasImageInput(graph,n)){
 const ratioFrom=graph.links.find(([,to,p])=>to===n.id&&p===ratioPort)?.[0]
 const ui=uiSpec(n)
 const ratio=ratioFrom!=null?null:ui?.ratio??compositionRatio(n,hasRef)
 if(ui)ui.ratio=ratio
 return {ratioFrom,hasRef,ui,ratio}
}
function setStyle(n,name){
 n.style=name
 const preset=styleByName.get(name)
 n.presetPending=!preset&&name!=='自定义'
 n.presetSource=!!preset?.url
 if(name!=='自定义')n.text=preset?.text||''
}
function resolvePreset(n){
 if(!n.presetPending||n.text||!styleByName.has(n.style))return false
 setStyle(n,n.style)
 return true
}
const outputDefaults={outputType:'静态图',gifMethod:'本地合成',frames:'9',duration:'200'}
const hasPromptFields=k=>['text','describe','series'].includes(k)
const promptGroups={
 positive:{title:'正向提示词',open:'positiveOpen',placeholder:'输入希望出现的内容…',options:['主体突出','构图均衡','背景简洁','层次分明','细节清晰','质感真实','自然光影','柔和光线','色彩协调','浅景深','电影质感','留白充足','自定义']},
 negative:{title:'反向提示词',open:'advanced',placeholder:'输入不希望出现的内容…',options:['水印签名','品牌标志','多余文字','文字乱码','模糊噪点','过度锐化','过度饱和','杂乱背景','重复主体','肢体畸形','手指异常','成人色情内容','自定义']}
}
const maxPrompts=8
const maxReferences=5
const multiInput=(k,p)=>k==='gen'?p!==ratioPort:['series','join','branch','extract','describe'].includes(k)
const referenceRoles=[defaultRole,'角色','风格','构图','UI 布局']
const resizable=n=>kinds[n.k][4]==='t'||n.k==='note'
const nodeWidth=n=>n.size?.w??kinds[n.k][3]
const minNodeWidth=n=>n.k==='extract'?320:240
function resizedBox(n,[,,w,h],dx,dy){
 return {w:Math.max(minNodeWidth(n),Math.round(w+dx)),h:Math.max(1,Math.round(h+dy))}
}
function compositionRatio(n,hasRef){
 if(n.ratio==='参考图')return hasRef?'参考图':'1:1'
 if(hasRef&&!n.manualRatio&&['1:1','自动'].includes(n.ratio))return '参考图'
 return n.ratio
}
function promptLinks(n,index,graph=g){
 return graph.links.filter(([,to,p])=>to===n.id&&p===index)
}
// Only a direct prompt connection carries row images. Style and other text ports stay text-only.
function promptReferences(graph,n,iteration){
 if(n.k!=='gen')return []
 const refs=[]
 for(const [from,to,port] of graph.links){
  if(to!==n.id||port!==0)continue
  const list=graph.ns.find(node=>node.id===from)
  if(list.k!=='series')continue
  for(const [id] of promptLinks(list,iteration,graph))refs.push(graph.ns.find(node=>node.id===id))
 }
 return refs
}
function hasImageInput(graph,n,iteration){
 if(graph.links.some(([,to,port])=>to===n.id&&socketType(n.k,port)==='i'))return true
 if(iteration!=null)return promptReferences(graph,n,iteration).length>0
 if(n.k==='gen')for(let i=0;i<+n.batch;i++)if(promptReferences(graph,n,i).length)return true
 return false
}
const defaultExecution=k=>k==='restoreImage'?'始终生成':'自动缓存'
function node(k,x,y,id){
 const input=k==='series'?{prompts:['']}:{text:''}
 if(k==='style')setStyle(input,'复古旅行海报')
 if(k==='restoreImage')input.depthLevels=defaultDepth()
 if(k==='ref')input.describeFields=[]
 if(k==='describe')Object.assign(input,{describeField:'全部',describeRole:null,fromImage:false})
 if(k==='extract')Object.assign(input,{scope:defaultScope.slice(),focus:''})
 if(hasPromptFields(k))Object.assign(input,{positive:[],positiveText:'',negative:[],negativeText:''})
 return {id,k,x,y,condition:'优先 A，空时 B',execution:defaultExecution(k),role:defaultRole,...input,ratio:'1:1',quality:'自动',alpha:'不透明',batch:'1',last:'1',mode:'自动',...outputDefaults,avoid:'',keep:'',custom:'',format:'原图',width:'',height:'',compression:'92',prefix:'',sep:'换行'}
}
function albumSelection(album,view){
 const images=album.images||[]
 return images[view.albumIndex]??images[0]
}
// Output slots follow connection order, even when previews move on the canvas.
function previewIds(graph,id){
 return graph.links.filter(([a,b])=>a===id&&graph.ns.some(n=>n.id===b&&n.k=='view')).map(l=>l[1])
}
// A shared list shows enough slots for its largest consumer. Keep inactive text for later.
function promptCount(graph,list){
 let count=0
 for(const [from,to] of graph.links){
  if(from!==list.id)continue
  const gen=graph.ns.find(n=>n.id===to&&n.k==='gen')
  if(gen)count=Math.max(count,+gen.batch)
 }
 return count||list.prompts.length
}
function removePromptRow(graph,list,index){
 list.prompts.splice(index,1)
 graph.links=graph.links.filter(([,to,p])=>to!==list.id||p!==index)
 for(const link of graph.links)if(link[1]===list.id&&link[2]>index)link[2]--
}
function promptValues(list,count){
 return Array.from({length:count},(_,i)=>list.prompts[i]??'')
}
function replaceLinks(graph,links){
 const updated={ns:graph.ns,links}
 for(const gen of graph.ns.filter(n=>isGenerator(n))){
  const count=previewIds(updated,gen.id).length
  if(count!==previewIds(graph,gen.id).length)gen.batch=String(Math.max(1,Math.min(count,8)))
 }
 graph.links=links
}
function detachGroups(graph,ids){
 if(!graph.groups)return
 for(const group of graph.groups)group.ids=group.ids.filter(id=>!ids.has(id))
 graph.groups=graph.groups.filter(group=>group.ids.length>1)
}
function dropNodes(graph,ids,feedback){
 detachGroups(graph,ids)
 for(const id of ids)feedback?.delete(id)
 replaceLinks(graph,graph.links.filter(([a,b])=>!ids.has(a)&&!ids.has(b)))
 graph.ns=graph.ns.filter(n=>!ids.has(n.id))
}
function syncPreviews(graph,gen,feedback){
 const count=Number(gen.batch)
 if(!Number.isInteger(count)||count<1||count>8)return false
 const ids=previewIds(graph,gen.id)
 if(ids.length===count)return false
 if(ids.length>count){
  dropNodes(graph,new Set(ids.slice(count)),feedback)
  return true
 }
 const first=graph.ns.find(n=>n.id===ids[0])
 const x=first?.x??gen.x+kinds.gen[3]+92
 let y=first?.y??gen.y
 let id=Math.max(0,...graph.ns.map(n=>n.id))
 const step=664 // Expanded result with feedback, download button and gutter.
 const column=graph.ns.filter(n=>n.x<x+kinds.view[3]+24&&n.x+nodeWidth(n)+24>x).sort((a,b)=>a.y-b.y)
 for(let i=ids.length;i<count;i++){
  for(const other of column){
   if(other.y>=y+step)break
   y=Math.max(y,other.y+Math.max(other.advanced?900:step,(other.size?.h||0)+28))
  }
  const view=node('view',x,y,++id)
  graph.ns.push(view)
  graph.links.push([gen.id,id,0])
  y+=step
 }
 return true
}
function template(t=templates[0]){
 const ns=[],links=[],graph={name:t.name,ns,links}
 function put(k,x,y,title,props){
  const n=Object.assign(node(k,x,y,ns.length+1),{title},props)
  ns.push(n)
  return n
 }
 function link(a,b,port=0){links.push([a.id,b.id,port])}
 function group(name,...nodes){
  graph.groups??=[]
  graph.groups.push({name,ids:nodes.map(n=>n.id)})
 }
 function style(name,x,y){
  const n=put('style',x,y,name)
  setStyle(n,name)
  return n
 }
 function result(gen,title,props){
  const view=put('view',gen.x+430,gen.y,title,props)
  link(gen,view)
  syncPreviews(graph,gen)
  if(+gen.batch>1){
   previewIds(graph,gen.id).forEach((id,i)=>{
    const n=ns.find(n=>n.id===id)
    n.y=gen.y+i*740
    n.title='第 '+(i+1)+' 张预览'
   })
  }
  return view
 }
 const recipe=t.recipe
 if(!t.text&&!recipe){
  const ref=put('ref',0,0,'上传静态原图')
  if(t.format==='PSD')link(ref,put('psd',450,0,'分析并导出图层'))
  else link(ref,put('view',450,0,'下载 '+t.format,{advanced:true,format:t.format,width:t.width||'',compression:t.compression||'92'}))
  return graph
 }

 let prompt,look,variants
 const refs=[]
 let x=450,y=0
 if(recipe==='remake'){
  const original=put('ref',0,120,'分析用原图')
  prompt=put('describe',420,0,'反推画面内容',{fromImage:true,describeRole:defaultRole})
  look=put('extract',420,490,'提取媒介与配色')
  link(original,prompt)
  link(original,look)
  group('两路文字分析',prompt,look)
  x=950;y=200
 }else if(recipe==='repaint'||recipe==='expand'){
  const title=recipe==='repaint'?'上传后标注修改区域':'上传后拖出新画幅'
  refs.push(put('ref',0,0,title,{requiredEdit:recipe}))
 }else if(recipe==='character'){
  prompt=put('series',0,0,'三站场景列表',{prompts:[...t.lines]})
  refs.push(put('ref',0,450,'共用角色参考',{role:'角色'}))
 }else if(recipe){
  const batch=recipe==='album'
  if(recipe==='styles'){
   look=put('series',0,410,'水彩、版画与黏土',{prompts:[...t.lines]})
  }else{
   look=put('extract',0,410,'上传风格图并提取')
   x=680
  }
  prompt=put('text',0,0,'改绘要求',{text:t.text})
  refs.push(put(batch?'album':'ref',0,look.k==='series'?860:1120,batch?'批量上传内容图':'上传内容图'))
  y=recipe==='styles'?120:430
 }else{
  const title=t.extra?'场景与主体':t.variants?'共用画面要求':t.gif?'动作与循环要求':'画面要求'
  prompt=put('text',0,0,title,{text:t.text})
  if(t.extra){
   const light=put('text',0,420,'光线与镜头',{text:t.extra})
   const join=put('join',430,80,'合并画面描述')
   link(prompt,join)
   link(light,join,1)
   group('分段提示词',prompt,light)
   prompt=join
   x=880
  }
  let row=420
  if(t.variants){
   variants=put('series',0,row,'每张图的变化',{prompts:[...t.variants]})
   row+=450
  }
  if(t.style){
   look=style(t.style,t.extra?430:0,row)
   row+=410
  }
  for(const [i,title] of (t.refs||[]).entries()){
   refs.push(put('ref',0,row,title,{role:t.roles?.[i]??defaultRole}))
   row+=720
  }
  if(t.recent)refs.push(put('recent',0,row,'读取最近 '+t.recent+' 张',{last:t.recent}))
  if(refs.length>1)group('按编号上传参考图',...refs)
  if(row>1300)y=300
 }

 const gen=put('gen',x,y,t.next?'第一步生成底图':t.compare?t.style+'方案':t.name,{
  mode:refs.length?'编辑':recipe?'生成':'自动',ratio:t.ratio||(refs.length||recipe?'自动':'1:1'),
  batch:String(t.lines?.length||t.variants?.length||1),alpha:t.alpha||'不透明',keep:t.keep||'',avoid:t.avoid||''
 })
 if(t.gif)gen.outputType='GIF 动图'
 if(prompt)link(prompt,gen)
 if(variants)link(variants,gen)
 if(look)link(look,gen,1)
 for(const ref of refs)link(ref,gen,2)
 if(t.follow)link(refs[0],gen,ratioPort)
 const view=result(gen,t.next?'第一步底图':t.compare?t.style+'预览':t.gif?'循环动图预览':'预览与保存',{sample:!!t.sample,format:t.format||'原图'})
 if(t.compare){
  const second=put('gen',x,840,t.compare+'方案',{ratio:gen.ratio})
  link(prompt,second)
  link(style(t.compare,0,920),second,1)
  const output=result(second,t.compare+'预览')
  group('方案一',gen,view)
  group('方案二',second,output)
 }
 if(t.next){
  const instruction=put('text',view.x,760,'第二步编辑要求',{text:t.next})
  const edit=put('gen',view.x+500,260,t.nextGif?'第二步制作动图':'第二步场景精修',{mode:'编辑',ratio:'参考图'})
  if(t.nextGif)edit.outputType='GIF 动图'
  link(instruction,edit)
  link(view,edit,2)
  const output=result(edit,t.nextGif?'动图成品':'场景成品')
  group('第一步制作原图',gen,view)
  group('第二步使用底图',edit,output)
 }
 return graph
}
let g=template(),z=1,x=0,y=0,selected=new Set([3]),drag,panel='',jobs=[],tasks=[],stop=false,current='',config=JSON.parse(localStorage.flowConfig||'{}'),timer,db
const N=id=>g.ns.find(n=>n.id==id), clone=structuredClone, snap=()=>clone(g)
function workflowTab(graph,id=crypto.randomUUID(),source=null){
 return {id,graph,source,undo:[],redo:[],feedback:new Map(),attempts:[],retry:null}
}
let active=workflowTab(g,'draft'),tabs=[active],runningTab=null
let gifAvailable=false,localGifAvailable=false,uiLayoutAvailable=false,contentReviewAvailable=false,depthAvailable=false
const narrow=matchMedia('(max-width:720px)')
let focusedId=null
const focusSize=new ResizeObserver(()=>{
 if(focusedId!=null)frameNode(N(focusedId))
})
function toast(t,duration=3700){let a=$('#toast');a.textContent=t;a.hidden=false;clearTimeout(timer);timer=setTimeout(()=>a.hidden=true,duration)}
// Save only the changed graph. Switching tabs never copies embedded images.
function persistTabs(changed,closed,libraryKey){
 if(!db)return
 const tx=db.transaction('flows','readwrite'),store=tx.objectStore('flows')
 store.put({active:active.id,tabs:tabs.map(({id,source})=>({id,source}))},'workspace')
 if(changed)store.put(changed.graph,changed.id)
 if(closed)store.delete(closed.id)
 if(libraryKey)store.put(changed.graph,libraryKey)
 tx.oncomplete=()=>{
  if(changed)changed.failed=false
  if(libraryKey){
   if(panel==='flows')show('flows')
   toast('工作流已保存',1500)
  }
 }
 tx.onabort=()=>{
  if(changed)changed.failed=true
  toast('本地保存失败，请导出工作流 JSON')
 }
 tx.commit?.()
}
function save(){persistTabs(active)}
function log(){
 const {undo,redo}=active
 undo.push(snap());if(undo.length>55)undo.shift();redo.length=0;buttons()
}
function buttons(){$('#undo').disabled=!active.undo.length;$('#redo').disabled=!active.redo.length}
function back(from,to){
 if(!from.length)return
 to.push(snap())
 const name=g.name
 active.graph=g=from.pop()
 g.name=name
 if(active!==runningTab)active.feedback.clear()
 draw()
}
$('#undo').onclick=()=>back(active.undo,active.redo)
$('#redo').onclick=()=>back(active.redo,active.undo)
// Keep the menu above transformed nodes and inside the visible window.
document.addEventListener('basecoat:popover',e=>{
 const root=e.detail.source
 if(!root.matches('.select'))return
 const pop=root.querySelector('[data-popover]'),r=root.querySelector('button').getBoundingClientRect()
 const width=Math.min(innerWidth-16,Math.max(r.width,156))
 const below=innerHeight-r.bottom,above=r.top,up=below<280&&above>below
 Object.assign(pop.style,{width:width+'px',left:Math.max(8,Math.min(r.left,innerWidth-width-8))+'px',
  top:up?'auto':r.bottom+5+'px',bottom:up?innerHeight-r.top+5+'px':'auto'})
 pop.firstElementChild.style.maxHeight=Math.min(320,(up?above:below)-24)+'px'
 pop.showPopover()
 const observer=new MutationObserver(()=>{
  if(pop.getAttribute('aria-hidden')=='true'){observer.disconnect();pop.hidePopover()}
 })
 observer.observe(pop,{attributes:true,attributeFilter:['aria-hidden']})
})
function closeSelect(){
 $('.select>button[aria-expanded=true]')?.parentNode.close(false)
}
document.addEventListener('scroll',e=>{if(!e.target.closest?.('[data-popover]'))closeSelect()},true)
function options(v,arr,label=a=>a,disabled){
 return arr.map(a=>'<div role="option" data-value="'+esc(a)+'"'+(a===disabled?' aria-disabled="true"':'')+(a==v?' aria-selected="true"':'')+'>'+esc(label(a))+'</div>').join('')
}
function dropdown(title,value,items,attrs=''){
 return '<div class="select" '+attrs+'><button type="button" aria-label="'+esc(title)+'" aria-haspopup="listbox" aria-expanded="false"><span>'+esc(value)+'</span>'+icon('down')+'</button>'+
  '<div data-popover popover="manual" aria-hidden="true"><div role="listbox" aria-label="'+esc(title)+'">'+items+'</div></div><input type="hidden" value="'+esc(value)+'"></div>'
}
function field(n,key,title,arr,ph=''){
 if(arr)return '<div class="row">'+title+dropdown(title,n[key],options(n[key],arr),'data-key="'+key+'"')+'</div>'
 return '<label class="row">'+title+'<input class="input" type="text" data-key="'+key+'" placeholder="'+esc(ph)+'" value="'+esc(n[key])+'"></label>'
}
const btn=(a,t,i='')=>'<button class="btn full" data-variant="secondary" data-act="'+a+'">'+(i?icon(i):'')+t+'</button>'
// Keep large embedded files out of HTML. Only the active canvas owns these display URLs.
const previewURLs=new Map()
function syncPreviewURLs(nodes){
 if(!Uint8Array.fromBase64)return
 const used=new Set()
 for(const {src,id} of nodes){
  if(!src?.startsWith('data:image/'))continue
  used.add(src)
  if(previewURLs.has(src))continue
  const header=/^data:(image\/(?:png|jpeg|webp));base64,/.exec(src)
  if(!header)continue
  try{
   const bytes=Uint8Array.fromBase64(src.slice(header[0].length))
   previewURLs.set(src,URL.createObjectURL(new Blob([bytes],{type:header[1]})))
  }catch(err){
   if(!(err instanceof SyntaxError))throw err
   toast('节点 #'+id+' 的图片编码无效，请重新载入')
  }
 }
 for(const [src,url] of previewURLs)if(!used.has(src)){
  URL.revokeObjectURL(url)
  previewURLs.delete(src)
 }
}
const previewURL=src=>previewURLs.get(src)??src
function previewButton(src,label,kind=''){
 return '<div class="imageFrame"><button class="preview-open" data-act="open" title="'+label+'" aria-label="'+label+'"><img class="preview" alt="" src="'+esc(previewURL(src))+'">'+icon('expand')+'</button>'+
  '<div class="imageInfo"><span>'+kind+'</span><button data-act="copyMetric" title="复制分辨率" disabled></button><button data-act="copyMetric" title="复制宽高比" disabled></button></div></div>'
}
function toolButton(key,symbol,text,title=text){
 return '<button data-act="'+key+'" aria-label="'+title+'" title="'+title+'">'+icon(symbol)+text+'</button>'
}
function studioButtons(src,replace=false){
 if(!src||isGif(src))return replace?btn('upload','替换图片','swap'):''
 const actions=[['studio','edit','编辑','图像编辑'],['transfer','style','风格','风格迁移与提取'],['collect','bookmark','收藏','收藏图片']]
 if(replace)actions.push(['upload','swap','替换','替换图片'])
 return '<div class="nodeTools toolRow">'+actions.map(a=>toolButton(...a)).join('')+'</div>'
}
function editSummary(n){
 if(!n.edit)return ''
 const {w,h,items}=n.edit
 return '<div class="editSummary" title="生成时随参考图提交"><span>已应用</span><span>'+w+' × '+h+'</span><span>'+items.length+' 条标注</span></div>'
}
function promptSocket(n,index,caption){
 const label='参考图 '+(index+1)
 const linked=promptLinks(n,index).length
 return '<span class="portSide"><b class="sock '+(linked?'on':'')+'" data-p="'+index+'" title="'+label+'，仅用于第 '+(index+1)+' 条提示词" style="--color:'+colors.i+'"></b>'+caption+'</span>'
}
function promptList(n){
 const prompts=promptValues(n,promptCount(g,n))
 const count=prompts.length
 const fields=prompts.map((text,i)=>{
  const label='第 '+(i+1)+' 条提示词'
  const refs=promptLinks(n,i).map(([id])=>'<button data-act="unlinkPromptImage" data-id="'+id+'" title="断开图片节点 #'+id+'">#'+id+icon('unlink')+'</button>').join('')
  return '<div class="seriesField" data-row="'+i+'">'+promptSocket(n,i,i+1)+
   '<textarea class="textarea" rows="2" data-prompt="'+i+'" aria-label="'+label+'" placeholder="输入提示词…">\n'+esc(text)+'</textarea>'+
   '<button data-act="removePrompt" data-index="'+i+'" title="移除'+label+'" aria-label="移除'+label+'" '+(count===1?'disabled':'')+'>'+icon('trash')+'</button>'+
   (refs?'<div class="promptImages">'+refs+'</div>':'')+'</div>'
 }).join('')
 return '<div class="seriesFields">'+fields+'</div><div class="seriesFooter toolRow">'+
  '<button data-act="addPrompt" '+(count>=maxPrompts?'disabled':'')+'>'+icon('plus')+'添加提示词</button>'+
  '<span aria-live="polite">'+count+' / '+maxPrompts+'</span></div>'
}
const betaKind=k=>k==='psd'||k==='restoreImage'
const psdBeta='<span class="psd-beta">Beta</span>'
const psdBusy=new WeakSet()
const psdVersion=2
const psdNeedsImage=kind=>['asset','artText','background'].includes(kind)
const psdTypes={artText:'艺术字',background:'背景',asset:'PNG',transparent:'透明底',rect:'矩形',ellipse:'椭圆',icon:'图标',text:'文字'}
function psdCard(n){
 const layout=n.psd
 const analyze=btn('analyzePsd',layout?'重新分析图层':'分析图层','gen')
 if(!layout)return '<p>连接静态图片，分析文字、形状与透明素材。</p>'+analyze
 if(layout.version!==psdVersion)return '<p>旧方案未区分独立素材和本地绘制。请重新分析原图。</p>'+analyze
 let missing=0,generated=0
 const rows=layout.layers.map((layer,i)=>{
  const {kind,name,image}=layer
  const asset=psdNeedsImage(kind)
  if(asset)generated++
  if(asset&&!image)missing++
  const coords='x '+layer.left+' · y '+layer.top+' · '+layer.width+' × '+layer.height
  const label=kind==='text'?(layer.family==='sans'?'思源黑体':'思源宋体'):psdTypes[kind]
  const action=asset?'<button data-act="psdLayer" data-index="'+i+'">'+(image?'重绘':'生成')+'</button>':''
  const preview=image?'<button data-act="psdPreview" data-index="'+i+'"><img alt="查看图层" src="'+esc(image)+'"></button>':''
  return '<div class="psd-row">'+preview+'<span title="'+esc(layer.detail||name)+'">'+esc(layer.text||name)+'<small>'+esc(coords)+'</small></span><small>'+(asset?'ImageGen · ':'本地 · ')+label+'</small>'+action+'</div>'
 }).reverse().join('')
 const output=missing?btn('generatePsd','生成缺失素材 · '+missing+' 次','gen'):btn('exportPsd','导出分层 PSD','download')
 return '<p>'+layout.width+' × '+layout.height+' px · '+layout.layers.length+' 层 · ImageGen '+generated+' 张</p><div class="psd-list">'+rows+'</div>'+output+analyze
}
function promptFields(n,key){
 const {title,open,placeholder,options}=promptGroups[key]
 const selected=n[key]??[]
 const checks=options.map(label=>'<label><input type="checkbox" data-preset="'+key+'" value="'+label+'" '+(selected.includes(label)?'checked':'')+'>'+(label==='成人色情内容'?'色情内容':label)+'</label>').join('')
 return '<details class="prompt-group" data-open="'+open+'" '+(n[open]?'open':'')+'><summary>'+title+'<small>'+(selected.length||'')+'</small></summary>'+
  '<div class="prompt-options">'+checks+'</div><div '+(selected.includes('自定义')?'':'hidden')+'>'+
  '<textarea class="textarea" rows="2" data-key="'+key+'Text" aria-label="自定义'+title+'" placeholder="'+placeholder+'">'+esc(n[key+'Text'])+'</textarea></div>'+
  (key==='negative'?'<p '+(selected.includes('成人色情内容')?'':'hidden')+'>每张图生成前调用一次 Codex 检查内容，必要时改写，保留原稿。</p>':'')+'</details>'
}
function content(n){
 if(n.k==='series')return n.collapsed?'':promptList(n)
 const placeholder={text:'描述画面内容…',style:'描述风格…',describe:'反推后可修改提示词，也可直接输入。'}
 let f=(...a)=>field(n,...a),area='<textarea class="textarea" aria-label="'+kinds[n.k][0]+'" data-key="text" rows="'+(n.k=='style'?2:4)+'" placeholder="'+(placeholder[n.k]||'写下便签…')+'" '+(descriptionState(n)?'readonly':'')+'>'+esc(n.text)+'</textarea>'
 switch(n.k){
 case 'psd':return nodeModelControls(n)+psdCard(n)
 case 'process':return (n.src?previewButton(n.src,'预览编辑结果')+editSummary(n)+btn('process','继续编辑','edit'):'')+
  (!n.src||hasImageInput(g,n)?btn('processInput',n.src?'从当前输入图重新编辑':'编辑输入图','edit'):'')+
  '<p>点击「应用」更新输出。更换上游后可从当前输入图重新编辑。</p>'
 case 'branch':return f('condition','选择分支',['优先 A，空时 B','A','B'])
 case 'describe':return '<div class="recipeNode">'+analysisControls(n)+area+'</div>'
 case 'album':return btn('album',n.images?.length?'重新选择 · '+n.images.length+' 张':'选择多张图片','upload')+'<p>每轮使用一张，直连参考图端口。</p>'
 case 'extract':return styleCard(n,g.links.filter(([,id])=>id===n.id).length,g.links.some(([a,b,p])=>a===n.id&&p===1&&N(b).k==='gen'))
 case 'text':return area+'<div class="nodeTools toolRow">'+toolButton('polish','gen','优化','优化提示词')+
  toolButton('translate','translate','翻译','翻译提示词')+toolButton('collect','bookmark','收藏','收藏提示词')+'</div>'+'<div class="row"><span class="hint copyable" role="status"></span><span class="len">'+n.text.length+' 字</span></div>'
 case 'note':return area
 case 'style':return styleButton(n)+area+btn('collect','收藏风格','bookmark')
 case 'recent':return f('last','最近张数',['1','2','3','4','5'])+'<p>按生成时间从旧到新排列</p>'
 case 'join':return f('sep','分隔符',['换行','逗号','空格','无'])
 case 'ref':return n.src?
  '<div class="reference">'+previewButton(n.src,'放大参考图')+editSummary(n)+studioButtons(n.src,true)+
  f('role','参考用途',referenceRoles)+(isGif(n.src)?'':analysisControls(n))+'</div>':
  '<button class="full empty-upload" data-act="upload">'+icon('upload')+'选择图片或拖入画布</button>'
 case 'restoreImage':{
  return Object.entries(depthLabels).map(([key,label])=>
   '<label class="row depth-level">'+label+'<input type="range" min="1" max="10" data-depth="'+key+'" aria-label="'+label+'" value="'+n.depthLevels[key]+'"><output>'+n.depthLevels[key]+'</output></label>').join('')+
  f('keep','保留内容',null,'如人物五官、文字排版')+
  '<details '+(n.advanced?'open':'')+'><summary>'+icon('settings')+'高级选项</summary>'+
  f('execution','执行方式',['始终生成','复用预览','停用'])+'</details>'+
  '<button class="btn generate" data-act="generate">'+icon('gen')+'重建图片</button>'
 }
 case 'gen':{
  const gif=n.outputType=='GIF 动图'
  const {hasRef,ui,ratio,ratioFrom}=generatorSpec(g,n)
  const control=ratioFrom!=null?
   '<span data-ratio-source="'+ratioFrom+'" title="只传宽高比，断开后恢复手动设置">来自图片 #'+ratioFrom+'</span>':
   dropdown('构图比例',ratio,options(ratio,ratioOptions,undefined,hasRef?undefined:'参考图'),'data-key="'+(ui?'uiRatio':'ratio')+'"')
  const modes=[['自动','gen'],['生成','image'],['编辑','edit']].map(([mode,symbol])=>
   '<label><input type="radio" name="mode'+n.id+'" data-key="mode" value="'+mode+'" '+(n.mode==mode?'checked':'')+'><span>'+icon(symbol)+mode+'</span></label>')
  return '<div class="modes" role="group" aria-label="操作">'+modes.join('')+'</div>'+
   f('outputType','生成类型',['静态图','GIF 动图'])+(gif?'':uiControls(n,ui,hasRef))+
   (gif?f('gifMethod','合成方式',['本地合成','Codex 直出'])+f('frames','动画帧数',Array.from({length:15},(_,i)=>i+2))+
    '<label class="row">帧时长 ms<input class="input" type="number" min="20" max="2000" step="10" data-key="duration" value="'+esc(n.duration)+'"></label>'+
    '<p class="gif-tip"></p>':'')+
   '<div class="row">构图比例'+control+'</div>'+
   (ratio==='自定义'?(ui?f('uiPixels','自定义比例',null,'如 9:16 或 658×1553'):f('custom','目标尺寸',null,'如 1536×1024')):'')+
   (ui?'<p>比例用于指导构图，实际像素由模型决定。</p>':'')+
   f('quality','画质偏好',['自动','高','中','低'])+f('alpha','背景',['不透明','透明'])+
   '<div class="row"><span>'+(gif?'动图数量':'生成张数')+'</span><div class="stepper">'+
   '<button data-act="decrease" title="减少一张" '+(n.batch<=1?'disabled':'')+'>'+icon('minus')+'</button>'+
   dropdown(gif?'动图数量':'生成张数',n.batch,options(n.batch,['1','2','3','4','5','6','7','8']),'data-key="batch"')+
   '<button data-act="increase" title="增加一张" '+(n.batch>=8?'disabled':'')+'>'+icon('plus')+'</button></div></div>'+
   '<details '+(n.advanced?'open':'')+'><summary>'+icon('settings')+'高级选项</summary>'+f('execution','执行方式',['自动缓存','始终生成','复用预览','停用'])+f('keep','保留内容',null,'主体、布局等')+f('avoid','避免内容',null,'文字、水印等')+'<p>运行工作流时自动缓存会跳过输入未变的图片。点击下方按钮可重新生成。</p></details>'+
 '<button class="btn generate" data-act="generate" title="运行到此节点并更新预览">'+icon('gen')+(gif?'生成 GIF':'生成图片')+'</button>'
 }
 case 'view':{
 let src=n.src||(n.sample?'sample.png':'')
 const preview='<div class="preview-loading" aria-hidden="true">'+icon('gen')+'</div><div class="preview-result">'+
 (src?previewButton(src,'放大预览',n.sample?'示例图':isGif(src)?'GIF 动图':'生成结果'):'<div class="empty-preview">'+icon('image')+'等待生成</div>')+
 (n.results?.length>1?'<div class="row nodeTools toolRow">'+toolButton('prev','left','上一张')+'<span>'+(n.results.indexOf(n.src)+1)+' / '+n.results.length+'</span>'+toolButton('next','right','下一张')+'</div>':'')+'</div>'
 if(isGif(src))return preview+f('prefix','文件前缀',null,'日期时间戳')+btn('download','下载 GIF 动图','download')
 const compare=src&&n.generationCache?.image===src&&n.generationCache.before?btn('compareClean','修复前后对比','swap'):''
 return preview+compare+studioButtons(src)+editSummary(n)+
 '<details '+(n.advanced?'open':'')+'><summary>'+icon('download')+'导出设置 · '+esc(n.format)+'</summary>'+f('prefix','文件前缀',null,'日期时间戳')+f('format','格式',['原图','PNG','JPEG','WebP'])+(n.format=='原图'?'':f('width','宽度 px',null,'自动')+f('height','高度 px',null,'自动')+(['JPEG','WebP'].includes(n.format)?f('compression','质量 1–100'):'')+'<p>双边指定时等比留边。JPEG 使用白底。</p>')+'</details>'+(src?btn('download','下载图片','download'):'')
 }}
}
function card(n){
 const fields=hasPromptFields(n.k)?promptFields(n,'positive')+promptFields(n,'negative'):''
 let [title,i,c,,out,ins]=kinds[n.k],ports=''
 if(n.k==='series')ins=[]
 if(n.k==='describe'&&n.fromImage){
  const scope=n.describeField!=='全部'?n.describeField:''
  title=[(n.describeRole||defaultRole)+'反推',scope].filter(Boolean).join(' / ')
 }
 const grip=resizable(n)&&!n.collapsed?'<button type="button" class="nodeResize" aria-label="调整节点大小" title="拖动调整大小，方向键微调">'+icon('resize')+'</button>':''
 const size=n.size&&!n.collapsed?n.size:null
 const toggle=n.collapsed?'展开节点':'折叠节点'
 const fold='<button class="node-icon" data-act="collapse" title="'+toggle+'" aria-label="'+toggle+'" aria-expanded="'+(!n.collapsed)+'">'+icon(i)+'</button>'
 const outputs=socketType(n.k,-2)?2:out?1:0
 let rows=Math.max(ins.length,outputs)
 for(let p=0;p<rows;p++){
 let type=ins[p],links=g.links.filter(l=>l[1]==n.id&&l[2]==p),color=n.k=='gen'&&p==1?kinds.style[2]:colors[type]
 const portLabel=labels[n.k][p+1]
 let output=''
 if(p<outputs){
  const port=-1-p,label=p?'比例':labels[n.k][0]
  const on=g.links.some(([from,to,input])=>from===n.id&&outputPort(N(to).k,input)===port)
  const hint=p?'仅传递宽高比，不传图片':'点击添加下游节点，或拖动连线'
  output='<span class="portSide">'+label+'<b class="sock out '+(on?'on':'')+'" data-p="'+port+'" title="'+label+' · '+hint+'" style="--color:'+outputColor(n.k,port)+'"></b></span>'
 }
 ports+='<div class="port">'+(type?'<span class="portSide"><b class="sock '+(links.length?'on':'')+'" style="--color:'+color+'" data-p="'+p+'" title="'+portLabel+(links.length?' · 拖动改接，松到空白处断开'+(links.length>1?'最近一条':''):' · 拖动连线')+'，右键断开"></b>'+portLabel+(links.length>1?' ×'+links.length:'')+'</span>':'')+'<em></em>'+output+'</div>'
 }
 if(n.k==='series'){
  const count=promptCount(g,n)
  for(let j=n.collapsed?0:count;j<Math.max(count,n.prompts.length);j++){
   if(j>=count&&!promptLinks(n,j).length)continue
   ports+='<div class="port">'+promptSocket(n,j,'第 '+(j+1)+' 条参考图（已收起）')+'</div>'
   rows++
  }
 }
 return '<section id="n'+n.id+'" class="node'+(selected.has(n.id)?' selected':'')+(n.collapsed?' collapsed':size?' sized':'')+'" style="left:'+n.x+'px;top:'+n.y+'px;--node-width:'+nodeWidth(n)+'px;--port-count:'+rows+';--c:'+c+(size?';--node-height:'+size.h+'px':'')+'">'+
  '<h3 aria-description="'+esc(nodeTips[n.k])+'">'+fold+'<span class="node-title">'+esc(n.title||title)+'</span>'+(betaKind(n.k)?psdBeta:'')+'<small>#'+n.id+'</small><button data-act="more" aria-label="节点菜单" title="节点菜单">'+icon('more')+'</button></h3>'+
  '<div class="body">'+ports+'<div class="feedback" role="status" hidden></div>'+content(n)+fields+'</div>'+grip+'</section>'
}
function paintFeedback(){
 showTokens()
 for(const n of g.ns){
  const root=previewRoot(g,n)
  const source=previewSource(g,root)
  const extra=isGenerator(source)&&root.k=='view'&&previewIds(g,source.id).indexOf(root.id)>=+source.batch
  const state=extra?null:extracting.get(n)||descriptionState(n)||active.feedback.get(root.id)||active.feedback.get(source.id)
  const el=$('#n'+n.id),box=el.querySelector('.feedback')
  if(isGenerator(n))el.querySelector('.generate').disabled=!!runningTab
  if(n.k==='psd')for(const button of el.querySelectorAll('.body button[data-act]:not([data-act=psdPreview])')){
   button.disabled=!!runningTab||psdBusy.has(n)
   if(button.dataset.act==='psdLayer'){
    const current=state?.phase==='busy'&&state.layerIndex===Number(button.dataset.index)
    button.closest('.psd-row').classList.toggle('current',current)
   }
  }
  const phase=state?.phase||''
  if(el.dataset.phase!==phase)box.replaceChildren()
  el.dataset.phase=phase
  if(n.k=='text'){
   el.querySelector('.hint').textContent=state?.detail||''
   continue
  }
  box.hidden=!state
  if(!state)continue
  if(!box.firstChild)box.innerHTML='<div class="phase-label"></div><span></span><strong></strong><div class="track"><div></div></div><p class="copyable" tabindex="0"></p>'
  const {label,percent,detail,elapsed}=state
  const status=box.querySelector('.phase-label')
  status.textContent=status.title=label
  const meta=box.querySelector('span')
  const tokens=(isGenerator(n)||n.k==='psd')&&tokenSummary(active.attempts.filter(a=>a.nodeId==n.id))
  meta.textContent=elapsed!=null?elapsed+'s':tokens?.label||''
  meta.title=tokens?.detail||''
  box.querySelector('strong').textContent=percent==null?'':(elapsed==null?'':'预估 ')+percent+'%'
  const track=box.querySelector('.track')
  track.hidden=percent==null&&phase!=='busy'
  track.classList.toggle('indeterminate',percent==null)
  track.firstChild.style.width=percent==null?'':percent+'%'
  const message=box.querySelector('p')
  if(message.textContent!==(detail||''))message.textContent=detail||''
 }
}
function syncGifControls(){
 for(const el of all('[data-key="outputType"]')){
  const option=el.querySelector('[data-value="GIF 动图"]')
  const available=gifAvailable||localGifAvailable
  option.setAttribute('aria-disabled',String(!available))
  el.dataset.placeholder='GIF 动图'
  option.textContent=available?'GIF 动图':'GIF 动图（不可用）'
  const tip=el.closest('.body').querySelector('.gif-tip')
  if(tip)tip.textContent=get(el).gifMethod=='Codex 直出'?'实验功能 · 需服务端支持 GIF 直出':localGifAvailable?'一次生成分帧图，本地合成循环动图。':'本地合成需要 Pillow，请安装后重启应用。'
 }
}
function draw(persist=true){
 for(const n of g.ns)if(n.k==='style'&&resolvePreset(n))persist=true
 hideNodeTip()
 hideDepth()
 for(const id of selected)if(!N(id))selected.delete(id)
 function syncPreview(n){
  if(n.pinned)return
  const source=N(g.links.find(l=>l[1]==n.id)?.[0])
  if(source?.k=='view')syncPreview(source)
  if(source?.k==='album'){
   const results=source.images||[]
   if(!results[n.albumIndex])n.albumIndex=0
   const src=albumSelection(source,n)
   Object.assign(n,{src,sample:false,direct:true,results})
  }else if(source&&['ref','recent','view','process'].includes(source.k)){
   const src=source.k=='recent'?recentImages(1)[0]:source.src
   Object.assign(n,{src,sample:!!source.sample,direct:true,results:[]})
  }else if(n.direct){Object.assign(n,{direct:false,src:'',sample:false,results:[]})}
 }
 g.ns.filter(n=>n.k=='view').forEach(syncPreview)
 syncPreviewURLs(g.ns)
 $('#cards').innerHTML=g.ns.map(card).join('')
 refreshStyleWarnings().catch(err=>toast(err.message))
 refreshCollections()
 syncGifControls()
 if($('.modelChoice'))fetchStyleModels()
 paintFeedback()
 $('#summary').textContent=g.ns.length+' 个节点　'+g.links.length+' 条连接'
 all('.node details').forEach(el=>el.ontoggle=()=>{let n=get(el);if(n)n[el.dataset.open||'advanced']=el.open;lines()})
 all('.node .preview-open img').forEach(im=>{
  im.onload=()=>{
   const {naturalWidth:w,naturalHeight:h}=im
   const [size,ratio]=im.parentElement.nextElementSibling.querySelectorAll('button')
   size.textContent=w+'×'+h
   ratio.textContent=imageRatio(w,h)
   size.disabled=ratio.disabled=false
   const source=get(im)
   if(source&&socketType(source.k,-2)&&im.isConnected){
    for(const el of all('[data-ratio-source="'+source.id+'"]'))el.textContent='图片 #'+source.id+' · '+ratio.textContent
   }
  }
  if(im.complete&&im.naturalWidth)im.onload()
 })
 buttons()
 if(focusedId!=null)focusNode(N(focusedId))
 else transform()
 if(persist)save()
}
function get(el){return N(+el.closest('.node')?.id.slice(1))}
const genInputTips=[
 '连接主体、场景或编辑要求。多条文字按接线顺序合并。',
 '接收风格词、配色和材质描述。风格节点分析过的图片不会随文字传入。',
 '把图片内容交给生成器。可连接多张图，用各图片节点的「参考用途」区分作用。',
 '只读取宽高比，不传图片内容。批量图片逐张取比例，最近生成取最新一张，生成器取最后一张。断开后恢复原来的构图设置。',
 '把上游文字与高级选项里的保留内容合并，例如人物特征或原有布局。',
 '把上游文字与高级选项里的避免内容合并，例如水印、杂色。'
]
const fieldTips={
 role:'整体反推完整画面。角色反推会逐人描述位置、眼神、手势、体态和角度。要把图片交给生成器，还需要连接「参考图」。',
 last:'从已完成的生成记录中取图。多张图片会按生成时间从旧到新排列。',
 sep:'用换行、逗号或空格分隔各段文字。选择「无」会直接拼接。',
 condition:nodeTips.branch,
 useGlobalModel:'取消勾选后，可以单独设置当前节点使用的模型和思考强度。',
 model:'仅改变当前节点的分析模型，不改变 ImageGen 的生图模型。',
 effort:'调整当前模型的思考强度。较高强度可能需要更长时间。',
 focus:'说明希望重点分析的内容，例如角色的绘制方式。只分析已勾选的提取范围。',
 example:'用预设替换当前风格描述和色卡。',
 mode:'自动模式按输入生成。编辑模式需要连接参考图，并在提示词中说明要改动的部分。',
 outputType:'选择静态图或 GIF 动图。UI 设计规范只适用于静态图。',
 gifMethod:'本地合成会先生成分帧图，再合成为 GIF。直出需要模型支持。',
 frames:'一轮动画包含的画面数，配合帧时长决定播放速度。',
 duration:'每帧停留的毫秒数。数值越大，动画播放越慢。',
 uiType:'选择手机或电脑 UI 后，按平台的逻辑画布、字号和间距排版。',
 uiPlatform:'选择目标平台的排版规范。指定构图比例时保留逻辑宽度，按比例调整高度。',
 uiDensity:'控制页面内容的疏密。智能精简模式会按密度调整首屏文字数量。',
 uiCopy:'原文保留按规范重排已有文字。智能精简可删减，自动拟写用「自由生成」，逐行限定用「指定文字」。',
 uiText:'每行填写一条允许出现在画面上的文案，留空表示不显示文字。',
 uiPixels:'填入宽高比或像素对，例如 9:16 或 1080×1920。这里只取比例。',
 ratio:'按宽比高设置画幅。选择「参考图」跟随第一张参考图，实际输出像素由模型决定。',
 custom:'填写目标宽高，例如 1536×1024。模型返回的实际尺寸可能有偏差。',
 quality:'选择生成画质偏好。画质不会锁定输出像素。',
 alpha:'透明背景适合需要独立使用的主体。最终效果取决于模型输出。',
 batch:'每轮生成一张。多个预览按连线顺序接收各轮结果。',
 execution:'控制运行工作流时如何处理该节点。复用预览会沿用已有结果，停用会跳过生成。',
 keep:'写下需要保持不变的部分，例如角色造型、文案或构图。',
 avoid:'写下希望画面避开的内容，例如水印或多余文字。',
 prefix:'自定义下载文件的名称前缀，留空时用时间命名。',
 format:'只影响下载文件。选择原图可保留生成时的文件格式和尺寸。',
 width:'设置导出宽度。只填一边时等比缩放，两边都填时完整保留画面并补边。',
 height:'设置导出高度。只填一边时等比缩放，两边都填时完整保留画面并补边。',
 compression:'控制 JPEG 或 WebP 的导出质量。数值越高，文件通常越大。'
}
const scopeTips={
 媒介:'区分 2D 平面插画、2.5D 分层插画、3D 渲染或摄影，分别判断主体与界面组件。',
 配色:'提取七个代表色和各自用途。点击生成的色块可修改 HEX 色值。',
 材质:'提取各对象的表面质感，分开描述主体、卡片和控件。',
 光影:'提取光源、明暗、反射和投影，说明这些效果分别作用在哪些对象上。',
 构图:'说明主体的位置、画面比例和元素之间的空间关系。',
 镜头:'提取视角、景别与景深等镜头特征。',
 氛围:'提取画面的情绪、整体调性和视觉感受。',
 人物造型:'提取人物的外观、发型和服装等可复用特征。',
 文字排版:'提取字体、字号层级、行距和对齐方式。需要原文时请在加载图片的反推范围里选择「文案」。',
 'UI 布局':'提取页面分区、导航、组件层级、栅格和间距。'
}
function nodeEntryTip(button,kind){
 button.dataset.nodeKind=kind
 button.setAttribute('aria-description',nodeTips[kind])
}
function portSocket(target){
 return target?.closest('.portSide')?.querySelector('.sock')
}
function nodeTipContent(root,target){
 const kind=root.dataset.nodeKind||get(root).k
 const title=kinds[kind][0],about=nodeTips[kind]
 if(root.dataset.nodeKind)return [title,about]
 const port=portSocket(target)
 if(port){
  const p=+port.dataset.p
  const label=kind==='series'&&p>=0?'第 '+(p+1)+' 条参考图':kind==='view'&&p===-1?'图片':port.parentElement.textContent
  const connected=port.classList.contains('on')
  let help=about
  if(p===-2)help=genInputTips[ratioPort]
  if(kind==='gen'&&p>=0)help=genInputTips[p]
  if(kind==='view'&&p===-1)help='传递当前选中的原图。下载时设置的格式和尺寸不会影响下游。'
  const gesture=p<0?'点击端口添加下游节点，或拖动连线。':connected?'拖动可改接最近一条连线，右键断开此端口的所有连线。':'拖动端口连接上游节点。'
  return [label+(p<0?' · 输出':' · 输入'),help+gesture]
 }
 const label=target.closest('label')
 const input=label?.querySelector('input')
 if(input?.hasAttribute('data-scope'))return [input.value,scopeTips[input.value]]
 if(input?.hasAttribute('data-describe')){
  if(input.value==='文字排版')return [input.value,'可单独反推字体、字号层级、行距和对齐方式。取消时会同时取消「文案」。']
  if(input.value==='文案')return [input.value,'自动勾选「文字排版」。按位置逐块抄录可辨文字，保留原语言、标点和换行，与排版一起输出。']
  return [input.value,input.value==='全部'?'反推整张图的视觉提示词。需要逐字抄录时请勾选「文案」，会自动选中「文字排版」。':'按所选范围分别生成提示词节点。文案与文字排版共用一个节点。']
 }
 if(input?.hasAttribute('data-layout-plan'))return ['智能 UI 规划','先规划排版并绘制线框，再作为布局参考生图。可能增加一次模型调用。']
 const group=target.closest('.prompt-group')?.dataset.open
 if(target.closest('.scope summary'))return ['提取范围','勾选要分析的风格特征。调整范围后点击「提取风格」更新结果。']
 if(group==='describeOpen')return ['反推范围','选「全部」得到完整提示词，也可以分别提取主体、构图、光线等内容。']
 if(group==='positiveOpen')return ['正向提示词','勾选或补充画面需要具备的特点，会与主体描述一起提交。']
 if(group==='advanced')return ['反向提示词','勾选或填写需要避免的内容，生成时随提示词一起提交。']
 const field=target.closest('[data-key],[data-style-key]')||input||target.closest('.row')?.querySelector('[data-key],[data-style-key]')
 const key=field?.dataset.key||field?.dataset.styleKey
 const tip=fieldTips[key==='uiRatio'?'ratio':key]
 if(tip){
  const name=field.querySelector('button')?.getAttribute('aria-label')||field.getAttribute('aria-label')||label?.firstChild?.textContent.trim()
  return [name||title,tip]
 }
 const action=target.closest('[data-act]')?.dataset.act
 if(action==='extract')return ['提取风格','分析当前风格图并更新下方风格词。更换图片后需要重新提取。']
 if(action==='describe')return ['反推提示词','分析图片并写入可编辑的提示词。只有文字会传入下游提示词端口。']
 if(action==='generate')return [title,'运行到当前节点并更新对应预览。点击这里会重新生成。']
 if(action==='analyzePsd')return ['分析图层','识别文字、形状和需要单独生成的素材，先列出图层方案。']
 if(action==='generatePsd')return ['生成缺失素材','逐个生成尚未完成的图层素材，按钮上的次数是需要的生图调用数。']
 if(action==='exportPsd')return ['导出分层 PSD','把当前图层和素材合成为可在 Photoshop 中编辑的分层文件。']
 const native=target.closest('[title]')?.title
 if(native)return [title,native]
 return [title,about+(target.closest('h3')?' 双击标题聚焦节点。':'')]
}
function tipPosition(cursor,size,limit){
 const after=cursor+16
 const start=after+size<=limit-8?after:cursor-size-16
 return Math.max(8,Math.min(start,limit-size-8))
}
const nodeTip=$('#nodeTip')
let tipState
function hideNodeTip(){
 if(!tipState)return
 const {timer,titled,original}=tipState
 clearTimeout(timer)
 if(titled&&!titled.title)titled.title=original
 nodeTip.hidden=true
 tipState=null
}
function moveNodeTip(){
 const {x,y,width,height}=tipState
 nodeTip.style.transform='translate('+tipPosition(x,width,innerWidth)+'px,'+tipPosition(y,height,innerHeight)+'px)'
}
document.addEventListener('pointerover',e=>{
 const target=e.target,root=target.closest('.node,[data-node-kind]')
 if(!root||e.pointerType!=='mouse'||e.buttons||drag||
    target.closest('[data-popover],.depth-level,.colorEditor,.feedback,input:focus,textarea:focus'))return hideNodeTip()
 const follow=tipState?.root===root&&!nodeTip.hidden
 hideNodeTip()
 const [heading,body]=nodeTipContent(root,target)
 const titled=target.closest('[title]')
 tipState={root,x:e.clientX,y:e.clientY,titled,original:titled?.title}
 // Temporarily suppress the browser's second, stationary tooltip.
 if(titled)titled.title=''
 function reveal(){
  if(!target.isConnected||!target.getClientRects().length)return hideNodeTip()
  nodeTip.firstElementChild.textContent=heading
  nodeTip.lastElementChild.textContent=body
  nodeTip.hidden=false
  tipState.width=nodeTip.offsetWidth
  tipState.height=nodeTip.offsetHeight
  moveNodeTip()
 }
 if(follow)reveal()
 else tipState.timer=setTimeout(reveal,350)
})
document.addEventListener('pointermove',e=>{
 if(!tipState)return
 if(e.buttons||drag)return hideNodeTip()
 tipState.x=e.clientX
 tipState.y=e.clientY
 if(!nodeTip.hidden)moveNodeTip()
})
document.addEventListener('pointerout',e=>{
 if(tipState&&!tipState.root.contains(e.relatedTarget))hideNodeTip()
})
for(const event of ['pointerdown','pointercancel','keydown','scroll','wheel','dragstart','basecoat:popover']){
 document.addEventListener(event,hideNodeTip,{capture:true,passive:true})
}
window.addEventListener('blur',hideNodeTip)
window.addEventListener('resize',hideNodeTip)
function pos(e){let a=main.getBoundingClientRect();return [(e.clientX-a.left-x)/z,(e.clientY-a.top-y)/z]}
function point(id,p){let r=$('#n'+id+' [data-p="'+p+'"]').getBoundingClientRect();return pos({clientX:r.x+r.width/2,clientY:r.y+r.height/2})}
function wire([a,b],[c,d],color,l=''){
 let h=Math.max(55,Math.abs(c-a)*.48)
 return '<path d="M'+a+' '+b+' C'+(a+h)+' '+b+' '+(c-h)+' '+d+' '+c+' '+d+'" stroke="'+color+'" stroke-width="2" fill="none" opacity=".78" style="pointer-events:stroke;cursor:pointer" data-line="'+l+'"/>'
}
function groupBox(group){
 const [x,y,w,h]=bounds(group.ids.map(id=>nodeBox(N(id))))
 return [x-24,y-56,w+48,h+80]
}
function connectedMembers(graph,ids){
 const connected=new Set()
 for(const [from,to] of graph.links){
  connected.add(from)
  connected.add(to)
 }
 return new Set((graph.groups||[]).flatMap(group=>group.ids).filter(id=>ids.has(id)&&connected.has(id)))
}
function groupDrag(graph,nodes){
 const selected=new Set(nodes.map(({node})=>node.id))
 const attached=connectedMembers(graph,selected)
 const ids=new Set([...selected].filter(id=>!attached.has(id)))
 // Connected members move freely and resize their group, without changing membership.
 if(!ids.size)return
 const boxes=new Map()
 for(const group of graph.groups){
  if(!group.ids.every(id=>selected.has(id)))boxes.set(group,groupBox(group))
 }
 return {ids,boxes,attached}
}
function visibleGroupBox(group,move){
 if(!move||group.ids.some(id=>move.attached.has(id)))return groupBox(group)
 return move.boxes.get(group)??groupBox(group)
}
function dropGroup({boxes},[x,y]){
 let target
 for(const [group,[left,top,width,height]] of boxes){
  if(x>=left&&x<=left+width&&y>=top&&y<=top+height)target=group
 }
 return target
}
function finishGroupMove(graph,move,point){
 const target=dropGroup(move,point)
 if(target){
  const joining=new Set([...move.ids].filter(id=>!target.ids.includes(id)))
  if(!joining.size)return
  detachGroups(graph,joining)
  target.ids.push(...joining)
  return
 }
 const leaving=new Set()
 for(const group of move.boxes.keys()){
  for(const id of group.ids)if(move.ids.has(id))leaving.add(id)
 }
 if(leaving.size)detachGroups(graph,leaving)
}
const disconnectHint='请先断开节点的所有连线，再移出分组'
function drawGroups(){
 const layer=$('#groups')
 if(!g.groups?.length&&!layer.firstChild)return
 layer.innerHTML=(g.groups||[]).map((group,index)=>{
  const [left,top,width,height]=visibleGroupBox(group,drag?.membership)
  const state=drag?.dropGroup===group?' drop-target':''
  return '<div class="node-group'+state+'" style="left:'+left+'px;top:'+top+'px;width:'+width+'px;height:'+height+'px"><span data-group="'+index+'">'+icon('folder')+esc(group.name)+'</span></div>'
 }).join('')
}
function lines(){
 drawGroups()
 let s=g.links.map(([a,b,p],i)=>{
  const out=outputPort(N(b).k,p)
  return wire(point(a,out),g.links[i]===drag?.link?drag.end:point(b,p),outputColor(N(a).k,out),i)
 }).join('')
 if(drag?.type=='wire'&&!drag.link){let a=point(drag.id,drag.p),b=drag.end;s+=wire(...(drag.p<0?[a,b]:[b,a]),'var(--foreground)')}
 $('#lines').innerHTML=s
 highlightLinks()
}
function highlightLinks(){
 g.links.forEach(([,b],i)=>{
  const active=$('#n'+b).dataset.phase=='busy'
  $('#lines').children[i].classList.toggle('flowing',active)
 })
}
function nodeBox(n){
 const el=$('#n'+n.id)
 return [n.x,n.y,el.offsetWidth,el.offsetHeight]
}
function bounds(boxes=g.ns.map(nodeBox)){
 if(!boxes.length)return [0,0,500,400]
 const a=Math.min(...boxes.map(r=>r[0])),b=Math.min(...boxes.map(r=>r[1]))
 return [a,b,Math.max(...boxes.map(([x,,w])=>x+w))-a,Math.max(...boxes.map(([,y,,h])=>y+h))-b]
}
function transform(){
 const map=$('#map')
 if(!map.hasAttribute('hidden')){
  const boxes=g.ns.map(nodeBox),[a,b,w,h]=bounds(boxes)
  map.setAttribute('viewBox',[a-90,b-90,w+180,h+180].join(' '))
  map.innerHTML=boxes.map(([x,y,w,h],i)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="20" fill="'+kinds[g.ns[i].k][2]+'" opacity=".45"/>').join('')+'<rect stroke="#eee" fill="#ffffff08" stroke-width="7"/>'
 }
 moveViewport()
 lines()
}
// Camera changes only move the world and the minimap's viewport rectangle.
function moveViewport(){
 const map=$('#map')
 if(!map.hasAttribute('hidden')){
  const rect=map.lastElementChild
  rect.setAttribute('x',-x/z)
  rect.setAttribute('y',-y/z)
  rect.setAttribute('width',main.clientWidth/z)
  rect.setAttribute('height',main.clientHeight/z)
 }
 applyViewport()
}
function applyViewport(){
 world.style.transform='translate('+x+'px,'+y+'px) scale('+z+')'
 const spacing=Math.max(14,24*z)
 main.style.backgroundSize=spacing+'px '+spacing+'px';main.style.backgroundPosition=x+'px '+y+'px'
 const percent=$('#percent'),label=Math.round(z*100)+'%'
 if(percent.textContent!==label)percent.textContent=label
}
function framePosition(a,b,w,h,maxZoom){
 const mapHeight=$('#map').getBoundingClientRect().height
 const W=main.clientWidth,H=main.clientHeight-(mapHeight?mapHeight+20:0)
 const scale=Math.max(.1,Math.min(maxZoom,(W-(narrow.matches?36:78))/w,(H-132)/h))
 return [(W-w*scale)/2-a*scale,(H-h*scale)/2-b*scale,scale]
}
function frame(...args){
 ;[x,y,z]=framePosition(...args)
 transform()
}
let mapFrame
function clearFocus(){
 cancelAnimationFrame(mapFrame)
 focusedId=null
 focusSize.disconnect()
}
function fit(){clearFocus();frame(...bounds(),1.06)}
function frameNode(n){
 const card=$('#n'+n.id)
 frame(n.x,n.y,card.offsetWidth,card.offsetHeight,1.12)
}
function focusNode(n){
 if(!n)return fit()
 clearFocus()
 focusedId=n.id
 selectNodes([n.id])
 frameNode(n)
 focusSize.observe($('#n'+n.id))
}
function layout(){
 if(narrow.matches)focusNode(N([...selected][0])||g.ns.find(isGenerator)||g.ns[0])
 else fit()
}
function stepNode(delta){
 const index=g.ns.findIndex(n=>selected.has(n.id))
 if(g.ns.length)focusNode(g.ns[(Math.max(index,0)+delta+g.ns.length)%g.ns.length])
}
$('#previousNode').onclick=()=>stepNode(-1)
$('#nextNode').onclick=()=>stepNode(1)
let viewportFrame
function queueViewport(){
 if(viewportFrame)return
 clearFocus()
 closeSelect()
 viewportFrame=requestAnimationFrame(()=>{
  viewportFrame=null
  moveViewport()
 })
}
function zoom(v,a=main.clientWidth/2,b=main.clientHeight/2){
 const scale=Math.min(2.6,Math.max(.1,v))
 if(scale===z)return
 x=a-(a-x)*scale/z
 y=b-(b-y)*scale/z
 z=scale
 queueViewport()
}
$('#fit').onclick=fit;$('#percent').onclick=()=>zoom(1);$('#minus').onclick=()=>zoom(z/1.15);$('#plus').onclick=()=>zoom(z*1.15)
$('#mapToggle').onclick=e=>{
 const hidden=$('#map').toggleAttribute('hidden')
 e.currentTarget.setAttribute('aria-pressed',String(!hidden))
 if(focusedId!=null)frameNode(N(focusedId))
 else fit()
}
$('#map').onpointerdown=e=>{
 if(drag||canvasPinch||e.ctrlKey||e.button!==0)return
 e.preventDefault()
 const map=e.currentTarget
 map.setPointerCapture(e.pointerId)
 drag={type:'map',pointer:e.pointerId,ax:e.clientX,ay:e.clientY,x,y,inverse:map.getScreenCTM().inverse()}
}
function moveMap(d,e){
 // Transform a displacement without the SVG origin, preserving the grab offset.
 const delta=new DOMPoint(e.clientX-d.ax,e.clientY-d.ay,0,0).matrixTransform(d.inverse)
 x=d.x-delta.x*z
 y=d.y-delta.y*z
 queueViewport()
}
function centerMap(d){
 clearFocus()
 closeSelect()
 const p=new DOMPoint(d.ax,d.ay).matrixTransform(d.inverse)
 const dx=main.clientWidth/2-p.x*z-d.x,dy=main.clientHeight/2-p.y*z-d.y
 const start=performance.now()
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:180
 function step(now){
  const t=duration?Math.max(0,Math.min(1,(now-start)/duration)):1
  const ease=t*(2-t)
  x=d.x+dx*ease
  y=d.y+dy*ease
  moveViewport()
  if(t<1)mapFrame=requestAnimationFrame(step)
 }
 mapFrame=requestAnimationFrame(step)
}
const macCanvas=navigator.platform.startsWith('Mac')
let canvasPinch
function wheelZoomFactor(e,sensitivity){
 const delta=-e.deltaY*(e.deltaMode ? .06 : e.ctrlKey ? .01 : sensitivity)
 return Math.exp(Math.max(-.25,Math.min(.25,delta)))
}
main.onwheel=e=>{
 const modified=e.ctrlKey||e.metaKey
 if(!modified){
  if(e.target.closest('[data-popover],.psd-list,.feedback p'))return
  if(!macCanvas&&e.target.closest('.select'))return
  const input=e.target.closest('textarea')
  if(input&&(!macCanvas||input===document.activeElement||input.scrollHeight>input.clientHeight))return
 }
 e.preventDefault()
 if(drag||canvasPinch)return
 if(macCanvas&&!modified&&e.deltaMode===0&&!window.pixFlowMouseWheel){
  x-=e.deltaX
  y-=e.deltaY
  return queueViewport()
 }
 const r=main.getBoundingClientRect()
 zoom(z*wheelZoomFactor(e,.0015),e.clientX-r.left,e.clientY-r.top)
}
// WebKit reports cumulative magnification. Keep the initial point fixed throughout the pinch.
main.addEventListener('gesturestart',e=>{
 e.preventDefault()
 hideNodeTip()
 if(drag)return
 const r=main.getBoundingClientRect()
 const inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom
 canvasPinch={scale:z,x:inside?e.clientX-r.left:r.width/2,y:inside?e.clientY-r.top:r.height/2}
})
window.addEventListener('gesturechange',e=>{
 if(!canvasPinch)return
 e.preventDefault()
 if(!drag&&Number.isFinite(e.scale)&&e.scale>0)zoom(canvasPinch.scale*e.scale,canvasPinch.x,canvasPinch.y)
})
window.addEventListener('gestureend',e=>{
 if(canvasPinch)e.preventDefault()
 canvasPinch=null
})
window.addEventListener('blur',()=>{canvasPinch=null})
window.onresize=()=>{
 closeSelect()
 if(panel)show('',false)
 layout()
}
function valid(graph){
 let ids=new Set()
 for(let n of graph.ns){
 if(typeof n.k!='string'||!Object.hasOwn(kinds,n.k)||!Number.isSafeInteger(n.id)||ids.has(n.id)||!Number.isFinite(n.x)||!Number.isFinite(n.y))throw Error('节点数据无效')
 if(n.k==='ref'&&n.describeFields!==undefined)validateScopes(n.describeFields,descriptionFields,'反推范围')
 if(n.k==='describe'&&n.describeRole!=null&&!referenceRoles.includes(n.describeRole))throw Error('反推用途无效')
 if(n.k==='describe'&&n.fromImage!==undefined&&typeof n.fromImage!=='boolean')throw Error('反推来源无效')
 if(n.k==='describe'&&n.describeField!==undefined&&!descriptionOutputs.includes(n.describeField))throw Error('反推范围无效')
 if(n.k==='extract'&&n.styleSourceKey!==undefined&&n.styleSourceKey!=='unknown'&&(typeof n.styleSourceKey!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(n.styleSourceKey)))throw Error('风格图来源记录无效')
 if(n.k==='extract'&&n.focus!==undefined&&(typeof n.focus!=='string'||n.focus.length>200))throw Error('提取内容无效')
 if(n.k==='extract'&&n.scope!==undefined)validateScopes(n.scope,scopeOptions,'提取范围')
 if(isRebuild(n)&&Object.keys(depthLabels).some(key=>{
  const v=n.depthLevels?.[key]
  return !Number.isInteger(v)||v<1||v>10
 }))throw Error('模糊和描边强度无效')

 if(n.k==='gen'){
  if(n.manualRatio!==undefined&&typeof n.manualRatio!=='boolean')throw Error('构图比例选择无效')
  if(n.uiType!==undefined&&!['无',...Object.keys(uiPlatforms)].includes(n.uiType))throw Error('设计规范无效')
  if(n.uiPlatform!==undefined&&!uiPlatforms[n.uiType]?.includes(n.uiPlatform))throw Error('界面平台无效')
  if(n.uiDensity!==undefined&&!Object.keys(uiDensity).includes(n.uiDensity))throw Error('信息密度无效')
  if(n.uiCopy!==undefined&&!uiCopy.includes(copyMode(n)))throw Error('文案模式无效')
  if(n.uiRatio!==undefined&&!ratioOptions.includes(n.uiRatio))throw Error('UI 构图比例无效')
  if(n.uiPixels!==undefined&&typeof n.uiPixels!=='string')throw Error('输出尺寸无效')
  if((n.uiText!==undefined&&typeof n.uiText!=='string')||(n.uiSmart!==undefined&&typeof n.uiSmart!=='boolean'))throw Error('UI 设计参数无效')
 }
 if(hasPromptFields(n.k)){
  for(const [key,{title,options}] of Object.entries(promptGroups)){
   const selected=n[key],custom=n[key+'Text']
   if(selected!==undefined&&(!Array.isArray(selected)||new Set(selected).size!==selected.length||selected.some(v=>!options.includes(v))))throw Error(title+'选项无效')
   if(custom!==undefined&&typeof custom!=='string')throw Error('自定义'+title+'无效')
  }
 }
 if(n.useGlobalModel!==undefined&&typeof n.useGlobalModel!=='boolean')throw Error('节点模型开关无效')
 if([n.model,n.effort].some(v=>v!==undefined&&typeof v!=='string'))throw Error('节点模型设置无效')
 if(n.collapsed!==undefined&&typeof n.collapsed!=='boolean')throw Error('节点折叠状态无效')
 if(n.size!==undefined&&(!resizable(n)||!Number.isSafeInteger(n.size?.w)||!Number.isSafeInteger(n.size?.h)||n.size.w<minNodeWidth(n)||n.size.h<1))throw Error('节点尺寸无效')
 if(n.requiredEdit!==undefined&&(n.k!=='ref'||!['repaint','expand'].includes(n.requiredEdit)))throw Error('原图编辑要求无效')
 ids.add(n.id)
 if(isGenerator(n)&&(!Number.isInteger(+n.batch)||n.batch<1||n.batch>maxPrompts))throw Object.assign(Error('张数范围 1–'+maxPrompts),{nodeId:n.id})
 if(n.k==='series'&&(!Array.isArray(n.prompts)||!n.prompts.length||n.prompts.length>maxPrompts||n.prompts.some(p=>typeof p!=='string')))throw Error('提示词列表需要 1–'+maxPrompts+' 条文本')
 if(n.albumIndex!=null&&(n.k!=='view'||!Number.isInteger(n.albumIndex)||n.albumIndex<0||n.albumIndex>=maxPrompts))throw Error('批量图片预览位置无效')
 if(n.k==='recent'&&n.last!=null&&(!Number.isInteger(+n.last)||+n.last<1||+n.last>5))throw Error('最近生成张数范围 1–5')
 if(n.k==='album'&&n.images!=null&&(!Array.isArray(n.images)||n.images.length>8||n.images.some(src=>typeof src!=='string'||!/^data:image\/(png|webp|jpeg);base64,/.test(src))))throw Error('批量图片格式无效')
 if(n.edit!=null){
  if(!['ref','process','view'].includes(n.k)||!n.src)throw Error('编辑数据缺少原图')
  checkEdit(n.edit)
 }
 if(n.src&&typeof n.src!='string')throw Error('图片无效')
 if(n.src&&!/^(data:image\/(png|webp|jpeg|gif);base64,|(?:[a-f0-9]{32}|[0-9]{8}\+?[0-9]{13})\.(png|jpg|webp|gif)$)/.test(n.src))throw Error('图片来源无效')
 }
 if(graph.groups!==undefined){
  if(!Array.isArray(graph.groups))throw Error('分组列表无效')
  const grouped=new Set()
  for(const group of graph.groups){
   if(typeof group?.name!=='string'||!group.name.trim()||!Array.isArray(group.ids)||group.ids.length<2)throw Error('分组信息无效')
   for(const id of group.ids){
    if(!ids.has(id)||grouped.has(id))throw Error('分组成员缺失或重复')
    grouped.add(id)
   }
  }
 }
 let find=id=>graph.ns.find(n=>n.id===id)
 let seen=new Set()
 for(let [a,b,p] of graph.links){
 if(!ids.has(a)||!ids.has(b)||!Number.isInteger(p)||p<0)throw Error('请连接同类型端口')
 const dest=find(b),type=socketType(dest.k,p)
 if(!type||socketType(find(a).k,outputPort(dest.k,p))!==type)throw Error('请连接同类型端口')
 if(dest.k==='series'&&p>=Math.max(dest.prompts.length,promptCount(graph,dest)))throw Error('提示词参考图缺少对应条目')
 const key=b+':'+p+(multiInput(dest.k,p)?':'+a:'')
 if(seen.has(key))throw Error('输入端口重复')
 seen.add(key)
 }
 let stack=new Set(),done=new Set()
 function visit(id){
 if(stack.has(id))throw Error('不能循环连接')
 if(done.has(id))return
 stack.add(id);graph.links.filter(l=>l[1]==id).forEach(l=>visit(l[0]));stack.delete(id);done.add(id)
 }
 ids.forEach(visit)
}
function previewInUse(id){
 return N(id)?.pinned||g.links.some(([from])=>from===id)
}
function syncLists(source,{previousCount,removedIndex,count=source.prompts?.length,target}={}){
 if(!['album','series'].includes(source.k))return
 if(source.k==='album')count=source.images?.length
 if(!count||count>maxPrompts)return
 for(const [id,b] of g.links){
  if(id!==source.id||target!=null&&target!==b)continue
  const gen=N(b)
  if(!isGenerator(gen)||+gen.batch===count)continue
  if(+gen.batch>count){
   if(+gen.batch!==previousCount)continue
   if(source.k==='album'&&g.links.some(([a,to])=>to===b&&a!==id&&['album','series'].includes(N(a).k)))continue
   const ids=previewIds(g,b)
   const removed=removedIndex!=null&&ids.length===previousCount?[ids[removedIndex]]:ids.slice(count)
   if(removed.some(previewInUse))continue
   if(removed.length){
    dropNodes(g,new Set(removed),active.feedback)
    continue
   }
  }
  gen.batch=String(count)
  syncPreviews(g,gen,active.feedback)
 }
}
function linksWith(base,a,b,p,previous){
 // Keep output slot order when moving a preview connection.
 const multiple=multiInput(N(b)?.k,p)
 if(!previous&&base.some(([from,to,port])=>from===a&&to===b&&port===p))return base
 const links=[]
 for(const link of base){
  if(link===previous)links.push([a,b,p])
  else if(link[1]!==b||link[2]!==p||(multiple&&link[0]!==a))links.push(link)
 }
 if(!previous)links.push([a,b,p])
 return links
}
function linkNodes(a,b,p,newNode=false,previous){
 const links=linksWith(g.links,a,b,p,previous)
 if(links===g.links)return
 if(!newNode){valid({...g,links});log()}
 const source=N(a)
 const dest=N(b)
 if(dest.k==='view'&&!dest.pinned&&!g.links.some(([from,to])=>from===a&&to===b)){
  delete dest.albumIndex
  if(isGenerator(source))Object.assign(dest,{src:'',sample:false,results:[],generationCache:null})
 }
 if(dest.k==='series'&&p>=dest.prompts.length)dest.prompts=promptValues(dest,p+1)
 const count=source.k==='series'?promptCount(g,source):undefined
 replaceLinks(g,links)
 syncLists(source,{count,target:b})
}
function connect(a,b,p,previous,out){
 if(out!=null&&out!==outputPort(N(b).k,p))throw Error('请连接同类型端口')
 linkNodes(a,b,p,false,previous)
 draw()
}
function add(k,at,copy,from){
 clearFocus()
 log();let id=Math.max(0,...g.ns.map(n=>n.id))+1,[a,b]=at||[(main.clientWidth/2-x)/z-130,(main.clientHeight/2-y)/z-80]
 if(from){
  for(const other of g.ns){
   if(other.x<a+kinds[k][3]+24&&other.x+nodeWidth(other)+24>a)
    b=Math.max(b,other.y+$('#n'+other.id).offsetHeight+36)
  }
 }else while(g.ns.some(n=>Math.abs(n.x-a)<25&&Math.abs(n.y-b)<25)){a+=35;b+=35}
 let n=Object.assign(node(k,a,b,id),copy,{id,x:a,y:b})
 if(k==='describe'&&from&&!from.reverse&&N(from.id)?.k==='ref'){
  n.fromImage=true
  n.describeRole=N(from.id).role
 }
 g.ns.push(n)
 if(from?.reverse)linkNodes(id,from.id,from.port,true)
 else if(from)linkNodes(from.id,id,from.port,true)
 if(isGenerator(n))syncPreviews(g,n)
 selected=new Set([id])
 draw()
 if(panel&&matchMedia('(max-width:1100px)').matches)show('')
 if(narrow.matches)focusNode(n)
 else if(from)fit()
 return n
}
function remove(ids){
 if(!ids.size)return
 log()
 dropNodes(g,ids,active.feedback)
 draw()
}
let nodeClipboard
function selectedGraph(){
 return {
  ns:g.ns.filter(n=>selected.has(n.id)),
  links:g.links.filter(([a,b])=>selected.has(a)&&selected.has(b)),
  groups:(g.groups||[]).filter(group=>group.ids.every(id=>selected.has(id)))
 }
}
function insertNodes(source,dx,dy){
 const {ns,links,groups}=clone(source)
 if(!ns.length)return
 clearFocus()
 log()
 const ids=new Map()
 let next=Math.max(0,...g.ns.map(n=>n.id))+1
 while(ns.some(n=>g.ns.some(other=>Math.abs(n.x+dx-other.x)<25&&Math.abs(n.y+dy-other.y)<25))){
  dx+=35;dy+=35
 }
 for(const n of ns){
  ids.set(n.id,next)
  g.ns.push({...n,id:next++,x:n.x+dx,y:n.y+dy})
 }
 for(const [a,b,port] of links)g.links.push([ids.get(a),ids.get(b),port])
 for(const group of groups){
  g.groups??=[]
  const name=g.groups.some(item=>item.name===group.name)?group.name+' 副本':group.name
  g.groups.push({name,ids:group.ids.map(id=>ids.get(id))})
 }
 selected=new Set(ids.values())
 draw()
}
function duplicateSelection(){
 const graph=selectedGraph()
 if(graph.ns.length===1){
  const [n]=graph.ns
  return add(n.k,[n.x+35,n.y+35],clone(n))
 }
 insertNodes(graph,35,35)
}
async function copyNodes(event){
 const graph=selectedGraph()
 if(!graph.ns.length)return
 // Keep embedded images and prompts inside this window. Only a marker leaves the app.
 const marker='Codex PixFlow · '+graph.ns.length+' 个节点 · '+crypto.randomUUID()
 nodeClipboard={graph:clone(graph),box:bounds(graph.ns.map(nodeBox)),marker}
 try{
  if(event?.clipboardData){
   event.preventDefault()
   event.clipboardData.setData('text/plain',marker)
  }else await navigator.clipboard.writeText(marker)
  toast('已复制 '+graph.ns.length+' 个节点')
 }catch{
  toast('无法写入系统剪贴板，请右击画布选择「粘贴节点」')
 }
}
function pasteNodes(at){
 const {graph,box:[left,top,w,h]}=nodeClipboard
 const [px,py]=at||[(main.clientWidth/2-x)/z-w/2,(main.clientHeight/2-y)/z-h/2]
 menu.hidden=true
 insertNodes(graph,px-left,py-top)
}
function menuButton([title,action,symbol,kind]){
 const button=document.createElement('button')
 if(kind)nodeEntryTip(button,kind)
 button.innerHTML=(symbol?icon(symbol):'')+esc(title)+(betaKind(kind)?psdBeta:'')
 if(action)button.onclick=()=>{menu.hidden=true;action()}
 return button
}
function popup(e,items){
 showMenu(e,items.map(menuButton))
}
function showMenu(e,buttons){
 menu.hidden=false
 menu.replaceChildren(...buttons)
 menu.style.left=Math.max(0,Math.min(innerWidth-menu.offsetWidth-6,e.clientX))+'px'
 menu.style.top=Math.max(0,Math.min(innerHeight-menu.offsetHeight-6,e.clientY))+'px'
}
menu.onkeydown=e=>{
 if(!['ArrowUp','ArrowDown'].includes(e.key))return
 e.preventDefault()
 const buttons=[...e.target.parentElement.querySelectorAll(':scope > button')]
 const next=buttons.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)
 buttons[(next+buttons.length)%buttons.length].focus()
}
function picker(e,anchor){
 const at=e&&pos(e)
 const sub=document.createElement('div')
 sub.className='node-submenu'
 sub.hidden=true
 let current
 function expand(button,keys){
  current?.setAttribute('aria-expanded','false')
  current=button
  button.setAttribute('aria-expanded','true')
  sub.replaceChildren(...keys.map(k=>menuButton([kinds[k][0],()=>add(k,at),kinds[k][1],k])))
  sub.hidden=false
  const box=menu.getBoundingClientRect()
  const right=box.right+sub.offsetWidth<=innerWidth-6
  const left=right?box.right-2:box.left-sub.offsetWidth+2
  sub.style.left=Math.max(4,left)+'px'
  sub.style.top=Math.max(4,Math.min(button.getBoundingClientRect().top-8,innerHeight-sub.offsetHeight-6))+'px'
 }
 const groups=nodeGroups.map(([title,symbol,keys])=>{
  const button=menuButton([title,null,symbol])
  button.setAttribute('aria-expanded','false')
  button.insertAdjacentHTML('beforeend',icon('right'))
  button.onmouseenter=()=>expand(button,keys)
  button.onclick=()=>{expand(button,keys);sub.firstChild.focus()}
  button.onkeydown=event=>{
   if(event.key==='ArrowRight'){event.preventDefault();button.click()}
  }
  return button
 })
 if(nodeClipboard){
  const paste=menuButton(['粘贴节点',()=>pasteNodes(at),'copy'])
  paste.onmouseenter=()=>{
   current?.setAttribute('aria-expanded','false')
   sub.hidden=true
  }
  groups.push(paste)
 }
 sub.onkeydown=event=>{
  if(event.key==='ArrowLeft'||event.key==='Escape'){
   event.preventDefault()
   sub.hidden=true
   current.setAttribute('aria-expanded','false')
   current.focus()
  }
 }
 showMenu(e||anchor||{clientX:innerWidth/2-95,clientY:innerHeight/2-120},[...groups,sub])
 if(!e)groups[0].focus()
}
function ask(title,action,value){
 const d=document.createElement('dialog')
 d.className='ask'
 d.setAttribute('aria-labelledby','question')
 d.innerHTML='<form method="dialog"><h3 id="question">'+esc(title)+'</h3>'+
  (value===undefined?'':'<input class="input" aria-labelledby="question" required autofocus value="'+esc(value)+'">')+
  '<div><button class="btn" type="button" data-variant="outline">取消</button><button class="btn" value="ok"'+(action=='删除'?' data-variant="destructive"':'')+'>'+action+'</button></div></form>'
 document.body.append(d)
 return new Promise(resolve=>{
  const input=d.querySelector('input')
  d.querySelector('button').onclick=()=>d.close()
  d.onclose=()=>{d.remove();resolve(d.returnValue=='ok'?(input?.value??true):null)}
  d.showModal()
  input?.select()
 })
}
// Workflow links form a DAG. Place each node after its rightmost selected input.
function arrangeNodes(graph,ids){
 const nodes=graph.ns.filter(n=>ids.has(n.id)).sort((a,b)=>a.y-b.y||a.x-b.x)
 const inputs=new Map()
 for(const [from,to] of graph.links){
  if(!ids.has(from)||!ids.has(to))continue
  if(!inputs.has(to))inputs.set(to,[])
  inputs.get(to).push(from)
 }
 const depth=new Map()
 function column(id){
  if(!depth.has(id))depth.set(id,inputs.has(id)?1+Math.max(...inputs.get(id).map(column)):0)
  return depth.get(id)
 }
 const boxes=nodes.map(nodeBox)
 const [left,top]=bounds(boxes)
 const gridWidth=Math.ceil(Math.sqrt(nodes.length))
 const widths=[],heights=[],positions=[]
 nodes.forEach((n,i)=>{
  const col=inputs.size?column(n.id):i%gridWidth
  const row=Math.floor(i/gridWidth)
  const [,,w,h]=boxes[i]
  widths[col]=Math.max(widths[col]||0,w)
  heights[row]=Math.max(heights[row]||0,h)
  positions.push({n,col,row,h})
 })
 const xs=[left],ys=[top],bottom=[]
 for(const w of widths)xs.push(xs.at(-1)+w+(inputs.size?88:36))
 for(const h of heights)ys.push(ys.at(-1)+h+36)
 for(const {n,col,row,h} of positions){
  n.x=xs[col]
  n.y=inputs.size?(bottom[col]??top):ys[row]
  bottom[col]=n.y+h+36
 }
}
function actions(e,n,groupHeader=false){
 if(!selected.has(n.id))selectNodes([n.id])
 const ids=new Set(selected)
 const items=[]
 const group=g.groups?.find(item=>item.ids.includes(n.id))
 if(ids.size>1&&!(group?.ids.length===ids.size&&group.ids.every(id=>ids.has(id)))){
  items.push(['创建分组',()=>{
   if(connectedMembers(g,ids).size)return toast(disconnectHint)
   log()
   detachGroups(g,ids)
   const groups=g.groups??=[]
   let i=1
   while(groups.some(item=>item.name==='分组 '+i))i++
   groups.push({name:'分组 '+i,ids:[...ids]})
   draw()
  },'folder'])
 }
 if(ids.size>1)items.push(['自动整理',()=>{
  clearFocus()
  log()
  arrangeNodes(g,ids)
  draw()
 },'nodes'])
 if(groupHeader&&group){
  items.push(['重命名分组',async()=>{
   const name=(await ask('分组名称','保存',group.name))?.trim()
   if(name&&name!==group.name){log();group.name=name;draw()}
  },'pencil'],['解散分组',()=>{
   log()
   g.groups=g.groups.filter(item=>item!==group)
   draw()
  },'unlink'])
 }
 if(ids.size===1)items.push(['重命名',async()=>{
  const name=await ask('节点名称','保存',n.title||kinds[n.k][0])
  if(name){log();n.title=name;draw()}
 },'pencil'])
 items.push([ids.size>1?'复制 '+ids.size+' 个节点':'复制节点',copyNodes,'copy'],
  ['创建副本',duplicateSelection,'copy'],
  [ids.size>1?'断开 '+ids.size+' 个节点的连接':'断开所有连接',()=>{
   log()
   replaceLinks(g,g.links.filter(([a,b])=>!ids.has(a)&&!ids.has(b)))
   draw()
  },'unlink'],
  [ids.size>1?'删除 '+ids.size+' 个节点':'删除节点',()=>remove(ids),'trash'])
 popup(e,items)
}
function dropWire(e,d,id){
 if(d.p>=0)return connect(id,d.id,d.p)
 const target=N(id),type=socketType(N(d.id).k,d.p)
 if(target.k==='series'&&type==='i'){
  const row=e.target.closest('.seriesField')
  if(row)return connect(d.id,id,+row.dataset.row,d.link)
  return popup(e,promptValues(target,promptCount(g,target)).map((_,i)=>['第 '+(i+1)+' 条参考图',()=>connect(d.id,id,i,d.link)]))
 }
 const ports=kinds[target.k][5].flatMap((t,p)=>t===type?[p]:[])
 if(!ports.length)throw Error('没有匹配的输入端口')
 const preferred=target.k==='gen'&&['style','extract'].includes(N(d.id).k)?1:ports[0]
 const before=g.links
 connect(d.id,id,preferred,d.link)
 if(ports.length===1)return
 const connected=g.links
 popup(e,ports.map(p=>[labels[target.k][p+1]+(p===preferred?' · 已连接':''),()=>{
  if(p===preferred||g.links!==connected)return
  // Restore the displaced input without disconnecting previews added on the first drop.
  const outputs=connected.filter(l=>l[0]===id&&!before.includes(l))
  replaceLinks(g,linksWith(before.concat(outputs),d.id,id,p,d.link))
  draw()
 }]))
}
function nextNode(e,source,p){
 const reverse=p>=0
 const type=socketType(source.k,p)
 const choices=[]
 for(const [key,[name,symbol,,width,,inputs]] of Object.entries(kinds)){
  if(reverse){
   if(socketType(key,outputPort(source.k,p))!==type)continue
   const at=[source.x-width-90,source.y]
   choices.push([name,()=>add(key,at,null,{id:source.id,port:p,reverse}),symbol,key])
  }else{
   const at=[source.x+nodeWidth(source)+90,source.y]
   inputs.forEach((input,port)=>{
    if(input===type)choices.push([name+' · '+labels[key][port+1],()=>add(key,at,null,{id:source.id,port}),symbol,key])
   })
  }
 }
 popup(e,choices)
}
main.ondblclick=e=>{
 if(e.target.closest('.preview-open'))return
 if(e.target==main)picker(e)
 else if(e.target.closest('h3')&&!e.target.closest('button'))focusNode(get(e.target))
}
// WebKit and Chromium can dispatch contextmenu on different sides of pointerup.
// For a canvas right press, only finishDrag decides between menu and marquee.
let canvasRightPress=false
main.oncontextmenu=e=>{
 if(canvasRightPress&&e.button===2){e.preventDefault();return}
 const group=g.groups?.[e.target.dataset.group]
 if(group){
  e.preventDefault()
  selectNodes(group.ids)
  return actions(e,N(group.ids[0]),true)
 }
 const n=get(e.target)
 if(n&&selected.size>1&&selected.has(n.id)){
  e.preventDefault()
  return actions(e,n)
 }
 if(e.target.closest('input,textarea,.copyable'))return
 e.preventDefault()
 const p=portSocket(e.target)?.dataset.p,l=e.target.dataset.line
 if(p!=null||l!=null){
  log()
  replaceLinks(g,g.links.filter(([a,b,input],i)=>p==null?i!=l:+p<0?a!==n.id||outputPort(N(b).k,input)!==+p:b!==n.id||input!==+p))
  draw()
 }
 else if(n)actions(e,n);else picker(e)
}
document.addEventListener('pointerdown',e=>{
 cancelAnimationFrame(mapFrame)
 canvasRightPress=false
 if(!menu.contains(e.target))menu.hidden=true
},true)
// Boxes use canvas coordinates [x, y, width, height]. Snap centers only to centers.
function snapAxis(start,size,targets,axis,tolerance){
 let best=null
 const cross=1-axis
 for(const target of targets){
  const edge=target[axis],length=target[axis+2]
  for(const [source,at] of [[start,edge],[start+size,edge+length],[start+size/2,edge+length/2],[start,edge+length],[start+size,edge]]){
   const delta=at-source
   if(Math.abs(delta)>tolerance)continue
   const from=target[cross],to=from+target[cross+2]
   if(!best||Math.abs(delta)<Math.abs(best.delta))best={delta,at,from,to}
   else if(at===best.at&&delta===best.delta){
    best.from=Math.min(from,best.from)
    best.to=Math.max(to,best.to)
   }
  }
 }
 return best
}
function snapMove([x,y,w,h],targets,dx,dy,zoom){
 const tolerance=6/zoom
 const vertical=snapAxis(x+dx,w,targets,0,tolerance)
 const horizontal=snapAxis(y+dy,h,targets,1,tolerance)
 dx+=vertical?.delta??0
 dy+=horizontal?.delta??0
 let guides=''
 if(vertical)guides+='<path d="M'+vertical.at+' '+Math.min(y+dy,vertical.from)+' V'+Math.max(y+dy+h,vertical.to)+'"/>'
 if(horizontal)guides+='<path d="M'+Math.min(x+dx,horizontal.from)+' '+horizontal.at+' H'+Math.max(x+dx+w,horizontal.to)+'"/>'
 return {dx,dy,guides}
}
const marquee=$('#marquee'),guides=$('#guides')
function selectNodes(ids){
 selected=new Set(ids)
 for(const el of all('.node'))el.classList.toggle('selected',selected.has(+el.id.slice(1)))
}
function resizeNode(n,box,dx,dy){
 n.size=resizedBox(n,box,dx,dy)
 const el=$('#n'+n.id)
 el.classList.add('sized')
 el.style.setProperty('--node-width',n.size.w+'px')
 el.style.setProperty('--node-height',n.size.h+'px')
}
main.addEventListener('keydown',e=>{
 if(drag||!e.target.matches('.nodeResize'))return
 const step={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[e.key]
 if(!step)return
 e.preventDefault()
 const n=get(e.target)
 clearFocus();log()
 resizeNode(n,nodeBox(n),...step)
 transform();save()
})
main.onpointerdown=e=>{
 if(drag||canvasPinch||e.ctrlKey||e.target.closest('#zoom,#map,button:not(.nodeResize),summary,input,textarea,.depth-level,.modelChoice,.uiSpec label,.prompt-group label,.select,img,.modes,.copyable'))return
 const grip=e.target.closest('.nodeResize')
 const group=g.groups?.[e.target.dataset.group]
 const n=group?N(group.ids[0]):get(e.target),p=portSocket(e.target)?.dataset.p
 if(e.button===2&&!n&&!e.target.closest('[data-line]'))canvasRightPress=true
 else if(e.button!==0)return
 const type=grip?'resize':canvasRightPress?'box':p!=null?'wire':n?'move':'pan'
 const base=e.shiftKey?[...selected]:[]
 if(!group&&type=='move'&&e.shiftKey&&selected.has(n.id)){
  selectNodes(base.filter(id=>id!=n.id))
  return
 }
 drag={type,pointer:e.pointerId,id:n?.id,p:+p,end:pos(e),ax:e.clientX,ay:e.clientY,x,y}
 if(type==='resize'){
  drag.box=nodeBox(n)
  selectNodes([n.id])
  main.classList.add('resizing')
 }else if(type=='pan'){
  main.classList.add('panning')
 }else if(type=='box'){
  drag.base=base
 }else if(type=='move'){
  if(group){
   drag.group=true
   selectNodes([...base,...group.ids])
  }else if(!selected.has(n.id))selectNodes([...base,n.id])
  drag.nodes=g.ns.filter(item=>selected.has(item.id)).map(node=>({node,x:node.x,y:node.y}))
 }else selectNodes([n.id])
 if(type=='wire'){
  // Drag the input end without mutating the graph until a valid drop.
  if(drag.p>=0)drag.link=g.links.findLast(([,to,port])=>to===n.id&&port===drag.p)
  if(drag.link){
   drag.id=drag.link[0]
   drag.p=outputPort(n.k,drag.link[2])
  }
  const wanted=socketType(N(drag.id).k,drag.p)
  for(const socket of all('.sock')){
   const other=get(socket),port=+socket.dataset.p
   if(other.id===drag.id||(drag.p<0)===(port<0))continue
   if(socketType(other.k,port)===wanted)socket.classList.add('compatible')
  }
 }else{
  const handle=grip||e.target.closest('h3,.node')||main
  handle.setPointerCapture(e.pointerId)
 }
}
window.onpointermove=e=>{
 if(!drag||drag.pointer!=e.pointerId)return
 const d=drag,dx=e.clientX-d.ax,dy=e.clientY-d.ay
 if(d.type!='wire'&&!d.moved){
  if(Math.hypot(dx,dy)<(d.type==='map'?1:3))return
  clearFocus()
  d.moved=true
  if(d.type==='resize'||d.type==='move')log()
  if(d.type=='move'){
   main.classList.add('moving')
   if(!d.group&&g.groups?.length)d.membership=groupDrag(g,d.nodes)
   d.box=bounds(d.nodes.map(({node})=>nodeBox(node)))
   d.targets=g.ns.filter(n=>!selected.has(n.id)).map(nodeBox)
  }
 }
 if(d.type=='box'){
  const left=Math.min(d.ax,e.clientX),top=Math.min(d.ay,e.clientY)
  const right=left+Math.abs(dx),bottom=top+Math.abs(dy)
  const origin=main.getBoundingClientRect()
  marquee.hidden=false
  Object.assign(marquee.style,{left:left-origin.left+'px',top:top-origin.top+'px',width:Math.abs(dx)+'px',height:Math.abs(dy)+'px'})
  const hit=g.ns.filter(n=>{
   const r=$('#n'+n.id).getBoundingClientRect()
   return r.left<=right&&r.right>=left&&r.top<=bottom&&r.bottom>=top
  })
  selectNodes([...d.base,...hit.map(n=>n.id)])
  return
 }
 if(d.type==='map')return moveMap(d,e)
 if(d.type=='pan'){x=d.x+dx;y=d.y+dy;return moveViewport()}
 if(d.type==='resize')resizeNode(N(d.id),d.box,dx/z,dy/z)
 if(d.type=='move'){
  if(d.membership)d.dropGroup=dropGroup(d.membership,pos(e))
  const move=snapMove(d.box,e.altKey?[]:d.targets,dx/z,dy/z,z)
  guides.innerHTML=move.guides
  for(const {node,x,y} of d.nodes){
   node.x=x+move.dx
   node.y=y+move.dy
   Object.assign($('#n'+node.id).style,{left:node.x+'px',top:node.y+'px'})
  }
 }
 if(d.type=='wire'){d.end=pos(e);lines();return}
 transform()
}
function finishDrag(e){
 if(!drag||e&&drag.pointer!=e.pointerId)return
 const d=drag
 drag=null
 if(d.type==='map'){
  if(e?.type==='pointerup')d.moved?moveMap(d,e):centerMap(d)
  return
 }
 marquee.hidden=true
 main.classList.remove('panning','resizing','moving')
 if(d.type==='resize'){
  if(d.moved)save()
  return
 }
 if(!d.moved&&e?.type=='pointerup'){
  if(d.type=='box')picker(e)
  if(d.type=='pan'&&!e.shiftKey){clearFocus();selectNodes([])}
 }
 if(d.type=='move'){
  guides.replaceChildren()
  if(d.moved){
   if(d.membership&&e?.type==='pointerup')finishGroupMove(g,d.membership,pos(e))
   drawGroups()
   save()
  }else if(e?.type=='pointerup'&&!e.shiftKey&&!d.group)selectNodes([d.id])
 }
 if(d.type!='wire')return
 all('.compatible').forEach(el=>el.classList.remove('compatible'))
 if(e?.type!='pointerup')return lines()
 let t=document.elementFromPoint(e.clientX,e.clientY),p=portSocket(t)?.dataset.p,id=t&&get(t)?.id
 try{
  if(d.link){
   const [from,to,port]=d.link
   if(!g.links.includes(d.link)||Math.hypot(e.clientX-d.ax,e.clientY-d.ay)<3)return lines()
   if(id===to&&(p==null||+p===port))return lines()
   if(p!=null&&+p<0){
    if(id===from)return lines()
    return connect(id,to,port,d.link,+p)
   }
   if(id===from)return lines()
  }
  if(p!=null&&id!==d.id){
   if((d.p<0)===(+p<0))throw Error('请从输出端口连接到输入端口')
   return d.p<0?connect(d.id,id,+p,d.link,d.p):connect(id,d.id,d.p,null,+p)
  }
  if(id!=null&&id!==d.id)return dropWire(e,d,id)
  if(t&&main.contains(t)&&!t.closest('#zoom,#map')){
   if(!d.link)nextNode(e,N(d.id),d.p)
   else{
    log()
    replaceLinks(g,g.links.filter(link=>link!==d.link))
    return draw()
   }
  }
 }catch(err){toast(err.message)}
 lines()
}
window.onpointerup=window.onpointercancel=finishDrag
window.addEventListener('lostpointercapture',e=>{if(drag?.type==='resize'||drag?.type==='map')finishDrag(e)})
window.addEventListener('blur',()=>finishDrag())
function depthSource(n){
 const input=N(g.links.find(([,to,port])=>to===n.id&&port===0)?.[0])
 if(!input)return
 if(input.src&&!input.sample)return input.src
 const src=previewSource(g,input)
 if(src.k==='album')return src.images?.[0]
 if(src.k==='recent')return recentImages(1)[0]
 if(isGenerator(src))return N(previewIds(g,src.id)[+src.batch-1])?.src
 if(!src.sample)return src.src
}
// Cache thumbnails for just the last source. Pointer movement never queues model or filter work.
let depthCache={},depthHover=null
async function depthFrames(src,kind){
 if(!src)throw Error('请先连接有图片的节点')
 if(isGif(src))throw Error('请使用静态图')
 if(depthCache.src!==src)depthCache={src}
 const cache=depthCache
 if(!cache[kind])cache[kind]=(async()=>{
  if(!src.startsWith('data:')){
   const response=await fetch(src)
   if(!response.ok)throw Error('参考图不存在')
   src=await read(await response.blob())
  }
  return api('depth-preview',{src,kind})
 })()
 try{return await cache[kind]}
 catch(err){delete cache[kind];throw err}
}
function hideDepth(){
 depthHover?.box.remove()
 depthHover=null
}
function positionDepth(x,y){
 const {box}=depthHover
 depthHover.x=x;depthHover.y=y
 box.style.left=Math.max(8,Math.min(x-box.offsetWidth/2,innerWidth-box.offsetWidth-8))+'px'
 box.style.top=(y+box.offsetHeight+24<=innerHeight?y+16:Math.max(8,y-box.offsetHeight-16))+'px'
}
async function showDepth(input,x,y){
 hideDepth()
 const box=document.createElement('div')
 box.className='depth-preview'
 box.textContent='准备预览…'
 document.body.append(box)
 const state=depthHover={input,box}
 positionDepth(x,y)
 try{
  const frames=await depthFrames(depthSource(get(input)),input.dataset.depth)
  if(depthHover!==state)return
  const img=new Image()
  img.onload=()=>{if(depthHover===state)positionDepth(state.x,state.y)}
  state.frames=frames
  img.src=frames[input.value-1]
  box.replaceChildren(img)
 }catch(err){
  if(depthHover!==state)return
  box.textContent=err.message
  positionDepth(state.x,state.y)
 }
}
main.addEventListener('pointerover',e=>{
 if(!drag&&!e.buttons&&e.target.dataset.depth)showDepth(e.target,e.clientX,e.clientY)
})
main.addEventListener('pointerout',e=>{
 if(depthHover?.input===e.target&&!e.buttons)hideDepth()
})
main.addEventListener('pointerdown',e=>{
 if(e.target.dataset.depth&&e.button===0&&depthHover?.input!==e.target)showDepth(e.target,e.clientX,e.clientY)
})
window.addEventListener('pointermove',e=>{
 if(depthHover)positionDepth(e.clientX,e.clientY)
})
window.addEventListener('pointerup',hideDepth)
window.addEventListener('pointercancel',hideDepth)
window.addEventListener('blur',hideDepth)
main.addEventListener('focusout',e=>{if(depthHover?.input===e.target)hideDepth()})
main.addEventListener('focusin',e=>{
 if(e.target.matches('textarea[data-prompt]'))e.target.addEventListener('input',log,{once:true})
 else if(e.target.matches('textarea[data-key],input[data-key]'))log()
})
main.oninput=e=>{
 const t=e.target,k=t.dataset.key
 if(t.dataset.depth){
  const n=get(t)
  if(!t.dataset.changing){log();t.dataset.changing='1'}
  n.depthLevels={...n.depthLevels,[t.dataset.depth]:+t.value}
  t.nextElementSibling.value=t.value
  if(depthHover?.input!==t){
   const rect=t.getBoundingClientRect()
   showDepth(t,rect.left+rect.width/2,rect.bottom)
  }else if(depthHover.frames)depthHover.box.firstChild.src=depthHover.frames[t.value-1]
  return
 }
 if(t.dataset.prompt!=null){
  const n=get(t),index=+t.dataset.prompt
  n.prompts=promptValues(n,Math.max(index+1,n.prompts.length))
  n.prompts[index]=t.value
  return save()
 }
 if(!k)return
 const n=get(t)
 n[k]=t.value
 if(n.k==='style'&&k==='text')n.presetPending=false
 if(k==='ratio')n.manualRatio=true
 if(k==='text'&&!t.value.trim()){
  if(n.k==='extract'){
   manualStyle(n)
   refreshStyleWarnings().catch(err=>toast(err.message))
  }else delete n.preparationIds
 }
 if(k==='text'||k==='role')refreshCollections(t.closest('.node'))
 const len=t.parentNode.querySelector('.len')
 if(len)len.textContent=t.value.length+' 字'
 if(k=='batch'){
  syncPreviews(g,n,active.feedback)
  draw()
  return
 }
 save()
}
main.onchange=e=>{
 if(e.target.dataset.depth){delete e.target.dataset.changing;return save()}
 const key=e.target.dataset.key
 if(e.target.hasAttribute('data-describe')||e.target.hasAttribute('data-scope')){
  const n=get(e.target),root=e.target.closest('details')
  log()
  const selected=selectedScopes(root,e.target)
  if(e.target.hasAttribute('data-describe')){
   n.describeOpen=true
   n.describeFields=selected
   return draw()
  }
  n.scope=selected
  root.querySelector('small').textContent=n.scope.length
  return save()
 }
 const preset=e.target.dataset.preset
 if(preset){
  const n=get(e.target),root=e.target.closest('.prompt-group')
  log()
  n[root.dataset.open]=true
  n[preset]=[...root.querySelectorAll('input:checked')].map(el=>el.value)
  root.querySelector('small').textContent=n[preset].length||''
  if(preset==='negative')root.querySelector('p').hidden=!n.negative.includes('成人色情内容')
  const custom=root.querySelector('textarea')
  custom.parentElement.hidden=!n[preset].includes('自定义')
  if(e.target.value==='自定义'&&e.target.checked)custom.focus({preventScroll:true})
  lines()
  return save()
 }
 if(e.target.hasAttribute('data-layout-plan')){
  log()
  get(e.target).uiSmart=e.target.checked
  return draw()
 }
 if(key==='uiType'){
  const n=get(e.target)
  log()
  n.uiType=e.target.value
  delete n.uiPlatform
  return draw()
 }
 if(e.target.hasAttribute('data-style-key')){
  const n=get(e.target),field=e.target.dataset.styleKey
  log()
  if(field==='useGlobalModel'){
   if(!e.target.checked&&n.model==null)Object.assign(n,nodeModelSettings(n))
   n.useGlobalModel=e.target.checked
  }else if(field==='example'){
   if(styleExamples[e.target.value]){n.text=styleExamples[e.target.value];manualStyle(n)}
  }
  else{
   n[field]=e.target.value==='默认'?'':e.target.value
   if(field==='model')n.effort=''
  }
  draw();return
 }
 if(key==='text'&&get(e.target).k==='extract'){
  const root=e.target.closest('.recipeNode')
  root.querySelector('.colorEditor').hidden=true
  root.querySelector('.palette').innerHTML=swatches(e.target.value)
  refreshPreset(root,get(e.target))
  lines()
 }
 if(key&&e.target.matches('.select')){log();main.oninput(e)}
 if(key=='gifMethod')return syncGifControls()
 if(!['format','ratio','uiRatio','outputType','uiCopy','uiPlatform','role'].includes(key))return
 const n=get(e.target)
 draw()
 if(key=='outputType'&&$('#n'+n.id+' .generate').getBoundingClientRect().bottom>main.getBoundingClientRect().bottom)focusNode(n)
}
function choose(accept,cb){let f=$('#file');f.value='';f.accept=accept;f.onchange=()=>f.files[0]&&cb(f.files[0]);f.click()}
const read=f=>new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)})
async function upload(files,n,at,replaceBatch=false){
 const tab=active,album=n?.k==='album',style=n?.k==='extract'
 if(!acceptsImage(n))n=null
 const denied=imageImportError(n,files.length,replaceBatch)
 if(denied)return toast(denied)
 let images
 try{
  images=await Promise.all(files.map(file=>fileImage(file,!album&&!style)))
 }catch(err){return toast(err.message||'图片读取失败')}
 if(active!==tab)return toast('已切换标签，请在原画布重新添加图片')
 if(n&&N(n.id)!==n)return toast('目标节点已变化，请重新添加图片')
 const changed=imageImportError(n,images.length,replaceBatch)
 if(changed)return toast(changed)
 if(album){
  const previous=n.images||[]
  const next=replaceBatch?images:previous.concat(images)
  log()
  n.images=next
  syncLists(n,{previousCount:previous.length})
  return draw()
 }
 if(n){
  log()
  n.src=images.shift()
  delete n.edit
  draw()
 }
 for(const src of images)add('ref',at,{src})
}
function acceptsImage(n){
 return n?.k==='ref'||n?.k==='extract'||n?.k==='album'
}
function imageImportError(n,count,replaceBatch=false){
 if(n?.k==='album'&&count+(replaceBatch?0:n.images?.length||0)>8)return '批量图片最多 8 张'
 if(n?.k==='extract'&&g.links.some(([,id])=>id===n.id))return '请先断开风格图连线'
}
let imageDropTarget,dropElement
function clearImageDrop(){
 if(!imageDropTarget)return
 imageDropTarget.classList.remove('image-drop')
 imageDropTarget=dropElement=null
 delete main.dataset.imageDrop
 delete main.dataset.dropBlocked
}
function showImageDrop(e){
 const el=e.target.closest('.node')
 if(el!==imageDropTarget)clearImageDrop()
 if(!el||!main.contains(el))return
 const n=get(el)
 if(!acceptsImage(n)||n===draggedImage?.source)return clearImageDrop()
 const items=draggedImage?[]:Array.from(e.dataTransfer.items||[]).filter(item=>item.kind==='file')
 if(items.some(item=>item.type&&!item.type.startsWith('image/')))return clearImageDrop()
 const unsupported=draggedImage?isGif(draggedImage.src)&&n.k!=='ref':
  items.some(item=>item.type&&!supportedImageType(item.type,n.k==='ref'))
 const error=imageImportError(n,items.length||1)||(unsupported?'不支持此图片格式':'')
 const name=n.k==='extract'?'风格图':'图片'
 const action=n.k==='album'?'追加':n.src?'替换':'嵌入'
 if(!imageDropTarget){
  imageDropTarget=el
  el.classList.add('image-drop')
 }
 dropElement=e.target
 main.dataset.imageDrop=error||'松开'+action+name
 main.toggleAttribute('data-drop-blocked',!!error)
 const rect=main.getBoundingClientRect()
 main.style.setProperty('--drop-x',e.clientX-rect.left+'px')
 main.style.setProperty('--drop-y',e.clientY-rect.top+'px')
}
// WebKit can expose a dragged preview as a URL without a file.
let draggedImage
document.ondragstart=e=>{
 const img=e.target.closest('.preview-open img,.recipeSource img,.psd-row img,.job-item .thumb img')
 const source=img&&get(img)
 draggedImage=img&&{src:img.src.startsWith('blob:')&&source?.src?source.src:img.src,source}
}
document.ondragend=()=>{draggedImage=null;clearImageDrop()}
document.ondragenter=document.ondragover=e=>{
 if(!draggedImage&&!e.dataTransfer.types.includes('Files'))return
 e.preventDefault()
 showImageDrop(e)
}
document.ondragleave=e=>{
 if(e.target===dropElement&&!imageDropTarget.contains(e.relatedTarget))clearImageDrop()
}
document.ondrop=async e=>{
 clearImageDrop()
 const image=draggedImage
 draggedImage=null
 const files=image?[image.src]:Array.from(e.dataTransfer.files)
 if(!files.length)return
 e.preventDefault()
 const flows=image?[]:files.filter(file=>/\.json$/i.test(file.name))
 if(flows.length){
  if(flows.length!==files.length)return toast('请分开拖入工作流 JSON 和其他文件')
  for(const file of flows)await openFlowFile(file)
  return
 }
 if(!main.contains(e.target))return toast('请将图片拖到画布上')
 const target=get(e.target)
 if(target&&target===image?.source)return
 if(target?.k==='series')return toast('请将图片节点连接到对应提示词左侧的绿色接点')
 return upload(files,target,pos(e))
}
document.oncopy=e=>{
 if(!selected.size||!window.getSelection().isCollapsed||$('dialog[open],.studio')||e.target.closest('input,textarea,[contenteditable]'))return
 return copyNodes(e)
}
document.onpaste=e=>{
 if($('dialog[open],.studio')||e.target.closest('input,textarea,[contenteditable]'))return
 if(nodeClipboard&&e.clipboardData?.getData('text/plain')===nodeClipboard.marker){
  e.preventDefault()
  return pasteNodes()
 }
 const files=Array.from(e.clipboardData?.files||[]).filter(file=>file.type.startsWith('image/'))
 if(!files.length)return
 e.preventDefault()
 const target=selected.size===1?N([...selected][0]):null
 return upload(target?.k==='album'?files:[files[0]],target)
}
function download(url,name){let a=document.createElement('a');a.href=url;a.download=name;a.click()}
async function output(n,url){
 const now=new Date()
 const date=String(now.getFullYear())+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0')
 const base=url.match(/^[0-9]{8}\+?[0-9]{13}(?=\.)/)?.[0]?.replace('+','')||date+now.getTime()
 const name=n.prefix?n.prefix+'-'+base:base
 if(n.format=='原图'||isGif(url))return download(url,name+'.'+(url.startsWith('data:')?url.split(';')[0].split('/')[1]:url.split('.').pop()))
 let im=new Image();im.src=url;await im.decode()
 let c=document.createElement('canvas'),w=Math.round(+n.width||im.width*(+n.height||im.height)/im.height),h=Math.round(+n.height||im.height*w/im.width)
 if(!(w>0&&h>0&&w*h<=32000000&&Math.max(w,h)<=12000))throw Error('请检查导出尺寸，最多 3200 万像素')
 c.width=w;c.height=h;let ctx=c.getContext('2d'),s=Math.min(w/im.width,h/im.height)
 if(n.format=='JPEG'){ctx.fillStyle='white';ctx.fillRect(0,0,w,h)}
 ctx.drawImage(im,(w-im.width*s)/2,(h-im.height*s)/2,im.width*s,im.height*s)
 let ext=n.format.toLowerCase(),data=c.toDataURL('image/'+ext,Math.max(.01,Math.min(1,n.compression/100)))
 if(!data.startsWith('data:image/'+ext+';'))throw Error('当前环境无法导出 '+n.format+'，请选择其他格式')
 download(data,name+'.'+ext)
}
function browseStyles(n){
 const d=$('dialog')
 d.innerHTML='<section class="gallery"><h3>风格预设<em></em><button aria-label="更新预设" title="更新预设">'+icon('refresh')+'</button><button class="btn" data-size="sm" data-variant="secondary" value="自定义">'+icon('pencil')+'自定义</button><button aria-label="关闭风格库">'+icon('close')+'</button></h3>'+
  '<div class="filters"><input class="input" type="search" aria-label="搜索风格" placeholder="搜索名称、提示词、作者或编号"><div class="category"></div></div>'+
  '<div class="collections"></div><div class="style-grid"></div>'+
  '<div class="credits">风格 · <a href="https://github.com/acesjohnny/gpt-image-style-atlas" target="_blank" rel="noopener noreferrer">acesjohnny</a> · <a href="https://github.com/bthnbdk/ai-art-style-prompts" target="_blank" rel="noopener noreferrer">bthnbdk</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>（压缩图片、改写描述）　模板与案例 · <a href="https://gpt-image2.canghe.ai/#templates" target="_blank" rel="noopener noreferrer">苍何 GPT-Image2</a> · 第三方素材商用前请核对授权</div></section>'
 const search=d.querySelector('input'),category=d.querySelector('.category'),grid=d.querySelector('.style-grid'),tabs=d.querySelector('.collections')
 const reload=d.querySelector('[aria-label="更新预设"]')
 reload.onclick=async()=>{
  reload.disabled=true
  await loadCatalog(true)
  if(!d.open||!reload.isConnected)return
  reload.disabled=false
  if(catalogError)return toast('更新失败：'+catalogError)
  d.close()
  browseStyles(n)
  toast('已更新预设库 '+catalogVersion)
 }
 const kinds=['全部',...new Set(presets.map(p=>p.kind))]
 let items,group
 function collection(kind){
  items=kind=='全部'?presets:presets.filter(p=>p.kind==kind)
  tabs.innerHTML=kinds.map(k=>'<button aria-pressed="'+(kind==k)+'">'+esc(k)+'</button>').join('')+'<em></em><span></span>'
  const groups=['全部分类',...new Set(items.map(p=>p.group))]
  category.innerHTML=dropdown('风格分类',groups[0],options(groups[0],groups))
  group=category.querySelector('.select')
  group.onchange=render
  render()
 }
 function render(){
  const query=search.value.trim().toLowerCase()
  const cards=items.filter(p=>(!group.value||group.value=='全部分类'||p.group==group.value)&&
   (!query||[p.name,p.group,p.text,p.author].join(' ').toLowerCase().includes(query)))
  tabs.querySelector('span').textContent=(catalogError&&presets.length?'离线缓存 ':'')+cards.length+' 条'
  grid.classList.remove('detail')
  grid.innerHTML=cards.map(p=>'<button value="'+esc(p.name)+'" aria-pressed="'+(p.name==n.style)+'" title="'+esc(p.url?p.name:p.text)+'"><img loading="lazy" alt="" src="'+p.image+'">'+esc(p.name)+'</button>').join('')||'<p>'+(presets.length?'没有匹配的预设，试试其他关键词或分类。':'预设暂不可用，请联网后点击更新，或选择自定义。')+'</p>'
  grid.scrollTop=0
 }
 function preview(p){
  const top=grid.scrollTop
  grid.classList.add('detail')
  grid.innerHTML='<img alt="示例图" src="'+p.image+'"><div><strong>'+esc(p.name)+'</strong><div class="credits">'+esc(p.group)+' · <a target="_blank" rel="noopener noreferrer" href="'+esc(p.url)+'">'+esc(p.author)+'</a></div>'+
   '<pre>'+esc(p.text)+'</pre><div class="row"><button class="btn" data-variant="secondary">'+icon('left')+'返回列表</button><em></em><button class="btn" value="'+esc(p.name)+'">'+icon('check')+'应用到风格节点</button></div></div>'
  const back=grid.querySelector('button')
  back.onclick=()=>{render();grid.scrollTop=top}
  back.focus()
 }
 tabs.onclick=e=>{if(e.target.matches('button'))collection(e.target.textContent)}
 search.oninput=render
 d.querySelector('[aria-label="关闭风格库"]').onclick=()=>d.close()
 d.querySelector('button[value="自定义"]').onclick=grid.onclick=e=>{
  const choice=e.target.closest('button')
  if(!choice?.value)return
  const p=styleByName.get(choice.value)
  if(p?.url&&!grid.classList.contains('detail'))return preview(p)
  log();setStyle(n,choice.value);d.close();draw()
  $('#n'+n.id+' [data-act="styles"]').focus({preventScroll:true})
 }
 collection('全部')
 d.showModal()
 search.focus()
}
function zoomImage(view,factor,x,y){
 const scale=Math.max(.1,Math.min(16,view.scale*factor))
 const ratio=scale/view.scale
 return {scale,x:x+(view.x-x)*ratio,y:y+(view.y-y)*ratio}
}
function openImageList(button,buttons){
 // Snapshot the displayed order so a queue refresh can't move the current image.
 const list=Array.from(buttons)
 const images=list.map(b=>b.querySelector('img').getAttribute('src'))
 openImg(images,list.indexOf(button))
}
function openImg(images,index=0,labels){
 if(!Array.isArray(images))images=[images]
 const d=$('dialog')
 d.className='viewer'
 d.innerHTML='<div class="stage"><img alt="图片预览" draggable="false"><div class="viewer-tools"><button title="复位缩放" aria-label="复位缩放">'+icon('fit')+'</button><button title="下载原图" aria-label="下载原图">'+icon('download')+'</button><button title="关闭 Esc" aria-label="关闭图片">'+icon('close')+'</button></div></div>'
 const stage=d.firstChild,img=stage.firstChild,[reset,save,close]=stage.querySelectorAll('button')
 let view,pan,pinch
 function paint(next){
  view=next
  img.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.scale+')'
 }
 function scaleAt(e,factor){
  e.preventDefault()
  paint(zoomImage(view,factor,e.clientX-innerWidth/2,e.clientY-innerHeight/2))
 }
 reset.onclick=img.ondblclick=()=>paint({scale:1,x:0,y:0})
 save.onclick=()=>output({format:'原图'},images[index]).catch(err=>toast(err.message))
 close.onclick=()=>d.close()
 stage.onclick=e=>{if(e.target===stage)d.close()}
 stage.onwheel=e=>{
  if(pinch){e.preventDefault();return}
  scaleAt(e,wheelZoomFactor(e,.002))
 }
 stage.addEventListener('gesturestart',e=>{e.preventDefault();pinch=view.scale})
 stage.addEventListener('gesturechange',e=>{if(pinch)scaleAt(e,pinch*e.scale/view.scale)})
 stage.addEventListener('gestureend',e=>{e.preventDefault();pinch=null})
 img.onpointerdown=e=>{
  if(e.button!==0)return
  img.setPointerCapture(e.pointerId)
  pan={x:e.clientX-view.x,y:e.clientY-view.y}
 }
 img.onpointermove=e=>{
  if(pan&&!pinch)paint({scale:view.scale,x:e.clientX-pan.x,y:e.clientY-pan.y})
 }
 img.onlostpointercapture=()=>{pan=null}
 function display(step){
  index=(index+step+images.length)%images.length
  pan=pinch=null
  if(!labels||!view)reset.onclick()
  img.src=previewURL(images[index])
  if(counter)counter.textContent=labels?labels[index]:(index+1)+' / '+images.length
 }
 let counter
 if(images.length>1){
  counter=document.createElement('span')
  counter.setAttribute('role','status')
  reset.before(counter)
  for(const [step,name,arrow] of [[-1,'上一张','left'],[1,'下一张','right']]){
   const button=document.createElement('button')
   button.className='viewer-nav '+arrow
   button.title=name+(step<0?' ←':' →')
   button.setAttribute('aria-label',name)
   button.innerHTML=icon(arrow)
   button.onclick=()=>display(step)
   stage.append(button)
  }
  d.onkeydown=e=>{
   if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.isComposing)return
   if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
   e.preventDefault()
   display(e.key==='ArrowLeft'?-1:1)
  }
 }
 d.onclose=()=>{
  d.className='';d.replaceChildren();d.onkeydown=d.onclose=null
 }
 display(0)
 d.showModal()
}
function changePromptList(n,removeIndex){
 const count=promptCount(g,n),adding=removeIndex==null
 if(adding?count>=maxPrompts:count<=1)return
 if(!adding&&g.links.some(([from,to])=>from===n.id&&N(to).k==='gen'&&previewInUse(previewIds(g,to)[removeIndex]))){
  return toast('对应预览已有编辑或下游连线，未移除提示词')
 }
 log()
 const next=count+(adding?1:-1)
 n.prompts=promptValues(n,Math.max(count,next,n.prompts.length))
 if(!adding)removePromptRow(g,n,removeIndex)
 syncLists(n,{count:next,previousCount:count,removedIndex:removeIndex})
 draw()
 const fields=$('#n'+n.id+' .seriesFields')
 if(adding)fields.querySelector('[data-prompt="'+count+'"]').focus({preventScroll:true})
}
let openTimer
main.onclick=async e=>{
 if(e.target.hasAttribute('data-color-index'))return openColorEditor(e.target)
 let t=e.target.closest('[data-act]');if(!t)return;let n=get(t),a=t.dataset.act,url=n.src||'sample.png'
 if(a==='copyMetric'){
  const value=t.textContent.replace(/^≈/,'')
  if(!navigator.clipboard)return toast('当前环境无法使用剪贴板')
  return navigator.clipboard.writeText(value).then(()=>toast('已复制 '+value),err=>toast('复制失败：'+err.message))
 }
 if(a==='compareClean')return openImg([n.generationCache.before,n.src],1,['修复前','修复后'])
 if(a==='psdPreview')return openImg(n.psd.layers[+t.dataset.index].image)
 if(a==='manualStyle'){log();manualStyle(n);return draw()}
 if(a==='unlinkPromptImage'){
  const index=+t.closest('.seriesField').dataset.row
  log()
  replaceLinks(g,g.links.filter(([from,to,p])=>from!==+t.dataset.id||to!==n.id||p!==index))
  return draw()
 }
 if(a==='addPrompt')return changePromptList(n)
 if(a==='removePrompt')return changePromptList(n,+t.dataset.index)
 if(['analyzePsd','generatePsd','psdLayer','exportPsd','styleUpload','migrate','refreshStyles','process','processInput','studio','transfer','collect','extract','describe','polish','translate','album'].includes(a))return nodeAction(n,a,t).catch(err=>toast(err.message))
 if(a=='collapse'){
  log();clearFocus()
  if(!selected.has(n.id))selected=new Set([n.id])
  n.collapsed=!n.collapsed
  draw()
  $('#n'+n.id+' [data-act=collapse]').focus({preventScroll:true})
  return
 }
 if(a==='retryStyles'||a==='styles'){
  if(!presets.length)await loadCatalog(true)
  if(a==='styles'&&g.ns.includes(n))browseStyles(n)
  else if(catalogError)toast('预设加载失败：'+catalogError)
  return
 }
 if(a=='generate')return run({target:n.id})
 if(a=='decrease'||a=='increase'){
  const select=t.parentNode.querySelector('.select')
  select.value=String(+select.value+(a=='increase'?1:-1))
 }
 if(a=='more')actions(e,n)
 if(a=='upload')choose('image/*',f=>upload([f],n))
 if(a=='open'){
  if(isGif(url))return openImg(url)
  if(e.detail===2){clearTimeout(openTimer);editor(url,n).catch(err=>toast(err.message))}
  else openTimer=setTimeout(()=>openImg(url),260)
 }
 if(a=='download')output(n,url).catch(err=>toast(err.message))
 if(['prev','next'].includes(a)){
  const source=previewSource(g,n),images=n.results
  const album=source.k==='album'
  const current=album?n.albumIndex??0:images.indexOf(n.src)
  const index=(current+(a==='next'?1:-1)+images.length)%images.length
  if(album)n.albumIndex=index
  n.src=images[index]
  draw()
 }
}
function restore(graph){
 const rebuildIds=new Set()
 for(const n of graph.ns){
  if(n.k==='extract'){
   if(n.preparationIds?.length)n.styleSourceKey??='unknown'
   if(Array.isArray(n.scope)&&n.scope.includes('文案'))n.scope=n.scope.filter(k=>k!=='文案')
  }
  if(n.k==='describe'){
   if(n.describeRole==='普通')n.describeRole=defaultRole
   n.fromImage??=n.describeRole!=null
  }
  if(n.k==='depthImage')n.k='restoreImage'
  if(isRebuild(n)){
   rebuildIds.add(n.id)
   n.depthLevels??=defaultDepth()
   // Legacy local jobs must not start using a model on import.
   if(['本地去脏','语义重建','请选择'].includes(n.rebuildMode))n.execution='停用'
   delete n.rebuildMode
   delete n.strength
   delete n.filters
  }
  if(n.k==='series'&&n.prompts===undefined){
   if(typeof n.text!=='string')throw Error('提示词列表格式无效')
   const lines=n.text.split('\n').map(s=>s.trim()).filter(Boolean)
   n.prompts=lines.length?lines:['']
   delete n.text
  }
  // Older drafts copied the global pair into each node at first draw.
  if(n.useGlobalModel===undefined&&n.model!=null){
   n.useGlobalModel=n.model===(config.model||'')&&(n.effort||'')===(config.effort||'')
  }
  n.condition??='优先 A，空时 B'
  if(!n.execution||n.execution==='每次生成'||n.execution==='自动缓存')n.execution=defaultExecution(n.k)
  if(n.role==null||n.role==='普通')n.role=defaultRole
 }
 // Older lists stored uploads before their connected images. Keep that order as explicit links.
 const lists=graph.ns.filter(n=>n.k==='series'&&n.promptImages!=null)
 if(lists.length){
  let id=Math.max(...graph.ns.map(n=>n.id))
  const x=Math.min(...graph.ns.map(n=>n.x))-kinds.ref[3]-90
  const links=[]
  for(const list of lists){
   const rows=list.promptImages
   if(!Array.isArray(rows)||rows.length>list.prompts.length||rows.length>maxPrompts)throw Error('提示词参考图条目无效')
   for(const [index,row] of rows.entries()){
    if(!Array.isArray(row)||row.length>maxReferences)throw Error('提示词参考图数量无效')
    for(const src of row){
     if(typeof src!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(src))throw Error('提示词参考图格式无效')
     const ref=node('ref',x,lists[0].y+links.length*76,++id)
     graph.ns.push({...ref,src,collapsed:true,title:'第 '+(index+1)+' 条参考图'})
     links.push([id,list.id,index])
    }
   }
   delete list.promptImages
  }
  graph.links=links.concat(graph.links)
 }
 if(rebuildIds.size)graph.links=graph.links.filter(([,to,port])=>port!==1||!rebuildIds.has(to))
 for(const n of graph.ns)if(n.k=='view'&&n.prefix=='ImageFlow')n.prefix=''
 else if(isGenerator(n)){
  for(const [key,value] of Object.entries(outputDefaults))n[key]??=value
 }
 return graph
}
const tabBar=$('#flowTabs')
tabBar.onwheel=e=>{
 if(!e.deltaX&&!e.ctrlKey)tabBar.scrollLeft+=e.deltaY
}
function updateTabFade(){
 const {scrollLeft,scrollWidth,clientWidth}=tabBar
 const overflow=scrollWidth-clientWidth
 tabBar.classList.toggle('fade-left',overflow>0&&scrollLeft>1)
 tabBar.classList.toggle('fade-right',overflow>0&&overflow-scrollLeft>1)
}
tabBar.onscroll=updateTabFade
function revealActiveTab(){
 $('#project')?.parentElement.scrollIntoView({block:'nearest',inline:'nearest'})
 updateTabFade()
}
new ResizeObserver(revealActiveTab).observe(tabBar)
function nameTaken(tab,name){
 return tabs.some(other=>other!==tab&&(other.graph.name===name||other.source==='user:'+name))
}
function labelTab(button,close,name){
 button.title=name
 button.querySelector('span').textContent=name
 close.title='关闭 '+name
 close.setAttribute('aria-label',close.title)
}
function editTabName(tab,button){
 const item=button.parentElement
 if(item.querySelector('input'))return
 item.scrollIntoView({inline:'nearest',block:'nearest'})
 const input=document.createElement('input')
 input.className='tab-name'
 input.setAttribute('aria-label','工作流名称')
 input.value=tab.graph.name
 input.onkeydown=e=>{
  e.stopPropagation()
  if(e.isComposing||e.keyCode===229)return
  if(e.key=='Escape')input.value=tab.graph.name
  if(e.key=='Enter'||e.key=='Escape'){
   e.preventDefault()
   input.blur()
  }
 }
 input.onblur=()=>{
  const name=input.value.trim()
  input.remove()
  if(!name||name===tab.graph.name)return
  if(nameTaken(tab,name))return toast('已有同名标签，请使用其他名称')
  tab.graph.name=name
  labelTab(button,item.querySelector('.close-tab'),name)
  persistTabs(tab)
 }
 item.append(input)
 input.focus()
 input.select()
}
function moveTab(source,target,after){
 const from=tabs.indexOf(source),to=tabs.indexOf(target)
 if(from<0||to<0||from===to)return
 let index=after?to+1:to
 if(from<index)index--
 if(index===from)return
 tabs.splice(from,1)
 tabs.splice(index,0,source)
 renderTabs()
 persistTabs()
}
function renderTabs(){
 let dragged=null
 tabBar.replaceChildren()
 for(const tab of tabs){
  const item=document.createElement('div')
  item.className='flow-tab'
  const button=document.createElement('button')
  button.innerHTML=icon('nodes')+'<span></span>'
  button.onclick=()=>switchTab(tab)
  button.ondblclick=()=>editTabName(tab,button)
  button.draggable=true
  button.ondragstart=e=>{
   dragged=tab
   e.dataTransfer.effectAllowed='move'
   e.dataTransfer.setData('application/x-flow-tab',tab.id)
   item.classList.add('dragging')
  }
  button.ondragend=()=>{
   dragged=null
   item.classList.remove('dragging')
   tabBar.querySelector('[data-drop]')?.removeAttribute('data-drop')
  }
  item.ondragover=e=>{
   if(!dragged||dragged===tab)return
   e.preventDefault()
   e.dataTransfer.dropEffect='move'
   const rect=item.getBoundingClientRect()
   item.dataset.drop=e.clientX<rect.left+rect.width/2?'before':'after'
  }
  item.ondragleave=e=>{if(!item.contains(e.relatedTarget))delete item.dataset.drop}
  item.ondrop=e=>{
   if(!dragged||!item.dataset.drop)return
   e.preventDefault()
   moveTab(dragged,tab,item.dataset.drop==='after')
   delete item.dataset.drop
  }
  item.oncontextmenu=e=>{
   if(e.target.closest('input'))return
   e.preventDefault()
   workflowMenu(e,tab,button)
  }
  const close=document.createElement('button')
  close.className='close-tab'
  labelTab(button,close,tab.graph.name)
  close.innerHTML=icon('close')
  close.onclick=()=>closeTab(tab)
  item.append(button,close)
  tabBar.append(item)
 }
 markActiveTab()
}
function markActiveTab(){
 all('.flow-tab button:first-child').forEach((button,i)=>{
  const current=tabs[i]===active
  button.setAttribute('aria-current',String(current))
  if(current)button.id='project'
  else button.removeAttribute('id')
 })
 revealActiveTab()
}
function activate(tab,rebuild=true){
 closeSelect()
 clearFocus()
 if(active!==tab)active.view={x,y,z,selected,width:main.clientWidth,height:main.clientHeight}
 active=tab
 g=tab.graph
 selected=tab.view?.selected||new Set()
 if(panel&&panel!='flows')show('',false)
 if(rebuild)renderTabs()
 else markActiveTab()
 draw(false)
 if(tab.view&&tab.view.width===main.clientWidth&&tab.view.height===main.clientHeight){
  x=tab.view.x;y=tab.view.y;z=tab.view.z
  transform()
 }else layout()
}
function switchTab(tab){
 if(tab===active)return
 activate(tab,false)
 persistTabs()
}
function openTab(graph,source=null){
 valid(graph)
 const base=String(graph.name||'新工作流').trim()||'新工作流'
 let i=2
 graph.name=base
 while(tabs.some(t=>t.graph.name===graph.name))graph.name=base+' '+i++
 const tab=workflowTab(graph,undefined,source)
 tabs.push(tab)
 activate(tab)
 save()
}
async function closeTab(tab){
 if(tab===runningTab)return toast('请先停止该标签的生成任务')
 if((tab.graph.ns.length||tab.undo.length||tab.failed)&&!await ask('关闭「'+tab.graph.name+'」并丢弃此标签的草稿？已保存的工作流会保留。','关闭'))return
 const index=tabs.indexOf(tab)
 tabs.splice(index,1)
 const last=!tabs.length
 if(last)tabs.push(workflowTab(blankFlow()))
 if(tab===active)activate(tabs[Math.min(index,tabs.length-1)])
 else renderTabs()
 persistTabs(last?active:null,tab)
}
function openSaved(key){
 const req=db.transaction('flows').objectStore('flows').get(key)
 req.onsuccess=()=>{
  if(!req.result)return toast('工作流已不存在')
  const existing=tabs.find(t=>t.source===key)
  if(existing)switchTab(existing)
  else openTab(restore(req.result),key)
 }
 req.onerror=()=>toast('读取工作流失败')
}
function exportFlow(){
 const data=snap()
 for(const n of data.ns){
  delete n.psd
  delete n.generationCache
  delete n.preparationIds
  if(n.k=='view'&&!n.pinned){delete n.src;delete n.results;delete n.direct}
 }
 let url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));download(url,g.name+'.json');setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function importFlow(){choose('.json',openFlowFile)}
async function openFlowFile(file){
 try{
  const graph=restore(JSON.parse(await file.text()))
  graph.ns=graph.ns.map(n=>{
   const fresh=node(n.k,n.x,n.y,n.id)
   for(const key of [...Object.keys(fresh),'src','images','albumIndex','manualRatio','title','sample','model','effort','useGlobalModel','edit','requiredEdit','pinned','collapsed','size','uiType','uiPlatform','uiDensity','uiCopy','uiText','uiSmart','uiPixels','uiRatio','styleSourceKey']){
    if(Object.hasOwn(n,key))fresh[key]=n[key]
   }
   if(n.k==='style'&&!n.presetPending&&Object.hasOwn(n,'text')){
    fresh.presetPending=false
    fresh.presetSource=n.presetSource??!!styleByName.get(n.style)?.url
   }
   return fresh
  })
  openTab(graph)
 }catch(err){toast('无法导入工作流 · '+file.name+' · '+err.message)}
}
async function storeFlow(){
 if(!db)return toast('本地存储不可用，请导出 JSON')
 const name=(await ask('工作流名称','保存',g.name))?.trim()
 if(!name)return
 const key='user:'+name,tab=active
 if(nameTaken(tab,name))return toast('已有同名标签，请使用其他名称')
 const req=db.transaction('flows').objectStore('flows').getKey(key)
 req.onerror=()=>toast('无法检查工作流名称')
 req.onsuccess=async()=>{
  if(req.result&&!await ask('「'+name+'」已存在，覆盖已保存的版本？','覆盖'))return
  if(active!==tab)return
  g.name=name
  tab.source=key
  renderTabs()
  persistTabs(tab,null,key)
 }
}
const jsonActions=[['导入 JSON',importFlow,'upload'],['导出 JSON',exportFlow,'download']]
function workflowMenu(e,tab,button){
 const onTab=action=>()=>{switchTab(tab);action()}
 popup(e,[
  ['重命名',()=>editTabName(tab,button),'text'],
  ['另存为工作流',onTab(storeFlow),'save'],
  ['打开工作流',()=>show('flows'),'folder'],
  jsonActions[0],['导出 JSON',onTab(exportFlow),'download'],
  ['新建空白画布',newFlow,'plus']
 ])
}
function blankFlow(){return {name:'新工作流',ns:[],links:[]}}
function newFlow(){openTab(blankFlow())}
function setRail(compact){
 document.body.classList.toggle('compact',compact)
 const toggle=$('#railToggle')
 toggle.setAttribute('aria-expanded',String(!compact))
 toggle.title=compact?'展开侧边栏':'收起侧边栏'
 toggle.setAttribute('aria-label',toggle.title)
}
setRail(localStorage.compactRail=='true')
let railFrame
function animateRail(compact){
 cancelAnimationFrame(railFrame)
 const body=document.body
 const from=Number(getComputedStyle(body).getPropertyValue('--rail-progress'))
 const to=compact?0:1
 setRail(compact)
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:220*Math.abs(to-from)
 body.style.removeProperty('--rail-progress')
 if(!duration)return layout()
 clearFocus()
 // Measure the fitted canvas once. Nodes and wires move together during the transition.
 const [endX,endY,endZ]=framePosition(...bounds(),1.06)
 const [startX,startY,startZ]=[x,y,z]
 const tab=active
 let start
 function step(now){
  start??=now
  const t=Math.min(1,(now-start)/duration)
  if(t===1||active!==tab||narrow.matches){
   body.style.removeProperty('--rail-progress')
   return layout()
  }
  const ease=t*t*(3-2*t)
  body.style.setProperty('--rail-progress',from+(to-from)*ease)
  x=startX+(endX-startX)*ease
  y=startY+(endY-startY)*ease
  z=startZ+(endZ-startZ)*ease
  applyViewport()
  railFrame=requestAnimationFrame(step)
 }
 body.style.setProperty('--rail-progress',from)
 railFrame=requestAnimationFrame(step)
}
$('#railToggle').onclick=()=>{
 const compact=!document.body.classList.contains('compact')
 animateRail(compact)
 localStorage.compactRail=String(compact)
}
$('#newFlow').onclick=newFlow
$('#appMenu').onclick=e=>workflowMenu(e,active,$('#project'))
let assisting=0
async function api(path,body){
 if(path==='assist')assisting++
 try{
  const r=await fetch('/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),data=await r.json()
  if(!r.ok)throw Error(data.error||'服务异常')
  return data
 }finally{if(path==='assist')assisting--}
}
async function deleteHistory(id){
 await api('delete',{id})
 localStorage.removeItem('quota:'+id)
}
let accountInfo,appVersion,cliVersion='',imageModels=[]
function connection(label,online,description,info){
 const status=$('#status')
 status.classList.toggle('online',online)
 status.title=description
 status.setAttribute('aria-label',(online?'已连接，':'')+label+'，打开模型面板')
 $('#account').textContent=label
 accountInfo=info
 renderAccount()
}
function quotaMarkup(w){
 const label=windowLabel(w.minutes)
 const reset=w.resetsAt?new Date(w.resetsAt*1000).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):''
 return '<div class="quota"><div>'+label+'额度<strong>剩余 '+w.remaining+'%</strong></div>'+
  '<progress aria-label="'+label+'剩余额度" max="100" value="'+w.remaining+'"></progress>'+
  (reset?'<span>'+reset+' 重置</span>':'')+'</div>'
}
function renderAccount(){
 const box=$('#accountDetails')
 if(!box)return
 $('#refresh-account').title=['刷新账号和模型',cliVersion].filter(Boolean).join('\n')
 if(!accountInfo){
  box.textContent=$('#account').textContent
  const detail=$('#status').title
  if(detail&&(detail!==cliVersion||!$("#status.online")))box.append(document.createElement('br'),detail)
  return
 }
 const {email,name,windows}=accountInfo
 box.innerHTML='<div class="account-plan"><span class="badge" data-variant="secondary">'+esc(name)+'</span></div>'+
  '<div class="account-email copyable">'+esc(email||'ChatGPT 已登录')+'</div>'+
  (windows.length?windows.map(quotaMarkup).join(''):'<div class="quota">额度暂不可用</div>')
}
function windowLabel(minutes){
 if(!Number.isFinite(minutes)||minutes<=0)return ''
 if(minutes%1440==0)return minutes/1440+' 天'
 if(minutes%60==0)return minutes/60+' 小时'
 return minutes+' 分钟'
}
function quotaSummary(windows){
 return windows.map(w=>{
  const period=w.minutes===10080?'每周':windowLabel(w.minutes)
  return period+'限额：'+w.remaining+'%'
 }).join(' · ')||'额度暂不可用'
}
let accountRequest
async function refreshAccount(){
 if(accountRequest)return accountRequest
 accountRequest=api('account').then(({email,plan,windows})=>{
  if(!$('#status.online'))return
  const name=plan&&plan!='unknown'?plan.replaceAll('_',' ').replace(/^prolite$/,'pro lite').replace(/\b\w/g,c=>c.toUpperCase()):'套餐未知'
  const usage=quotaSummary(windows)
  const resets=windows.filter(w=>w.resetsAt).map(w=>windowLabel(w.minutes)+'额度重置 '+new Date(w.resetsAt*1000).toLocaleString())
  connection(usage,true,[email||'ChatGPT 已登录',name,windows.length?'剩余额度 · '+usage:usage,...resets].join('\n'),{email,name,windows})
 }).catch(err=>{
  if($('#status.online'))connection('已登录 · 账号信息暂不可用',true,err.message)
 }).finally(()=>accountRequest=null)
 return accountRequest
}
async function check(loadAccount=true){
 try{
  const r=await api('status')
  appVersion=r.appVersion
  cliVersion=r.version
  imageModels=r.imageModels||[]
  if(panel=='models')renderImageModel()
  if(panel=='about')renderAbout()
  gifAvailable=r.gif
  localGifAvailable=r.localGif
  uiLayoutAvailable=r.uiPlanning
  contentReviewAvailable=r.contentReview
  depthAvailable=r.depthRebuild
  syncGifControls()
  if(!r.ok)connection('需登录',false,r.version)
  else{
   if(!$('#status.online'))connection('ChatGPT 已登录',true,r.version)
   if(loadAccount)await refreshAccount()
  }
  return r.ok
 }catch(err){connection('服务未连接',false,err.message);return null}
}
async function refresh(){
 const previous=jobs
 jobs=await api('jobs')
 if(panel==='settings'&&previous.filter(j=>j.image).length!==jobs.filter(j=>j.image).length)refreshStorageUsage()
 await refreshStyleWarnings()
 $('#count').textContent=jobs.filter(j=>['running','waiting'].includes(j.state)).length+tasks.length
 showTokens()
 if(['queue','history'].includes(panel))list()
}
function showTokens(){
 const runAttempts=active.attempts
 const el=$('#tokens')
 if(!el)return
 const last=jobs.find(j=>j.state=='done'||j.state=='error')
 const records=runAttempts.length?runAttempts:!runningTab&&last?[last]:[]
 const info=records.some(j=>j.usage)&&tokenSummary(records)
 el.hidden=!info
 if(!info)return
 const text=(runAttempts.length?'本次合计 ':'最近任务 ')+info.label+'\n'+info.detail
 if(el.textContent!==text)el.textContent=text
 el.title='Codex 会话用量，包含缓存输入。图像工具内部用量未单独返回。'
}
function isGif(src){return src.startsWith('data:image/gif;')||src.endsWith('.gif')}
// ImageGen edits accept a still frame grid, never the GIF bytes.
async function frameGrid(blob){
 if(!window.ImageDecoder)throw Error('GIF 参考图需要支持 ImageDecoder 的浏览器，请使用新版 Chrome')
 const decoder=new ImageDecoder({type:'image/gif',data:await blob.arrayBuffer()})
 try{
  await decoder.tracks.ready
  const count=decoder.tracks.selectedTrack.frameCount
  if(!count||count>16)throw Error('GIF 参考图最多支持 16 帧')
  const cols=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/cols)
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  let w,h
  for(let i=0;i<count;i++){
   const {image}=await decoder.decode({frameIndex:i})
   try{
    if(i==0){
     const scale=Math.min(1,2048/(image.displayWidth*cols),2048/(image.displayHeight*rows))
     w=Math.max(1,Math.round(image.displayWidth*scale))
     h=Math.max(1,Math.round(image.displayHeight*scale))
     canvas.width=w*cols
     canvas.height=h*rows
    }
    ctx.drawImage(image,i%cols*w,Math.floor(i/cols)*h,w,h)
   }finally{image.close()}
  }
  return {src:canvas.toDataURL(),count,cols}
 }finally{decoder.close()}
}
function compile(graph,target){
 valid(graph)
 let find=id=>graph.ns.find(n=>n.id==id),inputs=(n,p)=>graph.links.filter(l=>l[1]==n.id&&l[2]==p).map(l=>find(l[0])),plan=[],done=new Set()
 function selectedTerms(n,key){
  return (n[key]??[]).map(option=>option==='自定义'?n[key+'Text']?.trim():option).filter(Boolean)
 }
 function portText(n,port,iteration,terms,sep='\n'){
  return inputs(n,port).map(source=>text(source,iteration,terms)).filter(Boolean).join(sep)
 }
 function text(n,iteration=0,terms){
 if(!n)return ''
 if(n.k==='describe'||n.k==='extract')checkAnalysis(n.text,n.id)
 if(n.k==='describe'&&!n.text.trim())throw Object.assign(Error('请先反推提示词或填写画面内容'),{nodeId:n.id})
 if(n.k==='extract'&&n.styleSourceKey)terms.styles.set(n.id,n.styleSourceKey)
 if(n.k==='extract'&&!n.text.trim())throw Object.assign(Error('请先点击提取风格或填写风格词'),{nodeId:n.id})
 if(n.k==='branch'){
  const read=p=>portText(n,p,iteration,terms)
  if(n.condition==='B')return read(1)
  return read(0)||(n.condition==='A'?'':read(1))
 }
 if(n.k==='join'){
  const sep=({换行:'\n',逗号:'，',空格:' ',无:''})[n.sep]
  return [0,1].map(p=>portText(n,p,iteration,terms,sep)).filter(Boolean).join(sep)
 }
 if(hasPromptFields(n.k)){
  let prompt=n.text
  if(n.k==='series'){
   const index=iteration%promptCount(graph,n)
   prompt=n.prompts[index]
   if(!prompt?.trim())throw Object.assign(Error('第 '+(index+1)+' 条提示词为空，请填写或移除'),{nodeId:n.id})
  }
  const positive=selectedTerms(n,'positive')
  const subject=[prompt.trim(),...positive].filter(Boolean).join('，')
  if(terms&&subject){
   for(const id of n.preparationIds||[])terms.preparations.add(id)
   for(const value of positive)terms.positive.add(value)
   if(n.negative?.includes('成人色情内容'))terms.familySafe=true
   for(const value of selectedTerms(n,'negative'))terms.negative.add(value)
  }
  return subject
 }
 if(n.k==='style'&&n.presetPending)throw Object.assign(Error('风格预设尚未加载，请联网加载预设或手动填写风格'),{nodeId:n.id})
 return [n.k=='style'&&n.style!='自定义'&&!(n.presetSource??styleByName.get(n.style)?.url)?n.style:'',n.text].filter(Boolean).join('，').trim()
 }
 function walk(n){
 if(done.has(n.id)||n.execution==='停用'||n.execution==='复用预览')return
 // Resolve all upstream dependencies before appending this generator's batch.
 plan.push(...Array.from({length:+n.batch},(_,i)=>build(n,i)))
 done.add(n.id)
 }
 function build(n,iteration){
 const round=+n.batch>1?'第 '+(iteration+1)+' 轮：':''
 function invalid(message,source){
  throw Object.assign(Error(round+message),{nodeId:n.id,sourceId:source?.id})
 }
 const rebuild=isRebuild(n)
 const refs=inputs(n,rebuild?0:2).concat(promptReferences(graph,n,iteration))
 const {ui,ratioFrom,ratio:selectedRatio}=generatorSpec(graph,n,refs.length>0)
 if(rebuild&&!refs.length)invalid('请连接待修复图')
 const edits=[]
 if(n.mode=='编辑'&&!refs.length)invalid('编辑模式需要参考图')
 const sources=[],roles=[],layoutRoles=[]
 function imageInputs(input,ratioOnly=false){
  const ref=previewSource(graph,input)
  if(ref.k==='album'){
   if(!ref.images?.length)invalid('请先选择批量图片',ref)
   if(input.k!=='view')return [ref.images]
   return [albumSelection(ref,previewRoot(graph,input))]
  }
  const edited=input.edit||input.pinned?input:ref
  if(!ratioOnly&&ref.src&&ref.requiredEdit==='repaint'&&!ref.edit?.items.length)invalid('请在原图点「编辑」，添加标注并填写要求后点「应用」',ref)
  if(!ratioOnly&&ref.src&&ref.requiredEdit==='expand'&&(!ref.edit||!expansionPlan(ref.edit.w,ref.edit.h,ref.edit.box)))invalid('请在原图点「编辑」，向外拖动画布边或角后点「应用」',ref)
  if(edited.edit||edited.pinned){
   if(!edited.src)invalid('编辑节点缺少原图',edited)
   if(!ratioOnly&&edited.edit)edits.push(editPrompt(edited.edit,sources.length+1))
   return [edited.src]
  }
  if(!ratioOnly&&ref.k==='ref'&&referenceRoles.includes(ref.role)&&ref.role!==defaultRole){
   const role='参考图 '+(sources.length+1)+' 仅用于'+ref.role+'参考'
   if(ref.role==='UI 布局'&&ui?.preserve)layoutRoles.push('参考图 '+(sources.length+1)+' 保留原文并参考 UI 模块层级、栅格、间距、对齐和尺寸比例。')
   else if(ref.role==='UI 布局')layoutRoles.push(role+'，仅参考模块层级、栅格、间距、对齐和尺寸比例，不复制原图文案、品牌、配色或图像。')
   else roles.push(role)
  }

  // A local run can reuse the selected image. A full run follows the live dependency.
  if(target!=null&&input.k=='view'&&input.src&&!input.sample){
   return [input.src]
  }
  if(isGenerator(ref)){
   if(ref.execution==='停用')invalid('请启用上游节点或切换至复用预览',ref)
   if(ref.execution==='复用预览'){
    const cached=input.k==='view'?input:find(previewIds(graph,ref.id)[+ref.batch-1])
    if(!cached?.src||cached.sample)invalid('上游没有可复用的预览',ref)
    return [cached.src]
   }
   walk(ref)
   if(input.k=='view'){
    const index=previewIds(graph,ref.id).indexOf(previewRoot(graph,input).id)
    if(index<0||index>=+ref.batch)invalid('该预览超出上游生成张数，请增加张数或更换参考图',input)
    return [+ref.batch>1?{id:ref.id,index}:ref.id]
   }
   return [ref.id]
  }
  if(ref.k==='recent'){
   const count=rebuild||ratioOnly||input.k==='view'?1:Number(ref.last??1)
   const recent=recentImages(count)
   if(recent.length!==count)invalid('历史图片数量不足',ref)
   return recent
  }
  if(!ref.src||ref.sample)invalid(ratioOnly?'请先在比例来源节点加载图片':ref.k==='view'?'预览中没有可用图片，请连接图片来源':'请先选择参考图',ref)
  return [ref.src]
 }
 for(const input of refs)sources.push(...imageInputs(input))
 const batchItem=(src,i)=>Array.isArray(src)?src[i%src.length]:src
 const batchSources=sources.map(src=>batchItem(src,iteration))
 if(rebuild){
  const guide='三张参考图来自同一画面，按相同位置对齐。图 1 是模糊彩色原图，作为构图、配色、人物外观、光影和材质的主要依据；图 2 是相对深度图，近亮远暗，只参考前后层次；图 3 是白底深色描边，用来校准轮廓、五官、肢体姿态、物体边界和文字位置。保持原画幅、动作和布局，重建清晰自然的细节。只输出一张完整彩色图，不保留模糊、描边、深度效果或拼图。'
  const prompt=[guide,'重建一张干净自然的高质量图像。清除多轮生成造成的杂色、颗粒堆积、重复伪纹理和锐化光晕。保留真实纹理、原有风格和清晰边缘，不磨皮，不新增元素。',n.keep&&'必须保留：'+n.keep].filter(Boolean).join('\n')
  return {id:n.id,rebuild:'depthImage',depthLevels:n.depthLevels,prompt,alpha:false,sources:batchSources}
 }
 if(ui&&n.uiSmart&&sources.length>=maxReferences)invalid('智能 UI 规划需要一个参考图位置，请保留最多 '+(maxReferences-1)+' 张参考图')
 const ratio=!ui&&edits.length?'自动':selectedRatio
 if(ratio==='参考图'&&!sources.length)invalid('请选择参考图或切换构图比例')
 const custom=ui?n.uiPixels:n.custom
 if(ratio==='自定义'&&!custom?.trim())invalid(ui?'请填写自定义比例':'请填写自定义尺寸')
 const ratioText=ratio==='自定义'?custom.trim():ratio
 const dimensions=ratioText?.match(/^(\d+)\s*[xX×*：:]\s*(\d+)$/)
 let targetRatio,outputSize,ratioSource
 if(ratioFrom!=null){
  ratioSource=imageInputs(find(ratioFrom),true)[0]
 }else if(ui&&ratio!=='自动'&&ratio!=='参考图'){
  if(!dimensions)invalid('请输入宽高比，如 9:16 或 658×1553')
  targetRatio=dimensions.slice(1).map(Number)
  if(targetRatio.some(v=>v<1||v>12000))invalid('比例两边须为 1–12000 的整数')
 }else if(!ui&&ratio==='自定义'&&n.outputType!=='GIF 动图'&&dimensions&&!/[:：]/.test(ratioText)){
  outputSize=dimensions.slice(1).map(Number)
  const [w,h]=outputSize
  if(!w||!h||Math.max(w,h)>12000||w*h>32000000)invalid('输出宽高须为 1–12000，总计不超过 3200 万像素')
 }
 if(sources.length>maxReferences)invalid('每次最多使用 '+maxReferences+' 张参考图，含共用图和最近生成的图片')
 const terms={positive:new Set(),negative:new Set(),preparations:new Set(),styles:new Map()}
 const subject=portText(n,0,iteration,terms)
 if(!subject&&!edits.length)invalid('请连接非空提示词',inputs(n,0)[0])
 const style=portText(n,1,iteration,terms,'，')
 const keep=[n.keep,portText(n,4,iteration,terms,'，')].filter(Boolean).join('，')
 // Keep words from the avoid port out of the UI's positive instructions.
 const {positive,negative}=terms
 const inclusion=positive.size?'\n正向提示词（画面要求）：'+[...positive].join('、'):''
 const avoid=[n.avoid,portText(n,5,iteration,terms,'，')].filter(Boolean).join('，')
 const source=[edits.length?'编辑图片':n.mode!='自动'?n.mode+'图片':'',subject,...roles,...layoutRoles,...edits,style&&'风格：'+style,!ui&&ratio&&ratio!='自动'&&'画面比例或尺寸：'+(ratio=='自定义'?n.custom:ratio=='参考图'?'保持第一张参考图的宽高比':ratio),n.quality!='自动'&&'画质：'+n.quality,keep&&'保持不变：'+keep,avoid&&'避免：'+avoid].filter(Boolean).join('\n')
 const guidance=terms.familySafe?'\n如画面中有人物，请采用得体的日常着装、自然的姿态与互动，避免性暗示。':''
 const exclusion=guidance+(negative.size?'\n反向提示词（画面中请避免）：'+[...negative].join('、'):'')
 const input=ui?{prompt:[uiBrief(n,ui,sources.length>0),...layoutRoles].join('\n')+inclusion+exclusion,uiSource:source+exclusion}:{prompt:source+exclusion}
 if(terms.familySafe)input.contentReview=true
 if(terms.preparations.size)input.preparationIds=[...terms.preparations]
 if(terms.styles.size)input.styleInputs=[...terms.styles]
 const task={id:n.id,alpha:n.alpha=='透明',...input,sources:batchSources}
 if(targetRatio)task.targetRatio=targetRatio
 if(outputSize)task.outputSize=outputSize
 if(ratio==='参考图')task.referenceRatio=true
 if(ui?.preserve)task.uiPreserve=true
 if(ui&&n.uiSmart)task.uiLayout={width:ui.width,height:ui.height,sizes:ui.sizes,labels:ui.labels,limit:ui.limit}
 if(n.outputType=='GIF 动图'){
  const count=+n.frames,ms=+n.duration
  if(!Number.isInteger(count)||count<2||count>16)invalid('GIF 帧数应为 2–16')
  if(!Number.isInteger(ms)||ms<20||ms>2000||ms%10)invalid('每帧时长应为 20–2000 毫秒，按 10 毫秒递增')
  task.gif={frame_count:count,frame_duration_ms:ms}
  if(!['本地合成','Codex 直出'].includes(n.gifMethod))invalid('请选择 GIF 合成方式')
  task.localGif=n.gifMethod=='本地合成'
 }else if(n.outputType!=null&&n.outputType!='静态图')invalid('不支持的生成类型')
 if(ratioFrom!=null){
  task.ratioFrom=ratioFrom
  if(find(ratioFrom).k!=='ref')task.ratioSource=batchItem(ratioSource,iteration)
 }
 return task
 }
 graph.ns.filter(n=>isGenerator(n)&&(target==null||n.id==target)).forEach(walk)
 if(!plan.length&&graph.ns.some(isGenerator))throw Error('没有需要生成的节点，请检查执行方式')
 if(!plan.length&&graph.ns.some(n=>n.k==='psd'))throw Error('请在 PSD 拆层节点中分析图层或导出')
 if(!plan.length)throw Error(graph.ns.some(n=>n.k=='view')?'本地导出无需运行，请在预览节点下载图片':'请添加 ImageGen 节点')
 return plan
}
function previewRoot(graph,n){
 while(n.k=='view'){
  const link=graph.links.find(l=>l[1]==n.id)
  const parent=link&&graph.ns.find(node=>node.id==link[0])
  if(parent?.k!='view'||n.pinned)break
  n=parent
 }
 return n
}
function previewSource(graph,n){
 if(n.k!='view')return n
 const root=previewRoot(graph,n)
 if(root.pinned)return root
 const link=graph.links.find(l=>l[1]==root.id)
 return link?graph.ns.find(node=>node.id==link[0]):root
}
// Codex reports job states only. Keep time-based estimates below completion.
function psdImageLabel(completed,total,name){
 return '第 '+(completed+1)+'/'+total+' 张 · '+name
}
function progressPercent(completed,total,elapsed){
 const estimate=elapsed==null?0:95-90*Math.exp(-elapsed/75)
 return Math.floor((100*completed+estimate)/total)
}
function tokenSummary(records){
 if(!records.length)return null
 const known=records.map(r=>r.usage).filter(Boolean)
 if(!known.length)return {label:'Token 未返回',detail:'Codex 未提供用量'}
 const sum=key=>known.reduce((total,u)=>total+u[key],0)
 const fmt=value=>value.toLocaleString('zh-CN')
 const input=sum('input_tokens'),output=sum('output_tokens')
 const metrics=[['输入',fmt(input)],['输出',fmt(output)]]
 for(const [key,label] of [['cached_input_tokens','缓存命中'],['cache_write_input_tokens','缓存写入'],['reasoning_output_tokens','推理']]){
  if(known.every(u=>u[key]!=null)&&sum(key))metrics.push([label,fmt(sum(key))])
 }
 const lines=metrics.map(pair=>pair.join(' '))
 const missing=records.length-known.length
 if(missing)lines.push(missing+' 次未返回用量')
 const partial=records.some(r=>r.usagePartial)
 if(partial)lines.push('部分步骤未返回用量')
 return {label:(missing||partial?'已知 ':'')+fmt(input+output)+' Token',detail:lines.join('\n'),metrics}
}
function usdAmount(usd){
 return usd>0&&usd<0.000001?'< $0.000001':'$'+usd.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:6})
}
// Store the confirmed plan separately from editable drafts and exported workflows.
function saveRun(key,record){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('flows','readwrite')
  const store=tx.objectStore('flows')
  store.put(record,key)
  tx.oncomplete=resolve
  tx.onabort=()=>reject(Error('无法保存运行进度，已暂停提交'))
 })
}
async function waitForJob(requestId,update){
 // A reload can interrupt the POST response before the server returns its job ID.
 const lookupUntil=Date.now()+10000
 while(true){
  try{await refresh()}
  catch(err){
   if(stop||!(err instanceof TypeError))throw err
   update('等待服务重连')
   await new Promise(resolve=>setTimeout(resolve,2000))
   continue
  }
  const job=jobs.find(j=>current?j.id===current:j.requestId===requestId)
  if(!job&&!current&&Date.now()<lookupUntil){
   await new Promise(resolve=>setTimeout(resolve,500))
   continue
  }
  if(!job)throw Error('未找到原任务，请检查队列和历史记录')
  current=job.id
  if(job.state!='waiting'&&job.state!='running')return job
  if(stop)await api('cancel',{id:current})
  else if(job.state=='running'){
   const elapsed=Math.max(0,Math.floor((Date.now()-(job.startedAt??job.time))/1000))
   update(job.msg||'生成中',elapsed)
  }else update(job.msg||'排队中')
  await new Promise(resolve=>setTimeout(resolve,1000))
 }
}
function resolveSource(src,results){
 if(typeof src==='number')return results[src]?.at(-1)
 if(typeof src==='object')return results[src.id]?.[src.index]
 return src
}
async function sourceHash(src,blob){
 return sha256(src.startsWith('data:')?src:await blob.arrayBuffer())
}
async function imageTargetRatio(src){
 const image=await loadBitmap(src)
 return imageRatio(image.naturalWidth,image.naturalHeight).replace(/^≈/,'').split(':').map(Number)
}
// A ratio dependency can point at a future output slot. Never add it to refs.
async function resolveTaskRatio(graph,task,results,ratios){
 if(task.ratioFrom==null)return true
 const source=task.ratioSource??graph.ns.find(n=>n.id===task.ratioFrom)?.src
 const src=resolveSource(source,results)
 if(!src)return false
 if(!ratios.has(src))ratios.set(src,await imageTargetRatio(src))
 const ratio=ratios.get(src)
 if(task.gif)task.prompt='每帧画面宽高比 '+ratio.join(':')+'。\n'+task.prompt
 else task.targetRatio=ratio
 delete task.ratioSource
 delete task.ratioFrom
 return true
}
async function resolveRatios(graph,plan){
 const ratios=new Map()
 for(const task of plan)await resolveTaskRatio(graph,task,{},ratios)
}
function generationKey(task,settings,hashes){
 const {prompt,alpha,gif,localGif}=task
 const inputs=[prompt,alpha,gif,localGif,settings.model,settings.effort,settings.imageModel,hashes]
 if(task.outputSize)inputs.push({requestedSize:task.outputSize})
 if(task.targetRatio)inputs.push(task.targetRatio)
 if(task.uiSource&&task.referenceRatio)inputs.push('referenceRatio')
 if(task.rebuild)inputs.push(task.rebuild)
 if(task.depthLevels)inputs.push(task.depthLevels)
 if(task.contentReview)inputs.push('contentReview')
 if(task.uiSource)inputs.push(task.uiSource)
 if(task.uiLayout)inputs.push(task.uiLayout)
 return sha256(JSON.stringify(inputs))
}
// Plans are topological. A missing result invalidates only the slots that consume it.
async function cachedPlan(graph,plan,settings,target){
 const outputs={},hashes=new Map(),ratios=new Map()
 async function fingerprint(src){
  if(!hashes.has(src)){
   let response
   if(!src.startsWith('data:')){
    response=await fetch(src,{cache:'no-store'})
    if(response.status===404)return null
    if(!response.ok)throw Error('无法检查缓存图片 · '+response.status)
   }
   hashes.set(src,await sourceHash(src,response))
  }
  return hashes.get(src)
 }
 for(const task of plan){
  const slots=outputs[task.id]??=[]
  const out=previewIds(graph,task.id)[slots.length]
  const view=graph.ns.find(n=>n.id===out)
  const sources=task.sources.map(src=>resolveSource(src,outputs))
  slots.push(null)
  if(task.id===target||graph.ns.find(n=>n.id===task.id).execution==='始终生成')continue
  const cache=view?.generationCache
  if(!cache||view.pinned||view.sample||cache.image!==view.src||!sources.every(Boolean))continue
  if(!await resolveTaskRatio(graph,task,outputs,ratios))continue
  const inputs=[]
  for(const src of sources)inputs.push(await fingerprint(src))
  if(inputs.includes(null)||cache.key!==await generationKey(task,settings,inputs))continue
  if(!await fingerprint(view.src))continue
  task.cached=view.src
  task.cachedOutput=out
  slots[slots.length-1]=view.src
 }
}
function checkRunLinks(graph,live){
 if(JSON.stringify(graph.links)!==JSON.stringify(live.links))throw Error('节点连接已变化，请重新运行工作流')
}
// A saved batch can contain references collected by a previous app version.
function checkTaskInputs(graph,live,task,iteration){
 checkRunLinks(graph,live)
 const n=live.ns.find(n=>n.id===task.id)
 if(!n)throw Error('节点已移除，请重新运行工作流')
 if(task.sources.length&&!hasImageInput(live,n,iteration))throw Error('任务中有未连接的图片，请重新运行工作流')
}
// Manual retries keep original references and completed slots, but use current prompt and UI ratio edits.
function retryPlan(saved,live){
 const {graph,results}=saved
 checkRunLinks(graph,live)
 if(saved.tasks[0].layerIndex!=null)return saved.tasks
 const nodes=new Map(live.ns.map(n=>[n.id,n]))
 const ns=graph.ns.map(n=>{
  const current=nodes.get(n.id)
  if(!current||current.k!==n.k||isGenerator(n)&&current.batch!==n.batch)throw Error('节点或张数已变化，请重新运行工作流')
  if(isRebuild(n)||hasPromptFields(n.k)||['branch','join','style','extract'].includes(n.k))return current
  if(isGenerator(n))return {...n,avoid:current.avoid,keep:current.keep,uiRatio:current.uiRatio,uiPixels:current.uiPixels}
  return n
 })
 const pending=new Map()
 return saved.tasks.map(task=>{
  const id=task.id
  if(!pending.has(id)){
   const batch=compile({...graph,ns},id).filter(t=>t.id===id)
   pending.set(id,batch.slice(results[id]?.length||0))
  }
  const next=pending.get(id).shift()
  if(!next)throw Error('任务顺序已变化，请重新运行工作流')
  if(next.sources.length!==task.sources.length)return next
  if(next.referenceRatio===task.referenceRatio&&String(next.targetRatio)===String(task.targetRatio)&&
     next.prompt===task.prompt&&next.uiSource===task.uiSource&&next.contentReview===task.contentReview&&
     JSON.stringify(next.styleInputs)===JSON.stringify(task.styleInputs)&&
     JSON.stringify(next.preparationIds)===JSON.stringify(task.preparationIds))return task
  return {...next,sources:task.sources}
 })
}
async function run({target,resume=false,recovery=null,owner=active,prepared=null}={}){
 if(runningTab){show('queue');return}
 const btn=$('#run'),idle=btn.innerHTML
 const {feedback}=owner
 const saved=recovery||(resume?owner.retry:null)
 const liveNode=id=>owner.graph.ns.find(n=>n.id==id)
 let {graph,results}=saved||{graph:clone(owner.graph),results:{}}
 let nodeId=saved?saved.tasks[0].id:target??graph.ns.find(isGenerator)?.id
 const runKey=recovery?.key||'running:'+crypto.randomUUID()
 let checkpoint=!!recovery
 let layerName='',layerIndex
 let usedCodex=false
 let total=0,completed=Object.values(results).flat().length
 function update(label,elapsed){
  const batch=Number(graph.ns.find(n=>n.id==nodeId)?.batch)
  const count=results[nodeId]?.length||0
  const suffix=layerName?' · '+psdImageLabel(count,batch,layerName):batch>1?' · '+(count+1)+'/'+batch:''
  const percent=total?progressPercent(count,batch,elapsed):0
  feedback.set(nodeId,{phase:'busy',label:label+suffix,percent,elapsed,layerIndex})
  if(active===owner){paintFeedback();highlightLinks()}
  const overall=total?progressPercent(completed,total,elapsed):0
  btn.textContent=label+(total>1?' '+(completed+1)+'/'+total:'')+' · '+(elapsed!=null?'预估 ':'')+overall+'%'
 }
 runningTab=owner
 stop=false
 $('#toast').hidden=true
 btn.classList.add('busy')
 feedback.clear()
 try{
  update('检查中')
  if(!recovery)await refresh()
  const plan=recovery?recovery.tasks:saved?retryPlan(saved,owner.graph):prepared||compile(graph,target)
  await checkStyleInputs(owner.graph,recovery?plan.slice(1):plan)
  await resolveRatios(graph,plan)
  const psdRun=plan[0].layerIndex!=null
  if(prepared)graph.ns.find(n=>n.id===target).batch=String(plan.length)
  const settings=saved?.settings||config
  const {imageModel=''}=settings
  const {model='',effort=''}=psdRun&&!recovery?nodeModelSettings(graph.ns.find(n=>n.id===plan[0].id)):settings
  const requestSettings={model,effort,imageModel}
  if(!saved&&!psdRun){
   update('检查缓存')
   await cachedPlan(graph,plan,requestSettings,target)
   if(stop)return
  }
  const pending=plan.filter(task=>!task.cached)
  const hits=plan.length-pending.length
  nodeId=plan[0].id
  feedback.clear()
  total=completed+plan.length
  for(const task of plan)feedback.set(task.id,{phase:'waiting',label:'等待执行'})
  const order=[...new Set(plan.map(task=>task.id))]
  const generators=order.map(id=>graph.ns.find(n=>n.id===id))
  if(!recovery&&pending.length){
   update('检查连接')
   const online=await check(false)
   if(online==null)throw Error('无法连接 Codex PixFlow 服务，请检查本地服务')
   if(!online){show('models');throw Error('请先登录 Codex')}
   if(imageModel&&!imageModels.includes(imageModel)){
    show('models')
    throw Error('生图模型已不可用，请重新选择或切换为「跟随 Codex」')
   }
   if(!depthAvailable&&pending.some(t=>t.rebuild==='depthImage'))throw Error('画质重建需要最新版 Mac 应用和 Pillow，请完全退出后重新打开')
   const reviews=pending.filter(t=>t.contentReview).length
   if(reviews&&!contentReviewAvailable)throw Error('当前服务不支持内容检查，请完全退出后打开最新版 PixFlow')
   if(!uiLayoutAvailable&&pending.some(t=>t.uiSource))throw Error('当前服务不支持 UI 规划，请完全退出后打开最新版 PixFlow')
   const unavailable=pending.find(task=>task.gif&&!(task.localGif?localGifAvailable:gifAvailable))
   if(unavailable)throw Object.assign(Error(unavailable.localGif?'本地合成需要 Pillow，请安装后重启应用':'当前 CLI 不支持 GIF 直出，请选择本地合成'),{nodeId:unavailable.id})
   if(stop)return
   if(generators.some(n=>previewIds(graph,n.id).some(id=>liveNode(id)?.pinned))&&
      !await ask('重新生成会覆盖已编辑的预览。只想使用编辑数据时，请在下游 ImageGen 点击生成。','覆盖预览'))return
   if(pending.length>1||psdRun){
    const calls=[...new Set(pending.map(t=>t.id))]
    const multiple=calls.length>1
    let title='本次工作流将调用 Codex '+pending.length+' 次'
    if(multiple)title='是否按顺序连续生成？ImageGen '+calls.map(id=>'#'+id).join(' → ')+'，共调用 Codex '+pending.length+' 次'
    const layouts=pending.filter(t=>t.uiLayout).length
    const readings=pending.filter(t=>t.rebuild==='depthImage').length
    const steps=[reviews&&reviews+' 次内容检查',readings&&readings+' 次文字识别',layouts&&'最多 '+layouts+' 次布局规划'].filter(Boolean)
    if(steps.length)title='ImageGen 生成 '+pending.length+' 张，另需 '+steps.join('、')+'。是否继续？'
    if(psdRun)title='生成 PSD 素材将调用 ImageGen '+plan.length+' 次'
    if(psdRun)update('等待确认生成')
    if(!await ask(title,multiple?'连续生成':'继续运行'))return
   }
  }else if(recovery)owner.attempts=recovery.attempts
  if(!saved)owner.attempts=[]
  if(!saved&&!psdRun){
   checkRunLinks(graph,owner.graph)
   if(generators.some(n=>liveNode(n.id)?.batch!==n.batch))throw Error('节点或张数已变化，请重新运行')
   const missing=generators.filter(n=>previewIds(graph,n.id).length<n.batch)
   if(missing.length){
    if(active!==owner)throw Error('工作流已切换，请重新运行')
    log()
    for(const gen of missing)syncPreviews(g,liveNode(gen.id))
    graph=snap()
   }
   const keep=new Set(plan.filter(t=>t.cached).map(t=>t.cachedOutput))
   for(const generator of generators){
    // Keep the previous previews until reconstruction produces an accepted image.
    if(isRebuild(generator))break
    const {id,batch}=generator
    for(const out of previewIds(graph,id).slice(0,batch)){
     const view=liveNode(out)
     if(view&&!view.pinned&&!keep.has(out)&&owner.graph.links.some(([a,b])=>a===id&&b===out))Object.assign(view,{src:'',sample:false,results:[]})
    }
   }
   if(active===owner)draw()
   else persistTabs(owner)
  }else if(saved){
   for(const [id,images] of Object.entries(results)){
    if(images.length===+graph.ns.find(n=>n.id===+id).batch)feedback.set(+id,{phase:'done',label:'已完成',percent:100})
    for(const out of previewIds(graph,+id).slice(0,images.length))feedback.set(out,{phase:'done',label:'已完成',percent:100})
   }
  }
  owner.retry=null
  tasks=plan.slice()
  const ratios=new Map()
  while(tasks.length&&!stop){
   const task=tasks.shift(),refs=[],directions=[],hashes=[]
   nodeId=task.id
   if(psdRun){
    const layout=liveNode(nodeId)?.psd
    if(layout?.id!==task.layoutId)throw Error('拆层方案已变化，已停止生成')
    layerIndex=task.layerIndex
    layerName=layout.layers[layerIndex].name
   }
   if(task.cached){
    const images=results[nodeId]??=[]
    const out=task.cachedOutput
    images.push(task.cached)
    completed++
    feedback.set(out,{phase:'done',label:'已复用缓存',percent:100})
    if(images.length===+graph.ns.find(n=>n.id===nodeId).batch){
     const count=plan.filter(t=>t.id===nodeId&&t.cached).length
     feedback.set(nodeId,{phase:'done',label:'已完成 · 复用 '+count+' 张',percent:100})
    }
    continue
   }
   usedCodex=true
   const reconnect=recovery&&task===plan[0]
   const requestId=reconnect?recovery.requestId:crypto.randomUUID()
   if(reconnect){
    current=recovery.jobId||''
    update('恢复任务')
   }else{
    if(!await resolveTaskRatio(graph,task,results,ratios))throw Error('比例来源尚无可用图片，请检查上游输出')
    let targetRatio=task.targetRatio
    if(task.sources.length)update('准备参考图')
    for(let src of task.sources){
     src=resolveSource(src,results)
     if(!src)throw Error('参考图来源尚无可用图片，请检查上游输出')
     let blob
     if(!src.startsWith('data:')||isGif(src)){
      const r=await fetch(src,{cache:'no-store'})
      if(!r.ok)throw Error('参考图不存在')
      blob=await r.blob()
     }
     if(!psdRun)hashes.push(await sourceHash(src,blob))
     const gif=isGif(src)
     if(task.rebuild&&gif)throw Error('画质重建仅支持静态图')
     if(blob&&!gif)src=await read(blob)
     // A reconstruction source may be an upstream result that only exists now.
     if(task.rebuild)targetRatio=await imageTargetRatio(src)
     else if(task.referenceRatio&&!refs.length){
      const image=await loadBitmap(src)
      if(task.uiSource)targetRatio=[image.naturalWidth,image.naturalHeight]
      else directions.push('目标画面宽高比为 '+image.naturalWidth+':'+image.naturalHeight+'，保持该比例，不拉伸。')
     }
     if(gif){
      update('拆分 GIF 帧')
      const grid=await frameGrid(blob)
      src=grid.src
      directions.push('参考图 '+(refs.length+1)+' 为动画分帧图，共 '+grid.count+' 帧，每行 '+grid.cols+' 列，从左到右逐行读取，忽略末尾空格。输出完整画面，勿绘制网格。')
     }
     refs.push(src)
    }
    if(stop)break
    update('提交中')
    if(!psdRun)task.key=await generationKey(task,requestSettings,hashes)
    if(db){
     await saveRun(runKey,{requestId,tabId:owner.id,graph,results,tasks:[task,...tasks],attempts:owner.attempts,settings:requestSettings})
     checkpoint=true
     if(stop)break
     sessionStorage.flowRun=JSON.stringify({key:runKey,requestId})
    }
    await checkStyleInputs(owner.graph,[task])
    checkTaskInputs(graph,owner.graph,task,results[task.id]?.length||0)
    const payload={...task,...requestSettings,targetRatio,key:undefined,referenceRatio:undefined,styleInputs:undefined,requestId,prompt:[task.prompt,...directions].join('\n'),sources:undefined,refs}
    try{
     const submitted=await api('run',payload)
     current=submitted.id
    }catch(err){
     if(!(err instanceof TypeError))throw err
     update('提交响应中断，正在查找任务')
    }
    if(db&&current)sessionStorage.flowRun=JSON.stringify({key:runKey,requestId,jobId:current})
   }
   const j=await waitForJob(requestId,update)
   current=''
   owner.attempts.push({nodeId:task.id,usage:j.usage,usagePartial:j.usagePartial})
   if(j.state=='cancel'){stop=true;break}
   if(j.state!='done'||!j.image){
    owner.retry={tasks:[task,...tasks],results,graph,settings:requestSettings}
    throw Error(jobError(j)||'未收到生成图片')
   }
   if(j.sizeWarning||j.warning)toast(j.sizeWarning||j.warning)
   const images=results[task.id]??=[]
   images.push(j.image)
   completed++
   if(images.length==graph.ns.find(n=>n.id==task.id).batch){
    feedback.set(task.id,{phase:'done',label:psdRun?'素材已完成 · '+images.length+' 张':'已完成',percent:100})
   }
   if(psdRun){
    const layout=liveNode(task.id)?.psd
    if(layout?.id!==task.layoutId)throw Error('拆层方案已变化，已生成的素材可在历史查看')
    layout.layers[task.layerIndex].image=j.image
   }
   const out=previewIds(graph,task.id)[images.length-1]
   if(liveNode(out)?.k=='view'&&owner.graph.links.some(([a,b])=>a===task.id&&b===out)){
    liveNode(out).generationCache=task.key&&!j.sizeWarning?{key:task.key,image:j.image}:null
    Object.assign(liveNode(out),{src:j.image,sample:false,results:[],edit:null,pinned:false})
    feedback.set(out,{phase:'done',label:j.sizeWarning?'已保存原图':'已完成',detail:j.sizeWarning,percent:100})
   }
   if(active===owner)draw()
   else persistTabs(owner)
  }
  if(stop&&feedback.get(nodeId)?.phase!='done')feedback.set(nodeId,{phase:'cancel',label:layerName?'已停止 · 已完成 '+completed+'/'+total+' 张':'已停止'})
  if(!stop&&hits)toast('已复用 '+hits+' 张缓存，生成 '+pending.length+' 张')
  else if(!stop&&psdRun)toast('PSD 素材已生成')
  else if(!stop&&!graph.links.some(([a,b])=>a==nodeId&&liveNode(b)?.k=='view'))toast('已生成，可在历史中查看原图')
 }catch(err){
  const detail=err.message=='Failed to fetch'?'无法连接本地服务，请检查连接和任务队列':err.message||'运行失败，请检查本地服务'
  const failure={phase:'error',label:layerName?'生成失败 · '+psdImageLabel(completed,total,layerName):'运行失败',detail}
  const failed=liveNode(err.nodeId??nodeId)
  if(failed){
   feedback.set(failed.id,failure)
   if(active===owner&&narrow.matches)focusNode(failed)
   if(active!==owner)toast(owner.graph.name+' · '+detail)
  }else toast(detail.slice(0,150))
  if(err.sourceId!=null)feedback.set(err.sourceId,failure)
 }finally{
  for(const [id,state] of feedback)if(['busy','waiting'].includes(state.phase))feedback.delete(id)
  if(checkpoint){
   const tx=db.transaction('flows','readwrite')
   tx.objectStore('flows').delete(runKey)
   tx.oncomplete=()=>{
    if(sessionStorage.flowRun&&JSON.parse(sessionStorage.flowRun).key===runKey)sessionStorage.removeItem('flowRun')
   }
   tx.onabort=()=>toast('清理运行记录失败')
  }
  tasks=[]
  runningTab=null
  current=''
  btn.classList.remove('busy')
  btn.innerHTML=idle
  paintFeedback()
  transform()
  if((active===owner&&owner.retry)||panel=='queue')show('queue')
  else refresh().catch(err=>connection('服务未连接',false,err.message))
  if(usedCodex)refreshAccount()
 }
}
$('#run').onclick=()=>run()
function usageRow(key,value){
 return '<div><dt>'+esc(key)+'</dt><dd>'+esc(value)+'</dd></div>'
}
function jobTokens(job){
 if(job.localClean||!['done','error','cancel'].includes(job.state))return ''
 const image='<details class="job-usage image-rates"><summary>GPT Image 2<strong>参考单价</strong></summary><div></div></details>'
 const card=body=>'<div class="job-meter">'+body+image+'</div>'
 const info=tokenSummary([job])

 const section=(title,total,body)=>'<details class="job-usage"><summary>'+title+'<strong>'+esc(total)+'</strong></summary>'+body+'</details>'
 const steps=job.usageSteps||[]
 const breakdown=steps.length>1?'<dl class="copyable">'+steps.map(step=>usageRow(step.stage,step.tokens==null?'未返回':step.tokens.toLocaleString('zh-CN')+' Token')).join('')+'</dl>':''
 const usage=section('用量',info.label,breakdown+(info.metrics?'<dl class="copyable">'+info.metrics.map(([key,value])=>usageRow(key,value)).join('')+'</dl>':'<p>Codex 未返回用量，无法估价</p>')+
  (job.usagePartial?'<p>部分步骤未返回用量</p>':''))
 if(!job.usage)return card(usage)
 if(steps.some(step=>step.usage)){
  const title=job.usagePartial?'已知 Codex API 估价':'Codex API 估价'
  return card(usage+'<details class="job-usage codex-rates"><summary>'+title+'<strong>点击估算</strong></summary><div></div></details>')
 }
 // Older jobs stored only the quoted total and rates, without per-step raw usage.
 if(job.pricing)return card(usage+section('历史 API 估价',usdAmount(job.pricing.usd),priceDetails(job.pricing)))
 return card(usage+section('Codex API 估价','无法估价','<p>'+esc(job.priceError||'历史记录未保存分步用量')+'</p>'))
}
function priceDetails(price){
 const labels={input:'输入',output:'输出','cached input':'缓存命中','30m write':'缓存写入（30 分钟）'}
 let detail=''
 const groups=new Map()
 for(const [i,part] of price.parts.entries()){
  const key=part.model+'/'+part.context
  if(!groups.has(key))groups.set(key,{part,steps:[]})
  const stage=part.stage||(price.parts.length>1&&!i?'UI 布局规划':'生图')
  groups.get(key).steps.push(usageRow(stage,usdAmount(part.usd??price.usd)))
 }
 for(const {part,steps} of groups.values()){
  const rates=Object.entries(part.rates).map(([key,value])=>usageRow(labels[key],'$'+value)).join('')
  detail+='<div class="cost-group"><dl class="copyable">'+steps.join('')+'</dl>'+
   '<details class="model-rates"><summary><span aria-label="Codex 调度模型">'+esc(part.model)+'</span><span>单价</span></summary>'+
   '<p>每百万 Token（美元）</p><dl class="copyable">'+usageRow('上下文',part.context==='Long'?'长':'短')+rates+'</dl></details></div>'
 }
 detail+='<div class="cost-note copyable">OpenAI Standard<br>查价于 '+new Date(price.at).toLocaleString('zh-CN')+'<br>仅含 Codex 会话，不含图像费用</div>'
 return detail
}
async function showCodexRates(){
 const body=this.querySelector('div'),amount=this.querySelector('strong')
 const request=Symbol()
 this.currentQuote=request
 body.replaceChildren()
 amount.textContent=this.open?'查询中…':'点击估算'
 if(!this.open)return
 try{
  const price=await api('job-price/'+this.closest('.job-item').dataset.id)
  if(this.currentQuote!==request)return
  body.innerHTML=priceDetails(price)
  amount.textContent=usdAmount(price.usd)
 }catch(err){
  if(this.currentQuote!==request)return
  amount.textContent='无法估价'
  body.textContent=err.message+'，重新展开可重试'
 }
}
async function showImageRates(){
 if(!this.open)return
 const body=this.querySelector('div')
 body.textContent='正在查询 OpenAI 单价…'
 try{
  const {rates,at}=await api('image2-prices')
  const labels={Imageinput:'图像输入',Imageoutput:'图像输出',Imagecached:'图像缓存命中',Textinput:'文本输入',Textcached:'文本缓存命中'}
  const rows=Object.entries(labels).map(([k,title])=>'<div><dt>'+title+'</dt><dd>'+esc(rates[k])+'</dd></div>').join('')
  body.innerHTML='<p>每百万 Token 单价（美元）</p><dl class="copyable">'+rows+'</dl><p>OpenAI Standard<br>'+new Date(at).toLocaleString('zh-CN')+'</p><p>仅供参考，未确认本次图像模型和用量。缓存价仅适用于 Responses API。</p>'
 }catch(err){body.textContent=err.message+'，重新展开可重试'}
}
const minute=60000,hour=60*minute,showClockAfter=6*hour
function relativeTime(time,now){
 const date=new Date(time),today=new Date(now)
 const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())
 const days=(day(today)-day(date))/86400000
 if(days>1)return days+'天前'
 const clock=()=>String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0')
 if(days==1)return '昨天 '+clock()
 const age=now-time
 if(age<minute)return '刚刚'
 if(age<hour)return Math.floor(age/minute)+'分钟前'
 if(age<showClockAfter)return Math.floor(age/hour)+'小时前'
 return '今天 '+clock()
}
function jobError(j){
 if(j.state!=='error')return ''
 if(/safety system rejected the output as sexual content/i.test(j.msg))
  return '生成结果被判定为色情内容，已被安全系统拦截。'
 if(/\bmoderation_blocked\b|安全审核拦截了输出|输出被安全系统拦截/i.test(j.msg))
  return '图像生成未通过安全审核，未返回图片。'
 if(j.gif&&!j.localGif&&/未启用 GIF 输出/.test(j.msg))return 'GIF 直出不可用，请改用本地合成。'
 return j.msg||''
}
function jobMessage(j){
 const message=jobError(j)||[j.sizeWarning,j.warning].filter(Boolean).join(' · ')
 if(!message)return ''
 const original=j.state==='error'&&j.msg&&message!==j.msg?
  '<details><summary>原始错误</summary><p class="copyable">'+esc(j.msg)+'</p></details>':''
 return '<div class="job-message"><p class="copyable">'+esc(message)+'</p>'+original+'</div>'
}
function jobMarkup(j){
 const date=new Date(j.time).toLocaleString('zh-CN',{hour12:false})
 const state={running:j.localClean?'修复中':'生成中',waiting:'等待中',error:'失败',cancel:'已取消'}[j.state]
 const active=['running','waiting'].includes(j.state)
 const image=j.image?'<button class="thumb" data-act="open" aria-label="放大预览 '+date+'"><img loading="lazy" alt="" src="'+esc(j.image)+'"></button>':''
 const symbol=image?'':'<span class="task-symbol">'+icon(j.gif?'film':'image')+'</span>'
 const format=j.localClean?'本地去脏':j.gif?'GIF 动图':j.image?esc(j.image.split('.').pop().toUpperCase()):'图片'
 const badge=state?'<span class="task-state">'+state+'</span>':''
 const gif=j.gif?'<div class="job-spec"><span>合成方式</span>'+(j.localGif?'本地合成':'Codex 直出')+'</div><div class="job-spec"><span>帧参数</span>'+esc(j.gif.frame_count)+' 帧 · '+esc(j.gif.frame_duration_ms)+' ms/帧</div>':''
 const prompt='<div class="job-prompt"><span>'+(j.localClean?'修复参数':'提示词')+'</span><p class="copyable">'+esc(j.prompt)+'</p></div>'
 const review=j.reviewedPrompt?'<details><summary>内容检查改写稿</summary><p class="copyable">'+esc(j.reviewedPrompt)+'</p></details>':j.contentReviewed?'<p>内容检查通过，沿用原稿</p>':''
 const originalText=j.originalText?'<details><summary>原图文字</summary><p class="copyable">'+esc(j.originalText)+'</p></details>':''
 const semantic=j.semanticPrompt?'<details><summary>语义重建描述</summary><p class="copyable">'+esc(j.semanticPrompt)+'</p></details>':''
 const planned=j.uiPrompt?'<details><summary>UI 规划结果</summary><p class="copyable">'+esc(j.uiPrompt)+'</p></details>':''
 const revised=j.revised?'<details><summary>修订提示词</summary><p class="copyable">'+esc(j.revised)+'</p></details>':''
 const actions=active?'':'<div class="job-actions toolRow">'+(j.localClean?'':toolButton('reuse','text','提示词','用作提示词'))+
  (j.image?toolButton('ref','image','参考图','用作参考图')+(/\.gif$/.test(j.image)?'':toolButton('studio','edit','编辑','编辑图片')):'')+
  toolButton('delete','trash','','删除记录与原图')+'</div>'
 return '<div class="job-item" data-id="'+esc(j.id)+'" data-state="'+esc(j.state)+'">'+image+
  '<details class="history-info"><summary title="任务详情">'+symbol+'<span class="job-heading"><span>'+format+badge+'</span>'+
  '<time data-time="'+Number(j.time)+'" title="'+date+'">'+relativeTime(j.time,Date.now())+'</time></span></summary>'+
  '<div class="job-detail">'+jobMessage(j)+gif+(j.alpha?'<div class="job-spec"><span>背景</span>请求透明</div>':'')+
  jobTokens(j)+prompt+review+originalText+semantic+planned+revised+actions+'</div></details>'+(active?btn('cancel','停止任务','stop'):'')+'</div>'
}
let jobClock
function updateJobTimes(){
 clearTimeout(jobClock)
 if(document.hidden||!['history','queue'].includes(panel))return
 const now=Date.now(),midnight=new Date(now)
 let next=midnight.setHours(24,0,0,0)
 const times=all('#list time')
 for(const el of times){
  const time=Number(el.dataset.time),age=now-time
  const label=relativeTime(time,now)
  if(el.textContent!=label)el.textContent=label
  if(age>=0&&age<showClockAfter){
   const unit=age<hour?minute:hour
   next=Math.min(next,now+unit-age%unit)
  }
 }
 if(times.length)jobClock=setTimeout(updateJobTimes,next-now)
}
document.addEventListener('visibilitychange',updateJobTimes)
window.addEventListener('focus',updateJobTimes)
function list(){
 const box=$('#list');if(!box)return
 const query=$('#historySearch')?.value.toLowerCase()||''
 const data=jobs.filter(j=>panel=='queue'||['done','error'].includes(j.state)&&[j.prompt,j.image,j.originalText,j.revised,jobError(j),j.state==='error'?j.msg:null].some(v=>v?.toLowerCase().includes(query)))
 const pending=panel=='queue'?tasks.length:0
 const signature=pending+':'+data.map(j=>j.id+j.state).join(',')
 if(box.dataset.signature===signature)return
 box.dataset.signature=signature
 const keep=new Map([...box.querySelectorAll('.job-item')].map(el=>[el.dataset.id,el]))
 const rows=data.map(j=>{
  const old=keep.get(j.id)
  if(old?.dataset.state===j.state)return old
  const template=document.createElement('template')
  template.innerHTML=jobMarkup(j)
  const row=template.content.firstElementChild
  const codexRates=row.querySelector('.codex-rates')
  if(codexRates)codexRates.ontoggle=showCodexRates
  const rates=row.querySelector('.image-rates')
  if(rates)rates.ontoggle=showImageRates
  if(old?.querySelector('details').open)row.querySelector('details').open=true
  return row
 })
 box.replaceChildren(...rows)
 updateJobTimes()
 if(pending||!rows.length){
  const note=document.createElement('p')
  note.textContent=pending?'后续还有 '+pending+' 次调用':'暂无任务'
  box.prepend(note)
 }
 box.onclick=async e=>{
 let t=e.target.closest('[data-act]');if(!t)return
 let j=jobs.find(j=>j.id==t.closest('.job-item').dataset.id),a=t.dataset.act
 try{
 if(a=='cancel'){await api('cancel',{id:j.id});await refresh()}
 if(a=='delete'&&await ask('删除本地记录和对应原图？引用该文件的预览将失效。','删除')){await deleteHistory(j.id);await refresh()}
 if(a=='reuse')add('text',null,{text:j.prompt})
 if(a=='ref'){
  const tab=active,src=await fileImage(j.image,true)
  if(tab!==active)return toast('已切换标签，请在原画布重新添加图片')
  add('ref',null,{src})
 }
 if(a=='studio')await editor(j.image)
 if(a=='open')openImageList(t,box.querySelectorAll('.thumb'))
 }catch(err){toast(err.message)}
 }
}
function formatBytes(bytes){
 const units=['B','KB','MB','GB','TB']
 let unit=0
 while(bytes>=1000&&unit<units.length-1){bytes/=1000;unit++}
 return bytes.toLocaleString('zh-CN',{maximumFractionDigits:2})+' '+units[unit]
}
let storageScan=0
async function refreshStorageUsage(){
 if(panel!=='settings')return
 const scan=++storageScan
 const count=$('#folder-count'),size=$('#folder-size')
 try{
  const info=await api('storage/usage')
  if(scan!==storageScan||!size.isConnected)return
  if(info.folder!==$('#folder-name').textContent)throw Error('保存目录已变更，请重新打开设置')
  count.textContent=info.count.toLocaleString('zh-CN')
  size.textContent=formatBytes(info.bytes)
  size.title=info.bytes.toLocaleString('zh-CN')+' 字节'
 }catch(err){
  if(scan!==storageScan||!size.isConnected)return
  count.textContent='—'
  size.textContent='无法统计'
  size.title=err.message
 }
}
window.addEventListener('focus',refreshStorageUsage)
function setupStorage(){
 const choose=$('#choose-folder'),openFolder=$('#open-folder'),reset=$('#reset-folder'),label=$('#folder-name')
 let current
 async function request(path,body){
  choose.disabled=openFolder.disabled=reset.disabled=true
  try{
   const info=await api(path,body)
   if(!label.isConnected)return
   if(info.folder!==current?.folder){
    $('#folder-count').textContent=$('#folder-size').textContent='…'
    $('#folder-size').title=''
   }
   current=info
   label.title=label.textContent=current.folder
   reset.hidden=current.folder===current.default
   refreshStorageUsage()
  }catch(err){
   if(!label.isConnected)return
   if(!current){
    label.textContent='无法读取保存位置'
    $('#folder-count').textContent=$('#folder-size').textContent='—'
   }
   toast(err.message)
  }finally{
   choose.disabled=reset.disabled=false
   openFolder.disabled=!current
  }
 }
 request('storage')
 choose.onclick=async()=>{
  try{
   const path=window.mygo?.call?await window.mygo.call('Storage.ChooseFolder'):await ask('图片保存目录','保存',current?.folder||'')
   if(path)await request('storage',{folder:path})
  }catch(err){toast('无法选择目录，'+err.message)}
 }
 openFolder.onclick=()=>request('storage/open',{})
 reset.onclick=()=>request('storage',{folder:current.default})
}
let release={},updateBusy='',updateMessage=''
function renderAbout(){
 const versions=$('.about-versions')
 if(!versions)return
 versions.innerHTML=(appVersion?'<div><dt>应用版本</dt><dd>'+esc(appVersion)+'</dd></div>':'')+
  '<div><dt>风格预设</dt><dd>'+esc(catalogVersion||'未缓存')+(catalogError?'（离线）':'')+'</dd></div>'+
  '<div><dt>Codex CLI</dt><dd>'+esc(cliVersion||'暂不可用')+'</dd></div>'
 const button=$('#check-update')
 button.hidden=!appVersion||!window.mygo?.call
 button.disabled=!!updateBusy
 button.textContent=updateBusy||(release.ready?'重启并更新至 '+release.version:release.version?'下载更新 '+release.version:'检查更新')
 button.onclick=changeVersion
 $('#update-message').textContent=updateMessage
}
async function changeVersion(){
 if(updateBusy)return
 updateMessage=''
 let unsubscribe
 try{
  if(release.ready){
   if(!await ask('立即重启并安装 '+release.version+'？','重启更新'))return
   if(!db||tabs.some(t=>t.failed)){
    updateMessage='工作流尚未保存，请先导出备份。'
    return
   }
   const pending=await api('jobs')
   if(runningTab||descriptionRuns.size||assisting||pending.some(j=>['waiting','running'].includes(j.state))){
    updateMessage='还有任务运行中，请在完成后重启。'
    return
   }
   updateBusy='正在重启…'
   renderAbout()
   await window.mygo.call('Updates.Restart')
  }else if(release.version){
   updateBusy='正在下载…'
   renderAbout()
   unsubscribe=window.mygo.on('update-progress',p=>{
    updateBusy=p>=100?'正在校验…':'正在下载 '+p+'%'
    renderAbout()
   })
   await window.mygo.call('Updates.Install',release.version)
   release.ready=true
   updateMessage='校验通过，退出应用后安装。'
  }else{
   updateBusy='正在检查…'
   renderAbout()
   release=await window.mygo.call('Updates.Check')
   $('nav [data-panel=about]').classList.toggle('has-update',!!release.version)
   if(!release.version)updateMessage='已是最新版本'
  }
 }catch(err){
  updateMessage='更新失败，点击重试。'+(err.message||err)
 }finally{
  unsubscribe?.()
  updateBusy=''
  renderAbout()
 }
}
function renderImageModel(){
 const box=$('#image-model')
 const follow='跟随 Codex'
 const current=config.imageModel||follow
 if(!imageModels.length&&!config.imageModel){
  box.innerHTML='<span>生图模型</span><strong>'+follow+'</strong>'
  return
 }
 const available=[follow,...imageModels]
 box.innerHTML='<span>生图模型</span>'+dropdown('生图模型',current,options(current,available),'id="imageModel"')+
  (available.includes(current)?'':'<p>所选生图模型已不可用，请重新选择。</p>')
 $('#imageModel').onchange=e=>{
  config.imageModel=e.target.value==follow?'':e.target.value
  localStorage.flowConfig=JSON.stringify(config)
  renderImageModel()
 }
}
async function loadModels(){
 const box=$('.model-settings')
 box.textContent='正在读取 Codex 模型…'
 let models
 try{models=await api('models');styleModels=models;renderStyleModels()}
 catch(err){box.textContent=err.message;return}
 if(!box.isConnected)return
 const byId=new Map(models.map(m=>[m.id,m]))
 const standard=models.find(m=>m.default)
 const selectedModel=()=>config.model?byId.get(config.model):standard
 const active=selectedModel()
 if(active&&config.effort&&!active.efforts.includes(config.effort)){
  config.effort=''
  localStorage.flowConfig=JSON.stringify(config)
  toast('当前模型不再支持原推理强度，已恢复模型默认值')
 }
 function render(){
  box.innerHTML=modelControls(models,config,false)
  $('#model').onchange=e=>{
   const model=e.target.value=='默认'?'':e.target.value
   if(model===(config.model||''))return
   config.model=model
   renderGlobalModelName()
   config.effort=''
   localStorage.flowConfig=JSON.stringify(config)
   render()
  }
  $('#effort').onchange=e=>{
   config.effort=e.target.value=='默认'?'':e.target.value
   localStorage.flowConfig=JSON.stringify(config)
  }
 }
 render()
}
function show(key,refit=true){
 clearTimeout(jobClock)
 closeSelect()
 const previousWidth=main.clientWidth
 $('#queueBtn').classList.toggle('active',key=='queue')
 panel=key;side.hidden=!key;all('nav [data-panel]').forEach(b=>b.classList.toggle('active',key==b.dataset.panel))
 if(refit&&main.clientWidth!=previousWidth)fit()
 if(!key)return
 side.innerHTML='<h3>'+(key==='queue'?'任务队列':$('nav [data-panel].active').title)+'<em></em><button>'+icon('close')+'</button></h3><div class="panel-body"></div>'
 const content=side.querySelector('.panel-body')
 const closePanel=side.querySelector('button')
 closePanel.title='关闭面板'
 closePanel.onclick=()=>show('')
 function button(label,fn,i,parent=content){let b=document.createElement('button');b.innerHTML=(i?icon(i):'')+esc(label);b.onclick=fn;parent.append(b);return b}
 function html(s){content.insertAdjacentHTML('beforeend',s)}
 if(key=='nodes'){
 html('<input class="input" type="search" placeholder="搜索节点…" id="search">')
 for(const [k,[title,symbol]] of Object.entries(kinds)){
  const entry=button(title,()=>k==='extract'?openStyleNode(''):add(k),symbol)
  nodeEntryTip(entry,k)
  if(betaKind(k))entry.insertAdjacentHTML('beforeend',psdBeta)
  entry.dataset.search=title+k+(k==='extract'?'提取风格风格提取迁移transfer':'')
 }
 $('#search').oninput=e=>all('[data-search]').forEach(b=>b.hidden=!b.dataset.search.toLowerCase().includes(e.target.value.toLowerCase()))
 }
 if(key=='flows'){
 const tools=document.createElement('div')
 tools.className='flow-tools toolRow'
 button('保存',storeFlow,'save',tools).title='保存当前工作流 ⌘S'
 button('新建',newFlow,'plus',tools).title='新建空白画布'
 const more=button('',()=>{
  const rect=more.getBoundingClientRect()
  popup({clientX:rect.left,clientY:rect.bottom+4},jsonActions)
 },'more',tools)
 more.title='更多操作 · 导入或导出 JSON'
 more.setAttribute('aria-label',more.title)
 content.append(tools)
 html('<details class="saved-flows" hidden><summary>我的工作流</summary></details>')
 const saved=side.querySelector('.saved-flows')
 if(db)db.transaction('flows').objectStore('flows').getAllKeys().onsuccess=e=>{if(!saved.isConnected)return;for(let k of e.target.result.filter(k=>k.startsWith('user:'))){
 let b=button(k.slice(5),()=>openSaved(k),'nodes',saved)
 saved.hidden=false
 b.oncontextmenu=async e=>{e.preventDefault();if(await ask('删除该工作流？','删除')){db.transaction('flows','readwrite').objectStore('flows').delete(k);b.remove();saved.hidden=!saved.querySelector('button')}}
 }}
 html('<div class="template-header">内置模板<span id="template-count"></span></div>'+
  '<label class="template-search">'+icon('search')+'<input class="input" id="flow-search" type="search" aria-label="搜索模板" placeholder="搜索模板或风格"></label>'+
  '<div class="template-list"></div>')
 const listEl=side.querySelector('.template-list')
 const symbols={'静态生成':'image','参考图编辑':'style','风格与角色':'style','GIF 动图':'play','批量与串联':'nodes','本地导出':'download'}
 const initial=templates.find(t=>t.name===g.name)||templates[0]
 for(const group of new Set(templates.map(t=>t.group))){
  const section=document.createElement('details')
  section.className='template-group'
  section.open=group===initial.group
  section.innerHTML='<summary>'+icon(symbols[group])+'<span>'+esc(group)+'</span><small></small></summary>'
  for(const t of templates.filter(t=>t.group==group)){
   const hint=t.hint||(!t.text?'本地':t.variants?t.variants.length+' 张':t.recent?'历史 ×'+t.recent:t.refs?'上传 ×'+t.refs.length:t.next||t.compare?'2 次':'')
   const entry=button(t.name,()=>{
    openTab(template(t))
    if(t.guide)toast(t.guide,5200)
    else if(!t.text)toast('选择一张静态图后直接下载，无需调用 Codex')
    else if(t.refs)toast('请先在加载图片节点选择 '+t.refs.length+' 张参考图')
    else if(t.recent)toast('运行时将使用最近 '+t.recent+' 张生成结果')
   },null,section)
   if(t.format==='PSD')entry.insertAdjacentHTML('beforeend',psdBeta)
   entry.dataset.query=[group,t.name,t.style,t.compare,t.guide,hint].join(' ').toLowerCase()
   if(hint)entry.insertAdjacentHTML('beforeend','<small>'+esc(hint)+'</small>')
  }
  listEl.append(section)
 }
 listEl.insertAdjacentHTML('beforeend','<p id="empty-templates" hidden>没有匹配的模板</p>')
 const search=$('#flow-search')
 search.oninput=()=>{
  const query=search.value.trim().toLowerCase()
  let count=0
  for(const section of listEl.querySelectorAll('details')){
   if(query&&!section.hasAttribute('data-expanded'))section.dataset.expanded=String(section.open)
   if(query)section.open=true
   else if(section.hasAttribute('data-expanded')){
    section.open=section.dataset.expanded==='true'
    delete section.dataset.expanded
   }
   let matches=0
   for(const b of section.querySelectorAll('button')){
    b.hidden=!b.dataset.query.includes(query)
    if(!b.hidden)matches++
   }
   section.hidden=!matches
   section.querySelector('small').textContent=matches
   count+=matches
  }
  $('#template-count').textContent=query?count+' / '+templates.length:templates.length
  $('#empty-templates').hidden=!!count
  listEl.scrollTop=0
 }
 search.oninput()
 }
 if(['history','queue'].includes(key)){
 if(key=='queue'&&active.retry&&!runningTab)button('从失败任务继续',()=>{show('');run({resume:true})},'play')
 if(key=='queue'&&runningTab)button('停止整个工作流',async()=>{
  if(!current){stop=true;return}
  try{await api('cancel',{id:current})}
  catch(err){toast('停止失败 · '+err.message)}
 },'stop')
 if(key==='history'){
  html('<input id="historySearch" class="input" type="search" placeholder="搜索提示词、文件名或错误信息">')
  $('#historySearch').oninput=list
 }
 html('<div id="list"></div>');list();refresh().catch(()=>toast('服务不可用'))
 }
 if(key==='models'){
 html('<div class="modes model-source" role="radiogroup" aria-label="模型来源">'+
  '<label><input type="radio" name="modelSource" value="codex" checked><span>Codex</span></label>'+
  '<label><input type="radio" name="modelSource" value="api"><span>API</span></label></div>'+
  '<div id="codex-panel"><section class="account-card"><button id="refresh-account" class="btn" data-size="icon-sm" data-variant="ghost" aria-label="刷新账号和模型">'+icon('refresh')+'</button>'+
  '<div id="accountDetails"></div><div id="tokens" class="copyable" hidden></div></section>'+
  '<div class="model-settings"></div><div id="image-model"></div></div>'+
  '<p id="api-planned" hidden>正在策划中</p>')
 $('.model-source').onchange=e=>{
  closeSelect()
  const apiSelected=e.target.value==='api'
  $('#codex-panel').hidden=apiSelected
  $('#api-planned').hidden=!apiSelected
 }
 const refresh=$('#refresh-account')
 refresh.onclick=async()=>{
  refresh.disabled=true
  try{await Promise.all([check(),loadModels()])}finally{refresh.disabled=false}
 }
 renderAccount()
 showTokens()
 renderImageModel()
 loadModels()
 }
 if(key=='settings'){
 html('<div class="storage-heading">图片保存位置'+
  '<button hidden id="reset-folder">恢复默认</button></div>'+
  '<div class="storage-setting">'+icon('folder')+'<span id="folder-name" class="copyable">读取中…</span>'+
  '<button id="open-folder" aria-label="打开目录" title="在 Finder 中打开当前保存目录">'+icon('folderSearch')+'</button>'+
  '<button id="choose-folder" title="选择保存目录">浏览</button></div>'+
  '<div class="storage-stats" aria-live="polite"><span>共 <span id="folder-count">…</span> 个文件</span>'+
  '<span>图片占用 <span id="folder-size">…</span></span></div>')
 setupStorage()
 }
 if(key==='about'){
 html('<div class="about-brand"><img src="native/brand/mark.svg" alt=""><strong>Codex PixFlow</strong></div>'+
  '<p>在画布上连接提示词、参考图和生成节点，使用 Codex 批量生成、编辑和导出图片。</p>'+
  '<dl class="about-versions copyable"></dl>'+
  '<button class="btn" id="check-update" data-variant="secondary"></button><p id="update-message" role="status"></p>')
 renderAbout()
 }
}
all('nav [data-panel]').forEach(b=>b.onclick=()=>show(panel==b.dataset.panel?'':b.dataset.panel))
$('#queueBtn').onclick=()=>show(panel=='queue'?'':'queue')
$('#status').onclick=()=>show(panel==='models'&&$('.model-source input[value=codex]').checked?'':'models')
window.onkeydown=e=>{
 let k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
 if(document.body.inert||$('dialog[open]')||e.defaultPrevented||drag)return
 const page=$('.studio:not([inert])')
 if(page){
  if(k==='escape'){
   const menu=page.querySelector('.assetActions details[open]')
   if(menu){menu.open=false;menu.querySelector('summary').focus()}
   else page.querySelector('[data-do=exit]').click()
  }
  return
 }
 if(mod&&k=='a'&&!e.target.closest('input,textarea')){
  e.preventDefault()
  const selection=window.getSelection()
  const node=selection.anchorNode
  const block=(node?.nodeType===1?node:node?.parentElement)?.closest('.copyable')||e.target.closest('.copyable')
  if(block)selection.selectAllChildren(block)
  else selectNodes(g.ns.map(n=>n.id))
  return
 }
 if(k=='escape'){menu.hidden=true;selectNodes([]);show('');return}
 if(mod&&k=='enter'){e.preventDefault();run();return}
 if(e.target.closest('textarea,input,[contenteditable],.select:has([aria-expanded=true])'))return
 if(mod&&k==='c'&&!e.altKey&&!e.shiftKey&&selected.size&&window.getSelection().isCollapsed){
  e.preventDefault()
  return copyNodes()
 }
 if(mod&&['z','s','d','y'].includes(k)){
 e.preventDefault()
 if(k=='s')storeFlow()
 else if(k=='d')duplicateSelection()
 else if(k=='y'||e.shiftKey)$('#redo').click();else $('#undo').click()
 }else if(!mod){
 if(k=='a')picker()
 if(k=='f')fit()
 if((k=='delete'||k=='backspace')&&window.getSelection().isCollapsed&&selected.size){
  e.preventDefault()
  menu.hidden=true
  remove(selected)
 }
 }
}
function loadWorkspace(){
 document.body.inert=true
 const req=indexedDB.open('imageflow',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('flows')
 function failed(){
  document.body.inert=false
  db=null
  toast('无法读取工作流草稿，已暂停自动保存，请导出 JSON')
  renderTabs();draw(false);layout()
 }
 req.onerror=failed
 req.onsuccess=()=>{
  const tx=req.result.transaction('flows'),store=tx.objectStore('flows')
  const manifest=store.get('workspace')
  const token=sessionStorage.flowRun&&JSON.parse(sessionStorage.flowRun)
  const pending=token&&store.get(token.key)
  const bookmarks=store.getAllKeys(IDBKeyRange.bound(collectionPrefix,collectionPrefix+'\uffff'))
  let entries
  manifest.onsuccess=()=>{
   const saved=manifest.result?.tabs||[{id:'draft'}]
   entries=saved.map(({id,source})=>({id,source,read:store.get(id)}))
  }
  tx.onabort=failed
  tx.oncomplete=()=>{
   if(manifest.result&&entries.some(e=>!e.read.result))return failed()
   for(const key of bookmarks.result)collectionKeys.add(key)
   tabs=entries.map(e=>workflowTab(e.read.result?restore(e.read.result):g,e.id,e.source))
   document.body.inert=false
   db=req.result
   activate(tabs.find(t=>t.id===manifest.result?.active)||tabs[0])
   if(!manifest.result)save()
   resumeDescriptions()
   if(pending){
    const record=pending.result
    const owner=tabs.find(tab=>tab.id===record?.tabId)
    if(owner){
     const jobId=record.requestId===token.requestId?token.jobId:null
     run({owner,recovery:{...record,key:token.key,jobId}})
    }else{
     sessionStorage.removeItem('flowRun')
     toast('未找到原工作流，请在队列或历史中查看任务')
    }
   }
  }
 }
}
$('#libraryOpen').onclick=()=>assetLibrary().catch(err=>toast(err.message))
document.addEventListener('error',e=>{
 const img=e.target
 if(img.tagName!=='IMG'||!img.matches('.browse-styles img,.style-grid img'))return
 img.alt='暂无预览'
 img.title='预览图未能加载，请联网后重新打开风格库'
},true)
loadWorkspace();loadCatalog()
check().then(()=>{if(appVersion&&window.mygo?.call&&!updateMessage&&!release.version)changeVersion()})
refresh().catch(()=>{})
setInterval(()=>{if(!runningTab&&jobs.some(j=>['waiting','running'].includes(j.state)))refresh().catch(()=>{})},2500)
