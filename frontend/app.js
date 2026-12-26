const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)], main=$('main'), world=$('#world'), menu=$('#menu'), side=$('aside')
const paths={
eye:'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
eyeOff:'M3 3l18 18M9.8 5.2A11 11 0 0 1 12 5c6.4 0 10 7 10 7a19 19 0 0 1-3 3.9M6.3 6.4A19 19 0 0 0 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3M10 10a3 3 0 0 0 4 4',
layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
resize:'M5 19 19 5M12 19l7-7',
stitch:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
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
link:'M10 13a4 4 0 0 0 6 .4l3.2-3.2a4 4 0 0 0-5.6-5.6l-1.8 1.8M14 11a4 4 0 0 0-6-.4l-3.2 3.2a4 4 0 0 0 5.6 5.6l1.8-1.8',
grab:'M7 13.5v-7a1.75 1.75 0 0 1 3.5 0V11M10.5 6.5V4a1.75 1.75 0 0 1 3.5 0v6.5M14 6a1.75 1.75 0 0 1 3.5 0v5.5M17.5 9A1.75 1.75 0 0 1 21 9v5.5c0 4.3-2.7 7-6.8 7h-1.5c-2.1 0-3.7-.8-5-2.4l-4.3-5.4a1.7 1.7 0 0 1 2.5-2.3L7 13.5',
marquee:'M8 4H4v4M10.8 4h2.4M16 4h4v4M20 10.8v2.4M20 16v4h-4M13.2 20h-2.4M8 20H4v-4M4 13.2v-2.4',
wheel:'M12 2.5c-4.1 0-7 2.8-7 7v5c0 4.3 2.9 7 7 7s7-2.7 7-7v-5c0-4.2-2.9-7-7-7zM12 6v4',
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
let {kinds,nodeGroups,nodeTips,labels,nodeDefs}=nodeRegistry(bundledNodes)
const depthLabels={blur:'原图模糊',outline:'描边强度'}
const defaultDepth=()=>({blur:5,outline:5})

const colors={t:'#76bafa',i:'#61dab5',r:'#f6c968'}
// Links store the destination port. Only the ratio input uses a second output.
const ratioPort=kinds.gen[5].indexOf('r')
const outputPort=(k,p)=>socketType(k,p)==='r'?-2:-1
function socketType(k,p){
 if(p===-2)return ['ref','process','view'].includes(k)?'r':null
 if(k==='series'&&p>=0&&p<maxPrompts)return 'i'
 return p===-1?kinds[k][4]:kinds[k][5][p]
}
function outputColor(k,p){
 return ['style','extract'].includes(k)?kinds.style[2]:colors[socketType(k,p)]
}
function uiRecreationInputs(graph,n){
 return n.k==='gen'&&n.outputType!=='GIF 动图'?graph.links.filter(([,to,p])=>to===n.id&&p===0)
  .map(([from])=>graph.ns.find(input=>input.id===from))
  .filter(input=>input?.k==='describe'&&input.describeMode==='UI 复刻'):[]
}
function uiDraftStatus(graph,n){
 const [draft]=uiRecreationInputs(graph,n)
 const method=hasImageInput(graph,n)?'带参考图':'纯提示词'
 const status=(spec,note='')=>({method,spec,note})
 if(!draft)return status('待反推')
 if(descriptionState(draft))return status('反推中')
 if(!draft.text?.trim())return status('待反推')
 const mode=uiDraftMode(draft)
 const source=mode==='manual'?'':uiDraftSourceStatus(graph,draft)
 if(source==='unavailable')return status('原图不可用','连接原图后重新反推')
 if(source==='changed')return status('待更新','原图已变更，请重新反推')
 if(uiDraftTypeChanged(draft))return status('待更新','UI 类型已变更，请重新反推')
 if(source==='checking')return status('核对中')
 return status(({original:source==='saved'?'沿用保存稿':'已就绪',legacy:'文字版',manual:'手动稿'})[mode]||'未包含')
}
function uiDraftMarkup(graph,n){
 const {method,spec,note}=uiDraftStatus(graph,n)
 return '<div class="ui-draft-status" data-ui-draft>'+
  '<div class="row"><span>复刻方式</span><span class="ui-draft-value">'+method+'</span></div>'+
  '<div class="row ui-draft-spec"><span>原图规范</span><span class="ui-draft-value" data-ui-draft-spec>'+spec+'</span></div>'+
  '<p class="ui-draft-note" data-ui-draft-note role="status"'+(note?'':' hidden')+'>'+note+'</p></div>'
}
function generatorSpec(graph,n,hasRef=hasImageInput(graph,n)){
 const ratioFrom=graph.links.find(([,to,p])=>to===n.id&&p===ratioPort)?.[0]
 const inputs=uiRecreationInputs(graph,n)
 const recreate=inputs.length>0
 const draft=inputs[0]
 const draftMode=draft?uiDraftMode(draft):'none'
 const originalDesign=['original','legacy'].includes(draftMode)
 const ui=recreate?null:uiSpec(n)
 const ratio=ratioFrom!=null?null:ui?.ratio??compositionRatio(n,hasRef)
 if(ui)ui.ratio=ratio
 return {ratioFrom,hasRef,ui,ratio,recreate,originalDesign,draft,draftMode}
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
function nextNodeId(graph){return Math.max(0,...graph.ns.map(n=>n.id))+1}
function insertNode(graph,k,x,y,id,copy){
 const n=Object.assign(node(k,x,y,id),copy,{id,x,y})
 graph.ns.push(n)
 return n
}
function node(k,x,y,id){
 const input={text:''}
 nodeDefs[k]?.init?.(input)
 if(hasPromptFields(k))Object.assign(input,{positive:[],positiveText:'',negative:[],negativeText:''})
 return {id,k,x,y,condition:'优先 A，空时 B',execution:defaultExecution(k),role:defaultRole,...input,ratio:'1:1',quality:'自动',alpha:'不透明',batch:'1',last:'1',mode:'自动',...outputDefaults,avoid:'',keep:'',custom:'',format:k==='view'?prefs.format:'原图',width:'',height:'',compression:'92',prefix:'',sep:'换行'}
}
function albumSlots(n){
 const slots=[]
 for(const [i,src] of (n.images||[]).entries())slots[n.albumPositions?.[i]??i]=src
 return slots
}
function setAlbumSlots(n,slots){
 n.images=[]
 n.albumPositions=[]
 slots.forEach((src,i)=>{
  if(!src)return
  n.images.push(src)
  n.albumPositions.push(i)
 })
 if(n.albumPositions.every((slot,i)=>slot===i))delete n.albumPositions
}
function albumCapacity(graph,n){
 // Multiple linked generators can share the same ordered inputs.
 let capacity=0
 for(const [from,to] of graph.links){
  if(from!==n.id)continue
  const target=graph.ns.find(node=>node.id===to)
  if(target&&isGenerator(target))capacity=Math.max(capacity,+target.batch)
 }
 return capacity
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
 for(const gen of graph.ns.filter(n=>isGenerator(n)&&n.k!=='resolution')){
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
function syncPreviews(graph,gen,feedback,step=664){
 const count=Number(gen.batch)
 if(!Number.isInteger(count)||count<1||count>8)return false
 const ids=previewIds(graph,gen.id)
 if(ids.length===count)return false
 if(ids.length>count){
  dropNodes(graph,new Set(ids.slice(count)),feedback)
  return true
 }
 const first=graph.ns.find(n=>n.id===ids[0])
 const left=first?.x??gen.x+nodeWidth(gen)+92
 let id=nextNodeId(graph)
 for(let i=ids.length;i<count;i++){
  // Fill two slots per column. Never move an existing preview or reorder its link.
  const x=left+Math.floor(i/2)*(kinds.view[3]+72)
  let y=first?.y??gen.y
  const column=graph.ns.filter(n=>n.x<x+kinds.view[3]+24&&n.x+nodeWidth(n)+24>x).sort((a,b)=>a.y-b.y)
  for(const other of column){
   if(other.y>=y+step)break
   y=Math.max(y,other.y+Math.max(other.advanced?900:step,(other.size?.h||0)+28))
  }
  const view=insertNode(graph,'view',x,y,id++)
  graph.links.push([gen.id,view.id,0])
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
 // A newer or temporarily unavailable catalog should not resolve a demo through old preset aliases.
 const demoStyle=(name,fallback)=>fallback&&!presets.some(item=>item.name===name)?'自定义':name
 function style(name,x,y,fallback){
  const choice=demoStyle(name,fallback)
  const n=put('style',x,y,choice==='自定义'&&fallback?'示例风格':name)
  setStyle(n,choice)
  if(choice==='自定义'&&fallback)n.text=fallback
  return n
 }
 function result(gen,title,props){
  const view=put('view',gen.x+430,gen.y,title,props)
  link(gen,view)
  syncPreviews(graph,gen,undefined,740)
  if(+gen.batch>1){
   previewIds(graph,gen.id).forEach((id,i)=>{
    const n=ns.find(n=>n.id===id)
    n.title='第 '+(i+1)+' 张预览'
   })
  }
  return view
 }
 const recipe=t.recipe
 if(!t.text&&!recipe&&t.format){
  const ref=put('ref',0,0,'静态原图')
  if(t.format==='PSD')link(ref,put('psd',450,0,'分析并导出图层'))
  else link(ref,put('view',450,0,'下载 '+t.format,{advanced:true,format:t.format,width:t.width||'',height:t.height||'',compression:t.compression||'92'}))
  return graph
 }

 let prompt,look,variants,uiOriginal
 const refs=[]
 let x=450,y=0
 if(recipe==='prompt-series'){
  const subject=put('text',0,0,'全套共用要求',{text:t.text})
  const seriesLook=t.style?style(t.style,0,310,t.styleFallback):null
  const images=(t.refs||[]).map((title,i)=>put('ref',0,660+i*700,title,{role:t.roles?.[i]??defaultRole}))
  const limit=t.lines.length>maxPrompts?Math.ceil(t.lines.length/2):t.lines.length
  for(let start=0;start<t.lines.length;start+=limit){
   const actions=t.lines.slice(start,start+limit),row=start?790:0
   const range=(start+1)+'–'+(start+actions.length)
   const list=put('series',420,row,'第 '+range+' 张要求',{prompts:actions})
   const gen=put('gen',830,row,'生成第 '+range+' 张',{
    batch:String(actions.length),mode:images.length?'编辑':'自动',ratio:t.ratio||'3:4',
    alpha:t.alpha||'不透明',keep:t.keep||'',avoid:t.avoid||'',
    ...(t.gif?{outputType:'GIF 动图',frames:'9',duration:'220'}:{})
   })
   link(subject,gen);link(list,gen)
   if(seriesLook)link(seriesLook,gen,1)
   images.forEach(ref=>link(ref,gen,2))
   result(gen,'预览第 '+range+' 张',{format:t.gif?'原图':t.format||prefs.format})
   previewIds(graph,gen.id).forEach((id,i)=>{ns.find(n=>n.id===id).title='第 '+(start+i+1)+' 张预览'})
  }
  return graph
 }
 if(recipe==='ui-recreate'){
  uiOriginal=put('ref',0,50,'界面原图')
  prompt=put('describe',405,0,'UI 复刻',{fromImage:true,describeRole:defaultRole,describeMode:'UI 复刻'})
  link(uiOriginal,prompt)
  if(t.uiReference)refs.push(uiOriginal)
  x=840;y=70
 }else if(recipe==='remake'){
  const original=put('ref',0,120,'分析用原图')
  prompt=put('describe',420,0,'反推画面内容',{fromImage:true,describeRole:defaultRole})
  look=put('extract',420,490,'提取媒介与配色')
  link(original,prompt)
  link(original,look)
  group('两路文字分析',prompt,look)
  x=950;y=200
 }else if(recipe==='repaint'||recipe==='expand'){
  const title=recipe==='repaint'?'原图与重绘选区':'原图与扩展画布'
  refs.push(put('ref',0,0,title,{requiredEdit:recipe}))
 }else if(recipe==='character'){
  prompt=put('series',0,0,'三站场景列表',{prompts:[...t.lines]})
  refs.push(put('ref',0,450,'共用角色参考',{role:'角色'}))
 }else if(recipe){
  const batch=recipe==='album'
  if(recipe==='styles'){
   look=put('series',0,410,'水彩、版画与黏土',{prompts:[...t.lines]})
  }else{
   if(batch){
    const reference=put('ref',0,410,'风格参考图（水彩样稿）')
    look=put('extract',450,410,'提取水彩风格')
    link(reference,look)
   }else look=put('extract',0,410,'风格图与提取结果')
   x=batch?950:680
  }
  prompt=put('text',0,0,'改绘要求',{text:t.text})
  refs.push(put(batch?'album':'ref',0,look.k==='series'?860:1120,batch?'待改绘的内容图':'待改绘的原图'))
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
   look=style(t.style,t.extra?430:0,row,t.styleFallback)
   row+=410
  }
  for(const [i,title] of (t.refs||[]).entries()){
   refs.push(put('ref',0,row,title,{role:t.roles?.[i]??defaultRole}))
   row+=720
  }
  if(t.recent)refs.push(put('recent',0,row,'读取最近 '+t.recent+' 张',{last:t.recent}))
  if(refs.length>1)group('参考图',...refs)
  if(row>1300)y=300
 }

 const firstLabel=t.compare?(look?.style==='自定义'?'风格一':t.style):null
 const gen=put('gen',x,y,t.next?'第一步生成底图':firstLabel?firstLabel+'方案':t.name,{
  mode:uiOriginal?'自动':refs.length?'编辑':recipe?'生成':'自动',ratio:t.ratio||(refs.length||recipe?'自动':'1:1'),
  batch:String(t.lines?.length||t.variants?.length||1),alpha:t.alpha||'不透明',keep:t.keep||'',avoid:t.avoid||''
 })
 if(t.uiType)Object.assign(gen,{uiType:t.uiType,...(t.uiPlatform?{uiPlatform:t.uiPlatform}:{})})
 if(t.gif)gen.outputType='GIF 动图'
 if(prompt)link(prompt,gen)
 if(variants)link(variants,gen)
 if(look)link(look,gen,1)
 for(const ref of refs)link(ref,gen,2)
 if(uiOriginal||t.follow)link(uiOriginal||refs[0],gen,ratioPort)
 const view=result(gen,t.next?'第一步底图':firstLabel?firstLabel+'预览':t.gif?'循环动图预览':'预览与保存',{
  sample:!!t.sample,format:t.format||prefs.format,
  ...(t.width||t.height?{advanced:true,width:t.width||'',height:t.height||'',compression:t.compression||'92'}:{})
 })
 if(t.compare){
  const secondLabel=demoStyle(t.compare,t.compareFallback)==='自定义'?'风格二':t.compare
  const second=put('gen',x,840,secondLabel+'方案',{ratio:gen.ratio})
  link(prompt,second)
  link(style(t.compare,0,920,t.compareFallback),second,1)
  const output=result(second,secondLabel+'预览')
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
let g=blankFlow(),z=1,x=0,y=0,selected=new Set([3]),drag,panel='',jobs=[],tasks=[],stop=false,current='',config=JSON.parse(localStorage.flowConfig||'{}'),timer,db
const N=id=>g.ns.find(n=>n.id==id), clone=structuredClone, snap=()=>clone(g)
function workflowTab(graph,id=crypto.randomUUID(),source=null,baseline=null){
 return {id,graph,source,baseline,undo:[],redo:[],feedback:new Map(),attempts:[],retry:null}
}
let active=workflowTab(g,'draft'),tabs=[active],runningTab=null
let gifAvailable=false,localGifAvailable=false,uiLayoutAvailable=false,contentReviewAvailable=false,depthAvailable=false
const narrow=matchMedia('(max-width:720px)')
const panelOverlay=matchMedia('(max-width:1100px)')
let focusedId=null
const focusSize=new ResizeObserver(()=>{
 if(focusedId!=null)frameNode(N(focusedId))
})
function toast(t,duration=3700){let a=$('#toast');a.textContent=t;a.hidden=false;clearTimeout(timer);timer=setTimeout(()=>a.hidden=true,duration)}
// Save only the changed graph. Switching tabs never copies embedded images.
function persistTabs(changed,closed,libraryKey){
 if(!db)return
 for(const tab of [changed,closed])if(tab?.saveTimer){
  clearTimeout(tab.saveTimer)
  delete tab.saveTimer
 }
 const tx=db.transaction('flows','readwrite'),store=tx.objectStore('flows')
 store.put({active:active.id,tabs:tabs.map(({id,source,baseline})=>({id,source,baseline}))},'workspace')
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
 return tx
}
function save(){return persistTabs(active)}
// Bound the interval even during continuous typing. Structural changes still save immediately.
function saveInput(){
 const tab=active
 if(!tab.saveTimer&&db)tab.saveTimer=setTimeout(()=>persistTabs(tab),240)
}
function flushInput(){
 if(active.saveTimer)save()
}
function log(){
 remember(active,snap())
 buttons()
}
function remember(tab,graph){
 const {undo,redo}=tab
 undo.push(graph);if(undo.length>55)undo.shift();redo.length=0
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
 const compact=root.id==='historyState'||root.closest('.api-model-options')
 const width=Math.min(innerWidth-16,Math.max(r.width,compact?112:156))
 const left=root.id==='historyState'?r.right-width:r.left
 const below=innerHeight-r.bottom,above=r.top,up=below<280&&above>below
 Object.assign(pop.style,{width:width+'px',left:Math.max(8,Math.min(left,innerWidth-width-8))+'px',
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
function dropdown(title,value,items,attrs='',display=value){
 return '<div class="select" '+attrs+'><button type="button" aria-label="'+esc(title)+'" aria-haspopup="listbox" aria-expanded="false"><span>'+esc(display)+'</span>'+icon('down')+'</button>'+
  '<div data-popover popover="manual" aria-hidden="true"><div role="listbox" aria-label="'+esc(title)+'">'+items+'</div></div><input type="hidden" value="'+esc(value)+'"></div>'
}
function field(n,key,title,arr,ph='',label){
 if(arr)return '<div class="row">'+title+dropdown(title,n[key],options(n[key],arr,label),'data-key="'+key+'"',label?.(n[key]))+'</div>'
 return '<label class="row">'+title+'<input class="input" type="text" data-key="'+key+'" placeholder="'+esc(ph)+'" value="'+esc(n[key])+'"></label>'
}
const btn=(a,t,i='')=>'<button class="btn full" data-variant="secondary" data-act="'+a+'">'+(i?icon(i):'')+t+'</button>'
// Each surface owns its display URLs so closing the library cannot invalidate canvas previews.
const previewURLs=new Map()
function syncPreviewURLs(nodes,urls=previewURLs,allowGif=false){
 if(!Uint8Array.fromBase64)return
 const used=new Set()
 for(const {src:single,id,name,images} of nodes)for(const src of [single,...(images||[])]){
  if(!src?.startsWith('data:image/'))continue
  used.add(src)
  if(urls.has(src))continue
  const header=/^data:(image\/(?:png|jpeg|webp|gif));base64,/.exec(src)
  if(!header||header[1]==='image/gif'&&!allowGif)continue
  try{
   const bytes=Uint8Array.fromBase64(src.slice(header[0].length))
   urls.set(src,URL.createObjectURL(new Blob([bytes],{type:header[1]})))
  }catch(err){
   if(!(err instanceof SyntaxError))throw err
   toast((id==null?'素材「'+name+'」':'节点 #'+id)+' 的图片编码无效，请重新载入')
  }
 }
 for(const [src,url] of urls)if(!used.has(src)){
  URL.revokeObjectURL(url)
  urls.delete(src)
 }
}
const previewURL=src=>previewURLs.get(src)??src
const pixelDimensions=(w,h)=>w+' × '+h+' px'
function previewButton(src,label,kind='',below=false){
 return '<div class="imageFrame"><button class="preview-open" data-act="open" title="'+label+'" aria-label="'+label+'"><img class="preview" data-loading alt="" src="'+esc(previewURL(src))+'">'+icon('expand')+'</button>'+
  '<div class="imageInfo'+(below?' beneath-image':'')+'"><span>'+kind+'</span><button data-act="copyMetric" title="复制分辨率" disabled></button><button data-act="copyMetric" title="复制宽高比" disabled></button></div></div>'
}
// A viewing choice belongs to this node and this edit, never to the saved workflow.
const originalPreviews=new WeakMap()
function displayedPreview(n){
 const source=previewSource(g,n)
 if(source.edit?.crop&&originalPreviews.get(n)!==source.edit)return referenceSource(source)
 return n.src||(n.sample?'sample.png':'')
}
function previewFile(n){
 const src=displayedPreview(n)
 return typeof src==='string'?src:imageData(src)
}
function showPreview(im){
 if(!im.isConnected)return
 const n=get(im),edit=previewSource(g,n).edit
 const frame=im.closest('.imageFrame')
 const [size,ratio]=frame.querySelectorAll('[data-act="copyMetric"]')
 function metrics(w,h){
  size.dataset.copyValue=w+'×'+h
  size.textContent=n.k==='view'?pixelDimensions(w,h):size.dataset.copyValue
  ratio.textContent=imageRatio(w,h)
  size.disabled=ratio.disabled=false
  if(n.k==='view'&&n.direct)renderExportSize(n,w,h)
 }
 if(edit?.crop){
  const {w,h}=edit.box
  const thumbnail=cropBitmap(im,edit,1024)
  thumbnail.className='preview'
  thumbnail.draggable=true
  im.after(thumbnail)
  // Keep the comparison control in place even for very different aspect ratios.
  if(n.k==='ref')im.style.aspectRatio=thumbnail.style.aspectRatio=w+' / '+h
  const toggle=document.createElement('button')
  toggle.className='cropToggle'
  toggle.title='仅切换预览，生成仍使用裁剪范围'
  function display(){
   const original=originalPreviews.get(n)===edit
   thumbnail.hidden=original
   im.hidden=!original
   toggle.textContent=original?'看裁剪图':'看原图'
   if(original)metrics(im.naturalWidth,im.naturalHeight)
   else metrics(w,h)
  }
  toggle.onclick=()=>{
   if(im.hidden)originalPreviews.set(n,edit)
   else originalPreviews.delete(n)
   display()
  }
  frame.append(toggle)
  display()
 }else metrics(im.naturalWidth,im.naturalHeight)
 if(socketType(n.k,-2)){
  const value=edit?.crop?imageRatio(edit.box.w,edit.box.h):ratio.textContent
  for(const el of all('[data-ratio-source="'+n.id+'"]'))el.textContent='图片 #'+n.id+' · '+value
 }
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
 const {w,h,items,crop}=n.edit
 const label=crop?'裁剪范围':'已应用'
 const detail=items.length?items.length+' 条标注':crop?'保留原图':''
 return '<div class="editSummary" title="生成时随参考图提交"><span>'+label+'</span><span>'+w+' × '+h+'</span><span>'+detail+'</span></div>'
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
  const preview=image?'<button data-act="psdPreview" data-index="'+i+'"><img data-loading alt="查看图层" src="'+esc(image)+'"></button>':''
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
function albumThumbnails(images,count=images?.length||0){
 if(!count)return ''
 return '<div class="album-thumbnails" role="group" aria-label="批量图片使用顺序">'+Array.from({length:count},(_,i)=>{
  const src=images[i]
  if(!src){
   const label='添加第 '+(i+1)+' 张图'
   return '<div class="album-tile"><button type="button" class="album-thumbnail album-empty" data-act="albumFill" data-index="'+i+'" title="'+label+'" aria-label="'+label+'">'+
    icon('plus')+'<small>添加图片</small><span aria-hidden="true">'+(i+1)+'</span></button></div>'
  }
  const label='查看第 '+(i+1)+' 张原图'
  const remove='移除第 '+(i+1)+' 张图'
  return '<div class="album-tile"><button type="button" class="album-thumbnail" data-act="albumPreview" data-index="'+i+'" title="'+label+'" aria-label="'+label+'">'+
   '<img data-loading alt="" draggable="false" src="'+esc(previewURL(src))+'"><span aria-hidden="true">'+(i+1)+'</span></button>'+
   '<button type="button" class="album-remove" data-act="albumRemove" data-index="'+i+'" title="'+remove+'" aria-label="'+remove+'">'+icon('close')+'</button></div>'
 }).join('')+'</div>'
}
function content(n){
 const placeholder={text:'描述画面内容…',style:'描述风格…',describe:'反推后可修改提示词，也可直接输入。'}
 let f=(...a)=>field(n,...a),area='<textarea class="textarea" aria-label="'+kinds[n.k][0]+'" data-key="text" rows="'+(n.k=='style'?2:4)+'" placeholder="'+(placeholder[n.k]||'写下便签…')+'" '+(descriptionState(n)?'readonly':'')+'>'+esc(n.text)+'</textarea>'
 if(n.k==='album'){
  const slots=albumSlots(n),capacity=albumCapacity(g,n)
  const content=albumThumbnails(slots,capacity||slots.length)
  if(capacity){
   const filled=slots.slice(0,capacity).filter(Boolean).length,parked=slots.slice(capacity).filter(Boolean).length
   return content+btn('album',filled?'重新选择图片':'批量选择图片','upload')+
    '<p>已填 '+filled+' / '+capacity+' 张 · 张数跟随生成器'+(parked?' · '+parked+' 张暂不使用':'')+'</p>'
  }
  return content+nodeDefs[n.k].render(n,f,area)
 }
 const rendered=nodeDefs[n.k].render(n,f,area)
 // The host owns queue-backed actions; signed node definitions stay compatible.
 return n.k==='resolution'?rendered+'<button type="button" class="btn resolution-continue" hidden data-act="resumeResolutionNode">'+icon('play')+'重试并继续</button>'+
  '<div class="resolution-stop" hidden role="group" aria-label="上次任务已中止"><p class="copyable"></p>'+
  '<button type="button" class="btn full" data-act="exportResolutionNode" hidden>'+icon('save')+'<span>导出已保留分块</span></button></div>':rendered
}
function card(n){
 const fields=hasPromptFields(n.k)?promptFields(n,'positive')+promptFields(n,'negative'):''
 let [title,i,c,,out,ins]=kinds[n.k],ports=''
 if(n.k==='series')ins=[]
 if(n.k==='describe'&&n.describeMode==='UI 复刻')title='UI 复刻'
 else if(n.k==='describe'&&n.fromImage){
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
const liveResolutionPreviews=new WeakMap()
let resolutionViewer
function tileStatus(p){
 const count=p.grid[0]*p.grid[1]
 if(p.retry)return '第 '+(p.retry.index+1)+' 块重试 '+p.retry.attempt+'/2 · '+p.received+'/'+count
 return (p.received===count?'拼接中':'分块回图')+' · '+p.received+'/'+count
}
function paintTileGrid(grid,p){
 const [cols,rows]=p.grid
 if(grid.dataset.job!==p.id){
  grid.dataset.job=p.id
  grid.style.setProperty('--tile-cols',cols)
  grid.style.setProperty('--tile-rows',rows)
  grid.style.setProperty('--tile-ratio',p.sourceSize[0]/p.sourceSize[1])
  grid.replaceChildren(...Array.from({length:cols*rows},(_,index)=>{
   const cell=document.createElement('span')
   cell.className='resolution-tile'
   cell.dataset.number=index+1
   return cell
  }))
 }
 for(const slot of p.slots){
  const cell=grid.children[slot],revision=String(p.revisions?.[slot]||1)
  if(!cell||cell.dataset.pending===revision||cell.dataset.revision===revision)continue
  cell.dataset.pending=revision
  const image=document.createElement('img')
  image.alt=''
  image.draggable=false
  image.onload=()=>{
   if(cell.dataset.pending!==revision)return
   cell.replaceChildren(image)
   cell.dataset.revision=revision
   delete cell.dataset.pending
   cell.classList.add('loaded')
  }
  image.onerror=()=>{if(cell.dataset.pending===revision)delete cell.dataset.pending}
  image.src='resolution-preview/'+p.id+'/'+slot+'.jpg?v='+revision
 }
}
function paintResolutionCard(node,progress){
 const button=node.querySelector('.resolution-preview')
 if(!button)return
 button.hidden=!progress
 node.toggleAttribute('data-resolution-preview',!!progress)
 if(progress)paintTileGrid(button.querySelector('.resolution-grid'),progress)
}
function clearResolutionPreview(tab,image,message){
 const p=liveResolutionPreviews.get(tab)?.progress
 liveResolutionPreviews.delete(tab)
 if(p&&resolutionViewer?.id===p.id){
  const viewer=resolutionViewer
  resolutionViewer=null
  viewer.finish(image,message)
 }
}
function paintFeedback(){
 showTokens()
 const resolutionPreview=liveResolutionPreviews.get(active)
 for(const n of g.ns){
  const root=previewRoot(g,n)
  const source=previewSource(g,root)
  const generatorPreview=isGenerator(source)&&root.k==='view'
  const extra=generatorPreview&&previewIds(g,source.id).indexOf(root.id)>=+source.batch
  // Each generated preview owns its status, rather than inheriting the batch status.
  const state=extra&&!resolutionDraftAt(resolutionPreview,n.id)?null:extracting.get(n)||descriptionState(n)||active.feedback.get(root.id)||(generatorPreview?null:active.feedback.get(source.id))
  const el=$('#n'+n.id),box=el.querySelector('.feedback')
  if(n.k==='view')paintResolutionCard(el,resolutionDraftAt(resolutionPreview,n.id)?resolutionPreview.progress:null)
  if(isGenerator(n))el.querySelector('.generate').disabled=!!runningTab||
   (n.k==='resolution'&&resolutionNodeBusy(active,n))
  if(n.k==='resolution'){paintResolutionNodeAction(active,n,el);paintResolutionStopAction(active,n,el)}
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
  const tokens=prefs.tokens&&(isGenerator(n)||n.k==='psd')&&tokenSummary(active.attempts.filter(a=>a.nodeId==n.id))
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
  el.dataset.placeholder='GIF 动图'
  option.textContent=available?'GIF 动图':'GIF 动图（需下载依赖）'
  const tip=el.closest('.body').querySelector('.gif-tip')
  if(tip)tip.textContent=config.accessMode!=='api'&&get(el).gifMethod=='Codex 直出'?'实验功能 · 需服务端支持 GIF 直出':localGifAvailable?'一次生成分帧图，本地合成循环动图。':'本地合成需要图像组件，请到「管理内置库 → Python 环境」配置。'
 }
}
function syncPreviewImages(graph,changed){
 const synced=new Set()
 function syncPreview(n){
  if(n.pinned||synced.has(n))return
  synced.add(n)
  const from=graph.links.find(l=>l[1]===n.id)?.[0]
  const source=graph.ns.find(other=>other.id===from)
  if(source?.k=='view')syncPreview(source)
  if(source?.k==='album'){
   const results=source.images||[]
   if(!results[n.albumIndex])n.albumIndex=0
   const src=albumSelection(source,n)
   Object.assign(n,{src,sample:false,direct:true,results})
  }else if(source&&['ref','recent','view','process'].includes(source.k)){
   const src=source.k=='recent'?recentImages(1)[0]:source.src
   if(changed&&(changed.has(source)||src!==n.src||!!source.sample!==n.sample))changed.add(n)
   Object.assign(n,{src,sample:!!source.sample,direct:true,results:[]})
  }else if(n.direct){Object.assign(n,{direct:false,src:'',sample:false,results:[]})}
 }
 graph.ns.filter(n=>n.k=='view').forEach(syncPreview)
}
function bindNumberSteps(root){
 for(const input of root.querySelectorAll('input[type=number]')){
  if(input.closest('.number-field'))continue
  const wrap=document.createElement('span')
  wrap.className='number-field'
  input.before(wrap)
  wrap.append(input)
  for(const up of [true,false]){
   const step=document.createElement('button')
   step.type='button'
   step.tabIndex=-1
   step.setAttribute('aria-label',up?'增加':'减少')
   step.onpointerdown=e=>e.preventDefault()
   step.onclick=e=>{
    e.preventDefault()
    if(input.disabled||input.readOnly)return
    input.focus({preventScroll:true})
    const previous=input.value
    if(up)input.stepUp()
    else input.stepDown()
    if(previous===input.value)return
    for(const type of ['input','change'])input.dispatchEvent(new Event(type,{bubbles:true}))
   }
   wrap.append(step)
  }
 }
}
function paintDepthRange(input){
 input.style.setProperty('--level',100*(input.value-input.min)/(input.max-input.min)+'%')
}
function bindCards(root){
 bindNumberSteps(root)
 root.querySelectorAll('input[data-depth]').forEach(paintDepthRange)
 refreshCollections(root)
 for(const resume of root.querySelectorAll('.resolution-continue')){
  const generate=resume.parentElement.querySelector('button.generate[data-act=generate]')
  if(!generate)continue
  const row=document.createElement('div')
  row.className='resolution-actions'
  generate.before(row)
  row.append(generate,resume)
 }
 root.querySelectorAll('details').forEach(el=>el.ontoggle=()=>{let n=get(el);if(n)n[el.dataset.open||'advanced']=el.open;lines()})
 root.querySelectorAll('.preview-open img').forEach(im=>{
  im.onload=()=>{
   im.onload=null
   try{showPreview(im)}catch(err){toast(err.message)}
  }
  if(im.complete&&im.naturalWidth)im.onload()
 })
}
function draw(persist=true,result){
 // A completed job updates an existing slot, without rebuilding unrelated controls.
 const changed=result&&new Set([result])
 for(const n of g.ns)if(n.k==='style'&&resolvePreset(n)){persist=true;changed?.add(n)}
 hideNodeTip()
 hideDepth()
 for(const id of selected)if(!N(id))selected.delete(id)
 syncPreviewImages(g,changed)
 main.classList.toggle('local-export',!!localExportView(g))
 $('#emptyCanvas').hidden=!!g.ns.length
 renderRunAction()
 syncPreviewURLs(g.ns)
 if(changed){
  for(const n of changed){
   $('#n'+n.id).outerHTML=card(n)
   bindCards($('#n'+n.id))
  }
 }else{
  $('#cards').innerHTML=g.ns.map(card).join('')
  bindCards($('#cards'))
  if(panel==='nodes'&&$('#search').value)$('#search').oninput()
  syncGifControls()
 }
 refreshStyleWarnings().catch(err=>toast(err.message))
 refreshUiDrafts().catch(err=>toast(err.message))
 if($('.modelChoice')&&$('#status.online'))fetchStyleModels()
 paintFeedback()
 $('#nodeCount').textContent=g.ns.length
 $('#linkCount').textContent=g.links.length
 buttons()
 if(focusedId!=null)focusNode(N(focusedId))
 else transform()
 if(persist)save()
 if(!runningTab)for(const n of changed||g.ns)if(n.k==='view')void recoverRebuildPair(g,n)
}
function get(el){return N(+el.closest('.node')?.id.slice(1))}
const genInputTips=[
 '连接主体、场景或编辑要求。多条文字按接线顺序合并。',
 '接收风格词、配色和材质描述。风格节点分析过的图片不会随文字传入。',
 '把图片内容交给生成器。可连接多张图，用各图片节点的「参考用途」区分作用。',
 '连接加载图片、图片处理或预览与保存，只读取宽高比，不传图片内容。断开后恢复原来的构图设置。',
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
 uiType:'选择手机 App、桌面 App、手机网页或桌面网页后，按该类界面的逻辑画布、字号和间距排版。',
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
 const target=e.target,root=target.closest('.node,[data-node-kind],[data-tip]')
 if(!root||e.pointerType!=='mouse'||e.buttons||drag||target.closest('[data-popover]'))return hideNodeTip()
 const setting=root.dataset.tip
 if(!setting&&(!prefs.tips||target.closest('.depth-level,.colorEditor,.feedback,input:focus,textarea:focus')))return hideNodeTip()
 const follow=tipState?.root===root&&!nodeTip.hidden
 hideNodeTip()
 const [heading,body]=setting?[setting,root.getAttribute('aria-description')]:nodeTipContent(root,target)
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
function pos(e,a=main.getBoundingClientRect()){return [(e.clientX-a.left-x)/z,(e.clientY-a.top-y)/z]}
function wire([a,b],[c,d],color,l='',viaY){
 const h=Math.max(55,Math.abs(c-a)*.48)
 const path=viaY==null?`M${a} ${b} C${a+h} ${b} ${c-h} ${d} ${c} ${d}`:
  `M${a} ${b} C${a+60} ${b} ${a+36} ${viaY} ${a+82} ${viaY} H${c-52} C${c-20} ${viaY} ${c-40} ${d} ${c} ${d}`
 return '<path d="'+path+'" stroke="'+color+'" stroke-width="2" fill="none" opacity=".78" style="pointer-events:stroke;cursor:pointer" data-line="'+l+'"/>'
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
 const nodes=new Map(g.ns.map(n=>[n.id,n])),previews=new Map()
 for(const [a,b] of g.links){
  const dest=nodes.get(b)
  if(dest.k!=='view'||!isGenerator(nodes.get(a)))continue
  if(!previews.has(a))previews.set(a,[])
  previews.get(a).push(dest)
 }
 // A port may feed several wires. Its position is stable only within this draw.
 const area=main.getBoundingClientRect(),points=new Map()
 function point(id,p){
  const selector='#n'+id+' [data-p="'+p+'"]'
  if(!points.has(selector)){
   const r=$(selector).getBoundingClientRect()
   points.set(selector,pos({clientX:r.x+r.width/2,clientY:r.y+r.height/2},area))
  }
  return points.get(selector)
 }
 let s=g.links.map(([a,b,p],i)=>{
  const source=nodes.get(a),dest=nodes.get(b),out=outputPort(dest.k,p)
  const moving=g.links[i]===drag?.link
  // Route around earlier columns so the wire never looks like a preview output.
  const across=!moving&&dest.k==='view'&&previews.get(a)?.some(other=>{
   return other.x>source.x&&other.x+nodeWidth(other)<dest.x&&Math.abs(other.y-dest.y)<60
  })
  return wire(point(a,out),moving?drag.end:point(b,p),outputColor(source.k,out),i,across?dest.y-16:null)
 }).join('')
 if(drag?.type=='wire'&&!drag.link){let a=point(drag.id,drag.p),b=drag.end;s+=wire(...(drag.p<0?[a,b]:[b,a]),'var(--foreground)')}
 $('#lines').innerHTML=s
 highlightLinks()
}
function highlightLinks(){
 const paths=$('#lines').children
 g.links.forEach(([,b],i)=>{
  const active=$('#n'+b).dataset.phase=='busy'
  paths[i].classList.toggle('flowing',active)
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
 main.style.backgroundSize=spacing+'px '+spacing+'px'
 main.style.backgroundPosition=x+'px '+y+'px'
 const percent=$('#percent'),label=Math.round(z*100)+'%'
 if(percent.textContent!==label)percent.textContent=label
}
function panelInset(){
 if(!panel||!panelOverlay.matches||narrow.matches)return 0
 return Math.max(0,side.getBoundingClientRect().right-main.getBoundingClientRect().left)
}
function canvasCenter(){
 return (main.clientWidth+panelInset())/2
}
function framePosition(a,b,w,h,maxZoom){
 const mapHeight=$('#map').getBoundingClientRect().height
 const left=panelInset(),W=main.clientWidth-left,H=main.clientHeight-$('footer').offsetHeight-(mapHeight?mapHeight+20:0)
 const scale=Math.max(.1,Math.min(maxZoom,(W-(narrow.matches?36:78))/w,(H-132)/h))
 return [left+(W-w*scale)/2-a*scale,(H-h*scale)/2-b*scale,scale]
}
function frame(position){
 ;[x,y,z]=position
 transform()
}
let mapFrame
function clearFocus(){
 cancelAnimationFrame(mapFrame)
 focusedId=null
 focusSize.disconnect()
}
function fit(){layout(false)}
function frameNode(n){
 frame(framePosition(...nodeBox(n),1.12))
}
function focusNode(n){
 if(!n)return fit()
 clearFocus()
 focusedId=n.id
 selectNodes([n.id])
 frameNode(n)
 focusSize.observe($('#n'+n.id))
}
function locateNode(n){
 if(panel)show('',false)
 focusNode(n)
}
function needsInput(n){
 if(n.k==='ref')return !n.src
 if(n.k==='album')return !n.images?.length
 if(n.k==='extract')return !n.src&&!n.text&&!hasImageInput(g,n)
 if(n.k==='text')return !n.text.trim()
 if(n.k==='series')return promptValues(n,promptCount(g,n)).some(p=>!p.trim())
 return n.k==='style'&&n.presetPending
}
const minEditScale=.65
function revealError(n){
 const failure=active.feedback.get(n.id)
 if(N(n.id)!==n||failure?.phase!=='error')return
 if(n.collapsed)toast(failure.detail.slice(0,150))
 const card=$('#n'+n.id).getBoundingClientRect()
 const area=main.getBoundingClientRect()
 const top=$('.workflow-bar').getBoundingClientRect().bottom
 const bottom=Math.min($('#zoom').getBoundingClientRect().top,$('#map').getBoundingClientRect().top||area.bottom)
 if(z<minEditScale||card.left<area.left+panelInset()||card.right>area.right||card.top<top||card.bottom>bottom)focusNode(n)
}
function layout(autoFocus=true){
 const [left,top,width,height]=bounds()
 const headroom=g.ns.some(n=>+n.batch>2)?24:0
 const position=framePosition(left,top-headroom,width,height+headroom,1.06)
 if(autoFocus&&g.ns.length&&(narrow.matches||position[2]<minEditScale)){
  const input=N([...selected][0])||g.ns.find(needsInput)||g.ns.find(n=>n.k==='text'||n.k==='series')
  return focusNode(input||g.ns.find(isGenerator)||g.ns[0])
 }
 clearFocus()
 frame(position)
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
const macCanvas=desktopPlatform==='darwin'
let canvasPinch
function wheelZoomFactor(e,sensitivity,speed=1){
 const delta=-e.deltaY*speed*(e.deltaMode ? .06 : e.ctrlKey ? .01 : sensitivity)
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
 zoom(z*wheelZoomFactor(e,.0015,e.ctrlKey&&!window.pixFlowMouseWheel?1:prefs.zoomSpeed/100),e.clientX-r.left,e.clientY-r.top)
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
 if(focusedId!=null)frameNode(N(focusedId))
 else layout()
}
function valid(graph){
 let ids=new Set()
 for(let n of graph.ns){
 if(typeof n.k!='string'||!Object.hasOwn(kinds,n.k)||!Number.isSafeInteger(n.id)||ids.has(n.id)||!Number.isFinite(n.x)||!Number.isFinite(n.y))throw Error('节点数据无效')
 nodeDefs[n.k].validate?.(n)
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
 if(n.albumPositions!==undefined&&
    (n.k!=='album'||!Array.isArray(n.albumPositions)||n.albumPositions.length!==n.images?.length||
     n.albumPositions.some((slot,i)=>!Number.isInteger(slot)||slot<0||slot>=maxPrompts||i>0&&slot<=n.albumPositions[i-1])))
  throw Error('批量图片位置无效')
 if(n.albumIndex!=null&&(n.k!=='view'||!Number.isInteger(n.albumIndex)||n.albumIndex<0||n.albumIndex>=maxPrompts))throw Error('批量图片预览位置无效')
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
 for(const n of graph.ns)if(n.k==='resolution'&&previewIds(graph,n.id).length>1)throw Error('重构分辨率只直接连接一个预览；可从预览继续连接下游')
}
function previewInUse(id,graph=g){
 return graph.ns.find(n=>n.id===id)?.pinned||graph.links.some(([from])=>from===id)
}
function syncLists(source,{previousCount,removedIndex,count=source.prompts?.length,target,graph=g,feedback=active.feedback}={}){
 if(source.k!=='series')return
 if(!count||count>maxPrompts)return
 for(const [id,b] of graph.links){
  if(id!==source.id||target!=null&&target!==b)continue
  const gen=graph.ns.find(n=>n.id===b)
  if(!isGenerator(gen)||+gen.batch===count)continue
  if(graph.links.some(([a,to])=>to===b&&graph.ns.find(n=>n.id===a)?.k==='album'))continue
  if(+gen.batch>count){
   if(+gen.batch!==previousCount)continue
   const ids=previewIds(graph,b)
   const removed=removedIndex!=null&&ids.length===previousCount?[ids[removedIndex]]:ids.slice(count)
   if(removed.some(id=>previewInUse(id,graph)))continue
   if(removed.length){
    dropNodes(graph,new Set(removed),feedback)
    continue
   }
  }
  gen.batch=String(count)
  syncPreviews(graph,gen,feedback)
 }
}
function linksWith(base,a,b,p,previous,kind=N(b)?.k){
 // Keep output slot order when moving a preview connection.
 const multiple=multiInput(kind,p)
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
 applyConnection(g,N(a),N(b),p,links,active.feedback)
}
function applyConnection(graph,source,dest,p,links,feedback){
 const a=source.id,b=dest.id
 if(dest.k==='view'&&!dest.pinned&&!graph.links.some(([from,to])=>from===a&&to===b)){
  delete dest.albumIndex
  if(isGenerator(source))Object.assign(dest,{src:'',sample:false,results:[],generationCache:null})
 }
 if(dest.k==='series'&&p>=dest.prompts.length)dest.prompts=promptValues(dest,p+1)
 const count=source.k==='series'?promptCount(graph,source):undefined
 replaceLinks(graph,links)
 syncLists(source,{count,target:b,graph,feedback})
}
function connect(a,b,p,previous,out){
 if(out!=null&&out!==outputPort(N(b).k,p))throw Error('请连接同类型端口')
 linkNodes(a,b,p,false,previous)
 draw()
}
function add(k,at,copy,from,{exact=false}={}){
 if(k==='view'&&from&&!from.reverse&&N(from.id)?.k==='resolution'&&previewIds(g,from.id).length){
  toast('重构分辨率已有预览，请从现有预览连接下游')
  return
 }
 clearFocus()
 log();let id=nextNodeId(g),[a,b]=at||[(main.clientWidth/2-x)/z-130,(main.clientHeight/2-y)/z-80]
 if(from){
  for(const other of g.ns){
   if(other.x<a+kinds[k][3]+24&&other.x+nodeWidth(other)+24>a)
    b=Math.max(b,other.y+$('#n'+other.id).offsetHeight+36)
  }
 }else if(!exact){
  while(g.ns.some(n=>Math.abs(n.x-a)<25&&Math.abs(n.y-b)<25)){a+=35;b+=35}
 }
 const n=insertNode(g,k,a,b,id,copy)
 if(k==='describe'&&from&&!from.reverse&&N(from.id)?.k==='ref'){
  n.fromImage=true
  n.describeRole=N(from.id).role
 }
 if(from?.reverse)linkNodes(id,from.id,from.port,true)
 else if(from)linkNodes(from.id,id,from.port,true)
 if(isGenerator(n))syncPreviews(g,n)
 selected=new Set([id])
 draw()
 if(panel&&panelOverlay.matches)show('',!exact)
 if(narrow.matches&&!exact)focusNode(n)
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
 const {ns,links,groups=[]}=clone(source)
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
 const spaceX=innerWidth-menu.offsetWidth,spaceY=innerHeight-menu.offsetHeight
 menu.style.left=Math.max(0,Math.min(spaceX-6,e?.clientX??spaceX/2))+'px'
 menu.style.top=Math.max(0,Math.min(spaceY-6,e?.clientY??spaceY/2))+'px'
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
  const top=button.getBoundingClientRect().top-sub.clientTop-sub.firstElementChild.offsetTop
  sub.style.top=Math.max(4,Math.min(top,innerHeight-sub.offsetHeight-6))+'px'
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
 showMenu(e||anchor,[...groups,sub])
 if(!e)groups[0].focus()
}
function ask(title,action,value,alternative){
 const d=document.createElement('dialog')
 d.className='ask'
 d.setAttribute('aria-labelledby','question')
 d.innerHTML='<form method="dialog"><h3 id="question">'+esc(title)+'</h3>'+
  (value===undefined?'':'<input class="input" aria-labelledby="question" required autofocus value="'+esc(value)+'">')+
  '<div><button class="btn" type="button" data-variant="outline">取消</button>'+
  (alternative?'<button class="btn" value="alternative" data-variant="secondary">'+esc(alternative)+'</button>':'')+
  '<button class="btn" value="ok"'+(['删除','卸载'].includes(action)?' data-variant="destructive"':'')+'>'+action+'</button></div></form>'
 document.body.append(d)
 return new Promise(resolve=>{
  const input=d.querySelector('input')
  function finish(e){
   e.preventDefault()
   if(d.classList.contains('closing'))return
   const result=e.type==='submit'?e.submitter?.value||'ok':''
   d.classList.add('closing')
   d.querySelector('form').inert=true
   const fade=d.getAnimations().find(a=>a.transitionProperty==='opacity')
   const close=()=>d.close(result)
   if(fade)fade.finished.then(close,close)
   else close()
  }
  d.querySelector('button').onclick=d.onsubmit=d.oncancel=finish
  d.onclose=()=>{d.remove();resolve(d.returnValue==='alternative'?false:d.returnValue=='ok'?(input?.value??true):null)}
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
 if(prefs.snap){
  dx+=vertical?.delta??0
  dy+=horizontal?.delta??0
 }
 if(!prefs.guides)return {dx,dy,guides:''}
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
 const src=previewSource(g,input)
 if(src.edit?.crop)return referenceSource(src)
 if(input.src&&!input.sample)return input.src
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
 if(!cache[kind])cache[kind]=imageData(src).then(src=>api('depth-preview',{src,kind}))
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
function updateDepthPreview({input,img,caption,frames,label}){
 img.src=frames[input.value-1]
 caption.textContent=label+'　'+input.value+' / '+input.max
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
  const caption=document.createElement('span')
  const label=depthLabels[input.dataset.depth]
  Object.assign(state,{frames,img,caption,label})
  box.replaceChildren(img,caption)
  updateDepthPreview(state)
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
window.addEventListener('pointerup',e=>{
 if(depthHover&&document.elementFromPoint(e.clientX,e.clientY)!==depthHover.input)hideDepth()
})
window.addEventListener('pointercancel',hideDepth)
window.addEventListener('blur',hideDepth)
main.addEventListener('focusout',e=>{if(depthHover?.input===e.target)hideDepth()})
main.addEventListener('focusout',flushInput)
window.addEventListener('blur',flushInput)
window.addEventListener('pagehide',flushInput)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushInput()})
main.addEventListener('focusin',e=>{
 if(e.target.matches('textarea[data-prompt]'))e.target.addEventListener('input',log,{once:true})
 else if(e.target.matches('textarea[data-key],input[data-key]'))log()
})
function setNodeField(n,key,value,feedback){
 if(key==='describeUiType'&&n.describeUiType!==value)feedback?.delete(n.id)
 if(key==='text'&&n.k==='describe'&&n.uiDraft&&n.text!==value)n.uiDraft={...n.uiDraft,edited:true}
 n[key]=value
 if(key==='uiType')delete n.uiPlatform
 if(key==='ratio')n.manualRatio=true
 if(key==='src')delete n.edit
 if(key==='images')delete n.albumPositions
 if(key==='text'){
  if(n.k==='style')n.presetPending=false
  if(!value.trim()){
   if(n.k==='extract')manualStyle(n,feedback)
   else delete n.preparationIds
  }
 }
}
main.oninput=e=>{
 const t=e.target,k=t.dataset.key
 if(t.dataset.depth){
  paintDepthRange(t)
  const n=get(t)
  if(!t.dataset.changing){log();t.dataset.changing='1'}
  n.depthLevels={...n.depthLevels,[t.dataset.depth]:+t.value}
  t.nextElementSibling.value=t.value
  if(depthHover?.input!==t){
   const rect=t.getBoundingClientRect()
   showDepth(t,rect.left+rect.width/2,rect.bottom)
  }else if(depthHover.frames)updateDepthPreview(depthHover)
  return
 }
 if(t.dataset.prompt!=null){
  const n=get(t),index=+t.dataset.prompt
  n.prompts=promptValues(n,Math.max(index+1,n.prompts.length))
  n.prompts[index]=t.value
  return saveInput()
 }
 if(!k)return
 const n=get(t)
 const uiText=k==='text'&&n.k==='describe'&&n.describeMode==='UI 复刻'
 const uiTextStatus=()=>uiDraftMode(n)+':'+!!n.text?.trim()
 const previous=uiText?uiTextStatus():null
 setNodeField(n,k,t.value,active.feedback)
 if(uiText&&previous!==uiTextStatus())refreshUiDrafts().catch(err=>toast(err.message))
 if(n.k==='view'&&n.direct&&(k==='width'||k==='height'))renderExportSize(n)
 if(k==='text'&&n.k==='extract'&&!t.value.trim())refreshStyleWarnings().catch(err=>toast(err.message))
 if(k==='text'||k==='role')refreshCollections(t.closest('.node'))
 const len=t.parentNode.querySelector('.len')
 if(len)len.textContent=t.value.length+' 字'
 if(k=='batch'){
  syncPreviews(g,n,active.feedback)
  draw()
  return
 }
 if(t.matches('textarea,input[type=text]'))saveInput()
 else save()
}
main.onchange=e=>{
 if(e.target.hasAttribute('data-focus-protection')){
  const n=get(e.target);log();n.focusProtection=e.target.checked;paintFeedback();return save()
 }
 if(e.target.hasAttribute('data-resolution-guide')){
  const n=get(e.target)
  log()
  n.resolutionGuide=e.target.checked
  paintFeedback()
  return save()
 }
 if(e.target.hasAttribute('data-preserve-detail')){
  const n=get(e.target)
  log()
  n.preserveDetail=e.target.checked
  return save()
 }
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
 if(e.target.hasAttribute('data-ui-exact')){
  log()
  get(e.target).uiExact=e.target.checked
  return draw()
 }
 if(['uiType','describeMode','describeField','describeUiType','resolutionTiles'].includes(key)){
  const n=get(e.target)
  log()
  setNodeField(n,key,e.target.value,active.feedback)
  if(n.k==='resolution')active.feedback.delete(n.id)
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
 if((key==='outputType'||key==='gifMethod')&&!localGifAvailable){
  const n=get(e.target)
  if(n.outputType==='GIF 动图'&&(config.accessMode==='api'||n.gifMethod==='本地合成'))requireImageEnvironment().catch(err=>toast(err.message))
 }
 if(key=='gifMethod')return syncGifControls()
 if(!['format','ratio','uiRatio','outputType','uiCopy','uiPlatform','role'].includes(key))return
 const n=get(e.target)
 draw()
 if(key=='outputType'&&$('#n'+n.id+' .generate').getBoundingClientRect().bottom>main.getBoundingClientRect().bottom)focusNode(n)
}
function choose(accept,cb){let f=$('#file');f.value='';f.accept=accept;f.onchange=()=>f.files[0]&&cb(f.files[0]);f.click()}
const read=f=>new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)})
async function upload(files,n,at,replaceBatch=false,slot){
 const tab=active,album=n?.k==='album',style=n?.k==='extract'
 if(!acceptsImage(n))n=null
 const denied=imageImportError(n,files.length,replaceBatch,slot)
 if(denied)return toast(denied)
 let images
 try{
  if(files.length===1&&files[0].edit?.crop)files=[await imageData(files[0])]
  images=await Promise.all(files.map(file=>fileImage(file,!album&&!style)))
 }catch(err){return toast(err.message||'图片读取失败')}
 if(active!==tab)return toast('已切换标签，请在原画布重新添加图片')
 if(n&&N(n.id)!==n)return toast('目标节点已变化，请重新添加图片')
 const changed=imageImportError(n,images.length,replaceBatch,slot)
 if(changed)return toast(changed)
 if(album){
  const slots=albumSlots(n),capacity=albumCapacity(g,n)||maxPrompts
  if(replaceBatch)for(let i=0;i<capacity;i++)slots[i]=undefined
  log()
  for(const image of images){
   const index=slot??Array.from({length:capacity},(_,i)=>i).find(i=>!slots[i])
   slots[index]=image
  }
  setAlbumSlots(n,slots)
  draw()
 }else{
  if(n){
   log()
   n.src=images[0]
   delete n.edit
   draw()
   const view=localExportView(g)
   if(view&&$('#n'+view.id).getBoundingClientRect().bottom>$('#zoom').getBoundingClientRect().top)fit()
  }
  for(const src of images.slice(n?1:0))add('ref',at,{src})
 }
 await saveCanvasImports(files,images)
}
function localExportView(graph){
 if(graph.ns.length!==2||graph.links.length!==1)return
 const [from,to]=graph.links[0]
 if(graph.ns.some(n=>n.id===from&&n.k==='ref'))return graph.ns.find(n=>n.id===to&&n.k==='view')
}
function acceptsImage(n){
 return n?.k==='ref'||n?.k==='extract'||n?.k==='album'
}
function imageImportError(n,count,replaceBatch=false,slot){
 if(n?.k==='album'){
  const linked=albumCapacity(g,n),capacity=linked||maxPrompts
  if(slot!=null&&(slot<0||slot>=capacity||count!==1))return '这个图片位置不可用'
  if(slot==null&&count+(replaceBatch?0:albumSlots(n).slice(0,capacity).filter(Boolean).length)>capacity)
   return linked?'图片位置由生成器的 '+linked+' 张决定，请先调整生成张数':'批量图片最多 '+maxPrompts+' 张'
 }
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
// Only accept node drags started by this window's library.
let draggedNode
function bindNodeDrag(entry,kind){
 entry.draggable=true
 entry.ondragstart=e=>{
  draggedNode=kind
  e.dataTransfer.effectAllowed='copy'
  e.dataTransfer.setData('application/x-pixflow-node',kind)
 }
 entry.ondragend=()=>{draggedNode=null}
}
main.ondragover=e=>{
 if(!draggedNode||e.target.closest('#zoom,#map'))return
 e.preventDefault()
 e.dataTransfer.dropEffect='copy'
}
main.ondrop=e=>{
 if(!draggedNode)return
 const kind=draggedNode
 draggedNode=null
 e.preventDefault()
 e.stopPropagation()
 if(!e.target.closest('#zoom,#map')&&Object.hasOwn(kinds,kind))add(kind,pos(e),null,null,{exact:true})
}
// WebKit can expose a dragged preview as a URL without a file.
let draggedImage
document.ondragstart=e=>{
 const img=e.target.closest('.preview-open .preview,.recipeSource img,.psd-row img,.job-item .thumb img')
 const source=img&&get(img)
 if(img?.tagName==='CANVAS'){
  draggedImage={src:displayedPreview(source),source}
  e.dataTransfer.setData('application/x-pixflow-image',String(source.id))
  return
 }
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
function outputSize(n,width,height){
 for(const value of [n.width,n.height]){
  if(value!=null&&value!==''&&(!Number.isInteger(+value)||+value<1||+value>12000))throw Error('宽高请填写 1–12000 的整数，留空自动计算')
 }
 const w=Math.round(+n.width||width*(+n.height||height)/height),h=Math.round(+n.height||height*w/width)
 if(!(w>0&&h>0&&w*h<=32000000&&Math.max(w,h)<=12000))throw Error('请检查导出尺寸，最多 3200 万像素')
 return [w,h]
}
function renderExportSize(n,width,height){
 const hint=$('#n'+n.id+' .export-size')
 if(!hint)return
 if(width)Object.assign(hint.dataset,{width,height})
 if(!hint.dataset.width)return
 try{hint.textContent='本机导出 · '+outputSize(n,+hint.dataset.width,+hint.dataset.height).join(' × ')+' px'}
 catch(err){hint.textContent=err.message}
}
async function output(n,url){
 const now=new Date()
 const date=String(now.getFullYear())+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0')
 const base=url.match(/^[0-9]{8}\+?[0-9]{13}(?=\.)/)?.[0]?.replace('+','')||date+now.getTime()
 const name=n.prefix?n.prefix+'-'+base:base
 if(n.format=='原图'||isGif(url))return download(url,name+'.'+(url.startsWith('data:')?url.split(';')[0].split('/')[1]:url.split('.').pop()))
 let im=new Image();im.src=url;await im.decode()
 const c=document.createElement('canvas'),[w,h]=outputSize(n,im.width,im.height)
 c.width=w;c.height=h;let ctx=c.getContext('2d'),s=Math.min(w/im.width,h/im.height)
 if(n.format=='JPEG'){ctx.fillStyle='white';ctx.fillRect(0,0,w,h)}
 ctx.drawImage(im,(w-im.width*s)/2,(h-im.height*s)/2,im.width*s,im.height*s)
 let ext=n.format.toLowerCase(),data=c.toDataURL('image/'+ext,Math.max(.01,Math.min(1,n.compression/100)))
 if(!data.startsWith('data:image/'+ext+';'))throw Error('当前环境无法导出 '+n.format+'，请选择其他格式')
 download(data,name+'.'+ext)
}
function browseStyles(n,saved,favoriteError){
 const d=$('dialog')
 d.innerHTML='<section class="gallery"><h3>风格预设<em></em><button aria-label="更新预设" title="更新预设">'+icon('refresh')+'</button><button class="btn" data-size="sm" data-variant="secondary" value="自定义">'+icon('pencil')+'自定义</button><button aria-label="关闭风格库">'+icon('close')+'</button></h3>'+
  '<input class="input" type="search" aria-label="搜索风格">'+
  '<div class="collections"></div><div class="style-grid"></div>'+
  '<div class="credits">点击即应用风格词，预览图不会用于生图。</div></section>'
 const search=d.querySelector('input'),grid=d.querySelector('.style-grid'),tabs=d.querySelector('.collections')
 const thumbs=galleryThumbnails(grid)
 d.addEventListener('close',thumbs.clear,{once:true})
 const reload=d.querySelector('[aria-label="更新预设"]')
 if(!presets.length){
  reload.append('下载完整库')
  reload.setAttribute('aria-label','下载完整风格库')
 }
 reload.onclick=async()=>{
  reload.disabled=true
  const previous=presets
  if(presets.length)await checkLibraries(true)
  else await showLibraries()
  if(!d.open||!reload.isConnected)return
  reload.disabled=false
  if(presets===previous)return
  reload.innerHTML=icon('refresh')
  reload.setAttribute('aria-label','更新预设')
  search.value=''
  collection('全部')
  toast('已更新预设库 '+catalogVersion)
 }
 let items,cards,empty,recent=[],recentError=''
 try{recent=readRecentStyles()}catch(err){recentError='无法读取最近使用的风格，'+err.message}
 function collection(kind){
  const kinds=['全部','最近使用','收藏',...styleCategories]
  items=galleryItems(kind,saved,recent)
  empty=kind==='收藏'?favoriteError||'在风格节点点击「收藏风格」，即可在这里找到。':
   kind==='最近使用'?recentError||'应用过的风格会显示在这里。':!presets.length?'下载风格预设后即可浏览。':'暂无预设'
  tabs.innerHTML=kinds.map(k=>'<button aria-pressed="'+(kind==k)+'">'+esc(k)+'</button>').join('')+'<span></span>'
  search.placeholder=items.some(p=>p.author)?'搜索名称、提示词或作者':'搜索名称或提示词'
  render()
 }
 function render(){
  const query=search.value.trim().toLowerCase()
  cards=items.filter(p=>!query||[p.name,p.label,p.tags,p.kind,p.group,p.text,p.author,p.caseSource].join(' ').toLowerCase().includes(query))
  tabs.querySelector('span').textContent=(catalogError&&presets.length?'离线缓存 ':'')+cards.length+' 条'
  thumbs.clear()
  grid.innerHTML=cards.map((p,i)=>{
   const media=p.image?styleThumbnail(p,true):'<span class="style-text">'+esc(p.text)+'</span>'
   const selected=p.name?p.name===n.style:n.style==='自定义'&&n.text===p.text
   const label=esc(p.label||p.name)
   const source=p.url?'<a class="style-source" target="_blank" rel="noopener noreferrer" href="'+esc(p.url)+
    '" aria-label="来源：'+label+'" title="来源：'+esc(p.author||p.name)+(p.slot?' · 第 '+p.slot+' 格':'')+'">↗</a>':''
   return '<div class="style-tile"><button value="'+i+'" aria-pressed="'+selected+'" title="应用：'+label+'">'+media+
    '<span class="style-name">'+label+'</span></button>'+source+'</div>'
  }).join('')||'<p>'+esc(items.length?'没有匹配的预设，试试其他关键词或分类。':empty)+'</p>'
  grid.scrollTop=0
  thumbs.observe()
 }
 tabs.onclick=e=>{
  if(!e.target.matches('button'))return
  const focus=document.activeElement===e.target
  collection(e.target.textContent)
  if(focus)tabs.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
 }
 search.oninput=render
 d.querySelector('[aria-label="关闭风格库"]').onclick=()=>d.close()
 d.querySelector('button[value="自定义"]').onclick=grid.onclick=e=>{
  const choice=e.target.closest('button')
  if(!choice?.value)return
  const p=cards[choice.value]
  log()
  setStyle(n,p?.name||'自定义')
  if(p&&!p.name)n.text=p.text
  d.close();draw()
  if(p)try{
   rememberStyle(p,recent)
   toast('已应用：'+(p.label||p.name),2200)
  }catch(err){toast('已应用，但无法更新最近使用记录')}
  $('#n'+n.id+' [data-act="styles"]').focus({preventScroll:true})
 }
 collection('全部')
 d.showModal()
 search.focus()
}
function zoomImage(view,factor,x,y,min=.1,max=16){
 const scale=Math.max(min,Math.min(max,view.scale*factor))
 const ratio=scale/view.scale
 return {scale,x:x+(view.x-x)*ratio,y:y+(view.y-y)*ratio}
}
function openImageList(current,items,source){
 // Snapshot the displayed order so a queue refresh can't move the current image.
 const list=Array.from(items)
 openImg(list.map(source),list.indexOf(current))
}
function resolutionSeamMarkup(result,w,h){
 const bands=result?.seamBands
 if(result?.outputSize?.[0]!==w||result.outputSize[1]!==h||
    !Array.isArray(bands)||!bands.length||bands.length>64)return ''
 const paths=result.seamPaths
 let area='',axis=''
 for(const [i,band] of bands.entries()){
  if(!Array.isArray(band)||band.length!==5||!band.every(Number.isSafeInteger))return ''
  const [direction,x,y,X,Y]=band
  if(![0,1].includes(direction)||x<0||y<0||X>w||Y>h||X<=x||Y<=y)return ''
  const cx=(x+X)/2,cy=(y+Y)/2,path=Array.isArray(paths)&&paths[i]
  area+='M'+x+' '+y+'H'+X+'V'+Y+'H'+x+'Z'
  if(Array.isArray(path)&&path.length>=2&&path.length<=64&&path.every(p=>Array.isArray(p)&&p.length===2&&
     p.every(Number.isSafeInteger)&&p[0]>=x&&p[0]<=X&&p[1]>=y&&p[1]<=Y)){
   axis+='M'+path.map(p=>p.join(' ')).join('L')
  }else axis+=direction?'M'+x+' '+cy+'H'+X:'M'+cx+' '+y+'V'+Y
 }
 return '<svg class="viewer-seams" viewBox="0 0 '+w+' '+h+'" aria-hidden="true" hidden>'+
  '<path class="viewer-seam-area" d="'+area+'"/><path class="viewer-seam-axis" d="'+axis+'"/></svg>'
}
function openImg(images,index=0,labels,options={}){
 if(!Array.isArray(images))images=[images]
 const d=$('dialog'),origin=document.activeElement
 if(d.open)return
 const {compare,progress}=options
 const nativeTitle='100% · 1 个图像像素 = 1 个界面像素'
 d.className='viewer'
 d.setAttribute('aria-label',compare?'两图对比':progress?'临时分块预览':'放大预览')
 d.innerHTML='<div class="stage"><div class="viewer-media" hidden></div><div class="viewer-message" role="status" hidden></div>'+
  '<div class="viewer-size" aria-label="图片尺寸" hidden></div><div class="viewer-tools" role="group" aria-label="预览控制">'+
  '<button data-view="fit" title="适应窗口（0）" aria-label="适应窗口">'+icon('fit')+'</button>'+
  '<button data-view="out" title="缩小（−）" aria-label="缩小">'+icon('minus')+'</button>'+
  '<span class="viewer-percent" aria-label="当前缩放比例">—</span>'+
  '<button data-view="in" title="放大（+）" aria-label="放大">'+icon('plus')+'</button>'+
  '<button data-view="actual" title="'+nativeTitle+'（1）" aria-label="100% 实际大小">100%</button>'+
  '<button data-view="seams" title="显示相邻裁片实际融合的区域，不会写入图片" aria-pressed="false" hidden>查看接缝</button>'+
  '<button data-view="save" title="下载原图" aria-label="下载原图">'+icon('download')+'</button>'+
  '<button data-view="close" title="关闭 Esc" aria-label="关闭图片">'+icon('close')+'</button></div></div>'
 const stage=d.firstChild,q=s=>stage.querySelector(s),media=q('.viewer-media'),message=q('.viewer-message')
 const fit=q('[data-view=fit]'),out=q('[data-view=out]'),into=q('[data-view=in]'),actual=q('[data-view=actual]')
 const seams=q('[data-view=seams]'),save=q('[data-view=save]'),close=q('[data-view=close]')
 const percent=q('.viewer-percent'),sizeInfo=q('.viewer-size')
 const ratioHint=compare?nativeTitle+'（以左图为准，右图等比对齐）':nativeTitle
 actual.title=ratioHint+'（1）'
 save.hidden=!!compare
 let view={scale:1,x:0,y:0},size,pan,pinch,fitMode=true,live=!!progress,otherScale,rightSize,ticket=0
 let counter,controls
 const fitScale=()=>Math.min(1,stage.clientWidth*.84/size[0],Math.max(1,Math.min(stage.clientHeight*.80,stage.clientHeight-116))/size[1])
 const floor=()=>Math.min(.05,fitScale()/4)
 const ceiling=16
 const ratioLabel=scale=>{
  const scaled=scale*100
  return (scaled<1?scaled.toFixed(1):Math.round(scaled))+'%'
 }
 function paint(next){
  view=next
  fit.disabled=out.disabled=into.disabled=!size
  actual.disabled=!size||live
  save.disabled=!size||live
  if(!size){percent.textContent='—';sizeInfo.hidden=true;return}
  media.style.width=size[0]+'px'
  media.style.height=size[1]+'px'
  const snap=view.scale===1?Math.round:v=>v
  const left=snap((stage.clientWidth-size[0]*view.scale)/2+view.x)
  const top=snap((stage.clientHeight-size[1]*view.scale)/2+view.y)
  media.style.transform='translate('+left+'px,'+top+'px) scale('+view.scale+')'
  media.style.setProperty('--viewer-inverse',1/view.scale)
  media.style.setProperty('--viewer-scale',view.scale)
  out.disabled=view.scale<=floor()
  into.disabled=view.scale>=ceiling
  const a=ratioLabel(live?view.scale/fitScale():view.scale)
  const b=otherScale&&Math.abs(otherScale-1)>.0001?' · 右 '+ratioLabel(view.scale*otherScale):''
  const label=(b?'左 ':'')+a+b
  if(percent.textContent!==label)percent.textContent=label
  percent.title=live?'临时分块相对适应视图的缩放比例':ratioHint
 }
 function reset(){
  fitMode=true
  paint({scale:size?fitScale():1,x:0,y:0})
 }
 function setSize(next,keep=false){
  const old=size
  size=next
  media.hidden=false
  sizeInfo.hidden=live
  if(!live)sizeInfo.textContent=rightSize?'左 '+pixelDimensions(...size)+'　·　右 '+pixelDimensions(...rightSize):pixelDimensions(...size)
  if(keep&&old&&!fitMode){
   paint({...view,scale:view.scale*old[0]/size[0]})
  }else reset()
 }
 function status(text){
  if(message.textContent!==text)message.textContent=text
  message.hidden=!text
 }
 function scaleAt(factor,x=0,y=0){
  if(!size)return
  fitMode=false
  paint(zoomImage(view,factor,x,y,floor(),ceiling))
 }
 function point(e){
  const bounds=stage.getBoundingClientRect()
  return [e.clientX-bounds.left-bounds.width/2,e.clientY-bounds.top-bounds.height/2]
 }
 fit.onclick=reset
 actual.onclick=()=>{
  if(actual.disabled)return
  fitMode=false
  paint({scale:1,x:0,y:0})
 }
 out.onclick=()=>scaleAt(.8)
 into.onclick=()=>scaleAt(1.25)
 seams.onclick=()=>{
  const overlay=media.querySelector('.viewer-seams')
  if(!overlay)return
  const shown=overlay.hasAttribute('hidden')
  overlay.toggleAttribute('hidden',!shown)
  seams.setAttribute('aria-pressed',shown)
 }
 function resetSeams(){
  seams.hidden=true
  seams.setAttribute('aria-pressed','false')
 }
 save.onclick=()=>output({format:'原图'},images[index]).catch(err=>toast(err.message))
 close.onclick=()=>d.close()
 stage.onclick=e=>{if(e.target===stage)d.close()}
 stage.onwheel=e=>{
  if(e.target.closest('.viewer-tools'))return
  e.preventDefault()
  if(!pinch)scaleAt(wheelZoomFactor(e,.002),...point(e))
 }
 stage.addEventListener('gesturestart',e=>{e.preventDefault();pinch=view.scale})
 stage.addEventListener('gesturechange',e=>{if(pinch){e.preventDefault();scaleAt(pinch*e.scale/view.scale,...point(e))}})
 stage.addEventListener('gestureend',e=>{e.preventDefault();pinch=null})
 media.ondblclick=e=>{if(e.target.type!=='range')reset()}
 media.onpointerdown=e=>{
  if(e.button!==0||e.target.type==='range'||pan||!size)return
  e.preventDefault()
  media.setPointerCapture(e.pointerId)
  pan={id:e.pointerId,x:e.clientX-view.x,y:e.clientY-view.y}
  media.classList.add('is-panning')
 }
 media.onpointermove=e=>{
  if(!pan||e.pointerId!==pan.id||pinch)return
  fitMode=false
  paint({...view,x:e.clientX-pan.x,y:e.clientY-pan.y})
 }
 media.onpointerup=media.onpointercancel=media.onlostpointercapture=e=>{
  if(e.pointerId!==pan?.id)return
  pan=null
  media.classList.remove('is-panning')
 }
 function fail(text){
  resetSeams()
  ticket++
  live=false
  size=null
  media.hidden=true
  media.replaceChildren()
  if(!compare)save.hidden=true
  stage.dataset.failed=''
  status(text)
  paint(view)
 }
 async function display(step,keep=false){
  index=(index+step+images.length)%images.length
  const stamp=++ticket
  resetSeams()
  if(counter)counter.textContent=labels?labels[index]:(index+1)+' / '+images.length
  if(!keep){
   media.hidden=true;size=null;paint(view)
   status('正在加载原图…')
  }
  try{
   // The unscaled image file (or full-size data blob), never the card thumbnail.
   const img=await loadBitmap(previewURL(images[index]))
   if(!d.open||stamp!==ticket)return
   img.alt=labels?.[index]||'图片原图'
   img.draggable=false
   img.className='viewer-image'
   media.replaceChildren(img)
   live=false
   save.hidden=false
   const resolution=jobs.find(job=>job.image===images[index])?.resolution
   const w=img.naturalWidth,h=img.naturalHeight
   const overlay=resolutionSeamMarkup(resolution,w,h)
   if(overlay){media.insertAdjacentHTML('beforeend',overlay);seams.hidden=false}
   status(resolution?.tiles?'已合成完毕':'')
   setSize([w,h],keep)
  }catch(err){if(d.open&&stamp===ticket)fail(err.message)}
 }
 if(!compare&&!progress&&images.length>1){
  counter=document.createElement('span')
  counter.className='viewer-counter'
  counter.setAttribute('role','status')
  stage.append(counter)
  for(const [step,name,arrow] of [[-1,'上一张','left'],[1,'下一张','right']]){
   const button=document.createElement('button')
   button.className='viewer-nav '+arrow
   button.title=name+(step<0?' ←':' →')
   button.setAttribute('aria-label',name)
   button.innerHTML=icon(arrow)
   button.onclick=()=>display(step,!!labels)
   stage.append(button)
  }
 }
 d.onkeydown=e=>{
  if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
  const hotkey={'0':fit,'1':actual,'+':into,'=':into,'-':out}[e.key]
  if(hotkey){e.preventDefault();hotkey.click();return}
  if(!counter||e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
  e.preventDefault()
  display(e.key==='ArrowLeft'?-1:1,!!labels)
 }
 const resize=()=>{if(size){if(fitMode)reset();else paint(view)}}
 const observer=new ResizeObserver(resize)
 d.onclose=()=>{
  observer.disconnect()
  window.removeEventListener('resize',resize)
  ticket++
  if(resolutionViewer===controls)resolutionViewer=null
  d.className='';d.removeAttribute('aria-label');d.replaceChildren();d.onkeydown=d.onclose=null
  if(origin?.isConnected)origin.focus({preventScroll:true})
 }
 d.showModal()
 observer.observe(stage)
 window.addEventListener('resize',resize)
 paint(view)
 if(progress){
  save.hidden=true
  const grid=document.createElement('div')
  grid.className='resolution-grid'
  media.append(grid)
  controls={
   id:progress.id,
   update(value){paintTileGrid(grid,value);status('临时预览 · '+tileStatus(value))},
   finish(image,text){
    if(!image){fail(text);return}
    images=[image]
    status('正在载入拼合结果…')
    void display(0,true)
   }
  }
  resolutionViewer=controls
  setSize(progress.sourceSize)
  controls.update(progress)
 }else if(compare){
  status('正在加载原图…')
  // Use the full left and right files. Center the right one without stretching
  // so the same framing remains easy to compare even when dimensions differ.
  Promise.all(compare.map(a=>loadBitmap(previewURL(a.src)))).then(bitmaps=>{
   if(!d.open||ticket)return
   const [left,right]=bitmaps
   rightSize=[right.naturalWidth,right.naturalHeight]
   otherScale=Math.min(left.naturalWidth/rightSize[0],left.naturalHeight/rightSize[1])
   media.append(compareFrame(compare,bitmaps))
   status('')
   setSize([left.naturalWidth,left.naturalHeight])
  }).catch(err=>{if(d.open&&!ticket)fail(err.message)})
 }else void display(0)
}
function compareFrame(assets,images){
 const frame=document.createElement('div')
 frame.className='viewer-compare'
 frame.innerHTML='<div class="viewer-compare-right"></div><div class="viewer-compare-left"></div>'+
  assets.map((a,i)=>'<span class="viewer-compare-label" title="'+esc(a.name)+'">'+(i?'右':'左')+' · '+esc(a.name)+'</span>').join('')+
  '<input type="range" min="0" max="100" step="0.1" value="50" aria-label="移动两图分割线">'+
  '<span class="viewer-compare-line" aria-hidden="true"></span><span class="viewer-compare-handle" aria-hidden="true">↔</span>'
 for(const [i,image] of images.entries()){
  image.alt=assets[i].name
  image.draggable=false
  frame.children[i?0:1].append(image)
 }
 const slider=frame.querySelector('input')
 slider.oninput=()=>frame.style.setProperty('--split',slider.value+'%')
 function track(e){
  const {left,width}=frame.getBoundingClientRect()
  slider.value=String(Math.max(0,Math.min(100,Math.round(1000*(e.clientX-left)/width)/10)))
  slider.oninput()
 }
 slider.onpointerdown=e=>{
  if(e.button!==0)return
  e.preventDefault()
  slider.focus({preventScroll:true})
  slider.setPointerCapture(e.pointerId)
  track(e)
 }
 slider.onpointermove=e=>{if(slider.hasPointerCapture(e.pointerId))track(e)}
 return frame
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
function removeAlbumImage(n,index){
 const slots=albumSlots(n)
 if(n.k!=='album'||!Number.isInteger(index)||!slots[index])return
 if(runningTab===active)return toast('请先结束当前生成，再移除图片')
 const linked=albumCapacity(g,n)
 const removed=slots.slice(0,index).filter(Boolean).length
 log()
 if(linked)delete slots[index]
 else slots.splice(index,1)
 setAlbumSlots(n,slots)
 for(const [from,to] of g.links){
  const view=N(to)
  if(from===n.id&&view?.k==='view'&&!view.pinned&&view.albumIndex>removed)view.albumIndex--
 }
 draw()
 const key=linked?' [data-act="albumFill"][data-index="'+index+'"]':' [data-act="album"]'
 $('#n'+n.id+key)?.focus({preventScroll:true})
}
let openTimer
main.onclick=async e=>{
 if(e.target.hasAttribute('data-color-index'))return openColorEditor(e.target)
 let t=e.target.closest('[data-act]');if(!t)return;let n=get(t),a=t.dataset.act,url=n.src||'sample.png'
 if(a==='copyMetric'){
  const value=t.dataset.copyValue??t.textContent.replace(/^≈/,'')
  if(!navigator.clipboard)return toast('当前环境无法使用剪贴板')
  return navigator.clipboard.writeText(value).then(()=>toast('已复制 '+value),err=>toast('复制失败：'+err.message))
 }
 if(a==='openResolution'){
  const draft=liveResolutionPreviews.get(active)
  if(resolutionDraftAt(draft,n.id))openImg([],0,null,{progress:draft.progress})
  return
 }
 if(a==='compareClean'){
  const pair=n.generationCache
  if(!pair?.before||pair.image!==n.src)return toast('当前结果没有可核对的原图')
  return openImg([],0,null,{compare:[{name:'修复前',src:pair.before},{name:'修复后',src:pair.image}]})
 }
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
 if(['analyzePsd','generatePsd','psdLayer','exportPsd','styleUpload','refreshStyles','process','processInput','studio','transfer','collect','extract','describe','polish','translate','album'].includes(a))return nodeAction(n,a,t).catch(err=>toast(err.message))
 if(a=='collapse'){
  log();clearFocus()
  if(!selected.has(n.id))selected=new Set([n.id])
  n.collapsed=!n.collapsed
  draw()
  $('#n'+n.id+' [data-act=collapse]').focus({preventScroll:true})
  return
 }
 if(a==='retryStyles')return showLibraries()
 if(a==='styles'){
  let saved=[],error=''
  try{saved=(await assetStore(collectionPrefix+'风格:')).sort((a,b)=>b.time-a.time)}
  catch(err){error='无法读取收藏风格，'+err.message}
  if(g.ns.includes(n)&&!$('dialog[open]'))browseStyles(n,saved,error)
  return
 }
 if(a==='albumRemove')return removeAlbumImage(n,Number(t.dataset.index))
 if(a==='albumFill')return choose('image/*',file=>upload([file],n,null,false,Number(t.dataset.index)))
 if(a==='albumPreview'){
  const index=Number(t.dataset.index)
  if(n.k!=='album')return
  const slots=albumSlots(n),visible=slots.slice(0,albumCapacity(g,n)||slots.length)
  if(visible[index])openImg(visible.filter(Boolean),visible.slice(0,index).filter(Boolean).length)
  return
 }
 if(a==='exportResolutionNode'){
  if(t.hidden||t.disabled||n.k!=='resolution'||!t.dataset.jobId)return
  return exportResolutionPartial(t.dataset.jobId,t).catch(err=>toast(err.message))
 }
 if(a==='resumeResolutionNode'){
  if(t.hidden||t.disabled||n.k!=='resolution'||!t.dataset.jobId)return
  return resumeResolution(t.dataset.jobId,t,{tab:active,node:n}).catch(err=>toast(err.message))
 }
 if(a=='generate'){
  if(n.k==='resolution'&&resolutionNodeBusy(active,n))return toast('这个重构节点已有任务在运行或排队')
  return run({target:n.id})
 }
 if(a=='decrease'||a=='increase'){
  const select=t.parentNode.querySelector('.select')
  select.value=String(+select.value+(a=='increase'?1:-1))
 }
 if(a=='more')actions(e,n)
 if(a=='upload')choose('image/*',f=>upload([f],n))
 if(a=='open'){
  if(isGif(url))return openImg(url)
  if(e.detail===2){clearTimeout(openTimer);editor(url,n).catch(err=>toast(err.message))}
  else openTimer=setTimeout(async()=>{
   if(!t.isConnected)return
   try{
    const image=await previewFile(n)
    if(t.isConnected)openImg(image)
   }catch(err){toast(err.message)}
  },260)
 }
 if(a=='download')await downloadPreview(n)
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
  if(n.k==='style'&&typeof n.style==='string'&&n.text===undefined){
   n.text=''
   n.presetPending=n.style!=='自定义'
  }
  if(n.k==='extract'){
   if(n.preparationIds?.length)n.styleSourceKey??='unknown'
   if(Array.isArray(n.scope)&&n.scope.includes('文案'))n.scope=n.scope.filter(k=>k!=='文案')
  }
  if(n.k==='describe'){
   if(n.describeRole==='普通')n.describeRole=defaultRole
   n.describeMode??=describeModes[0]
   n.describeUiType=normalizeDescribeUiType(n.describeUiType)
   if(n.uiDraft?.uiType!==undefined)n.uiDraft.uiType=normalizeDescribeUiType(n.uiDraft.uiType)
   n.fromImage??=n.describeRole!=null
  }
  if(n.k==='gen'){
   const {type,platform}=uiDesignSelection(n)
   if(type!==n.uiType)n.uiType=type
   if(platform!==n.uiPlatform)n.uiPlatform=platform
  }
  if(n.k==='depthImage')n.k='restoreImage'
  if(n.k==='resolution'){
   // A previously local node must never start spending quota on an old graph.
   n.resolutionTiles??='请选择'
   n.resolutionGuide??=true
   n.focusProtection??=true
   delete n.resolutionNative
   delete n.resolutionMode
   delete n.resolutionTarget
  }
  if(isRebuild(n)){
   rebuildIds.add(n.id)
   n.depthLevels??=defaultDepth()
   n.preserveDetail??=false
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
 // Old graphs allowed every image output to supply a ratio. Never guess a replacement preview.
 if(graph.links?.some(([,,p])=>p===ratioPort)){
  const types=new Map(graph.ns.map(n=>[n.id,n.k]))
  const links=graph.links.filter(([from,to,p])=>{
   if(p!==ratioPort||types.get(to)!=='gen')return true
   const k=types.get(from)
   return kinds[k]?.[4]!=='i'||socketType(k,-2)==='r'
  })
  if(links.length!==graph.links.length){
   graph.links=links
   toast('已断开旧版比例连线。如需沿用生成结果的比例，请从「预览与保存」重新连接。')
  }
 }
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
function showTabCount(tab){
 const badge=tabBar.children[tabs.indexOf(tab)]?.querySelector('.tab-count')
 if(!badge)return
 badge.hidden=!tab.unread
 badge.textContent=tab.unread||''
 badge.setAttribute('aria-label','已完成 '+(tab.unread||0)+' 个任务')
}
function readActiveTab(){
 if(!active.unread||document.hidden||!document.hasFocus())return
 active.unread=0
 showTabCount(active)
}
window.addEventListener('focus',readActiveTab)
document.addEventListener('visibilitychange',readActiveTab)

function taskFinished(owner,job){
 if(job.state==='cancel')return
 if(job.historyError)toast(job.historyError+' · 可在队列中重试保存',8000)
 const success=job.state==='done'&&!!job.image
 if(success&&(owner!==active||document.hidden||!document.hasFocus())){
  owner.unread=(owner.unread||0)+1
  showTabCount(owner)
 }
 if(!window.mygo?.call)return
 window.mygo.call('TaskAlerts.Finished',success,prefs.notify,prefs.sound,!!job.historyError)
  .catch(err=>toast('系统通知失败，'+err.message))
}

function renderTabs(){
 let dragged=null
 tabBar.replaceChildren()
 for(const tab of tabs){
  const item=document.createElement('div')
  item.className='flow-tab'
  const button=document.createElement('button')
  button.innerHTML=icon('nodes')+'<span></span><b hidden class="tab-count"></b>'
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
  item.onmousedown=e=>{
   if(e.button!==1||e.target.closest('input'))return
   e.preventDefault()
   window.addEventListener('mouseup',up=>{
    if(up.button===1&&item.contains(up.target))closeTab(tab)
   },{once:true})
  }
  item.append(button,close)
  tabBar.append(item)
  showTabCount(tab)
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
function workflowFingerprint(graph){
 const ns=graph.ns.map(n=>{
  const {advanced,positiveOpen,...data}=n
  if(data.k==='view'&&!data.pinned){
   delete data.albumIndex
   // Linked previews are derived; looking at a different result does not edit a workflow.
   if(data.direct)for(const key of ['src','sample','direct','results'])delete data[key]
   else if(!data.src||data.results?.includes(data.src))delete data.src
  }
  if(data.k==='view'){if(!data.sample)delete data.sample;if(!data.direct)delete data.direct;if(!data.results?.length)delete data.results}
  return data
 })
 return JSON.stringify({name:graph.name,ns,links:graph.links,groups:graph.groups||[]},(_,v)=>
  v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
}
function captureFlowBaseline(tab,fingerprint=workflowFingerprint(tab.graph)){
 const task=sha256(fingerprint).catch(()=>null).then(baseline=>{
  if(tab.baselineTask===task&&tabs.includes(tab)){
   tab.baseline=baseline
   delete tab.baselineTask
   persistTabs()
  }
  return baseline
 })
 tab.baselineTask=task
 return task
}
function blankWorkflow(tab){
 const {name,ns,links,groups}=tab.graph
 return !tab.source&&!ns.length&&!links.length&&!groups?.length&&/^新工作流(?: \d+)?$/.test(name)
}
async function flowCloseState(tab){
 const pending=tab.baselineTask
 const baseline=pending?await pending:tab.baseline
 const content=workflowFingerprint(tab.graph)
 const clean=baseline?await sha256(content).catch(()=>null)===baseline:blankWorkflow(tab)&&!tab.undo.length
 return {content,clean:clean&&!tab.failed&&workflowFingerprint(tab.graph)===content}
}
function fitNewExample(tab){
 const graph=tab.graph
 let layoutBaseline
 const place=()=>{
  arrangeExample(graph,n=>nodeBox(n).slice(2))
  for(const n of graph.ns){
   const el=$('#n'+n.id)
   el.style.left=n.x+'px';el.style.top=n.y+'px'
  }
  if(narrow.matches)layout()
  else frame(framePosition(...bounds([...graph.ns.map(nodeBox),...(graph.groups||[]).map(groupBox)]),1.06))
  layoutBaseline=workflowFingerprint(graph)
  captureFlowBaseline(tab,layoutBaseline)
 }
 place()
 if(!all('#cards img').length)return
 const cards=graph.ns.map(n=>$('#n'+n.id))
 const sizes=()=>cards.map(el=>el.offsetWidth+'×'+el.offsetHeight).join()
 let previous=sizes(),positions,camera
 const remember=()=>{
  positions=graph.ns.map(n=>[n,n.x,n.y])
  camera=[x,y,z]
 }
 remember()
 // Loaded assets can change card heights even when the image was already cached.
 // Only settle the initial layout; never move the canvas after a user edit or pan.
 const observer=new ResizeObserver(()=>{
  if(active!==tab||g!==graph||drag||tab.closing||tab.undo.length||runningTab===tab||
     graph.ns.length!==positions.length||x!==camera[0]||y!==camera[1]||z!==camera[2]||
     positions.some(([n,left,top],i)=>graph.ns[i]!==n||n.x!==left||n.y!==top)||
     workflowFingerprint(graph)!==layoutBaseline){
   observer.disconnect();return
  }
  const next=sizes()
  if(next===previous)return
  previous=next
  place()
  remember()
  save()
 })
 for(const el of cards)observer.observe(el)
 setTimeout(()=>observer.disconnect(),2500)
}
function activate(tab,rebuild=true,example=false){
 closeSelect()
 clearFocus()
 if(active!==tab)active.view={x,y,z,selected,width:main.clientWidth,height:main.clientHeight}
 active=tab
 readActiveTab()
 g=tab.graph
 selected=tab.view?.selected||new Set()
 if(panel&&(panel!='flows'||panelOverlay.matches))show('',false)
 if(rebuild)renderTabs()
 else markActiveTab()
 draw(false)
 if(example){fitNewExample(tab);return}
 if(tab.view&&tab.view.width===main.clientWidth&&tab.view.height===main.clientHeight){
  x=tab.view.x;y=tab.view.y;z=tab.view.z
  transform()
 }else layout()
}
function switchTab(tab){
 if(tab===active)return
 flushInput()
 activate(tab,false)
 return persistTabs()
}
function openTab(graph,source=null,example=false,clean=false){
 valid(graph)
 flushInput()
 const base=String(graph.name||'新工作流').trim()||'新工作流'
 let i=2
 graph.name=base
 while(tabs.some(t=>t.graph.name===graph.name))graph.name=base+' '+i++
 const tab=workflowTab(graph,undefined,source)
 tabs.push(tab)
 activate(tab,true,example)
 if(!example&&(clean||source||blankWorkflow(tab)))captureFlowBaseline(tab)
 return save()
}
function busyWorkflow(tab){
 return tab===runningTab||assisting||tab.graph.ns.some(n=>
  psdBusy.has(n)||extracting.has(n)||descriptionRuns.has(tab.id+':'+n.id))
}
function readyToClose(tab){
 if(!tabs.includes(tab)||document.body.inert||$('dialog[open]')||drag)return false
 if($('.studio:not([inert])')){toast('请先返回工作流画布');return false}
 if(busyWorkflow(tab)){toast('请等这个标签的任务结束后再关闭');return false}
 return true
}
async function requestFlowClose(){
 const tab=active
 if(tab.closing||!readyToClose(tab))return false
 if(blankWorkflow(tab)){
  const {clean,content}=await flowCloseState(tab)
  if(active!==tab||tab.closing||!readyToClose(tab)||content!==workflowFingerprint(tab.graph))return false
  if(clean&&tabs.length===1){
   if(tabs.some(t=>t.failed||t.closing||busyWorkflow(t))||jobs.some(j=>['waiting','running'].includes(j.state))){
    toast('还有任务运行中或草稿未能保存，暂不关闭窗口')
    return false
   }
   try{for(const t of tabs)if(t.saveTimer)await committed(persistTabs(t))}
   catch(err){toast(err.message);return false}
   return active===tab&&tabs.length===1&&readyToClose(tab)&&content===workflowFingerprint(tab.graph)
  }
 }
 void closeTab(tab)
 return false
}
async function closeTab(tab){
 if(tab.closing||!readyToClose(tab))return
 if(!db)return toast('本地保存不可用，请先导出工作流 JSON')
 const renaming=document.activeElement
 if(renaming?.matches('.tab-name'))renaming.blur()
 tab.closing=true
 try{
  if(tab.saveTimer)await committed(persistTabs(tab)).catch(()=>{})
  const {content,clean}=await flowCloseState(tab)
  if(!readyToClose(tab))return
  if(!clean){
   const answer=await ask('保存「'+tab.graph.name+'」的更改？','保存',undefined,'不保存')
   if(answer==null||!readyToClose(tab))return
   if(answer){
    if(!await saveNamedFlow(tab,true))return
    if(!(await flowCloseState(tab)).clean)return toast('保存后仍有新的更改，已保留这个标签')
   }else if(content!==workflowFingerprint(tab.graph))return toast('确认期间工作流又有变更，请重新关闭')
  }else if(content!==workflowFingerprint(tab.graph))return toast('工作流刚有变更，请重新关闭')
  if(!readyToClose(tab))return
  const index=tabs.indexOf(tab),wasActive=tab===active
  tabs.splice(index,1)
  const welcome=tabs.length?null:workflowTab(blankFlow())
  if(welcome)tabs.push(welcome)
  if(wasActive)activate(tabs[Math.min(index,tabs.length-1)])
  else renderTabs()
  const next=active
  try{await committed(persistTabs(welcome,tab))}
  catch(err){
   tabs.splice(Math.min(index,tabs.length),0,tab)
   if(wasActive&&active===next)activate(tab)
   else renderTabs()
   throw err
  }
  if(welcome)captureFlowBaseline(welcome)
 }catch(err){toast(err.message||'关闭失败，已保留工作流')}
 finally{delete tab.closing}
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
async function portableFlow(data){
 const embedded=new Map(),missing=[]
 for(const n of data.ns){
  delete n.psd
  delete n.generationCache
  delete n.preparationIds
  if(n.k=='view'&&!n.pinned){delete n.src;delete n.results;delete n.direct}
  if(!n.src||n.src.startsWith('data:'))continue
  if(!embedded.has(n.src)){
   try{embedded.set(n.src,await imageData(n.src))}
   catch(err){embedded.set(n.src,null)}
  }
  if(!embedded.get(n.src))missing.push('#'+n.id)
  else n.src=embedded.get(n.src)
 }
 if(missing.length)throw Error('无法读取节点 '+missing.join('、')+' 的原图，请重新载入后再导出')
 return data
}
async function exportFlow(){
 try{
  const data=await portableFlow(snap())
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  download(url,data.name+'.json')
  setTimeout(()=>URL.revokeObjectURL(url),5000)
 }catch(err){toast('导出失败 · '+err.message,7000)}
}
function importFlow(){choose('.json',openFlowFile)}
async function openFlowFile(file){
 try{
  const graph=restore(JSON.parse(await file.text()))
  graph.ns=graph.ns.map(n=>{
   const fresh=node(n.k,n.x,n.y,n.id)
   for(const key of [...Object.keys(fresh),'src','images','albumIndex','manualRatio','title','sample','model','effort','useGlobalModel','edit','requiredEdit','pinned','collapsed','size','uiType','uiPlatform','uiDensity','uiCopy','uiText','uiSmart','uiExact','uiPixels','uiRatio','styleSourceKey','uiDraft']){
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
async function saveNamedFlow(tab,closing=false){
 if(!db)throw Error('本地存储不可用，请导出 JSON')
 const updateOwn=closing&&tab.source==='user:'+tab.graph.name
 const name=updateOwn?tab.graph.name:(await ask('工作流名称','保存',tab.graph.name))?.trim()
 if(!name)return false
 if(nameTaken(tab,name))throw Error('已有同名标签，请使用其他名称')
 const key='user:'+name
 if(!updateOwn){
  const exists=await new Promise((resolve,reject)=>{
   const req=db.transaction('flows').objectStore('flows').getKey(key)
   req.onsuccess=()=>resolve(!!req.result)
   req.onerror=()=>reject(Error('无法检查工作流名称'))
  })
  if(exists&&!await ask('「'+name+'」已存在，覆盖已保存的版本？','覆盖'))return false
 }
 if(!tabs.includes(tab)||(!closing&&active!==tab)||(closing&&!readyToClose(tab)))return false
 const originalName=tab.graph.name,originalSource=tab.source
 tab.graph.name=name
 tab.source=key
 renderTabs()
 const content=workflowFingerprint(tab.graph)
 try{await committed(persistTabs(tab,null,key))}
 catch(err){
  if(tab.graph.name===name)tab.graph.name=originalName
  if(tab.source===key)tab.source=originalSource
  renderTabs()
  throw err
 }
 await captureFlowBaseline(tab,content)
 return true
}
function storeFlow(){return saveNamedFlow(active).catch(err=>toast(err.message))}
const jsonActions=[['导入 JSON',importFlow,'upload'],['导出 JSON',exportFlow,'download']]
function workflowMenu(e,tab,button){
 const onTab=action=>()=>{switchTab(tab);action()}
 popup(e,[
  ['重命名',()=>editTabName(tab,button),'text'],
  ['另存为工作流',onTab(storeFlow),'save'],
  jsonActions[0],['导出 JSON',onTab(exportFlow),'download'],
  ['新建空白画布',newFlow,'plus'],['关闭标签',()=>closeTab(tab),'close']
 ])
}
function blankFlow(){return {name:'新工作流',ns:[],links:[]}}
function newFlow(){openTab(blankFlow())}
$('#startText').onclick=()=>{
 show('')
 insertNodes(template({name:'文生图',text:''}),0,0)
 selectNodes([])
 layout()
 $('#cards textarea')?.focus({preventScroll:true})
}
$('#startImage').onclick=()=>choose('image/png,image/jpeg,image/webp',async file=>{
 const tab=active
 try{
  const src=await fileImage(file,true)
  if(active!==tab)return toast('已切换标签，请在原画布重新添加图片')
  show('')
  await editor(src)
 }catch(err){toast(err.message||'无法编辑图片')}
})
$('#startTemplate').onclick=()=>show('flows')
$('#startImport').onclick=importFlow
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
 const center=canvasCenter()
 setRail(compact)
 const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:220*Math.abs(to-from)
 body.style.removeProperty('--rail-progress')
 // Keep the same graph point at the center, including when a transition reverses.
 const shift=canvasCenter()-center
 const tab=active
 let start,previous=0
 function step(now){
  start??=now
  const t=duration?Math.min(1,(now-start)/duration):1
  const ease=t*t*(3-2*t)
  if(t===1||active!==tab||narrow.matches){
   const current=canvasCenter()
   body.style.removeProperty('--rail-progress')
   x+=canvasCenter()-current
   return moveViewport()
  }
  body.style.setProperty('--rail-progress',from+(to-from)*ease)
  x+=shift*(ease-previous)
  previous=ease
  applyViewport()
  railFrame=requestAnimationFrame(step)
 }
 body.style.setProperty('--rail-progress',from)
 if(duration)railFrame=requestAnimationFrame(step)
 else step(0)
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
  if((path==='assist'||path==='describe')&&config.accessMode==='api'){
   const saved=await api('image-api/settings')
   const profile=saved.profiles[saved.baseUrl]
   if(!profile?.configured||!profile.textModel)throw Error('请在「模型 → API 接入」保存 Key 并选择调度模型')
   body={...body,provider:'api',apiRevision:profile.revision}
  }
  const r=await fetch('/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),data=await r.json()
  if(!r.ok)throw serviceError(data,r.status)
  return data
 }finally{if(path==='assist')assisting--}
}
async function deleteHistory(id){
 await api('delete',{id})
 for(const tab of tabs)if(tab.retry?.jobId===id)tab.retry=null
 localStorage.removeItem('quota:'+id)
}
let accountInfo,appVersion,cliVersion='',imageModels=[],apiConfig
function connection(label,online,description,info){
 const status=$('#status')
 const wasOnline=status.classList.contains('online')
 status.classList.toggle('online',online)
 status.title=description
 status.setAttribute('aria-label',(online?'已连接，':'')+label+'，打开模型面板')
 $('#account').textContent=label
 accountInfo=info
 paintApiAccess()
 renderAccount()
 if(!online){
  styleModels=[]
  renderStyleModels()
 }else if(!wasOnline){
  styleModels=undefined
  if(panel!=='models'&&$('.modelChoice'))fetchStyleModels()
 }
 if(panel==='models'&&online!==wasOnline&&$('.model-settings')){
  if(online)loadModels()
  else $('.model-settings').replaceChildren()
 }
}
// One progress track for quotas, library transfers and the Python installer.
// An unknown total is distinct from a known transfer at zero.
function progressMarkup(label,value=null){
 const percent=value==null?null:Math.max(0,Math.min(100,Number(value)||0))
 return '<span class="flow-progress" role="progressbar" aria-label="'+esc(label)+'"'+
  (percent==null?' hidden':' aria-valuenow="'+percent+'" style="--fill:'+percent+'%"')+'></span>'
}
function setProgress(bar,value){
 if(value==null){
  bar.removeAttribute('aria-valuenow')
  bar.style.removeProperty('--fill')
 }else{
  const percent=Math.max(0,Math.min(100,Number(value)||0))
  bar.setAttribute('aria-valuenow',Math.floor(percent))
  bar.style.setProperty('--fill',percent+'%')
 }
}
function quotaMarkup(w){
 const label=windowLabel(w.minutes)
 const reset=w.resetsAt?new Date(w.resetsAt*1000).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):''
 return '<div class="quota"><div>'+label+'额度<strong>剩余 '+w.remaining+'%</strong></div>'+
  progressMarkup(label+'剩余额度',w.remaining)+
  (reset?'<span>'+reset+' 重置</span>':'')+'</div>'
}
function renderAccount(){
 const box=$('#accountDetails')
 if(!box)return
 $('#refresh-account').title=['刷新账号和模型',cliVersion].filter(Boolean).join('\n')
 if(!accountInfo){
  box.textContent=$('#account').textContent
  const detail=$('#status').title
  if(detail&&(detail!==cliVersion||!$("#status.online"))){
   box.append(document.createElement('br'))
   const [intro,command,after,...extra]=detail.split('\n')
   if(command&&after&&!extra.length&&/^(npm install |codex login$)/.test(command)){
    const code=document.createElement('code')
    code.textContent=command
    box.append(intro,code,after)
   }else box.append(detail)
  }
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
  appVersion=desktopVersion(r)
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
  if(r.reason==='missing')connection('需要安装',false,'请在终端安装 Codex CLI\nnpm install -g @openai/codex@latest\n安装后点击右上角刷新。')
  else if(r.reason==='cli')connection('CLI 不可用',false,'请检查 Codex CLI 是否能运行并刷新。'+r.detail)
  else if(!r.ok)connection('需要登录',false,'请在终端运行\ncodex login\n选择 ChatGPT 登录后刷新。')
  else{
   if(!$('#status.online'))connection('ChatGPT 已登录',true,r.version)
   if(loadAccount)await refreshAccount()
  }
  return r.ok
 }catch(err){connection('服务未连接',false,'请重新启动 PixFlow 后刷新。'+err.message);return null}
}
async function refresh(watch){
 const previous=jobs
 if(watch){
  const {items,total}=await api('jobs/'+encodeURIComponent(watch))
  const updates=new Map(items.map(j=>[j.id,j]))
  const merged=[]
  // Keep submission order when a newer queued job was cancelled before the watched job finished.
  for(const job of jobs){
   const update=updates.get(job.id)
   if(update)updates.delete(job.id)
   else if(inProgress(job)||job.id===watch||job.requestId===watch)return refresh()
   merged.push(update||job)
  }
  if(merged.length+updates.size!==total)return refresh()
  jobs=updates.size?[...updates.values(),...merged]:merged
 }else jobs=await api('jobs')
 if(panel==='settings'&&previous.filter(j=>j.image).length!==jobs.filter(j=>j.image).length)refreshStorageUsage()
 await refreshStyleWarnings()
 $('#count').textContent=jobs.filter(inProgress).length+pendingCount()
 showTokens()
 if(['queue','history'].includes(panel))list()
 if(jobs.some(j=>j.resolutionCanvas)||previous.some(j=>j.resolutionCanvas))followResolutionCanvases()
 if((jobs.some(j=>j.resolution)||previous.some(j=>j.resolution))&&active.graph.ns.some(n=>n.k==='resolution'))paintFeedback()
}
function showTokens(){
 const runAttempts=active.attempts
 const el=$('#tokens')
 if(!el)return
 const last=jobs.find(j=>j.state=='done'||j.state=='error')
 const records=runAttempts.length?runAttempts:!runningTab&&last?[last]:[]
 const info=prefs.tokens&&records.some(j=>j.usage)&&tokenSummary(records)
 el.hidden=!info
 if(!info)return
 const text=(runAttempts.length?'本次合计 ':'最近任务 ')+info.label+'\n'+info.detail
 if(el.textContent!==text)el.textContent=text
 el.title=records.some(j=>j.provider==='api')?'用量由 API 服务返回，以服务账单为准。':'Codex 会话用量，包含缓存输入。图像工具内部用量未单独返回。'
}
function isGif(src){return typeof src==='string'&&(src.startsWith('data:image/gif;')||src.endsWith('.gif'))}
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
  if(n.k==='describe'&&!n.text.trim())throw Object.assign(Error(n.describeMode==='UI 复刻'?
   '请先在「UI 复刻」节点点「反推提示词」或手动填写内容':'请先反推提示词或填写画面内容'),{nodeId:n.id})
 if(n.k==='extract'&&n.styleSourceKey)terms.styles.set(n.id,n.styleSourceKey)
 if(n.k==='extract'&&!n.text.trim())throw Object.assign(Error('请先点击提取风格或填写风格词'),{nodeId:n.id})
 const read=nodeDefs[n.k].read
 if(read)return read(n,(p,sep)=>portText(n,p,iteration,terms,sep))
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
 const rebuild=isRebuild(n),resolution=n.k==='resolution'
 const refs=inputs(n,rebuild||resolution?0:2).concat(promptReferences(graph,n,iteration))
 const {ui,ratioFrom,ratio:selectedRatio,recreate,originalDesign,draft,draftMode}=generatorSpec(graph,n,refs.length>0)
 if(recreate&&uiRecreationInputs(graph,n).length>1)invalid('请只连接一份 UI 复刻稿到提示词端口')
 if(rebuild&&!refs.length)invalid('请连接待修复图')
 const edits=[]
 if(n.mode=='编辑'&&!refs.length)invalid('编辑模式需要参考图')
 const sources=[],roles=[],layoutRoles=[]
 function imageInputs(input,ratioOnly=false){
  const ref=previewSource(graph,input)
  if(ref.k==='album'){
   if(!ref.images?.length)invalid('请先选择批量图片',ref)
   if(input.k!=='view'){
    const src=albumSlots(ref)[iteration]
    if(!src)invalid('请补上「'+(ref.title||'批量图片')+'」的第 '+(iteration+1)+' 张图',ref)
    return [src]
   }
   return [albumSelection(ref,previewRoot(graph,input))]
  }
  const edited=input.edit||input.pinned?input:ref
  if(!resolution&&!ratioOnly&&ref.src&&ref.requiredEdit==='repaint'&&!ref.edit?.items.length)invalid('请在原图点「编辑」，添加标注并填写要求后点「应用」',ref)
  if(!resolution&&!ratioOnly&&ref.src&&ref.requiredEdit==='expand'&&(!ref.edit||!expansionPlan(ref.edit.w,ref.edit.h,ref.edit.box)))invalid('请在原图点「编辑」，向外拖动画布边或角后点「应用」',ref)
  if((edited.edit||edited.pinned)&&!cropOnly(edited.edit)){
   if(!edited.src)invalid('编辑节点缺少原图',edited)
   if(!ratioOnly&&edited.edit)edits.push(editPrompt(edited.edit,sources.length+1))
   return [referenceSource(edited)]
  }
  if(!ratioOnly&&ref.k==='ref'&&referenceRoles.includes(ref.role)&&ref.role!==defaultRole){
   const role='参考图 '+(sources.length+1)+' 仅用于'+ref.role+'参考'
   if(ref.role==='UI 布局'&&recreate)layoutRoles.push(role+'，仅核对与原稿对应的布局和可辨原文，不合并其他图的内容。')
   else if(ref.role==='UI 布局'&&ui?.preserve)layoutRoles.push('参考图 '+(sources.length+1)+' 保留原文并参考 UI 模块层级、栅格、间距、对齐和尺寸比例。')
   else if(ref.role==='UI 布局')layoutRoles.push(role+'，仅参考模块层级、栅格、间距、对齐和尺寸比例，不复制原图文案、品牌、配色或图像。')
   else roles.push(role)
  }

  if(edited.edit?.crop)return [referenceSource(edited)]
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
   const count=rebuild||resolution||input.k==='view'?1:Number(ref.last??1)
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
 return nodeDefs[n.k].build(n,{ui,recreate,originalDesign,draft,draftMode,sources,edits,roles,layoutRoles,selectedRatio,ratioFrom,iteration,batchSources,invalid,inputs,portText,imageInputs,find,batchItem})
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
let cancellation
function stopWorkflow(){
 if(!runningTab)return
 const first=!stop
 stop=true
 if(first&&db&&sessionStorage.flowRun){
  const token=JSON.parse(sessionStorage.flowRun)
  sessionStorage.flowRun=JSON.stringify({...token,stopped:true})
 }
 // The POST may still be in flight. waitForJob calls us again once the ID is known.
 if(current&&!cancellation)cancellation=api('cancel',{id:current}).then(()=>null,err=>err)
 return cancellation
}
async function waitForJob(requestId,update,onImage,onResolutionPreview){
 // A reload can interrupt the POST response before the server returns its job ID.
 const lookupUntil=Date.now()+10000
 let cancelError
 while(true){
  // Check the final job state after a cancellation race before reporting a failure.
  const failure=stop&&await stopWorkflow()
  try{await refresh(current||requestId)}
  catch(err){
   if(failure)throw Error('已停止后续提交，取消当前任务失败 · '+failure.message+'，无法确认状态 · '+err.message)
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
  if(job.image)onImage?.(job)
  else if(onResolutionPreview&&!job.resolutionPreview&&!stop)onResolutionPreview(null)
  if(job.image){
   update(job.msg||'图片已就绪',undefined,'done')
  }else if(stop){
   if(failure&&!job.saving&&!cancelError){
    cancelError=failure
    toast('已停止后续提交，取消当前任务失败 · '+failure.message)
   }
   if(!cancellation)continue
   update(cancelError?'等待当前任务结束':'正在停止')
  }else if(job.resolutionPreview&&onResolutionPreview){
   const p=job.resolutionPreview
   onResolutionPreview(p)
   const all=p.grid[0]*p.grid[1]
   update(tileStatus(p),undefined,'busy',p.received===all?null:Math.round(100*p.received/all))
  }else if(job.state=='running'){
   const elapsed=Math.max(0,Math.floor((Date.now()-(job.startedAt??job.time))/1000))
   update(job.msg||'生成中',elapsed)
  }else update(job.msg||'排队中',undefined,'waiting')
  await new Promise(resolve=>setTimeout(resolve,job.resolution?350:1000))
 }
}
function resolveSource(src,results){
 if(typeof src==='number')return results[src]?.at(-1)
 if(src?.id!=null)return results[src.id]?.[src.index]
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
 const source=task.ratioSource??referenceSource(graph.ns.find(n=>n.id===task.ratioFrom))
 const src=resolveSource(source,results)
 if(!src)return false
 if(!ratios.has(src)){
  const box=src.edit?.box
  ratios.set(src,box?imageRatio(box.w,box.h).replace(/^≈/,'').split(':').map(Number):await imageTargetRatio(src))
 }
 const ratio=ratios.get(src)
 if(task.gif)task.prompt='每帧画面宽高比 '+ratio.join(':')+'。\n'+task.prompt
 else task.targetRatio=ratio
 delete task.ratioSource
 delete task.ratioFrom
 return true
}
async function prepareTaskSources(graph,plan){
 const ratios=new Map(),crops=new Map()
 for(const task of plan){
  await resolveTaskRatio(graph,task,{},ratios)
  for(const [i,source] of task.sources.entries()){
   if(!source?.edit?.crop)continue
   if(!crops.has(source))crops.set(source,await imageData(source))
   task.sources[i]=crops.get(source)
  }
 }
}
function generationKey(task,settings,hashes){
 const {prompt,alpha,gif,localGif}=task
 const inputs=[prompt,alpha,gif,localGif,settings.model,settings.effort,settings.imageModel,hashes]
 if(settings.provider==='api')inputs.push(['api',settings.apiRevision])
 if(task.outputSize)inputs.push({requestedSize:task.outputSize})
 if(task.targetRatio)inputs.push(task.targetRatio)
 if(task.uiSource&&task.referenceRatio)inputs.push('referenceRatio')
 if(task.rebuild)inputs.push(task.rebuild)
 if(task.resolution)inputs.push(task.resolution)
 if(task.depthLevels)inputs.push(task.depthLevels)
 if(task.preserveDetail)inputs.push('preserveDetail')
 if(task.contentReview)inputs.push('contentReview')
 if(task.uiSource)inputs.push(task.uiSource)
 if(task.uiLayout)inputs.push(task.uiLayout)
 if(task.uiExact)inputs.push(['uiExact',task.uiPlan])
 return sha256(JSON.stringify(inputs))
}
// Old drafts stored the generation fingerprint but not the original. Only
// recover a pair if the full settings + exact input still match that fingerprint.
// Never fetch arbitrary paths from an imported workflow or guess at old inputs.
const checkedRebuildCaches=new WeakSet()
async function recoverRebuildPair(graph,view){
 const cache=view.generationCache
 if(!cache?.key||cache.before||cache.image!==view.src||view.pinned||view.sample||checkedRebuildCaches.has(cache))return
 const link=graph.links.find(([,to])=>to===view.id)
 const gen=link&&graph.ns.find(n=>n.id===link[0])
 if(gen?.k!=='restoreImage')return
 checkedRebuildCaches.add(cache)
 try{
  const slot=previewIds(graph,gen.id).indexOf(view.id)
  const task=compile(graph,gen.id).filter(t=>t.id===gen.id)[slot]
  const src=task?.sources[0],settings=task&&runSettings(graph,task)
  if(typeof src!=='string'||task?.rebuild!=='depthImage')return
  let blob
  if(!/^data:image\/(?:png|jpeg|webp);base64,/.test(src)){
   if(!/^(?:(?:\d{8}\+?\d{13}|[0-9a-f]{32})\.(?:png|jpg|webp)|example-inputs\/[a-z-]+\.(?:png|jpg)|sample\.png)$/.test(src))return
   const response=await fetch(src,{cache:'no-store'})
   if(!response.ok)return
   blob=await response.blob()
  }
  if(await generationKey(task,settings,[await sourceHash(src,blob)])!==cache.key)return
  const before=blob?await read(blob):src
  if(g!==graph||!graph.ns.includes(view)||view.generationCache!==cache||view.src!==cache.image||view.pinned||view.sample||cache.before)return
  cache.before=before
  draw(false,view)
 }catch{/* The old result stays usable, even when its exact source is gone. */}
}
// Plans are topological. A missing result invalidates only the slots that consume it.
async function cachedPlan(graph,plan,settings,target,results={}){
 const outputs=structuredClone(results),hashes=new Map(),ratios=new Map()
 async function checkImage(src,method){
  const response=await fetch(src,{method,cache:'no-store'})
  if(response.status===404)return null
  if(!response.ok)throw Error('无法检查缓存图片 · '+response.status)
  return response
 }
 async function fingerprint(src){
  if(!hashes.has(src)){
   let response
   if(!src.startsWith('data:')){
    response=await checkImage(src,'GET')
    if(!response)return null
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
  if(!cache?.key||view.pinned||view.sample||cache.image!==view.src||!sources.every(Boolean))continue
  if(!await resolveTaskRatio(graph,task,outputs,ratios))continue
  const inputs=[]
  for(const src of sources)inputs.push(await fingerprint(src))
  if(inputs.includes(null)||cache.key!==await generationKey(task,settings,inputs))continue
  // Hash an output only if a later task actually consumes its contents.
  if(!view.src.startsWith('data:')&&!hashes.has(view.src)&&!await checkImage(view.src,'HEAD'))continue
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
function runSettings(graph,task){
 if(config.accessMode==='api'){
  const profile=apiConfig?.profiles[apiConfig.baseUrl]
  return {provider:'api',apiRevision:profile?.revision,imageModel:profile?.model||'',textModel:profile?.textModel||''}
 }
 const settings=modelValues()
 if(task.layerIndex!=null)Object.assign(settings,nodeModelSettings(graph.ns.find(n=>n.id===task.id)))
 return settings
}
// Only text and UI aspect ratio edits can be merged into a partially completed batch.
// A null plan requires an explicit choice between the two complete sets of inputs.
function retryPlan(saved,live){
 const {graph,results}=saved
 checkRunLinks(graph,live)
 const first=saved.tasks[0]
 const nodes=new Map(live.ns.map(n=>[n.id,n]))
 const completed=new Map()
 for(const [id,images] of Object.entries(results)){
  const outputs=previewIds(graph,+id)
  images.forEach((image,i)=>completed.set(outputs[i],image))
 }
 for(const n of graph.ns){
  const current=nodes.get(n.id)
  if(!current||current.k!==n.k||isGenerator(n)&&current.batch!==n.batch)throw Error('节点或张数已变化，请重新运行工作流')
  if(isGenerator(n)){
   const fields=Object.keys(nodeDefs[n.k].fields()).filter(k=>!['avoid','keep','uiRatio','uiPixels','uiText'].includes(k))
   if(n.manualRatio!==current.manualRatio||fields.some(k=>JSON.stringify(n[k])!==JSON.stringify(current[k])))return null
  }
  if(completed.has(n.id)){
   if(current.src!==completed.get(n.id)||current.pinned||current.edit)return null
   continue
  }
  if(n.k==='view'&&!n.pinned&&!current.pinned&&previewRoot(graph,n)!==n)continue
  if(n.src!==current.src||n.role!==current.role||n.last!==current.last||n.albumIndex!==current.albumIndex||
     !!n.pinned!==!!current.pinned||JSON.stringify(n.edit)!==JSON.stringify(current.edit)||
     n.images?.length!==current.images?.length||n.images?.some((src,i)=>src!==current.images[i]))return null
 }
 if(saved.settings){
  const settings=runSettings(live,first)
  if(Object.keys(settings).some(k=>settings[k]!==saved.settings[k]))return null
 }
 if(first.layerIndex!=null)return saved.tasks
 // Compile in the original scope. A full run must still follow upstream output slots.
 const ns=graph.ns.map(n=>n.k==='view'?n:nodes.get(n.id))
 const counts={}
 const pending=compile({...graph,ns},saved.target).filter(({id})=>{
  counts[id]=(counts[id]||0)+1
  return counts[id]>(results[id]?.length||0)
 })
 if(pending.length!==saved.tasks.length||pending.some((t,i)=>t.id!==saved.tasks[i].id))throw Error('任务顺序已变化，请重新运行工作流')
 // “最近生成” can change without a single canvas edit.
 if(pending.some((t,i)=>t.sources.some((src,j)=>typeof src==='string'&&src!==saved.tasks[i].sources[j])))return null
 return saved.tasks.map((task,i)=>{
  const next=pending[i]
  if(next.sources.length!==task.sources.length)return next
  if(next.ratioFrom==null&&next.referenceRatio===task.referenceRatio&&String(next.targetRatio)===String(task.targetRatio)&&
     next.prompt===task.prompt&&next.uiSource===task.uiSource&&next.contentReview===task.contentReview&&
     JSON.stringify(next.styleInputs)===JSON.stringify(task.styleInputs)&&
     JSON.stringify(next.preparationIds)===JSON.stringify(task.preparationIds))return task
  return next
 })
}
async function checkTaskEnvironment(pending,useApi){
 const features=[]
 // Old nativePaste flags are ignored for new requests. Restored checkpoints use their saved algorithm.
 if(pending.some(t=>t.resolution))features.push('v7')
 if(pending.some(t=>t.rebuild))features.push('depth')
 if(features.length||pending.some(t=>t.uiExact||t.uiPlan||t.uiLayout||t.uiSource||t.localGif||
    (useApi&&t.gif)||t.targetRatio||t.outputSize||(!t.gif&&t.ratioFrom!=null)))
  await requireImageEnvironment(features)
}

async function run({target,resume=false,recovery=null,owner=active,prepared=null}={}){
 if(runningTab){show('queue');return}
 if(resume&&!owner.retry)return toast('无可继续的失败任务')
 if(owner.saveTimer)persistTabs(owner)
 const btn=$('#run')
 const {feedback}=owner
 let saved=recovery||(resume?owner.retry:null)
 if(saved)target=saved.target
 const liveNode=id=>owner.graph.ns.find(n=>n.id==id)
 let {graph,results}=saved||{graph:clone(owner.graph),results:{}}
 let nodeId=saved?saved.tasks[0].id:target??graph.ns.find(isGenerator)?.id
 const runKey=recovery?.key||'running:'+crypto.randomUUID()
 let checkpoint=!!recovery
 let layerName='',layerIndex,activeOut
 let usedCodex=false
 let total=0,completed=Object.values(results).flat().length
 function markReused(out,image,label){
  const view=liveNode(out)
  if(!view?.src)return
  feedback.set(out,view.src===image&&!view.pinned&&!view.edit?
   {phase:'done',label,percent:100}:{phase:'previous',label:'当前预览与本批次结果不同'})
 }
 function update(label,elapsed,phase='busy',actualPercent){
  const batch=Number(graph.ns.find(n=>n.id==nodeId)?.batch)
  const count=results[nodeId]?.length||0
  const suffix=layerName?' · '+psdImageLabel(count,batch,layerName):batch>1?' · '+(count+1)+'/'+batch:''
  const realProgress=actualPercent!==undefined
  const percent=realProgress?actualPercent:phase==='done'?100:phase==='waiting'?undefined:total?progressPercent(count,batch,elapsed):0
  feedback.set(nodeId,{phase,label:label+suffix,percent,elapsed,layerIndex})
  if(activeOut!=null&&phase!=='done')feedback.set(activeOut,{phase,label,percent:realProgress?percent:phase==='busy'?progressPercent(0,1,elapsed):undefined,elapsed})
  if(active===owner){paintFeedback();highlightLinks()}
  const overall=total?progressPercent(completed,total,elapsed):0
  btn.textContent=label+(total>1?' '+(completed+1)+'/'+total:'')+(realProgress?(percent==null?'':' · '+percent+'%'):' · '+(elapsed!=null?'预估 ':'')+overall+'%')
 }
 runningTab=owner
 stop=false
 cancellation=null
 $('#toast').hidden=true
 btn.classList.add('busy')
 try{
  if(!resume)update('检查中')
  if(!recovery){
   await refresh()
   if(config.accessMode==='api')await readApiSettings()
  }
  let plan=recovery?.tasks||prepared
  let original=recovery?.original
  if(resume){
   plan=retryPlan(saved,owner.graph)
   if(!plan){
    if(saved.tasks[0].layerIndex!=null)throw Error('图片或模型已变化，请在 PSD 拆层节点重新生成素材')
    const restart=await ask('参考图或生成设置已变化。沿用原批次会使用原提示词、原图和原设置继续。按当前画布运行会重新计算并复用有效缓存。','按当前画布运行',undefined,'沿用原批次')
    if(restart==null||stop)return
    if(restart){
     saved=null
     graph=clone(owner.graph)
     results={}
     completed=0
    }else{
     plan=saved.tasks
     original=true
    }
   }
  }
  plan??=compile(graph,target)
  if(saved&&!recovery)plan=plan.map(({cached,cachedOutput,...task})=>task)
  await checkStyleInputs(original?graph:owner.graph,recovery?plan.slice(1):plan)
  await prepareTaskSources(graph,plan)
  const psdRun=plan[0].layerIndex!=null
  if(prepared)graph.ns.find(n=>n.id===target).batch=String(plan.length)
  const requestSettings=saved?.settings||runSettings(graph,plan[0])
  const {imageModel}=requestSettings
  const useApi=requestSettings.provider==='api'
  if(useApi!==(config.accessMode==='api'))throw Error('接入方式已切换，请按当前方式重新运行，未提交新任务。')
  if(!recovery&&!psdRun){
   update('检查缓存')
   await cachedPlan(graph,plan,requestSettings,target,results)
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
  // Keep previous images and cache keys intact until a replacement has been saved.
  let overwrite=false
  for(const {id,batch} of generators){
   for(const out of previewIds(graph,id).slice(results[id]?.length||0,+batch)){
    const view=liveNode(out)
    if(view?.pinned&&!plan.some(task=>task.cachedOutput===out))overwrite=true
    if(view?.src&&!view.sample)feedback.set(out,{phase:'previous',label:'上次结果'})
   }
  }
  if(!recovery&&pending.length){
   update('检查连接')
   const detail=pending.find(task=>task.resolution)
   if(useApi&&detail)throw Object.assign(Error('「重构分辨率」仅支持 Codex 接入。未提交任务。'),{nodeId:detail.id})
   await checkTaskEnvironment(pending,useApi)
   const connected=pending.filter(task=>!task.uiPlan)
   const imageTasks=connected.filter(task=>!task.uiExact)
   const imageCalls=imageTasks.reduce((count,task)=>count+(task.resolution?.tiles||1),0)
   if(useApi&&connected.length){
    const profile=apiConfig?.profiles[apiConfig.baseUrl]
    if(!profile?.configured||profile.revision!==requestSettings.apiRevision){show('models');throw Error('请先保存 API 配置，或按当前接入方式重新运行')}
    if(imageTasks.length&&!imageModel){show('models');throw Error('请选择 API 生图模型')}
    if(pending.some(t=>t.rebuild||t.contentReview||t.uiLayout)&&!profile.textModel){
     show('models')
     throw Error('这个流程包含文本处理，请选择 API 调度模型')
    }
    await loadApiCapabilities()
   }else if(connected.length){
    const online=await check(false)
    if(!online){show('models');throw Error($('#status').title)}
    if(imageTasks.length&&imageModel&&!imageModels.includes(imageModel)){
     show('models')
     throw Error('生图模型已不可用，请重新选择或切换为「跟随 Codex」')
    }
   }
   const readings=pending.filter(t=>t.rebuild==='depthImage').length
   if(readings&&!depthAvailable)throw Error('桌面版深度组件缺失，请检查安装包是否完整')
   const reviews=pending.filter(t=>t.contentReview).length
   if(reviews&&!contentReviewAvailable)throw Error('当前服务不支持内容检查，请完全退出后打开最新版 PixFlow')
   if(!useApi&&!uiLayoutAvailable&&pending.some(t=>t.uiSource))throw Error('当前服务不支持 UI 规划，请完全退出后打开最新版 PixFlow')
   const unavailable=pending.find(task=>task.gif&&!(useApi||task.localGif?localGifAvailable:gifAvailable))
   if(unavailable&&(useApi||unavailable.localGif))await requireImageEnvironment()
   else if(unavailable)throw Object.assign(Error('当前 CLI 不支持 GIF 直出，请选择本地合成'),{nodeId:unavailable.id})
   if(stop)return
   if(overwrite&&!await ask('重新生成会覆盖已编辑的预览。只想使用编辑数据时，请在下游 ImageGen 点击生成。','覆盖预览'))return
   if(useApi&&connected.length){
    const service=apiConfig.baseUrl?new URL(apiConfig.baseUrl).host:'OpenAI 官方'
    const textSteps=reviews+readings+pending.filter(t=>t.uiLayout).length
    const action=connected.some(task=>task.uiExact)?
     (imageTasks.length?'生成 '+imageTasks.length+' 张':'不调用生图，只规划版面')+(textSteps?'，最多 '+textSteps+' 次文本处理':''):
     '生成 '+imageTasks.length+' 张'+(textSteps?'，另有最多 '+textSteps+' 次文本处理':'')
    if(!await ask('通过 '+service+' '+action+'。由该 API 单独计费。',imageTasks.length?'使用 API 生成':'规划版面'))return
   }else if(connected.length&&(connected.length>1||imageCalls>1||psdRun||connected.some(t=>t.uiExact))){
    const calls=[...new Set(connected.map(t=>t.id))]
    const multiple=calls.length>1
    let title='本次工作流将调用 Codex '+imageCalls+' 次'
    if(multiple)title='是否按顺序连续生成？ImageGen '+calls.map(id=>'#'+id).join(' → ')+'，共调用 Codex '+imageCalls+' 次'
    const layouts=pending.filter(t=>t.uiLayout).length
    const steps=[reviews&&reviews+' 次内容检查',readings&&readings+' 次滤镜、明亮度与文字识别',layouts&&'最多 '+layouts+' 次布局规划'].filter(Boolean)
    if(steps.length)title=(imageCalls?'ImageGen '+(detail?'调用 '+imageCalls+' 次':'生成 '+imageTasks.length+' 张')+'，另需 ':'不调用生图，仅需 ')+steps.join('、')+'。是否继续？'
    if(psdRun)title='生成 PSD 素材将调用 ImageGen '+plan.length+' 次'
    if(detail)title=resolutionRunMessage(title,imageTasks,connected.length,imageCalls)+' '+await resolutionMethodNotice(imageTasks)
    if(psdRun)update('等待确认生成')
    if(!await ask(title,multiple?'连续生成':'继续运行'))return
   }
   if(readings){
    update('检查深度模型')
    if(!await ensureDepthModel()||stop)return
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
    draw()
   }
  }else if(saved){
   for(const [id,images] of Object.entries(results)){
    if(images.length===+graph.ns.find(n=>n.id===+id).batch)feedback.set(+id,{phase:'done',label:'已完成',percent:100})
    const outputs=previewIds(graph,+id)
    images.forEach((image,i)=>markReused(outputs[i],image,'已完成'))
   }
  }
  tasks=plan.slice()
  if(!psdRun){
   const slots=new Map()
   for(const task of tasks){
    const slot=slots.get(task.id)??(results[task.id]?.length||0)
    slots.set(task.id,slot+1)
    const id=previewIds(graph,task.id)[slot]
    if(id!=null)feedback.set(id,{phase:'waiting',label:'排队中'})
   }
  }
  const ratios=new Map()
  while(tasks.length&&!stop){
   const task=tasks.shift(),refs=[],directions=[],hashes=[]
   nodeId=task.id
   activeOut=psdRun?undefined:previewIds(graph,task.id)[results[task.id]?.length||0]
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
    markReused(out,task.cached,'已复用缓存')
    if(images.length===+graph.ns.find(n=>n.id===nodeId).batch){
     const count=plan.filter(t=>t.id===nodeId&&t.cached).length
     feedback.set(nodeId,{phase:'done',label:'已完成 · 复用 '+count+' 张',percent:100})
    }
    continue
   }
   usedCodex||=!useApi&&!task.uiPlan
   const reconnect=recovery&&task===plan[0]
   const requestId=reconnect?recovery.requestId:crypto.randomUUID()
   if(reconnect){
    current=recovery.jobId||''
    if(recovery.stopped)stopWorkflow()
    update('恢复任务')
   }else{
    if(recovery){
     await checkTaskEnvironment([task],useApi)
     if(task.rebuild==='depthImage'&&!await ensureDepthModel())return
    }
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
     if((task.rebuild||task.resolution)&&gif)throw Error((task.resolution?'重构分辨率':'画质重建')+'仅支持静态图')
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
    if(task.resolution){
     // Also guard the toolbar/shortcut and a stale workflow retry: never replay
     // this stopped node with the same source through a generic new-job action.
     const stopped=jobs.filter(j=>j.resolutionStop?.source&&j.workflow?.tabId===owner.id&&j.workflow.nodeId===task.id)
     if(stopped.length){
      const input=await resolutionSourceDigest({uri:refs[0]})
      if(stopped.some(j=>j.resolutionStop.source===input))throw Error('此节点的原图已被生图服务拒绝，未重新提交。已保留的分块可从该任务导出。')
     }
    }
    update('提交中')
    if(!psdRun)task.key=await generationKey(task,requestSettings,hashes)
    if(db){
     await saveRun(runKey,{requestId,tabId:owner.id,graph,results,tasks:[task,...tasks],attempts:owner.attempts,settings:requestSettings,target,original})
     checkpoint=true
     if(stop)break
    }
    await checkStyleInputs(original?graph:owner.graph,[task])
    if(stop)break
    checkTaskInputs(graph,owner.graph,task,results[task.id]?.length||0)
    const workflow={tabId:owner.id,name:[...graph.name].slice(0,256).join(''),nodeId:task.id}
    const payload={...task,...requestSettings,workflow,targetRatio,key:undefined,referenceRatio:undefined,styleInputs:undefined,uiChecks:undefined,requestId,prompt:[task.prompt,...directions].join('\n'),sources:undefined,refs}
    if(db)sessionStorage.flowRun=JSON.stringify({key:runKey,requestId})
    try{
     const submitted=await api('run',payload)
     current=submitted.id
     owner.retry=null
    }catch(err){
     if(!(err instanceof TypeError))throw err
     update('提交响应中断，正在查找任务')
    }
    if(db&&current&&!stop)sessionStorage.flowRun=JSON.stringify({key:runKey,requestId,jobId:current})
   }
   // Capture the bytes submitted for THIS execution, not whichever image the
   // input card contains when the job finishes. A recovered run has its saved plan.
   const before=task.rebuild==='depthImage'?(refs[0]||resolveSource(task.sources[0],results)):null
   let shownImage
   const outputWarning=job=>job.resolution?.tiles?
    (job.resolution.resourceLimited?'超过安全像素上限，已等比缩小':''):job.warning
   function showResult(job,label){
    if(task.resolution)clearResolutionPreview(owner,job.image)
    const out=activeOut
    const view=liveNode(out)
    const detail=job.historyError||job.sizeWarning||(job.resolution?outputWarning(job):'')
    const imageFeedback={phase:'done',label,detail,jobId:job.id,percent:100}
    let result
    if(view?.k=='view'&&owner.graph.links.some(([a,b])=>a===task.id&&b===out)){
     const paired=job.state==='done'&&typeof before==='string'&&!!before
     if(shownImage!==job.image||(paired&&view.generationCache?.before!==before)){
      const key=!job.sizeWarning&&!job.resolution?.degraded&&task.key
      view.generationCache=key||paired?{image:job.image,...(key?{key}:{}),...(paired?{before}:{})}:null
      result=Object.assign(view,{src:job.image,sample:false,results:[],edit:null,pinned:false})
      shownImage=job.image
     }
     feedback.set(out,imageFeedback)
    }
    return {result,imageFeedback}
   }
   const j=await waitForJob(requestId,update,job=>{
    if(shownImage===job.image||psdRun)return
    const {result}=showResult(job,task.resolution?'已合成完毕':'已收到图片')
    if(result){
     if(active===owner)draw(true,result)
     else persistTabs(owner)
    }
   },task.resolution?progress=>{
    if(!progress){clearResolutionPreview(owner,null,'本次未合成');return}
    liveResolutionPreviews.set(owner,{out:activeOut,progress})
    if(resolutionViewer?.id===progress.id)resolutionViewer.update(progress)
   }:null)
   taskFinished(owner,j)
   current=''
   owner.attempts.push({nodeId:task.id,usage:j.usage,usagePartial:j.usagePartial,...(j.provider==='api'?{provider:'api'}:{})})
   if(j.state=='cancel'){stop=true;break}
   if(j.state!='done'||!j.image){
    owner.retry=j.resolutionStop?null:{jobId:j.id,tasks:[task,...tasks],results,graph,settings:requestSettings,target}
    throw Error(jobError(j)||'未收到生成图片')
   }
   if(!j.historyError&&(j.sizeWarning||outputWarning(j)))toast(j.sizeWarning||outputWarning(j))
   const images=results[task.id]??=[]
   images.push(j.image)
   completed++
   const outputSize=j.resolution?.outputSize
   const resultLabel=j.resolution?.tiles?'已合成完毕':outputSize?'已放大 · '+outputSize.join(' × '):j.sizeWarning?'已保存原图':'已完成'
   let {result,imageFeedback}=showResult(j,resultLabel)
   if(images.length==graph.ns.find(n=>n.id==task.id).batch){
    feedback.set(task.id,task.rebuild||task.resolution?imageFeedback:{phase:'done',label:psdRun?'素材已完成 · '+images.length+' 张':'已完成',percent:100})
   }
   if(psdRun){
    result=liveNode(task.id)
    const layout=result?.psd
    if(layout?.id!==task.layoutId)throw Error('拆层方案已变化，已生成的素材可在历史查看')
    layout.layers[task.layerIndex].image=j.image
   }
   if(active===owner)draw(true,result)
   else persistTabs(owner)
  }
  owner.retry=null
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
   if(active===owner)requestAnimationFrame(()=>revealError(failed))
   if(active!==owner)toast(owner.graph.name+' · '+detail)
  }else toast(detail.slice(0,150))
  if(activeOut!=null)feedback.set(activeOut,liveNode(nodeId)?.k==='resolution'&&liveNode(activeOut)?.src?
   {...failure,label:'本次未合成 · 下方为上次结果'}:failure)
  if(err.sourceId!=null)feedback.set(err.sourceId,failure)
 }finally{
  clearResolutionPreview(owner,null,stop?'已停止，未合成新图':'本次未合成')
  for(const [id,state] of feedback)if(['busy','waiting'].includes(state.phase)){
   const view=liveNode(id)
   if(view?.k==='view'&&view.src&&!view.sample)feedback.set(id,{phase:'previous',label:'上次结果'})
   else feedback.delete(id)
  }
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
  renderRunAction()
  paintFeedback()
  transform()
  if((active===owner&&owner.retry)||panel=='queue')show('queue')
  else refresh().catch(err=>connection('服务未连接',false,err.message))
  if(usedCodex)refreshAccount()
  if(config.accessMode==='api')readApiSettings().catch(()=>{})
 }
}
function primaryAction(graph){
 if(!graph.ns.length)return {label:'从模板开始',icon:'nodes',execute:()=>show('flows')}
 const view=localExportView(graph)
 if(view){
  const ref=graph.ns.find(n=>n.k==='ref')
  if(!view.src&&!view.sample)return {label:'选择原图',icon:'upload',execute:()=>choose('image/*',file=>upload([file],ref))}
  const format=isGif(view.src)?'GIF':view.format
  return {label:'下载 '+format,icon:'download',execute:()=>downloadPreview(view)}
 }
 return {label:'运行工作流',title:graph.ns.some(n=>n.k==='resolution')?'执行工作流中的生成与处理':'执行全部 ImageGen 节点',icon:'play',execute:()=>run()}
}
function renderRunAction(){
 if(runningTab)return
 const button=$('#run'),action=primaryAction(g)
 button.innerHTML=icon(action.icon)+esc(action.label)+' <kbd>'+(windowsDesktop?'Ctrl':'⌘')+' ↵</kbd>'
 button.title=action.title||action.label
}
async function downloadPreview(n){
 try{await output(n,await previewFile(n))}catch(err){toast(err.message)}
}
$('#run').onclick=()=>runningTab?show('queue'):primaryAction(g).execute()
function usageRow(key,value){
 return '<div><dt>'+esc(key)+'</dt><dd>'+esc(value)+'</dd></div>'
}
function jobTokens(job){
 if((!prefs.tokens&&!prefs.prices)||job.localClean||job.resolution?.mode==='local'||!['done','error','cancel'].includes(job.state))return ''
 const image=job.provider==='api'?'':'<details class="job-usage image-rates"><summary>GPT Image 2<strong>参考单价</strong></summary><div></div></details>'
 const card=body=>'<div class="job-meter">'+body+(prefs.prices?image:'')+'</div>'
 const info=tokenSummary([job])

 const section=(title,total,body)=>'<details class="job-usage"><summary>'+title+'<strong>'+esc(total)+'</strong></summary>'+body+'</details>'
 const steps=job.usageSteps||[]
 const breakdown=steps.length>1?'<dl class="copyable">'+steps.map(step=>usageRow(step.stage,step.tokens==null?'未返回':step.tokens.toLocaleString('zh-CN')+' Token')).join('')+'</dl>':''
 const usage=!prefs.tokens?'':section('用量',info.label,breakdown+(info.metrics?'<dl class="copyable">'+info.metrics.map(([key,value])=>usageRow(key,value)).join('')+'</dl>':'<p>'+ (job.provider==='api'?'API 服务未返回用量':'Codex 未返回用量，无法估价')+'</p>')+
  (job.usagePartial?'<p>部分步骤未返回用量</p>':''))
 if(job.provider==='api')return card(usage+'<p>API 费用以对应服务账单为准</p>')
 if(!prefs.prices||!job.usage)return card(usage)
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
 const warning=j.resolution?.tiles?(j.resolution.resourceLimited?'超过安全像素上限，已等比缩小':''):j.warning
 const message=jobError(j)||[j.sizeWarning,warning].filter(Boolean).join(' · ')
 if(!message)return ''
 const original=j.state==='error'&&j.msg&&message!==j.msg?
  '<details><summary>原始错误</summary><p class="copyable">'+esc(j.msg)+'</p></details>':''
 return '<div class="job-message"><p class="copyable">'+esc(message)+'</p>'+original+'</div>'
}
async function resolutionMethodNotice(tasks){
 const lines=new Set()
 for(const t of tasks.filter(t=>t.resolution)){
  const src=t.sources?.[0]
  if(typeof src!=='string')throw Object.assign(Error('上游原图尚未就绪，无法在生图前核对 V7 的原生尺寸。请先单独完成上游，再运行重构节点；本次未提交。'),{nodeId:t.id})
  const im=await loadBitmap(src),p=await api('resolution/preflight',{size:[im.naturalWidth,im.naturalHeight],tiles:t.resolution.tiles})
  if(!p.eligible)throw Object.assign(Error('V7 不能在此尺寸和块数下拼合：'+p.reason+(p.compatibleCounts?.length?'。当前原图可改用 '+p.compatibleCounts.join('、')+' 块':'')+'。未提交生图。'),{nodeId:t.id})
  lines.add('仅用 V7 拼合，单张原生回片至少 '+p.minReturnSize.join('×')+'。没有符合原生要求的回片就停下，已收到的原片保留；不降级。')
 }
 return [...lines].join(' ')
}
function resolutionRunMessage(title,imageTasks,connectedCount,imageCalls){
 const extra=imageTasks.reduce((n,t)=>n+(t.resolution?2*(t.resolution.tiles-1):0),0)
 const one=imageTasks.length===1&&connectedCount===1
 const retry='只有共边不合才重试当前块，最多追加 2 次；本次最多 '+(imageCalls+extra)+' 次生图。回图齐全就合成。'
 if(one)return '每块先调用 Codex 一次，共 '+imageCalls+' 次。'+retry
 return title+'。'+(extra?'分块任务中，'+retry:'')
}
function inProgress(j){return j.state==='running'||j.state==='waiting'}
function pendingCount(){return stop?0:tasks.filter(task=>!task.cached).length}
function visibleJobs(items,queue,retries,query='',state=''){
 if(queue)return items.filter(j=>inProgress(j)||j.historyError||j.resolutionResume||j.resolutionStop||retries.has(j.id))
 return items.filter(j=>['done','error','cancel'].includes(j.state)&&(!state||state===j.state)&&
  (!query||[j.workflow?.name,j.workflow&&'#'+j.workflow.nodeId,j.prompt,j.image,j.rebuildStyle,j.originalText,j.revised,jobError(j),j.historyError,j.state==='error'?j.msg:null]
   .some(value=>value?.toLowerCase().includes(query))))
}
function jobMarkup(j,{managed=false,retry=false,linked=false}={}){
 const date=new Date(j.time).toLocaleString('zh-CN',{hour12:false})
 const progress=j.resolutionPreview
 const state={running:j.localClean?'修复中':progress?'生成中 · '+progress.received+'/'+(progress.grid[0]*progress.grid[1]):'生成中',waiting:'等待中',error:j.resolutionStop?(j.resolutionStop.code==='moderation'?'审核中止':'生成被拒绝'):'失败',cancel:'已取消'}[j.state]
 const active=inProgress(j)
 const image=j.image?'<button class="thumb" data-act="open" aria-label="放大预览 '+date+'"><img data-loading loading="lazy" alt="" src="'+esc(j.image)+'"></button>':''
 const symbol=image?'':'<span class="task-symbol">'+icon(j.gif?'film':'image')+'</span>'
 const format=j.localClean?'本地去脏':j.gif?'GIF 动图':j.image?esc(j.image.split('.').pop().toUpperCase()):'图片'
 const badge=state?'<span class="task-state">'+state+'</span>':''
 const origin=j.workflow?'<span>'+esc(j.workflow.name)+'</span><b>#'+esc(j.workflow.nodeId)+'</b>':''
 const title=linked?'<button class="job-origin" data-act="locate" title="定位到画布节点">'+origin+icon('search')+'</button>':
  origin?'<div class="job-origin">'+origin+'</div>':''
 const problem=j.historyError?'<div class="history-problem"><p class="copyable">'+esc(j.historyError)+'</p>'+
  btn('saveHistory','重试保存记录','save')+(j.image?btn('folder','打开所在目录','folder'):'')+'</div>':''
 const resume=j.resolutionResume
 const stopped=j.resolutionStop
 const keep=stopped?'<span class="task-resume-label">已保留 '+Number(stopped.saved)+'/'+Number(stopped.total)+' 块</span>':resume?'<span class="task-resume-label">'+(resume.accepted?'已保留 '+resume.accepted+'/'+resume.total+' 块':'未收到裁片')+'</span>':''
 const control=stopped?(stopped.exportable?btn('exportResolution','导出已保留分块','save'):''):resume?btn('resumeResolution','重试并继续','play'):retry?btn('retry',j.resolution?.tiles?'重新生成全部 '+j.resolution.tiles+' 块':'从失败任务继续','play'):active&&!managed?btn('cancel','停止任务','stop'):''
 const snippet=esc((j.prompt||format).trim().slice(0,100))
 return '<div class="job-item" data-id="'+esc(j.id)+'" data-state="'+esc(j.state)+'">'+title+image+
  '<details class="history-info"><summary title="任务详情">'+symbol+'<span class="job-heading"><strong>'+snippet+'</strong><span>'+format+badge+keep+'</span>'+
  '<time data-time="'+Number(j.time)+'" title="'+date+'">'+relativeTime(j.time,Date.now())+'</time></span></summary>'+
  '</details>'+control+problem+'</div>'
}
function jobProvider(job){
 return job.provider==='api'?'<div class="job-spec"><span>API 接入</span>'+esc(job.imageModel||'')+'</div>':''
}
function jobDetail(j){
 const active=inProgress(j)
 const gif=j.gif?'<div class="job-spec"><span>合成方式</span>'+(j.localGif?'本地合成':'Codex 直出')+'</div><div class="job-spec"><span>帧参数</span>'+esc(j.gif.frame_count)+' 帧 · '+esc(j.gif.frame_duration_ms)+' ms/帧</div>':''
 const origin=jobProvider(j)
 const prompt='<div class="job-prompt"><span>'+(j.localClean?'修复参数':j.resolution?'放大参数':'提示词')+'</span><p class="copyable">'+esc(j.prompt)+'</p></div>'
 const refs=Number.isInteger(j.referenceCount)?'<div class="job-spec"><span>提交参考图</span>'+j.referenceCount+' 张</div>':''
 const ui=jobUiLabel(j)
 const scale=j.resolution
 const dimensions=scale?.sourceSize?'<div class="job-spec"><span>原图'+(scale.outputSize?' → 输出':'')+'</span>'+
  esc(scale.sourceSize.join(' × ')+(scale.outputSize?' → '+scale.outputSize.join(' × '):''))+'</div>':''
 const stats=scale?.stats
 const comparison=stats?'<div class="job-spec"><span>邻边参考</span>'+esc(scale.neighborGuide?'开启 · '+stats.guidedCalls+' 次实际带邻边':'关闭')+'</div>'+
  '<div class="job-spec"><span>首轮通过</span>'+esc(stats.firstPass+'/'+stats.tiles)+'</div>'+
  '<div class="job-spec"><span>重试次数</span>'+esc(stats.retries+' 次')+'</div>':''
 const resume=j.resolutionResume
 const saved=resume?'<div class="job-spec"><span>已保留裁片</span>'+resume.accepted+' / '+resume.total+'</div>':''
 const originalTiles=scale?.rawArchive
 const archived=originalTiles?'<details><summary>原始分块 '+esc(originalTiles.saved+'/'+originalTiles.total)+'</summary>'+
  '<p class="copyable">'+esc(originalTiles.relativeDir)+'</p>'+(scale.rawArchiveLinkIncomplete?'<p>原片已保存，清单未能关联成图。</p>':'')+'</details>':''
 const method=scale?.assemblyMethod==='v7'?'<div class="job-spec"><span>拼合</span>V7 智能拼合</div><div class="job-spec"><span>虚焦保护</span>'+esc(!scale.focusProtection?'关闭 · 仅用回片':scale.focusTriggered?(scale.focusSourceFraction>0?'已触发 · '+(scale.focusSourceFraction*100).toFixed(3)+'% 的像素混入原图低频':'已触发 · 仅重选可信回片'):'未触发 · 仅用回片')+'</div>':scale?.assemblyMethod==='legacy-fallback'?'<div class="job-spec"><span>兼容拼合</span>'+esc(scale.fallbackReason)+'</div>':''
 const resolutionInfo=!scale?'':dimensions+method+saved+archived+(scale.nativePaste?'<div class="job-spec"><span>重构方式</span>原位重制</div>':'')+(scale.grid?'<div class="job-spec"><span>分块</span>'+esc(scale.grid.join(' 列 × ')+' 行')+'</div>':'')+comparison+
  (scale.mode==='local'?'<div class="job-spec"><span>处理方式</span>本地保真 · 历史记录</div>':
   scale.blocks?.length?'<details><summary>分块结果</summary>'+scale.blocks.map(b=>'<div class="job-spec"><span>'+esc(b.side)+'</span>'+
    esc(b.accepted?(scale.tiles?'已采用':'已对齐 · 采用纹理'):j.state==='error'?(b.reason||'未完成'):'未完成')+
    (b.returnedSize?' · '+esc(b.returnedSize.join(' × ')):'')+
    (b.attempts?.length>1?' · '+b.attempts.length+' 次'+(b.selectedAttempt?'，采用第 '+b.selectedAttempt+' 次':''):'')+'</div>').join('')+'</details>':'')
 const sent=j.generationPrompt?'<details><summary>提交生图文案</summary><p class="copyable">'+esc(j.generationPrompt)+'</p></details>':''
 const review=j.reviewedPrompt?'<details><summary>内容检查改写稿</summary><p class="copyable">'+esc(j.reviewedPrompt)+'</p></details>':j.contentReviewed?'<p>内容检查通过，沿用原稿</p>':''
 const rebuildStyle=j.rebuildStyle?'<details><summary>滤镜与明亮度</summary><p class="copyable">'+esc(j.rebuildStyle)+'</p></details>':''
 const originalText=j.originalText?'<details><summary>原图文字</summary><p class="copyable">'+esc(j.originalText)+'</p></details>':''
 const semantic=j.semanticPrompt?'<details><summary>语义重建描述</summary><p class="copyable">'+esc(j.semanticPrompt)+'</p></details>':''
 const planned=j.uiPrompt?'<details><summary>UI 规划结果</summary><p class="copyable">'+esc(j.uiPrompt)+'</p></details>':''
 const revised=j.revised?'<details><summary>修订提示词</summary><p class="copyable">'+esc(j.revised)+'</p></details>':''
 const actions=active?'':'<div class="job-actions toolRow">'+(j.localClean||scale?'':toolButton('reuse','text','提示词','用作提示词'))+
  (j.image?toolButton('ref','image','参考图','用作参考图')+(/\.gif$/.test(j.image)?'':toolButton('studio','edit','编辑','编辑图片')):'')+
  toolButton('delete','trash','','删除记录与原图')+'</div>'
 return '<div class="job-detail">'+jobMessage(j)+origin+gif+(scale?resolutionInfo:ui?'<p>'+esc(ui)+'</p>':refs)+(j.alpha?'<div class="job-spec"><span>背景</span>请求透明</div>':'')+
  jobTokens(j)+prompt+sent+review+rebuildStyle+originalText+semantic+planned+revised+actions+'</div>'
}
const historyPageSize=40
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
function jobNode(j){
 const tab=tabs.find(tab=>tab.id===j.workflow?.tabId)
 const node=tab?.graph.ns.find(n=>n.id===j.workflow.nodeId)
 if(node&&(isGenerator(node)||node.k==='psd'))return {tab,node}
}
function list(){
 const box=$('#list');if(!box)return
 const queue=panel==='queue'
 const query=$('#historySearch')?.value.trim().toLowerCase()||''
 const retries=new Map(tabs.filter(tab=>tab.retry).map(tab=>[tab.retry.jobId,tab]))
 const filtered=visibleJobs(jobs,queue,retries,query,$('#historyState')?.value)
 const data=queue?filtered:filtered.slice(0,Number(box.dataset.limit)||historyPageSize)
 box.onscroll=data.length===filtered.length?null:()=>{
  if(panel!=='history'||!box.isConnected||box.scrollHeight-box.scrollTop-box.clientHeight>480)return
  box.dataset.limit=data.length+historyPageSize
  list()
 }
 // Keep the viewer's navigation order independent of the number of rows mounted.
 bindJobActions(box,filtered)
 const pending=queue?pendingCount():0
 const stopButton=$('#stopWorkflow')
 if(stopButton){
  stopButton.hidden=!runningTab
  stopButton.disabled=stop
  stopButton.textContent=stop?'整批已停止提交':'停止整个工作流'
 }
 const options=data.map(j=>({
  managed:!!runningTab&&(j.id===current||j.workflow?.tabId===runningTab.id),
  retry:queue&&!runningTab&&retries.has(j.id),linked:!!jobNode(j)
 }))
 const keys=data.map((j,i)=>JSON.stringify([j.id,j.state,j.historyError,j.resolutionStop,j.resolutionResume,j.resolutionResumeRevision,j.resolutionPreview?.received,options[i]]))
 const signature=pending+':'+keys.join(',')
 if(box.dataset.signature===signature)return
 box.dataset.signature=signature
 const keep=new Map([...box.querySelectorAll('.job-item')].map(el=>[el.dataset.id,el]))
 const rows=data.map((j,i)=>{
  const old=keep.get(j.id)
  if(old?.dataset.key===keys[i])return old
  const template=document.createElement('template')
  template.innerHTML=jobMarkup(j,options[i])
  const row=template.content.firstElementChild
  row.dataset.key=keys[i]
  const details=row.querySelector('.history-info')
  details.ontoggle=()=>{
   if(!details.open)return
   details.insertAdjacentHTML('beforeend',jobDetail(j))
   details.ontoggle=null
   const codexRates=row.querySelector('.codex-rates')
   if(codexRates)codexRates.ontoggle=showCodexRates
   const rates=row.querySelector('.image-rates')
   if(rates)rates.ontoggle=showImageRates
  }
  if(old?.querySelector('.history-info').open)details.open=true
  return row
 })
 const count=box.childElementCount
 if(!queue&&count&&rows.length>count&&rows.slice(0,count).every((row,i)=>box.children[i]===row))box.append(...rows.slice(count))
 else box.replaceChildren(...rows)
 updateJobTimes()
 if(pending||!rows.length){
  const note=document.createElement('p')
  note.textContent=pending?'后续还有 '+pending+' 次调用':queue?(runningTab?'正在处理当前工作流':'暂无待处理任务'):'暂无匹配的记录'
  box.prepend(note)
 }
}
// A resumed server job is not a new graph run. Bind its visual updates to a verified input
// and the originally selected preview slots, without re-executing anything in that graph.
const resumedCanvases=new Map(),resumedSourceHashes=new Map(),resumedSeen=new Set()
let resumedSyncing=false,resumedDirty=false
function resolutionDraftAt(draft,id){return !!(draft&&(draft.out===id||draft.outs?.includes(id)))}
async function hexDigest(value){
 return [...atob(await sha256(value))].map(c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')
}
function resolutionViewStamp(view,path){
 return JSON.stringify([path,view.src||'',!!view.sample,!!view.pinned,view.edit||null,view.results||[],view.generationCache||null])
}
function resolutionPreviewRoutes(graph,node){
 const result=[],visited=new Set([node.id])
 function walk(path){
  for(const id of previewIds(graph,path.at(-1))){
   if(visited.has(id)||result.length>=16)continue
   visited.add(id)
   const view=graph.ns.find(n=>n.id===id)
   if(!view||view.pinned||view.edit)continue
   const next=[...path,id]
   result.push({view,path:next});walk(next)
  }
 }
 walk([node.id]);return result
}
function resolutionCanvasState(origin,scale){
 const tab=tabs.find(t=>t.id===origin?.tabId)
 const node=tab?.graph.ns.find(n=>n.id===origin?.nodeId)
 if(!tab||tab.failed||tab===runningTab||node?.k!=='resolution'||node.execution==='停用'||node.execution==='复用预览')return null
 let task
 try{task=compile(tab.graph,node.id).find(t=>t.id===node.id)}catch{return null}
 if(task?.sources.length!==1||task.resolution.tiles!==scale?.tiles||task.resolution.neighborGuide!==!!scale?.neighborGuide||(scale.focusProtection!==undefined&&task.resolution.focusProtection!==scale.focusProtection))return null
 const source=task.sources[0], edited=typeof source==='object'&&source?.edit?.crop
 const uri=typeof source==='string'?source:edited?source.src:''
 if(typeof uri!=='string'||!uri||isGif(uri))return null
 return {tab,node,source,uri,crop:edited?JSON.stringify(source.edit):'',views:resolutionPreviewRoutes(tab.graph,node)}
}
function sameResolutionSource(a,b){
 return !!(a&&b&&a.tab===b.tab&&a.node===b.node&&a.uri===b.uri&&a.crop===b.crop)
}
async function resolutionSourceDigest(state){
 const source=state.crop?await imageData(state.source):state.uri
 if(/^data:image\/(?:png|jpeg|webp);base64,/.test(source)){
  const bytes=Uint8Array.from(atob(source.split(',')[1]),c=>c.charCodeAt(0))
  return hexDigest(bytes)
 }
 // Only known local resource paths; no arbitrary fetch based on a workflow string.
 if(!/^(?:(?:[a-f0-9]{32}|[0-9]{8}\+?[0-9]{13})\.(?:png|jpg|webp)|sample\.png|example-inputs\/[a-z0-9_.-]+\.(?:png|jpg|webp))$/i.test(source))return null
 const response=await fetch(source,{cache:'no-store'})
 return response.ok?hexDigest(await response.arrayBuffer()):null
}
async function prepareResolutionCanvas(job){
 try{
  const state=resolutionCanvasState(job.workflow,job.resolution)
  if(!state||!job.resolutionResumeSource)return null
  const source=await resolutionSourceDigest(state)
  if(source!==job.resolutionResumeSource)return null
  const rows=await Promise.all(state.views.map(async ({view,path})=>{
   const stamp=resolutionViewStamp(view,path)
   return {id:view.id,view,stamp,hash:await hexDigest(stamp)}
  }))
  const fresh=resolutionCanvasState(job.workflow,job.resolution)
  if(!sameResolutionSource(state,fresh))return null
  return {source,views:rows.filter(row=>fresh.views.some(({view,path})=>view===row.view&&resolutionViewStamp(view,path)===row.stamp))
   .map(row=>[row.id,row.hash])}
 }catch{return null}
}
function clearResumedCanvas(jobId,image,message){
 resumedSourceHashes.delete(jobId)
 const owned=resumedCanvases.get(jobId)
 if(!owned)return
 const {tab,ids}=owned
 resumedCanvases.delete(jobId)
 if(liveResolutionPreviews.get(tab)?.progress?.id===jobId)clearResolutionPreview(tab,image,message)
 for(const id of ids)if(tab.feedback.get(id)?.jobId===jobId)tab.feedback.delete(id)
 if(tab===active)paintFeedback()
}
function newerResolutionForCanvas(job){
 const binding=job.resolutionCanvas
 return jobs.some(other=>other.id!==job.id&&other.resolution&&other.workflow?.tabId===binding.tabId&&
  other.workflow.nodeId===binding.nodeId&&(other.resolutionCanvas?.at??other.startedAt??other.time)>binding.at)
}
function resolutionDeliverySeen(id){
 try{return localStorage.getItem('pixFlowResolutionDelivered:'+id)==='1'}catch{return false}
}
function resolutionDeliveryReceived(id){
 try{localStorage.setItem('pixFlowResolutionDelivered:'+id,'1')}catch{}
}
async function syncResumedCanvas(job){
 const binding=job.resolutionCanvas,epoch=job.id+':'+binding.at
 if(resumedSeen.has(epoch)||job.state==='done'&&resolutionDeliverySeen(job.id))return
 if(newerResolutionForCanvas(job))return clearResumedCanvas(job.id)
 const state=resolutionCanvasState(binding,binding)
 if(!state)return clearResumedCanvas(job.id)
 const cached=resumedSourceHashes.get(job.id)
 const digest=job.state!=='done'&&cached&&sameResolutionSource(cached.state,state)?cached.digest:await resolutionSourceDigest(state)
 if(digest!==binding.source)return clearResumedCanvas(job.id)
 if(inProgress(job))resumedSourceHashes.set(job.id,{state,digest})
 const stamps=new Map(binding.views)
 const targets=await Promise.all(state.views.filter(({view})=>stamps.has(view.id)).map(async ({view,path})=>{
  const stamp=resolutionViewStamp(view,path)
  return {view,stamp,ok:await hexDigest(stamp)===stamps.get(view.id)}
 }))
 const fresh=resolutionCanvasState(binding,binding)
 if(!sameResolutionSource(state,fresh)||newerResolutionForCanvas(job))return clearResumedCanvas(job.id)
 // A refresh or a live click may have happened while hashing. Never overwrite a new preview edit.
 const latest=jobs.find(other=>other.id===job.id)
 if(!latest||latest.state!==job.state||latest.resolutionCanvas?.at!==binding.at)return
 const validViews=targets.filter(x=>x.ok&&fresh.views.some(({view,path})=>view===x.view&&resolutionViewStamp(view,path)===x.stamp)).map(x=>x.view)
 const {tab,node}=fresh
 if(inProgress(job)){
  const ids=[node.id,...validViews.map(view=>view.id)]
  const old=resumedCanvases.get(job.id)
  if(old)for(const id of old.ids)if(!ids.includes(id)&&tab.feedback.get(id)?.jobId===job.id)tab.feedback.delete(id)
  resumedCanvases.set(job.id,{tab,ids})
  const p=latest.resolutionPreview, total=binding.tiles
  if(p&&validViews.length){
   liveResolutionPreviews.set(tab,{outs:validViews.map(view=>view.id),progress:p})
   if(resolutionViewer?.id===p.id)resolutionViewer.update(p)
  }else if(liveResolutionPreviews.get(tab)?.progress?.id===job.id)clearResolutionPreview(tab)
  const info={phase:job.state==='waiting'?'waiting':'busy',label:p?tileStatus(p):job.msg||'等待续跑',jobId:job.id}
  if(p&&p.received<total)info.percent=Math.round(100*p.received/total)
  for(const id of ids)tab.feedback.set(id,info)
  if(tab===active)paintFeedback()
  return
 }
 resumedSourceHashes.delete(job.id)
 if(job.state==='done'&&job.image&&validViews.length){
  // An edited/deleted preview is left alone; the final is still available in generation history.
  remember(tab,clone(tab.graph))
  for(const view of validViews)Object.assign(view,{src:job.image,sample:false,results:[],direct:false,generationCache:null})
  clearResumedCanvas(job.id,job.image)
  const state={phase:'done',label:'已合成完毕',percent:100,jobId:job.id}
  for(const id of [node.id,...validViews.map(v=>v.id)])tab.feedback.set(id,state)
  if(tab===active){buttons();draw(false,validViews.length===1?validViews[0]:undefined)}
  else syncPreviewImages(tab.graph)
  const transaction=persistTabs(tab)
  if(transaction)await committed(transaction)
  resolutionDeliveryReceived(job.id)
 }else if(job.state==='error'||job.state==='cancel'){
  clearResumedCanvas(job.id,null,job.state==='cancel'?'已停止，未合成新图':'本次未合成')
  const state={phase:job.state,label:job.state==='cancel'?'已停止':'续跑未合成',detail:jobError(job),jobId:job.id}
  for(const id of [node.id,...validViews.map(v=>v.id)])tab.feedback.set(id,state)
  if(tab===active)paintFeedback()
 }else clearResumedCanvas(job.id)
 resumedSeen.add(epoch)
}
function followResolutionCanvases(){
 if(!db)return
 if(resumedSyncing){resumedDirty=true;return}
 resumedSyncing=true
 ;(async()=>{
  const bound=jobs.filter(j=>j.resolutionCanvas)
  for(const id of resumedCanvases.keys())if(!bound.some(job=>job.id===id))clearResumedCanvas(id)
  for(const job of bound.reverse()){
   try{await syncResumedCanvas(job)}catch(error){clearResumedCanvas(job.id);console.error('续跑画布同步失败',error.message)}
  }
 })().finally(()=>{resumedSyncing=false;if(resumedDirty){resumedDirty=false;followResolutionCanvases()}})
}

const resolutionResuming=new Set()
const nodeResolutionChecks=new WeakMap()
function ownsResolutionJob(tab,node,job){
 return !!(job.resolution&&job.workflow&&tab.id===job.workflow.tabId&&node.id===job.workflow.nodeId)
}
function resolutionNodeBusy(tab,node,includeConfirmation=true){
 return jobs.some(job=>ownsResolutionJob(tab,node,job)&&
  (inProgress(job)||(includeConfirmation&&resolutionResuming.has(job.id))))
}
function resolutionNodeResumeScope(tab,node){
 if(tab!==active||!db||tab.failed||runningTab||node.collapsed||config.accessMode==='api'||
    !tab.graph.ns.includes(node)||node.k!=='resolution'||resolutionNodeBusy(tab,node,false))return null
 if(jobs.find(job=>ownsResolutionJob(tab,node,job))?.resolutionStop)return null
 const settings=modelValues(),tiles=parseInt(node.resolutionTiles,10),neighborGuide=node.resolutionGuide!==false
 const candidates=jobs.filter(job=>ownsResolutionJob(tab,node,job)&&job.state==='error'&&!job.image&&
  job.resolutionResume&&job.resolutionResumeRevision&&job.resolutionResumeSource&&
  job.resolution.tiles===tiles&&!!job.resolution.neighborGuide===neighborGuide&&
  (job.resolution.focusProtection===undefined||job.resolution.focusProtection===(node.focusProtection!==false))&&
  job.resolutionResumeOptions&&Object.keys(settings).every(k=>job.resolutionResumeOptions[k]===settings[k]))
 candidates.sort((a,b)=>(b.startedAt??b.time)-(a.startedAt??a.time))
 if(!candidates.length)return null
 const state=resolutionCanvasState(candidates[0].workflow,candidates[0].resolution)
 return state?{state,candidates}:null
}
function paintResolutionNodeAction(tab,node,el){
 const button=el.querySelector('.resolution-continue')
 if(!button)return
 function reset(){
  button.hidden=true
  delete button.dataset.jobId
 }
 const scope=resolutionNodeResumeScope(tab,node)
 if(!scope){nodeResolutionChecks.delete(button);return reset()}
 const old=nodeResolutionChecks.get(button)
 if(!old||!sameResolutionSource(old.state,scope.state)){
  reset()
  const entry={state:scope.state,digest:null}
  nodeResolutionChecks.set(button,entry)
  void resolutionSourceDigest(scope.state).catch(()=>null).then(digest=>{
   if(nodeResolutionChecks.get(button)!==entry||!button.isConnected||tab!==active)return
   entry.digest=digest
   paintResolutionNodeAction(tab,node,el)
  })
  return
 }
 const job=old.digest&&scope.candidates.find(job=>job.resolutionResumeSource===old.digest)
 if(!job)return reset()
 button.dataset.jobId=job.id
 button.hidden=false
 button.disabled=resolutionResuming.has(job.id)
}
// The archive action belongs to the latest job of this exact tab/node, not a
// guessed tile count. Disabled generation and the export button are separate:
// changing inputs never edits the old job or its saved files.
const stopSourceChecks=new WeakMap(),partialExports=new Set()
function paintResolutionStopAction(tab,node,el){
 const panel=el.querySelector('.resolution-stop')
 if(!panel)return
 const button=panel.querySelector('button'),generate=el.querySelector('.generate'),resume=el.querySelector('.resolution-continue')
 const latest=jobs.find(j=>ownsResolutionJob(tab,node,j)),stop=latest?.resolutionStop
 function clear(){panel.hidden=true;generate.hidden=false;button.hidden=true;delete button.dataset.jobId;stopSourceChecks.delete(panel)}
 if(!stop||node.collapsed||runningTab){clear();return}
 panel.hidden=false
 const reason=stop.code==='moderation'?'未通过图像审核':'生图服务拒绝了请求'
 panel.querySelector('p').textContent=(stop.side?stop.side+'：':'')+reason+'。已保留 '+stop.saved+'/'+stop.total+' 块，本次任务已中止。'+(stop.saved&&!stop.exportable?' 可在生成历史查看原片保存位置。':'')
 button.hidden=!stop.exportable
 button.disabled=partialExports.has(latest.id)
 button.dataset.jobId=latest.id
 button.querySelector('span').textContent='导出已保留的 '+stop.saved+' 块'
 const state=resolutionCanvasState(latest.workflow,{tiles:parseInt(node.resolutionTiles,10),neighborGuide:node.resolutionGuide!==false,focusProtection:node.focusProtection!==false})
 if(!state||!stop.source){generate.hidden=false;stopSourceChecks.delete(panel);return}
 const old=stopSourceChecks.get(panel)
 if(old&&old.id===latest.id&&old.source===stop.source&&sameResolutionSource(state,old.state)){
  generate.hidden=old.pending||old.digest===stop.source
  if(generate.hidden&&resume)resume.hidden=true
  return
 }
 // No accidental fresh job while checking the image in the open canvas.
 generate.hidden=true
 if(resume)resume.hidden=true
 const entry={state,id:latest.id,source:stop.source,pending:true}
 stopSourceChecks.set(panel,entry)
 void resolutionSourceDigest(state).catch(()=>null).then(digest=>{
  if(stopSourceChecks.get(panel)!==entry||!panel.isConnected||tab!==active)return
  entry.pending=false; entry.digest=digest
  paintResolutionNodeAction(tab,node,el)
  paintResolutionStopAction(tab,node,el)
 })
}
async function exportResolutionPartial(id,button){
 if(partialExports.has(id))return
 partialExports.add(id);button.disabled=true
 try{
  const job=jobs.find(j=>j.id===id)
  if(!job?.resolutionStop?.exportable)return toast('此任务没有可导出的已保留分块')
  const result=await api('resolution/export-partial',{id})
  toast(result.revealed?'已导出 '+result.saved+' 块，已在 '+fileManager+' 中显示 ZIP。':'已导出：'+result.path)
 }finally{partialExports.delete(id);button.disabled=false}
}
async function nodeResolutionResumeBinding(job,origin){
 const {tab,node}=origin
 const eligible=()=>resolutionNodeResumeScope(tab,node)?.candidates.some(candidate=>candidate.id===job.id)
 if(!eligible())return null
 const canvas=await prepareResolutionCanvas(job)
 return canvas&&eligible()?canvas:null
}
function resolutionResumeMessage(plan){
 if(!plan.remaining)return '全部裁片都已保留，本次只重新拼接，不调用 Codex。'
 if(!plan.accepted)return '上一轮还没收到可用裁片。将用原图重试第一块，再继续剩余流程；本次最多调用 Codex '+plan.maxCalls+' 次。上次中断的请求可能已计入用量。'
 if(plan.nativePaste)return '保留已通过的 '+plan.accepted+'／'+plan.total+' 块，只补剩余 '+plan.remaining+' 块。本次最多调用 Codex '+plan.maxCalls+' 次，不自动重试。'
 return '保留已生成的 '+plan.accepted+'／'+plan.total+' 块，只补剩余 '+plan.remaining+' 块。每块先调用 Codex 一次；共边不合时才重试，每块最多再试两次。本次最多 '+plan.maxCalls+' 次。'+
  (plan.legacy?'旧任务只保存了调度模型记录，其他模型选项使用默认设置。':'')
}
async function resumeResolution(id,button,origin=null){
 if(resolutionResuming.has(id))return
 resolutionResuming.add(id)
 button.disabled=true
 try{
  let changed=false
  while(true){
   // Never open a billing confirmation from an old queue row.
   await refresh(id)
   const latest=jobs.find(j=>j.id===id)
   const plan=latest?.resolutionResume,revision=latest?.resolutionResumeRevision
   if(!plan||!revision||latest.state!=='error'){
    return toast(latest&&inProgress(latest)?'任务已经在运行或排队，不重复提交':'当前没有可继续的分块任务')
   }
   if(plan.nativePaste&&config.accessMode==='api')
    return toast('原位重制仅支持 Codex，请切回 Codex 后继续。未提交任务。')
   if(origin&&!await nodeResolutionResumeBinding(latest,origin))
    return toast('原图或生成设置已变化。仍可在任务队列用原设置继续。')
   await requireImageEnvironment(latest.resolutionResumeV7?['v7']:[])
   const message=(changed?'进度已更新，上一份确认未提交。':'')+resolutionResumeMessage(plan)
   if(!await ask(message,'重试并继续'))return
   const canvas=origin?await nodeResolutionResumeBinding(latest,origin):await prepareResolutionCanvas(latest)
   if(origin&&!canvas)return toast('原图或生成设置已变化，未提交续跑。')
   try{
    await api('resolution/resume',{id,remaining:plan.remaining,maxCalls:plan.maxCalls,revision,...(canvas?{canvas}:{})})
   }catch(error){
    if(error.status!==409||error.code!=='resolution-resume-stale')throw error
    changed=true
    continue // Fetch a new plan; never POST again without a fresh user confirmation.
   }
   await refresh(id)
   show('queue')
   return
  }
 }finally{
  resolutionResuming.delete(id)
  button.disabled=false
  if(origin)paintFeedback()
 }
}
function bindJobActions(box,filtered){
 box.onclick=async e=>{
 const t=e.target.closest('[data-act]');if(!t)return
 const id=t.closest('.job-item').dataset.id,a=t.dataset.act
 const j=filtered.find(item=>item.id===id)
 try{
 if(!j||!jobs.some(item=>item.id===id))return toast('任务已不存在')
 if(a==='locate'){
  const target=jobNode(j)
  if(!target)return toast('原工作流已关闭或节点已移除')
  switchTab(target.tab)
  locateNode(target.node)
 }
 if(a==='exportResolution')return await exportResolutionPartial(id,t)
 if(a==='resumeResolution')return await resumeResolution(id,t)
 if(a==='retry'){
  if(j.resolutionStop)return toast('审核中止的任务不能继续提交')
  const owner=tabs.find(tab=>tab.retry?.jobId===j.id)
  if(!owner||runningTab)return toast('任务状态已变化，请刷新队列')
  switchTab(owner)
  show('')
  return run({resume:true,owner})
 }
 if(a==='folder')await api('history/folder',{id:j.id})
 if(a==='saveHistory'){
  t.disabled=true
  try{
   await api('history/save',{id:j.id})
   for(const tab of tabs)for(const state of tab.feedback.values()){
    if(state.jobId===j.id)state.detail=j.sizeWarning
   }
   paintFeedback()
   await refresh()
   toast('历史记录已保存')
  }
  finally{t.disabled=false}
 }
 if(a=='cancel'){
  if(j.id===current)return stopWorkflow()
  await api('cancel',{id:j.id});await refresh()
 }
 if(a=='delete'&&await ask(j.resolutionResume?'删除任务记录和已保留的裁片？之后不能继续生成。':'删除本地记录和对应原图？引用该文件的预览将失效。','删除')){await deleteHistory(j.id);await refresh()}
 if(a=='reuse')add('text',null,{text:j.prompt})
 if(a=='ref'){
  const tab=active,src=await fileImage(j.image,true)
  if(tab!==active)return toast('已切换标签，请在原画布重新添加图片')
  add('ref',null,{src})
 }
 if(a=='studio')await editor(j.image)
 if(a=='open')openImageList(j,filtered.filter(item=>item.image),item=>item.image)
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
  size.parentElement.setAttribute('aria-description','只统计当前目录的图片和动图，共 '+info.bytes.toLocaleString('zh-CN')+' 字节。')
 }catch(err){
  if(scan!==storageScan||!size.isConnected)return
  count.textContent='—'
  size.textContent='无法统计'
  size.parentElement.setAttribute('aria-description',err.message)
 }
}
window.addEventListener('focus',refreshStorageUsage)
window.addEventListener('focus',()=>checkAgentInstall())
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
    $('#folder-size').parentElement.setAttribute('aria-description','正在统计当前目录的图片和动图。')
   }
   current=info
   label.textContent=current.folder
   label.setAttribute('aria-description',current.folder)
   reset.hidden=current.folder===current.default
   refreshStorageUsage()
  }catch(err){
   if(!label.isConnected)return
   if(!current){
    label.textContent='无法读取保存位置'
    label.setAttribute('aria-description',err.message)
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
function desktopVersion(r){
 if(!windowsDesktop||!r.appVersion||!r.appBuild||r.appVersion.includes('预览版'))return r.appVersion
 const rev=/-win\.(\d+)$/.exec(r.appBuild)
 return rev?r.appVersion+'.'+rev[1]:r.appVersion
}
function canCheckUpdates(){
 return !!appVersion&&!!window.mygo?.call&&!(windowsDesktop&&appVersion.includes('预览版'))
}
let release={},updateBusy='',updateMessage='',updatePercent=null
let alternateWorkspace=false
async function checkWorkspaceOrigin(){
 if(!window.mygo?.call)return
 try{
  const state=await window.mygo.call('Storage.WorkspaceState')
  alternateWorkspace=state.alternate
  if(state.changed)toast('已自动切换本地连接。找不到原草稿时，可在「关于」恢复之前的工作区。',7000)
  if(alternateWorkspace)renderAbout()
 }catch(error){console.warn('工作区状态读取失败',error)}
}
function renderAbout(){
 const badge=$('nav .update-badge')
 const pending=missingLibraries()
 badge.hidden=!release.version&&!pending.length
 badge.textContent=release.ready?(windowsDesktop?'待安装':'待重启'):updatePercent!=null?'更新中':release.version?'有新版本':hasLibraryUpdate()?'热更新':'待更新'
 badge.title=pending.length?pending.join('、')+'待更新':badge.textContent
 const versions=$('.about-versions')
 if(!versions)return
 const next=release.version?' <span class="update-version">→ '+esc(release.version)+'</span>':''
 versions.innerHTML=(appVersion?'<div><dt>应用版本</dt><dd>'+esc(appVersion)+next+'</dd></div>':'')+
  '<div><dt>Codex CLI</dt><dd>'+esc(cliVersion||'暂不可用')+'</dd></div>'+
  '<div><dt>项目地址</dt><dd><a href="https://github.com/LANMIN-X/Codex-PixFlow" target="_blank" rel="noopener noreferrer" title="在浏览器中打开 GitHub 项目">LANMIN-X/Codex-PixFlow ↗</a></dd></div>'
 if(alternateWorkspace){
  versions.insertAdjacentHTML('beforeend','<div><dt>本地草稿</dt><dd><a href="#" id="restore-origin">恢复之前的工作区</a></dd></div>')
  $('#restore-origin').onclick=async e=>{
   e.preventDefault()
   if(!await ask('下次启动时切回之前的工作区？当前草稿会保留。','切换'))return
   try{await window.mygo.call('Storage.RestoreWorkspace');toast('已设置，下次启动时生效')}
   catch(error){toast(error.message||String(error))}
  }
 }
 function libraryVersion(version,update,note=''){
  if(!version)return '<span class="update-version">待下载</span>'
  return esc(version)+(update?' <span class="update-version">'+(update===version?'可热更新':'→ '+esc(update))+'</span>':note)
 }
 $('.library-versions').innerHTML=
  '<div><dt>节点库</dt><dd>'+libraryVersion(activeNodes.version,nodeUpdate?.version,nodeCheckError?'（检查失败）':nodeLocalSnapshot?(activeNodes===bundledNodes?'（内置）':'（已安装）'):'')+'</dd></div>'+
  '<div><dt>风格预设</dt><dd>'+libraryVersion(catalogVersion,catalogUpdate,missingImages?' <span class="update-version">缺 '+missingImages+' 张图</span>':catalogError?'（离线）':'')+'</dd></div>'+
  '<div><dt>工作流库</dt><dd>'+libraryVersion(workflowVersion,workflowUpdate)+'</dd></div>'
 const refreshLibraries=$('#check-libraries')
 refreshLibraries.disabled=!librariesReady||!!libraryCheck
 refreshLibraries.onclick=()=>checkLibraries(true)
 const manage=$('#manage-libraries')
 manage.disabled=!librariesReady
 manage.textContent='管理内置库'
 manage.onclick=()=>showLibraries()
 manage.dataset.variant=pending.length?'primary':'secondary'
 const button=$('#check-update')
 button.hidden=!canCheckUpdates()
 button.onclick=changeVersion
 renderUpdateButton()
 $('#update-message').textContent=updateMessage
}
function renderUpdateButton(){
 const button=$('#check-update')
 if(!button)return
 button.disabled=!!updateBusy
 button.setAttribute('aria-busy',String(!!updateBusy))
 button.dataset.variant=release.version?'primary':'secondary'
 button.classList.toggle('downloading',updatePercent!=null)
 button.style.setProperty('--progress',(updatePercent??0)+'%')
 if(updatePercent!=null)button.textContent=updatePercent>=100?'正在校验…':updateBusy+' '+updatePercent+'%'
 else button.textContent=updateBusy||(release.ready?(windowsDesktop?'退出并安装':'重启并更新'):release.version?(windowsDesktop?'下载更新':'立即更新'):'检查更新')
}
async function changeVersion(action){
 if(updateBusy)return
 updateMessage=''
 let unsubscribe
 try{
  if(action==='check'||!release.version){
   updateBusy='正在检查…'
   renderAbout()
   release=await window.mygo.call('Updates.Check')
   if(!release.version)updateMessage=release.message||'已是最新版本'
  }else if(release.ready){
   if(!db||tabs.some(t=>t.failed)){
    updateMessage='工作流尚未保存，请先导出备份。'
    return
   }
   updateBusy=windowsDesktop?'正在打开安装程序…':'正在重启…'
   renderUpdateButton()
   const pending=await api('jobs')
   if(runningTab||descriptionRuns.size||assisting||(windowsDesktop&&(installingLibrary||$('#library-setup')||(await api('python/status')).phase==='working'))||pending.some(j=>['waiting','running'].includes(j.state))){
    updateMessage=windowsDesktop?'请先等待任务完成并关闭内置库窗口。':'还有任务运行中，请在完成后重启。'
    return
   }
   await window.mygo.call('Updates.Restart')
  }else if(release.version){
   updateBusy='正在下载'
   updatePercent=0
   renderAbout()
   unsubscribe=window.mygo.on('update-progress',p=>{
    updatePercent=p
    renderUpdateButton()
   })
   await window.mygo.call('Updates.Install',release.version)
   release.ready=true
   updateMessage=windowsDesktop?'校验通过，退出后将打开安装程序。':'校验通过，重启后生效。'
  }
 }catch(err){
  updateMessage='更新失败，点击重试。'+(err.message||err)
  if(action==='check'||action==='install')throw err
 }finally{
  unsubscribe?.()
  updatePercent=null
  updateBusy=''
  renderAbout()
 }
}
function modelValues(){
 const {model='',effort='',imageModel=''}=config
 return {model,effort,imageModel}
}
function writeModels(changes,models){
 if(Object.values(changes).some(value=>typeof value!=='string'))throw Error('模型参数需要字符串')
 const next={...config,...changes}
 if(changes.model!==undefined&&changes.model!==config.model&&changes.effort===undefined)next.effort=''
 if(changes.model!==undefined||changes.effort!==undefined){
  const selected=models.find(m=>next.model?m.id===next.model:m.default)
  if(next.model&&!selected)throw Error('模型不可用')
  if(next.effort&&!selected?.efforts.includes(next.effort))throw Error('推理强度不可用')
 }
 if(changes.imageModel!==undefined&&!['',...imageModels].includes(changes.imageModel))throw Error('生图模型不可用')
 localStorage.flowConfig=JSON.stringify(next)
 config=next
 renderGlobalModelName()
 if(active.graph.ns.some(n=>n.k==='resolution'))paintFeedback()
 return modelValues()
}
function apiHealth(profile){
 if(!profile?.configured)return {state:'idle',label:'待配置',detail:'填写并保存 API Key 后即可验证。'}
 const {connection,generation}=profile.health||{}
 if(connection&&(!generation||connection.time>=generation.time)){
  const {time,error}=connection
  if(!connection.ok)return {state:'error',label:/返回 401/.test(error)?'Key 无效':/返回 403/.test(error)?'无权读取模型':'验证失败',detail:error,time}
  if(!profile.model)return {state:'connected',label:'已连接',detail:'请选择生图模型。',time}
  if(!connection.listed)return {state:'warning',label:'已连接',detail:'列表中未找到当前生图模型。',time}
  return {state:'connected',label:'API 已连接',detail:'',time}
 }
 if(generation?.ok)return {state:'verified',label:'生图已验证',detail:'',time:generation.time}
 if(generation)return {state:'error',label:'最近生图失败',detail:'在生成历史查看错误。',time:generation.time}
 return {state:'idle',label:'已保存，待验证',detail:''}
}
function renderApiHealth(box,profile){
 if(!box)return
 const health=apiHealth(profile)
 box.dataset.state=health.state
 const date=health.time?new Date(health.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):''
 box.innerHTML='<div><strong>'+esc(health.label)+'</strong>'+(date?'<time>'+esc(date)+'</time>':'')+'</div>'+(health.detail?'<p>'+esc(health.detail)+'</p>':'')
}
async function loadApiCapabilities(){
 const r=await api('image-api/status')
 appVersion=desktopVersion(r)
 depthAvailable=r.depthRebuild
 localGifAvailable=r.localGif
 if(config.accessMode==='api'){
  gifAvailable=r.localGif
  contentReviewAvailable=true
 }
 uiLayoutAvailable=r.uiPlanning
 syncGifControls()
 if(panel==='about')renderAbout()
}
function paintApiAccess(){
 const status=$('#status')
 const isApi=config.accessMode==='api'
 status.dataset.access=isApi?'api':'codex'
 if(!isApi)return
 const profile=apiConfig?.profiles[apiConfig.baseUrl]
 const health=apiHealth(profile)
 status.dataset.apiHealth=health.state
 const label=health.label.startsWith('API ')?health.label:'API '+health.label
 $('#account').textContent=label
 status.title=profile?.configured?(apiConfig.baseUrl||'OpenAI 官方')+' · '+profile.model+'\n'+health.detail:health.detail
 status.setAttribute('aria-label',label+'，打开模型面板')
 const card=$('#api-health')
 if(card)renderApiHealth(card,apiConfig?.profiles[card.dataset.profile])
}
async function readApiSettings(){
 apiConfig=await api('image-api/settings')
 paintApiAccess()
 renderGlobalModelName()
 return apiConfig
}
function normalizeApiField(value){
 value=value.trim().replace(/\/+$/,'')
 if(!value)return ''
 try{
  const url=new URL(value)
  const base=url.origin+(url.pathname==='/'?'/v1':url.pathname)
  return base==='https://api.openai.com/v1'?'':base
 }catch{return value}
}
async function renderApiForm(box){
 const fallback='gpt-image-2.6-flare'
 box.innerHTML=loadingRows('正在读取 API 配置',2)
 let settings
 try{settings=await readApiSettings()}
 catch(err){if(box.isConnected)box.textContent=err.message;return}
 if(!box.isConnected)return
 const qualities=[['auto','自动'],['low','低'],['medium','中'],['high','高'],['xhigh','超高'],['max','最高']]
 const strengths=['','none','minimal','low','medium','high','xhigh']
 const picker=(label,field)=>'<div class="api-field">'+label+'<div data-api-pick="'+field+'"></div>'+
  '<input class="input" aria-label="'+label+'" name="'+field+'" autocomplete="off" spellcheck="false" placeholder="填写模型 ID"></div>'
 const setting=(label,field)=>'<div class="api-field">'+label+'<div data-api-pick="'+field+'"></div>'+
  '<input type="hidden" name="'+field+'"></div>'
 box.innerHTML='<div id="api-health" class="api-health" role="status"></div><form class="image-api-form"><label>Base URL'+
  '<input class="input" name="baseUrl" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://api.openai.com/v1"></label>'+
  '<div class="api-key-row"><div class="api-key-title"><label for="image-api-key">API Key</label>'+
  '<button class="btn" type="button" data-variant="ghost" data-clear-key>移除</button></div>'+
  '<div class="api-secret"><input class="input" id="image-api-key" name="key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false">'+
  '<button type="button" data-reveal-key aria-label="显示 API Key" aria-pressed="false">'+icon('eye')+'</button></div></div>'+
  '<div class="api-section-heading"><strong>模型设置</strong><button class="btn" type="button" data-variant="ghost" data-test-api>'+icon('refresh')+'刷新模型</button></div>'+
  picker('调度模型','textModel')+picker('生图模型','model')+
  '<div class="api-model-options">'+setting('推理强度','effort')+setting('画质','quality')+'</div>'+
  '<div class="image-api-controls"><button class="btn" type="button" data-variant="secondary" data-verify-key title="请求模型列表，不生成图片">验证 Key</button>'+
  '<button class="btn" type="submit">保存配置</button></div><p role="status" class="api-form-status"></p></form>'
 const form=box.querySelector('form'),{baseUrl,key,model,quality,textModel,effort}=form.elements
 const status=form.querySelector('[role=status]'),test=form.querySelector('[data-test-api]'),clear=form.querySelector('[data-clear-key]')
 const card=box.querySelector('#api-health'),verify=form.querySelector('[data-verify-key]'),eye=form.querySelector('[data-reveal-key]')
 let revealedSaved=false,hideTimer,revealId=0
 function reveal(visible){
  clearTimeout(hideTimer)
  if(!visible){
   revealId++
   if(revealedSaved)key.value=''
   revealedSaved=key.readOnly=false
  }else hideTimer=setTimeout(()=>reveal(false),15000)
  key.type=visible?'text':'password'
  eye.innerHTML=icon(visible?'eyeOff':'eye')
  eye.setAttribute('aria-pressed',String(visible))
  eye.title=visible?'隐藏 API Key':'显示 API Key'
  eye.setAttribute('aria-label',eye.title)
 }
 eye.onclick=async()=>{
  if(key.type==='text')return reveal(false)
  if(key.value)return reveal(true)
  const profile=settings.profiles[selected]
  if(!profile?.configured){key.focus();return}
  if(!window.mygo?.call||selected!==settings.baseUrl){status.textContent='请在桌面应用中查看当前已启用的 Key。';return}
  const id=++revealId
  try{
   const value=await window.mygo.call('Storage.RevealAPIKey',profile.revision)
   if(id!==revealId||!box.isConnected||!form.isConnected||key.value||document.hidden)return
   key.value=value
   revealedSaved=key.readOnly=true
   reveal(true)
  }catch{if(id===revealId)status.textContent='无法查看 Key，请重新打开模型面板。'}
 }
 key.oninput=()=>{revealId++;if(!key.value)reveal(false)}
 const hideKey=()=>reveal(false)
 const observer=new MutationObserver(()=>{
  if(form.isConnected)return
  hideKey()
  window.removeEventListener('blur',hideKey)
  observer.disconnect()
 })
 observer.observe(document.body,{subtree:true,childList:true})
 window.addEventListener('blur',hideKey)
 baseUrl.addEventListener('input',hideKey)
 const lockControls=busy=>form.querySelectorAll('button,input').forEach(control=>control.disabled=busy)
 const imageLike=id=>/(image|dall.?e|flux|seedream|stable.diffusion|sdxl|ideogram|imagen|recraft)/i.test(id)
 function choose(input,label,items,value,onChange){
  const slot=form.querySelector('[data-api-pick="'+input.name+'"]')
  if(!items.length){slot.replaceChildren();slot.hidden=true;return}
  const labels=new Map(items)
  slot.hidden=false
  slot.innerHTML=dropdown(label,value,options(value,[...labels.keys()],v=>labels.get(v)),'',labels.get(value))
  slot.firstElementChild.onchange=e=>onChange(e.detail.value)
 }
 function fillPickers(profile){
  const models=profile?.health?.connection?.models||[]
  for(const [input,label,items] of [[model,'生图模型',models.slice().sort((a,b)=>Number(imageLike(b))-Number(imageLike(a))||a.localeCompare(b))],
   [textModel,'调度模型',models.slice().sort((a,b)=>Number(imageLike(a))-Number(imageLike(b))||a.localeCompare(b))]]){
   const known=items.includes(input.value)
   input.hidden=items.length>0&&(known||!input.value)
   choose(input,label,items.length?[['','选择模型'],...items.map(id=>[id,id]),['__custom__','手动填写']]:[],
    known?input.value:input.value?'__custom__':'',value=>{
     input.hidden=value!=='__custom__'
     if(input.hidden)input.value=value
     else queueMicrotask(()=>input.focus())
    })
  }
 }
 let selected
 const update=(force=false)=>{
  const next=normalizeApiField(baseUrl.value)
  if(next===selected&&!force)return
  selected=next
  const saved=settings.profiles[next]
  card.dataset.profile=next
  renderApiHealth(card,saved)
  key.value=''
  reveal(false)
  key.placeholder=saved?.configured?'********************':'输入 API Key'
  clear.hidden=!saved?.configured
  model.value=saved?.model??(next?'':fallback)
  textModel.value=saved?.textModel||''
  effort.value=saved?.effort||''
  quality.value=saved?.quality||'auto'
  choose(effort,'推理强度',strengths.map(v=>[v,v||'默认']),effort.value,v=>effort.value=v)
  choose(quality,'画质',qualities,quality.value,v=>quality.value=v)
  fillPickers(saved)
  clear.disabled=!saved?.configured
  status.textContent=''
 }
 baseUrl.value=settings.baseUrl
 update(true)
 baseUrl.addEventListener('change',()=>update())
 const action=async kind=>{
  if(normalizeApiField(baseUrl.value)!==selected)update()
  reveal(false)
  const draftKey=key.value.trim()
  lockControls(true)
  const checking=kind==='test'||kind==='verify'
  status.textContent=kind==='verify'?'正在验证 Key…':kind==='test'?'正在刷新模型…':'正在保存…'
  try{
   if(checking){
    const profile=settings.profiles[selected]
    if(!draftKey&&(!profile?.configured||selected!==settings.baseUrl))throw Error('请先输入 API Key 或保存当前配置。')
    const result=await api('image-api/check',draftKey?{baseUrl:selected,key:draftKey,model:model.value.trim()}:{revision:profile.revision})
    if(draftKey){
     const draft={configured:true,model:model.value.trim(),health:{connection:{...result,time:Date.now()}}}
     renderApiHealth(card,draft)
     fillPickers(draft)
    }
    status.textContent=(kind==='verify'?'连接成功，已获取 ':'已刷新 ')+result.models.length+' 个模型。'
   }else{
    settings=apiConfig=await api('image-api/settings',{baseUrl:baseUrl.value,model:model.value.trim(),quality:quality.value,
     key:key.value.trim(),textModel:textModel.value.trim(),effort:effort.value,clearKey:kind==='clear'})
    baseUrl.value=settings.baseUrl
    paintApiAccess()
    update(true)
    status.textContent=kind==='clear'?'已移除此地址的 Key。':'已保存到本机。'
   }
  }catch(err){
   status.textContent=err.message
   if(checking&&draftKey)renderApiHealth(card,{configured:true,health:{connection:{ok:false,error:err.message}}})
  }
  finally{
   if(checking&&!draftKey)try{settings=await readApiSettings();fillPickers(settings.profiles[selected])}catch{}
   lockControls(false)
   clear.disabled=!settings.profiles[selected]?.configured
  }
 }
 verify.onclick=()=>{if(form.checkValidity())action('verify')}
 form.onsubmit=e=>{e.preventDefault();action('save')}
 test.onclick=()=>{if(form.checkValidity())action('test')}
 clear.onclick=async()=>{
  if(await ask('只移除当前 API 地址的 Key，不会影响其他地址。','移除 Key'))action('clear')
 }
}
function renderImageModel(){
 const box=$('#image-model')
 if(!box)return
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
  writeModels({imageModel:e.target.value==follow?'':e.target.value})
  renderImageModel()
 }
}
async function loadModels(){
 const box=$('.model-settings')
 box.innerHTML=loadingRows('正在读取 Codex 模型',2)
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
   writeModels({model},models)
   render()
  }
  $('#effort').onchange=e=>{
   writeModels({effort:e.target.value=='默认'?'':e.target.value},models)
  }
 }
 render()
}
function nodeSearchText(kind){
 return (kinds[kind][0]+' '+kind+(kind==='extract'?' 提取风格 风格提取 迁移 transfer':'')).toLowerCase()
}
function canvasMatches(query){
 const number=/^#?(\d+)$/.exec(query)
 if(number)return g.ns.filter(n=>n.id===Number(number[1]))
 return g.ns.filter(n=>String(n.title??'').normalize('NFKC').toLowerCase().includes(query)||nodeSearchText(n.k).includes(query))
}
function loadingRows(label,count=5){
 const row='<div aria-hidden="true"><span class="skeleton"></span><span class="skeleton"></span><span class="skeleton"></span></div>'
 return '<div class="loading-rows" role="status" aria-label="'+esc(label)+'">'+row.repeat(count)+'</div>'
}
function show(key,preserveCenter=true){
 clearTimeout(jobClock)
 closeSelect()
 const center=canvasCenter()
 $('#queueBtn').classList.toggle('active',key=='queue')
 panel=key;side.hidden=!key;all('nav [data-panel]').forEach(b=>b.classList.toggle('active',key==b.dataset.panel))
 const shift=canvasCenter()-center
 if(preserveCenter&&shift){
  x+=shift
  moveViewport()
 }
 if(!key)return
 side.innerHTML='<h3>'+(key==='queue'?'任务队列':$('nav [data-panel].active').title)+'<em></em><button>'+icon('close')+'</button></h3><div class="panel-body"></div>'
 const content=side.querySelector('.panel-body')
 const closePanel=side.querySelector('button')
 closePanel.title='关闭面板'
 closePanel.onclick=()=>show('')
 function button(label,fn,i,parent=content){let b=document.createElement('button');b.innerHTML=(i?icon(i):'')+esc(label);b.onclick=fn;parent.append(b);return b}
 function html(s){content.insertAdjacentHTML('beforeend',s)}
 if(key=='nodes'){
 html('<input class="input" type="search" id="search" aria-label="搜索节点名称、类型或编号" aria-keyshortcuts="Meta+F Control+F" placeholder="搜索节点名、类型或编号（如 #3）">'+
  '<section id="canvasMatches" hidden></section><h4 id="addHeading" hidden>添加节点</h4>')
 const search=$('#search'),matches=$('#canvasMatches')
 for(const [k,[title,symbol]] of Object.entries(kinds)){
  const entry=button(title,()=>k==='extract'?openStyleNode(''):add(k),symbol)
  nodeEntryTip(entry,k)
  bindNodeDrag(entry,k)
  if(betaKind(k))entry.insertAdjacentHTML('beforeend',psdBeta)
  entry.dataset.search=nodeSearchText(k)
 }
 search.oninput=event=>{
  const query=search.value.normalize('NFKC').trim().toLowerCase()
  const entries=all('[data-search]')
  for(const b of entries)b.hidden=!b.dataset.search.includes(query)
  const results=query?canvasMatches(query):[]
  $('#addHeading').hidden=!query||entries.every(b=>b.hidden)
  matches.hidden=!query
  matches.innerHTML=results.length?'<h4>当前画布 · 点击定位</h4>':'<p>画布中没有匹配的节点</p>'
  for(const n of results){
   const [type,symbol]=kinds[n.k]
   const entry=button('#'+n.id+' '+(n.title||type),()=>locateNode(n),symbol,matches)
   entry.title='定位到 '+type+' #'+n.id
  }
  if(event)content.scrollTop=0
 }
 search.onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing||e.metaKey||e.ctrlKey||!search.value.trim())return
  e.preventDefault()
  matches.querySelector('button')?.click()
 }
 }
 if(key=='flows'){
 const tools=document.createElement('div')
 tools.className='flow-tools toolRow'
 button('保存',storeFlow,'save',tools).title=windowsDesktop?'保存当前工作流 Ctrl+S':'保存当前工作流 ⌘S'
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
 html('<div class="template-header">内置工作流<span id="template-count"></span>'+
  '<button id="refresh-workflows" aria-label="更新工作流库">'+icon('refresh')+'</button></div>'+
  '<label class="template-search">'+icon('search')+'<input class="input" id="flow-search" type="search" aria-label="搜索模板" placeholder="搜索模板或风格"></label>'+
  '<div class="template-list"></div>')
 $('#refresh-workflows').onclick=updateWorkflows
 renderTemplateList()
 }
 if(['history','queue'].includes(key)){
 if(key==='queue'){
  const stopButton=button('停止整个工作流',()=>{stopWorkflow();list()})
  stopButton.id='stopWorkflow'
  stopButton.hidden=true
 }
 if(key==='history'){
  html('<div class="history-tools"><input id="historySearch" class="input" type="search" aria-label="搜索生成历史" placeholder="工作流、提示词或文件">'+
   dropdown('任务状态','',options('',['','done','error','cancel'],v=>({'':'全部',done:'完成',error:'失败',cancel:'已取消'})[v]),'id="historyState"','全部')+'</div>')
  $('#historySearch').oninput=$('#historyState').onchange=()=>{
   const box=$('#list')
   box.scrollTop=0
   delete box.dataset.limit
   list()
  }
 }
 html('<div id="list"></div>')
 const box=$('#list')
 if(jobs.length||tasks.length||runningTab)list()
 else box.innerHTML=loadingRows(key==='queue'?'正在加载任务队列':'正在加载生成历史')
 refresh().catch(err=>{
  if(!box.isConnected||panel!==key)return
  if(box.querySelector('.loading-rows'))box.textContent='读取任务失败 · '+err.message
  else toast('刷新任务失败 · '+err.message)
 })
 }
 if(key==='models'){
 const isApi=config.accessMode==='api'
 html('<div class="access-capsule" role="group" aria-label="模型接入方式">'+
  '<button type="button" data-access-pick="codex" aria-pressed="'+!isApi+'">Codex 接入</button>'+
  '<button type="button" data-access-pick="api" aria-pressed="'+isApi+'">API 接入</button></div>')
 for(const button of content.querySelectorAll('[data-access-pick]'))button.onclick=()=>{
  if(config.accessMode===button.dataset.accessPick)return
  config.accessMode=button.dataset.accessPick
  localStorage.flowConfig=JSON.stringify(config)
  if(config.accessMode==='api'){
   paintApiAccess()
   loadApiCapabilities().catch(err=>toast(err.message))
  }else{
   $('#status').dataset.access='codex'
   $('#account').textContent='检查连接…'
   check()
  }
  draw(false)
  show('models')
 }
 if(isApi){
  html('<section id="image-api-panel"></section>')
  renderApiForm($('#image-api-panel'))
 }else{
 html('<section class="account-card"><button id="refresh-account" class="btn" data-size="icon-sm" data-variant="ghost" aria-label="刷新账号和模型">'+icon('refresh')+'</button>'+
  '<div id="accountDetails" class="copyable"></div><div id="tokens" class="copyable" hidden></div></section>'+
  '<div class="model-settings"></div><div id="image-model"></div>')
 const refresh=$('#refresh-account')
 refresh.onclick=async()=>{
  refresh.disabled=true
  const wasOnline=!!$('#status.online')
  try{if(await check()&&wasOnline&&refresh.isConnected)await loadModels()}finally{refresh.disabled=false}
 }
 renderAccount()
 showTokens()
 renderImageModel()
 if($('#status.online'))loadModels()
 }
 }
 if(key=='settings'){
 html('<div class="storage-heading">图片保存位置'+
  '<button hidden id="reset-folder" data-tip="恢复默认目录" aria-description="后续图片将保存到默认目录，已保存的文件留在原处。">恢复默认</button></div>'+
  '<div class="storage-setting">'+icon('folder')+'<span id="folder-name" data-tip="图片保存位置" aria-description="正在读取保存目录。" class="copyable">读取中…</span>'+
  '<button id="open-folder" aria-label="打开目录" data-tip="打开目录" aria-description="在 '+fileManager+' 中打开当前保存目录。">'+icon('folderSearch')+'</button>'+
  '<button id="choose-folder" data-tip="选择保存目录" aria-description="为后续生成的图片选择保存位置，已有文件不会移动。">浏览</button></div>'+
  '<div class="storage-stats" aria-live="polite"><span data-tip="文件数量" aria-description="统计当前目录中的可见文件，不包含子目录里的文件。">共 <span id="folder-count">…</span> 个文件</span>'+
  '<span data-tip="图片占用" aria-description="统计当前目录中图片和动图的大小。">图片占用 <span id="folder-size">…</span></span></div>')
 setupStorage()
 setupPreferences(content)
 }
 if(key==='about'){
 html('<div class="about-brand"><img src="native/brand/mark.svg" alt=""><strong>Codex PixFlow</strong></div>'+
  '<p class="about-intro">在画布上连接提示词和参考图，用 Codex 批量生成、编辑和导出图片。</p>'+
  '<dl class="about-versions copyable"></dl>'+
  '<button class="btn download-fill" id="check-update" data-variant="secondary"></button><p id="update-message" role="status"></p>'+
  '<h4 class="about-libraries">内置库<button id="check-libraries" title="检查内置库更新" aria-label="检查内置库更新">'+icon('refresh')+'</button></h4><dl class="about-versions library-versions copyable"></dl>'+
  '<button id="manage-libraries" class="btn" data-variant="secondary"></button>')
 renderAbout()
 }
}
all('nav [data-panel]').forEach(b=>b.onclick=()=>show(panel==b.dataset.panel?'':b.dataset.panel))
$('#queueBtn').onclick=()=>show(panel=='queue'?'':'queue')
$('#status').onclick=()=>show(panel==='models'?'':'models')
window.onkeydown=e=>{
 let k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
 if(document.body.inert||$('dialog[open]')||e.defaultPrevented||drag)return
 // The desktop menu owns this shortcut on macOS. Browser hosts may reserve it themselves.
 if(mod&&k==='w'&&!e.shiftKey&&!e.altKey&&!e.isComposing&&(windowsDesktop||!window.mygo?.call)){
  if(tabs.length>1||!blankWorkflow(active)||active.baselineTask||active.undo.length||active.failed){
   e.preventDefault()
   void closeTab(active)
  }
  return
 }
 const page=$('.studio:not([inert])')
 if(page){
  if(mod&&k==='z'&&!e.shiftKey&&!e.altKey&&!e.isComposing){
   const undo=page.querySelector('[data-do=undo]')
   if(!undo||e.target.closest('input,textarea:not([data-fresh]),[contenteditable]'))return
   e.preventDefault()
   undo.click()
  }
  if(k==='escape'){
   const more=page.querySelector('.assetActions details[open]')
   if(!menu.hidden){menu.hidden=true;page.focus()}
   else if(more){more.open=false;more.querySelector('summary').focus()}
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
 if(mod&&k=='enter'){e.preventDefault();$('#run').click();return}
 if(e.target.closest('textarea,input,[contenteditable],.select:has([aria-expanded=true])'))return
 if(mod&&k==='f'&&!e.shiftKey&&!e.altKey&&!e.isComposing){
  e.preventDefault()
  menu.hidden=true
  if(panel!=='nodes')show('nodes')
  $('#search').focus()
  $('#search').select()
  return
 }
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
   entries=saved.map(({id,source,baseline})=>({id,source,baseline,read:store.get(id)}))
  }
  tx.onabort=failed
  tx.oncomplete=()=>{
   if(manifest.result&&entries.some(e=>!e.read.result))return failed()
   for(const key of bookmarks.result)collectionKeys.add(key)
   tabs=entries.map(e=>workflowTab(e.read.result?restore(e.read.result):g,e.id,e.source,e.baseline))
   document.body.inert=false
   db=req.result
   if(!prefs.restore&&manifest.result&&!pending){
    // Preserve draft tabs. Reuse a blank tab instead of creating one on every launch.
    const blank=tabs.find(t=>!t.graph.ns.length&&!t.graph.groups?.length&&!t.source)
    if(blank)activate(blank)
    else newFlow()
   }else activate(tabs.find(t=>t.id===manifest.result?.active)||tabs[0])
   if(!manifest.result){
    if(entries[0].read.result)save()
    else starterTab=active
    tryStarter()
   }
   resumeDescriptions()
   followResolutionCanvases()
   if(pending){
    const record=pending.result
    const owner=tabs.find(tab=>tab.id===record?.tabId)
    if(owner){
     const jobId=record.requestId===token.requestId?token.jobId:null
     run({owner,recovery:{...record,key:token.key,jobId,stopped:token.stopped}})
    }else{
     sessionStorage.removeItem('flowRun')
     toast('未找到原工作流，请在队列或历史中查看任务')
    }
   }
  }
 }
}
$('#libraryOpen').onclick=()=>assetLibrary().catch(err=>toast(err.message))
function finishImageLoad(e){
 const img=e.target
 if(img.tagName!=='IMG')return
 if(e.type==='error'&&img.hasAttribute('data-original-only')){
  img.outerHTML=missingStyleCover(!!img.closest('.style-grid'))
  return
 }
 if(!img.hasAttribute('data-loading'))return
 if(e.type==='error'&&img.dataset.fallback){
  const fallback=img.dataset.fallback
  delete img.dataset.fallback
  img.classList.remove('original-cover')
  if(img.alt)img.alt='本地风格示意'
  img.src=fallback
  return
 }
 img.removeAttribute('data-loading')
 if(e.type==='error'){
  img.alt='暂无预览'
  img.title=img.matches('.browse-styles img,.style-grid img')?'预览图未能加载，请联网后重新打开风格库':'图片加载失败，请检查原图'
  if(img.matches('.preview'))img.parentElement.dataset.error=img.alt
 }else img.removeAttribute('title')
}
document.addEventListener('load',finishImageLoad,true)
document.addEventListener('error',finishImageLoad,true)
document.body.inert=true
loadPreferences()
restoreNodes().then(()=>{
 loadWorkspace()
 checkWorkspaceOrigin()
 initLibraries()
})
if(config.accessMode==='api')readApiSettings().catch(()=>paintApiAccess())
;(config.accessMode==='api'?loadApiCapabilities().catch(()=>{}):check()).then(()=>{if(prefs.updates&&canCheckUpdates()&&!updateMessage&&!release.version)changeVersion()})
refresh().catch(err=>console.error('读取任务失败',err))
setInterval(()=>{
 if(!runningTab&&jobs.some(inProgress))refresh('active').catch(err=>console.error('同步队列失败',err))
},2500)
