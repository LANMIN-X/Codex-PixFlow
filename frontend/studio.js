// Transcribed text can itself contain “色卡：”. Only the final palette is editable.
function paletteStart(text){
 return Math.max(text.lastIndexOf('色卡：'),text.lastIndexOf('色卡:'))
}
function palette(text){
 const start=paletteStart(text)
 if(start<1||!text.slice(0,start).trim())return []
 const colors=text.slice(start+3).trim()
 const parts=colors.split('、').map(v=>v.trim().match(/^([^#\n]+?)\s*(#[0-9a-f]{6})$/i))
 if(parts.length!==7||parts.some(p=>!p))return []
 return parts.map(p=>({name:p[1].trim(),hex:p[2].toUpperCase()}))
}
function swatches(text){
 return palette(text).map(({name,hex},i)=>`<button type="button" data-color-index="${i}" style="background:${hex}" title="${esc(name)} ${hex}" aria-label="${esc(name)} ${hex}"></button>`).join('')
}
function openColorEditor(button){
 const root=button.closest('.recipeNode'),n=get(button)
 const index=+button.dataset.colorIndex
 const {name,hex}=palette(n.text)[index]
 const editor=root.querySelector('.colorEditor')
 for(const tile of root.querySelectorAll('[data-color-index]'))tile.classList.toggle('editing',tile===button)
 editor.hidden=false
 editor.innerHTML='<span></span><input class="input" aria-label="HEX 色值" maxlength="7" spellcheck="false">'+
  ['红','绿','蓝'].map((label,i)=>'<label>'+'RGB'[i]+'<input type="range" aria-label="'+label+'色通道" min="0" max="255"><output></output></label>').join('')
 const field=editor.querySelector('.input'),channels=[...editor.querySelectorAll('[type=range]')]
 editor.querySelector('span').textContent=name
 function preview(color){
  const rgb=color.slice(1).match(/../g).map(v=>parseInt(v,16))
  field.value=color
  button.style.background=color
  channels.forEach((slider,i)=>{
   const stop=v=>'rgb('+rgb.map((c,k)=>i===k?v:c).join(',')+')'
   slider.style.setProperty('--track','linear-gradient(to right,'+stop(0)+','+stop(255)+')')
   slider.value=slider.nextElementSibling.value=rgb[i]
  })
 }
 function commit(){
  const color=field.value
  if(color===palette(n.text)[index].hex)return
  const next=editColor(n.text,index,color)
  log()
  n.text=next
  root.querySelector('textarea').value=next
  button.title=name+' '+color
  button.setAttribute('aria-label',button.title)
  refreshCollections(root)
  refreshPreset(root,n)
  save()
 }
 field.onchange=()=>{
  if(!/^#?[0-9a-f]{6}$/i.test(field.value)){
   toast('请输入六位 HEX 色值，例如 #35A7FF')
   preview(palette(n.text)[index].hex)
   return
  }
  preview('#'+field.value.slice(-6).toUpperCase())
  commit()
 }
 field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();field.blur()}}
 for(const slider of channels){
  slider.oninput=()=>preview('#'+channels.map(c=>Number(c.value).toString(16).padStart(2,'0')).join('').toUpperCase())
  slider.onchange=commit
 }
 preview(hex)
 field.select()
 lines()
}
function presetSelector(n){
 if(!Object.keys(styleExamples).length)return '<button data-act="retryStyles">重新加载预设</button>'
 const selected=Object.keys(styleExamples).find(k=>styleExamples[k]===n.text)||(n.text?'自定义':'选择预设')
 return '预设风格'+dropdown('预设风格',selected,options(selected,Object.keys(styleExamples)),'data-style-key="example"')
}
function refreshPreset(root,n){
 root.querySelector('.recipeHeading').innerHTML=presetSelector(n)
}
function editColor(text,index,value){
 const colors=palette(text)
 colors[index].hex=value.toUpperCase()
 return text.slice(0,paletteStart(text)).trim()+'\n色卡：'+colors.map(c=>c.name+' '+c.hex).join('、')
}
const defaultRole='整体'
const defaultScope=['媒介','配色','构图','光影','材质','镜头','氛围']
const copyScopes=['文字排版','文案']
const copyOutput='文字排版与文案'
const scopeOptions=[...defaultScope,'人物造型','UI 布局','文字排版']
function validateScopes(selected,options,label){
 if(!Array.isArray(selected)||selected.some(k=>!options.includes(k))||new Set(selected).size!==selected.length)throw Error(label+'无效')
 if(selected.includes('文案')&&!selected.includes('文字排版'))throw Error('文案必须与文字排版一起提取')
}
function selectedScopes(root,changed){
 if(changed.value==='全部')return []
 if(changed.value==='文案'&&changed.checked)root.querySelector('input[value="文字排版"]').checked=true
 if(changed.hasAttribute('data-describe')&&changed.value==='文字排版'&&!changed.checked)root.querySelector('input[value="文案"]').checked=false
 return [...root.querySelectorAll('input:checked')].map(el=>el.value).filter(k=>k!=='全部')
}
const analysisFilter=typeof analysisRules==='undefined'?null:{
 ignored:new RegExp(analysisRules.ignored,'gu'),blocked:new RegExp(analysisRules.blocked,'u')
}
function checkAnalysis(text,id){
 if(!analysisFilter)throw Error('未加载图片分析检查规则，请重新打开 PixFlow')
 const normalized=text.normalize('NFKC').toLowerCase().replace(analysisFilter.ignored,'')
 if(!analysisFilter.blocked.test(normalized))return
 if(id==null)throw Error(analysisRules.error)
 throw Object.assign(Error('节点 #'+id+' 含不适合的描述，请重新分析或修改后再运行。'),{nodeId:id})
}
async function assist(mode,text='',sources=[],settings=config,scope){
 const {model='',effort=''}=settings
 const images=sources.length?await analysisImages(sources):{}
 const result=await api('assist',{mode,text,...images,model,effort,scope})
 if(mode==='style')checkAnalysis(result.text)
 if(mode==='style'&&scope.includes('配色')&&!palette(result.text).length)throw Error('提取结果缺少七个具名色值，请重新提取')
 return result
}
function checkSize(w,h){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>32000000||Math.max(w,h)>12000)throw Error('画布限 3200 万像素，单边 1–12000')
}
function surface(w,h){
 checkSize(w,h)
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
async function loadBitmap(src){
 const img=new Image()
 img.src=src
 try{await img.decode()}catch{throw Error('无法读取图片，请检查原图')}
 return img
}
async function raster(src){
 const im=await loadBitmap(src),c=surface(im.width,im.height)
 c.getContext('2d').drawImage(im,0,0)
 return c
}
function saveBlob(blob,name){
 const url=URL.createObjectURL(blob)
 download(url,name)
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function studioPage(title,actions,body,previous=$('#workbench')){
 if(previous.inert)throw Error('已有打开的页面')
 const origin=document.activeElement
 const page=document.createElement('section')
 page.className='studio'
 page.tabIndex=-1
 page.setAttribute('role','dialog')
 page.setAttribute('aria-modal','true')
 page.setAttribute('aria-label',title)
 page.innerHTML=`<div class="studioDrawer">
  <div class="titlebar studioTop"><h1>${esc(title)}</h1><span role="status"></span>${actions}<button data-do="exit" aria-label="关闭${esc(title)}">${icon('close')}</button></div>
  ${body}</div>`
 previous.inert=true
 document.body.append(page)
 page.focus({preventScroll:true})
 const lifetime=new AbortController()
 function exit(){
  if(lifetime.signal.aborted)return
  lifetime.abort()
  const drawer=page.firstElementChild
  drawer.inert=true
  page.classList.add('closing')
  function finish(){
   page.remove()
   previous.inert=false
   if(origin?.isConnected)origin.focus({preventScroll:true})
  }
  const slide=drawer.getAnimations().find(a=>a.transitionProperty==='transform')
  if(slide)slide.finished.then(finish,finish)
  else finish()
 }
 return {page,exit,signal:lifetime.signal}
}
function action(key,title,symbol){
 return `<button class="btn" data-size="sm" data-variant="secondary" data-do="${key}">${symbol?icon(symbol):''}${esc(title)}</button>`
}
function bindDrawer(page){
 const drawer=page.firstElementChild,bar=drawer.querySelector('.studioTop')
 const close=bar.querySelector('[data-do=exit]')
 let pull=null
 bar.onpointerdown=e=>{
  if(pull||e.button!==0||e.target.closest('button,[role=status]:not(:empty)'))return
  bar.setPointerCapture(e.pointerId)
  pull={id:e.pointerId,y:e.clientY}
 }
 bar.onpointermove=e=>{
  if(e.pointerId!==pull?.id)return
  const distance=Math.max(0,e.clientY-pull.y)
  drawer.classList.add('pulling')
  drawer.style.setProperty('--pull',distance+'px')
 }
 bar.onpointerup=bar.onlostpointercapture=e=>{
  if(e.pointerId!==pull?.id)return
  const dismiss=e.type==='pointerup'&&e.clientY-pull.y>=Math.min(100,drawer.clientHeight*.2)
  pull=null
  drawer.classList.remove('pulling')
  drawer.style.removeProperty('--pull')
  if(dismiss)close.click()
 }
}
function dispatchStudio(page,handlers){
 bindDrawer(page)
 const status=page.querySelector('[role=status]')
 let busy=false,backdrop=false
 page.onpointerdown=e=>{backdrop=e.target===page&&e.button===0}
 page.onclick=async e=>{
  if(busy||page.classList.contains('closing'))return
  const button=e.target.closest('[data-do]')
  const key=backdrop&&e.target===page?'exit':button?.dataset.do
  if(!key||!handlers[key])return
  busy=true
  status.textContent='处理中…'
  try{
   const message=await handlers[key](button)
   status.textContent=typeof message==='string'?message:''
  }catch(err){status.textContent=err.message}
  finally{busy=false}
 }
}
function fileInput(multiple=false){
 return new Promise(resolve=>{
  const input=document.createElement('input')
  input.type='file';input.accept='image/png,image/jpeg,image/webp';input.multiple=multiple
  input.oncancel=()=>resolve([])
  input.onchange=()=>resolve([...input.files])
  input.click()
 })
}
async function fileImage(file,asReference=false){
 if(typeof file==='string'){
  const url=new URL(file,location.href)
  if(url.protocol!=='data:'&&url.origin!==location.origin)throw Error('图片来源无效')
  const response=await fetch(url)
  if(!response.ok)throw Error('原图不可用')
  file=await response.blob()
 }
 if(!supportedImageType(file.type,asReference))
  throw Error(asReference?'请选择 PNG、JPEG、WebP 或 GIF':'请选择 PNG、JPEG 或 WebP')
 if(asReference&&file.type!=='image/gif'){
  const response=await fetch('/reference-image',{method:'POST',body:file,headers:{'X-Image-Limit':String(prefs.limit)}})
  if(!response.ok)throw serviceError(await response.json(),response.status,'图片转换失败')
  file=await response.blob()
  if(file.type!=='image/webp'||!file.size)throw Error('未收到有效的 WebP 图片')
 }else if(file.size>30000000){
  throw Error(file.type==='image/gif'?'GIF 动图请控制在 30 MB 以内':'请选择 30 MB 以内的 PNG、JPEG 或 WebP')
 }
 return read(file)
}
function supportedImageType(type,allowGif){
 return ['image/png','image/jpeg','image/webp'].includes(type)||allowGif&&type==='image/gif'
}

function reuseGraph(name,prompt,params){
 const graph={name,ns:[],links:[]}
 function put(k,x,y,props){
  const item=Object.assign(node(k,x,y,graph.ns.length+1),props)
  graph.ns.push(item)
  return item
 }
 const text=put('text',0,0,{text:prompt})
 const gen=put('gen',425,0,{ratio:'自动',...params})
 graph.links.push([text.id,gen.id,0])
 syncPreviews(graph,gen)
 openTab(graph)
}
// Node bookmarks can be restored from keys alone, without loading image copies.
const collectionPrefix='asset:node:',collectionKeys=new Set(),collectionCache=new WeakMap()
async function sha256(value){
 const data=typeof value==='string'?new TextEncoder().encode(value):value
 const hash=await crypto.subtle.digest('SHA-256',data)
 return btoa(String.fromCharCode(...new Uint8Array(hash)))
}
async function collectionKey(type,value){
 return collectionPrefix+type+':'+await sha256(value)
}
function collectionItem(n){
 const type=n.k==='text'?'提示词':n.k==='style'||n.k==='extract'?'风格':n.role==='角色'?'角色':'素材'
 const image=type==='素材'||type==='角色'
 const value=image?n.src||(n.sample?'sample.png':''):n.text
 const cached=collectionCache.get(n)
 if(cached?.type===type&&cached.value===value)return cached
 const item={type,value,image,key:collectionKey(type,value)}
 collectionCache.set(n,item)
 return item
}
async function updateCollection(button){
 if(!collectionKeys.size&&!button.disabled)return
 const n=get(button),item=collectionItem(n)
 const key=await item.key
 if(!button.isConnected||item!==collectionCache.get(n))return
 const saved=collectionKeys.has(key)
 if(button.disabled===saved)return
 const label=item.type==='风格'?'收藏风格':'收藏'
 const title=saved?'已收藏，可在素材库移除':'收藏'+(item.image?'图片':item.type)
 button.disabled=saved
 button.setAttribute('aria-pressed',String(saved))
 button.setAttribute('aria-label',title)
 button.title=title
 button.lastChild.textContent=saved?'已收藏':label
}
function refreshCollections(root=$('#cards')){
 for(const button of root.querySelectorAll('[data-act=collect]'))updateCollection(button).catch(err=>toast(err.message))
}
function assetStore(key,value,onlyNew=false){
 return new Promise((resolve,reject)=>{
  if(!db)return reject(Error('本地素材库不可用'))
  if(value===undefined&&key===undefined)key='asset:'
  if(typeof key!=='string'||!key.startsWith('asset:'))return reject(Error('无效的素材标识'))
  const tx=db.transaction('flows',value===undefined?'readonly':'readwrite'),store=tx.objectStore('flows')
  let req
  if(value===undefined)req=store.getAll(IDBKeyRange.bound(key,key+'\uffff'))
  else if(value===null)req=store.delete(key)
  else if(onlyNew){
   // 同一事务内去重，重复导入保留用户改过的名称和标签。
   req=store.getKey(key)
   req.onsuccess=()=>{if(req.result===undefined)store.add(value,key)}
  }else req=store.put(value,key)
  tx.oncomplete=()=>{
   if(value!==undefined&&key.startsWith(collectionPrefix)){
    if(value===null)collectionKeys.delete(key)
    else collectionKeys.add(key)
    refreshCollections()
   }
   resolve(req.result)
  }
  tx.onabort=()=>reject(tx.error||Error('素材保存失败'))
 })
}
async function saveAsset(type,name,src,text,key='asset:'+crypto.randomUUID(),onlyNew=false){
 await assetStore(key,{key,type,name:name.trim()||type,src,text,tags:'',time:Date.now()},onlyNew)
}
async function saveImport(file,src){
 const key='asset:import:'+await sha256(src)
 await saveAsset('导入',file.name||'粘贴图片',src,'',key,true)
}
async function saveCanvasImports(files,images){
 try{
  for(const [i,file] of files.entries()){
   if(typeof file!=='string')await saveImport(file,images[i])
  }
 }catch(err){toast('图片已添加到画布，素材库收录失败：'+err.message)}
}
function studioNumber(key,label,value,min,max,step=1){
 return `<label>${label}<input class="input" type="number" required data-num="${key}" value="${value}" min="${min}" max="${max}" step="${step}"></label>`
}
function expansionPlan(w,h,box,index=1){
 const edges=[['左',box.x],['右',w-box.x-box.w],['上',box.y],['下',h-box.y-box.h]]
 const sides=edges.filter(([,v])=>v>0).map(([k,v])=>k+'侧 '+v+' px').join('、')
 if(!sides)return ''
 return `以参考图 ${index} 完整的 ${box.w}×${box.h} 原图为基础，保持原图比例和主体位置，将画面向${sides} 自然扩展到 ${w}×${h}。沿边缘延续真实场景、透视、光线、色彩和纹理，新增区域必须全部绘制，画面铺满四边，禁止黑边、留白、透明、色带、边框、镜像或拉伸。`
}
function markLabel(mark,i){return (i+1)+' · '+(mark.kind==='brush'?'涂抹':'箭头')}
function drawMark(ctx,mark,i){
 const [[x,y]]=mark.points,[u,v]=mark.points.at(-1)
 const {width:w,height:h}=ctx.canvas
 const r=Math.min(Math.max(9,Math.min(w,h)/38),w/4,h/4)
 ctx.lineJoin=ctx.lineCap='round'
 ctx.strokeStyle='#ff345ea8'
 ctx.lineWidth=mark.size
 ctx.beginPath()
 ctx.moveTo(x,y)
 if(mark.kind==='brush'){
  ctx.lineTo(x+.1,y+.1)
  for(const pt of mark.points)ctx.lineTo(...pt)
 }else{
  const angle=Math.atan2(v-y,u-x)
  ctx.lineWidth=r/3;ctx.strokeStyle='#ff345e'
  ctx.lineTo(u,v)
  for(const t of [-.55,.55]){ctx.moveTo(u,v);ctx.lineTo(u-r*Math.cos(angle+t),v-r*Math.sin(angle+t))}
 }
 ctx.stroke()
 const cx=Math.max(r,Math.min(w-r,x)),cy=Math.max(r,Math.min(h-r,y))
 ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2)
 ctx.fillStyle='#dc1744';ctx.fill()
 ctx.strokeStyle='white';ctx.lineWidth=Math.max(1,r/10);ctx.stroke()
 ctx.fillStyle='white';ctx.font='bold '+r*1.25+'px sans-serif'
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(i+1,cx,cy,r*1.7)
}
function transformMarks(items,dx,dy){
 return items.map(m=>({...m,points:m.points.map(([x,y])=>[x+dx,y+dy])}))
}
function centeredBounds(w,h,width,height){
 checkSize(width,height)
 return {width,height,dx:Math.floor(width/2)-Math.floor(w/2),dy:Math.floor(height/2)-Math.floor(h/2)}
}
// Keep the full image origin in the editor. Only the intersection is sent downstream.
function editRegion(width,height,original){
 const x=Math.max(0,original.x),y=Math.max(0,original.y)
 const w=Math.min(width,original.x+original.w)-x,h=Math.min(height,original.y+original.h)-y
 if(w<=0||h<=0)throw Error('选区必须包含原图')
 const region={box:{x,y,w,h}}
 if(w!==original.w||h!==original.h)region.crop={x:x-original.x,y:y-original.y}
 return region
}
function checkEdit(edit){
 const {w,h,box,items,fill,note}=edit
 checkSize(w,h)
 checkSize(box.w,box.h)
 if(edit.crop!==undefined&&(!edit.crop||![edit.crop.x,edit.crop.y].every(v=>Number.isInteger(v)&&v>=0&&v<12000)))throw Error('裁剪位置无效')
 if(!Number.isInteger(box.x)||!Number.isInteger(box.y)||box.x<0||box.y<0||box.x+box.w>w||box.y+box.h>h||
    typeof fill!=='string'||typeof note!=='string'||!Array.isArray(items))throw Error('画布数据无效')
 for(const [i,m] of items.entries()){
  if(!['brush','arrow'].includes(m.kind)||typeof m.note!=='string'||!Number.isFinite(m.size)||m.size<0||
     !Array.isArray(m.points)||!m.points.length||m.points.some(pt=>!Array.isArray(pt)||pt.length!==2||!pt.every(Number.isFinite)))throw Error('标注数据无效')
  if(!m.note.trim())throw Error('请填写第 '+(i+1)+' 条修改要求')
  const targets=m.kind==='arrow'?m.points.slice(-1):m.points
  if(targets.some(([x,y])=>x<0||x>w||y<0||y>h))throw Error('第 '+(i+1)+' 条标注落在画布外，请扩大画布或撤销裁剪')
 }
}
function cropOnly(edit){
 return edit?.crop&&!edit.items.length&&!edit.note&&!edit.fill&&edit.w===edit.box.w&&edit.h===edit.box.h
}
function editPrompt(edit,index){
 const {w,h,box,items,fill,note}=edit
 const plan=expansionPlan(w,h,box,index)
 const lines=['编辑参考图 '+index+'，目标画布 '+w+'×'+h+' px，左上角为原点，向右为 X 正方向，向下为 Y 正方向。',plan,fill&&'新增区域填充要求：'+fill]
 for(const [i,m] of items.entries()){
  const xy=([x,y])=>[Math.round(x),Math.round(y)]
  const path=m.points.filter((_,j,a)=>j%Math.ceil(a.length/64)===0||j===a.length-1).map(xy)
  const location=m.kind==='arrow'?'箭头尖端 '+JSON.stringify(path.at(-1)):'直径 '+Math.max(1,Math.round(m.size))+' px，路径 '+JSON.stringify(path)
  lines.push(markLabel(m,i)+'（'+location+'）：'+m.note.trim())
 }
 return [...lines,note&&'整体要求：'+note,'保留其他区域原有细节，不绘制标记、编号或坐标。'].filter(Boolean).join('\n')
}
function dragBounds(w,h,box,edge,mx,my,alt,tolerance){
 // Snap the moving frame edges in image coordinates, with a screen-space tolerance.
 const moving=edge==='move'
 function snap(delta,start,end,near,far){
  if(!delta)return 0
  const target=moving?(Math.abs(delta-start)<Math.abs(delta-end)?start:end):
   edge.includes(near)?start:edge.includes(far)?end:0
  return Math.abs(delta-target)<=tolerance?target:Math.round(delta)
 }
 mx=snap(mx,box.x,box.x+box.w-w,'w','e')
 my=snap(my,box.y,box.y+box.h-h,'n','s')
 if(moving)return {width:w,height:h,dx:0-mx,dy:0-my}
 const dx=edge.includes('w')?-mx:edge.includes('e')?mx:0
 const dy=edge.includes('n')?-my:edge.includes('s')?my:0
 const factor=alt?2:1
 return {width:w+dx*factor,height:h+dy*factor,dx:alt||edge.includes('w')?dx:0,dy:alt||edge.includes('n')?dy:0}
}
async function editor(src,nodeToEdit,library,saved=nodeToEdit?.edit){
 if(isGif(src))throw Error('请选用静态图片')
 const original=await raster(src)
 if(saved){
  checkEdit(saved)
  if(saved.crop)checkCrop(saved,original.width,original.height)
 }
 const {page,exit,signal}=studioPage('图像编辑器',action('undo','撤销','undo')+action('apply','应用','check'),`
 <div class="studioGrid">
 <div class="workArea"><div class="paper"><div class="paperClip"><canvas class="marks"></canvas></div>
 ${['nw','n','ne','e','se','s','sw','w'].map(edge=>`<i data-edge="${edge}" style="cursor:${edge}-resize"></i>`).join('')}</div><output></output></div>
 <div class="inspector">
 <div class="toolRail">${action('layout','画布')+action('paint','重绘')+action('notes','注释')}</div>
 <section data-pane="layout">
 <div class="editorGroup">
 <h2>画布尺寸 <small>px</small></h2>
 <div class="dimensions">${studioNumber('w','宽度',original.width,1,12000)}<span aria-hidden="true">×</span>${studioNumber('h','高度',original.height,1,12000)}</div>
 <p class="sizeError" role="alert" hidden></p>
 <p>拖动框内移动，拖动边缘调整大小。按住 ${windowsDesktop?'Alt':'Option'} 可对称调整。</p>
 </div></section>
 <section data-pane="paint"><h2>局部重绘</h2>
 <div class="pairs">${action('brush','画笔')+action('arrow','箭头')}</div>
 ${studioNumber('size','画笔直径 (px)',Math.max(8,Math.round(original.width/25)),1,1200)}
 <p>每笔涂抹和每个箭头对应一条修改要求。</p></section>
 <section data-pane="notes"><h2>编辑要求</h2>
 <label>填充画布<textarea class="textarea" rows="3" id="fillNote" placeholder="描述新增区域，留空则自然延伸"></textarea></label>
 <label>整体要求<textarea class="textarea" rows="2" id="editNote" placeholder="整张图的调整方向（选填）"></textarea></label></section>
 <div class="markGroup"><div class="markHeading"><h2>局部标注</h2><button data-do="clear">清除全部</button></div><div class="editList"></div></div>
 </div></div>`,library?.page)
 bindNumberSteps(page)
 const q=s=>page.querySelector(s),field=k=>q('[data-num="'+k+'"]')
 const number=k=>{const el=field(k);if(!el.value||!el.checkValidity())throw Error('请检查'+el.closest('label').textContent);return +el.value}
 const marks=q('.marks'),pen=marks.getContext('2d')
 let w=original.width,h=original.height,box={x:0,y:0,w,h}
 let pane='layout',tool='brush',gesture,draft,items=[]
 if(saved){
  ;({w,h,items}=structuredClone(saved))
  box.x=saved.box.x-(saved.crop?.x||0)
  box.y=saved.box.y-(saved.crop?.y||0)
  q('#fillNote').value=saved.fill
  q('#editNote').value=saved.note
 }
 const undo=[]
 function snapshot(){
  undo.push({w,h,box,items:items.map(m=>({...m}))})
  if(undo.length>12)undo.shift()
 }
 const paper=q('.paper'),area=q('.workArea')
 paper.prepend(original)
 function fitPaper({width=w,height=h,dx=0,dy=0}={}){
  const x=box.x+dx,y=box.y+dy
  // Fit both the original and the frame, including the dimmed pixels outside it.
  const left=Math.min(0,x),top=Math.min(0,y)
  const fullWidth=Math.max(width,x+box.w)-left,fullHeight=Math.max(height,y+box.h)-top
  const roomW=area.clientWidth,roomH=area.clientHeight-24
  const baseWidth=Math.max(w,box.x+box.w)-Math.min(0,box.x)
  const baseHeight=Math.max(h,box.y+box.h)-Math.min(0,box.y)
  const scale=Math.max(.001,Math.min((roomW-100)/baseWidth,(roomH-92)/baseHeight,(roomW-32)/fullWidth,(roomH-32)/fullHeight))
  // Anchor the opposite edge while dragging until the workspace runs out of space.
  function offset(size,start,full,baseCenter,limit){
   const centered=(size/2-start-full/2)*scale
   const room=Math.max(0,(limit-full*scale)/2-16)
   return centered+Math.max(-room,Math.min(room,(start+full/2-baseCenter)*scale))
  }
  const offsetX=offset(width,left,fullWidth,Math.min(0,box.x)+baseWidth/2+dx,roomW)
  const offsetY=offset(height,top,fullHeight,Math.min(0,box.y)+baseHeight/2+dy,roomH)
  paper.style.cssText='width:'+width*scale+'px;height:'+height*scale+'px;transform:translate('+offsetX+'px,'+offsetY+'px)'
  function place(el,w,h,x,y){
   el.style.cssText='width:'+w*scale+'px;height:'+h*scale+'px;left:'+x*scale+'px;top:'+y*scale+'px'
  }
  place(original,box.w,box.h,x,y)
  place(marks,w,h,dx,dy)
 }
 const observer=new ResizeObserver(()=>fitPaper(gesture?.bounds||draft))
 observer.observe(q('.workArea'))
 let paintFrame
 signal.addEventListener('abort',()=>{observer.disconnect();cancelAnimationFrame(paintFrame)})
 const dimensions=q('.dimensions'),sizeError=q('.sizeError'),undoButton=q('[data-do=undo]')
 undoButton.title=windowsDesktop?'撤销 Ctrl+Z':'撤销 ⌘Z'
 undoButton.setAttribute('aria-keyshortcuts','Meta+Z Control+Z')
 function render(){
  if(paintFrame!=null){cancelAnimationFrame(paintFrame);paintFrame=null}
  undoButton.disabled=!undo.length
  pen.clearRect(0,0,w,h)
  items.forEach((m,i)=>drawMark(pen,m,i))
 }
 function refresh(){
  draft=undefined
  sizeError.hidden=true
  if(marks.width!==w||marks.height!==h){marks.width=w;marks.height=h}
  field('w').value=w;field('h').value=h
  fitPaper()
  const region=editRegion(w,h,box)
  const pending=!!expansionPlan(w,h,region.box)
  q('output').textContent=w+' × '+h+' px'+(region.crop?' · 已设裁剪范围':'')+(pending?' · 待扩图':'')+(items.length?' · '+items.length+' 条修改':'')
  q('.markHeading').hidden=!items.length
  q('.editList').innerHTML=items.map((m,i)=>`<div class="editItem"><div><strong>${markLabel(m,i)}</strong><button data-do="deleteMark" data-index="${i}" aria-label="删除第 ${i+1} 条">删除</button></div><textarea class="textarea" rows="2" data-index="${i}" aria-label="第 ${i+1} 条修改要求" placeholder="填写这一处的修改要求" required>${esc(m.note)}</textarea></div>`).join('')
  render()
 }
 q('.editList').oninput=e=>{
  delete e.target.dataset.fresh
  items[+e.target.dataset.index].note=e.target.value
 }
 function selectPane(key){
  if(pane==='layout'&&key!=='layout')centerResize()
  pane=key
  q('.markGroup').hidden=key==='layout'
  paper.classList.toggle('painting',pane==='paint')
  for(const el of page.querySelectorAll('[data-pane]'))el.hidden=el.dataset.pane!==pane
  for(const b of page.querySelectorAll('.toolRail button'))b.setAttribute('aria-pressed',b.dataset.do===pane)
  paper.classList.toggle('sizable',pane==='layout')
  render()
 }
 function chooseTool(key){
  tool=key
  for(const k of ['brush','arrow'])q('[data-do="'+k+'"]').setAttribute('aria-pressed',k===key)
 }
 function changeSize(width,height,dx,dy){
  checkSize(width,height)
  const next={...box,x:box.x+dx,y:box.y+dy}
  editRegion(width,height,next)
  snapshot()
  items=transformMarks(items,dx,dy)
  box=next;w=width;h=height;refresh()
 }
 paper.addEventListener('pointerdown',e=>{
  if(dimensions.contains(document.activeElement))document.activeElement.blur()
  if(!sizeError.hidden)e.stopPropagation()
 },true)
 paper.onpointerdown=e=>{
  if(pane!=='layout'||gesture||e.button!==0)return
  const edge=e.target.dataset.edge||'move'
  e.preventDefault()
  paper.setPointerCapture(e.pointerId)
  gesture={edge,id:e.pointerId,x:e.clientX,y:e.clientY,scale:w/paper.getBoundingClientRect().width}
 }
 function previewResize(alt){
  const a=gesture
  if(!a?.edge||a.mx==null)return
  const bounds=dragBounds(w,h,box,a.edge,a.mx,a.my,alt,6*a.scale)
  const {width,height}=bounds
  try{checkSize(width,height)}
  catch(err){a.bounds=null;q('[role=status]').textContent=err.message;return}
  q('[role=status]').textContent=''
  a.bounds=bounds
  fitPaper(bounds)
  field('w').value=width;field('h').value=height
  q('output').textContent=width+' × '+height+' px'
 }
 paper.onpointermove=e=>{
  const a=gesture
  if(!a?.edge||a.id!==e.pointerId)return
  a.mx=(e.clientX-a.x)*a.scale
  a.my=(e.clientY-a.y)*a.scale
  previewResize(e.altKey)
 }
 for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
  if(e.key==='Alt')previewResize(type==='keydown')
 },{signal})
 paper.onpointerup=paper.onpointercancel=paper.onlostpointercapture=e=>{
  if(!gesture?.edge||gesture.id!==e.pointerId)return
  const bounds=gesture.bounds
  gesture=null
  if(!bounds||e.type!=='pointerup'||(bounds.width===w&&bounds.height===h&&!bounds.dx&&!bounds.dy))return refresh()
  try{changeSize(bounds.width,bounds.height,bounds.dx,bounds.dy)}
  catch(err){refresh();q('[role=status]').textContent=err.message}
 }
 function point(e){
  const r=marks.getBoundingClientRect()
  return [Math.round((e.clientX-r.left)*w/r.width),Math.round((e.clientY-r.top)*h/r.height)]
 }
 marks.onpointerdown=e=>{
  if(pane!=='paint'||gesture||e.button!==0)return
  const [x,y]=point(e)
  if(tool==='brush'&&!field('size').checkValidity()){q('[role=status]').textContent='请检查笔刷大小';field('size').focus();return}
  marks.setPointerCapture(e.pointerId)
  gesture={id:e.pointerId}
  snapshot()
  items.push({kind:tool,size:tool==='brush'?number('size'):0,points:[[x,y]],note:''})
  render()
 }
 marks.onpointermove=e=>{
  if(gesture?.id!==e.pointerId||gesture.edge)return
  let [x,y]=point(e)
  x=Math.max(0,Math.min(w,x));y=Math.max(0,Math.min(h,y))
  if(tool==='brush')items.at(-1).points.push([x,y])
  else items.at(-1).points[1]=[x,y]
  paintFrame??=requestAnimationFrame(render)
 }
 marks.onlostpointercapture=e=>{
  if(gesture?.id!==e.pointerId)return
  gesture=null
  q('[role=status]').textContent=''
  if(pane==='paint'){
   refresh()
   const note=q('.editItem:last-child textarea')
   note.dataset.fresh=''
   note.focus()
  }
 }
 const inputBounds=()=>centeredBounds(w,h,number('w'),number('h'))
 function centerResize(){
  const {width,height,dx,dy}=inputBounds()
  if(width!==w||height!==h)changeSize(width,height,dx,dy)
  else if(draft)refresh()
 }
 // Preview the frame only. Intermediate digits must never crop the source pixels.
 dimensions.oninput=()=>{
  try{
   draft=inputBounds()
   sizeError.hidden=true
   fitPaper(draft)
   q('output').textContent=draft.width+' × '+draft.height+' px'
  }catch(err){
   draft=undefined
   fitPaper()
   q('output').textContent=w+' × '+h+' px'
   sizeError.textContent=err.message
   sizeError.hidden=false
  }
 }
 dimensions.addEventListener('focusout',e=>{
  if(dimensions.contains(e.relatedTarget))return
  try{centerResize()}
  catch(err){
   sizeError.textContent=err.message
   sizeError.hidden=false
  }
 })
 dimensions.onkeydown=e=>{
  if(e.isComposing||!['Enter','Escape'].includes(e.key))return
  e.preventDefault()
  if(e.key==='Escape')refresh()
  if(sizeError.hidden)e.target.blur()
 }
 async function confirmExit(){
  const dirty=undo.length||+field('w').value!==w||+field('h').value!==h||
   q('#fillNote').value!==(saved?.fill||'')||q('#editNote').value!==(saved?.note||'')||
   items.some((m,i)=>m.note!==saved?.items[i]?.note)
  if(!dirty||await ask('还有未应用的修改，确定丢弃？','丢弃修改'))exit()
 }
 function apply(){
  centerResize()
  const fill=q('#fillNote').value.trim(),note=q('#editNote').value.trim()
  const region=editRegion(w,h,box)
  const expanded=!!expansionPlan(w,h,region.box)
  if(fill&&!expanded){selectPane('layout');throw Error('已填写填充要求，请先扩大画布')}
  const edit=region.crop||expanded||items.length||note?{w,h,...region,items,fill,note}:null
  if(edit){
   selectPane('notes')
   checkEdit(edit)
  }
  const output=src==='sample.png'?original.toDataURL():src
  if(nodeToEdit){
   if(nodeToEdit.k==='view'&&runningTab===active)throw Error('请等待当前生成结束再应用预览修改')
   if(N(nodeToEdit.id)!==nodeToEdit)throw Error('节点已切换，请重新打开编辑器')
   log()
   Object.assign(nodeToEdit,{src:output,edit,sample:false})
   if(nodeToEdit.k==='view'){nodeToEdit.pinned=true;nodeToEdit.results=[]}
   draw()
  }else add('ref',null,{src:output,edit,title:'编辑结果'})
  exit()
  library?.exit()
  if(edit)toast(edit.crop?'已保存裁剪范围，原图已保留':'编辑要求已保存，生成时随原图发送')
 }
 refresh();selectPane(saved&&!cropOnly(saved)?'notes':'layout');chooseTool('brush')
 dispatchStudio(page,{
  apply,exit:confirmExit,
  layout(){selectPane('layout')},paint(){selectPane('paint')},notes(){selectPane('notes')},
  brush(){chooseTool('brush')},arrow(){chooseTool('arrow')},
  undo(){
   if(gesture)return
   if(!undo.length)return
   ;({w,h,box,items}=undo.pop())
   refresh()
  },
  clear(){if(items.length){snapshot();items=[];refresh()}},
  deleteMark(b){snapshot();items.splice(+b.dataset.index,1);refresh()}
 })
}
const assetKinds=[['全部','nodes'],['生成历史','clock'],['导入','upload'],['收藏','bookmark'],['素材','image'],['角色','person'],['风格','style'],['提示词','text']]

function assetTile({type,name,text='',tags,src,job},index,checked,thumbnail=src){
 const title=esc(name)
 const pick=`<input type="checkbox" aria-label="选择 ${title}" title="选择素材" ${checked?'checked':''}>`
 const colors=type==='风格'?palette(text):[]
 const strip=colors.map(c=>`<i style="background:${c.hex}" title="${esc(c.name)} ${c.hex}"></i>`).join('')
 const preview=src?
  `<button data-do="preview" aria-label="预览 ${title}"><img data-loading draggable="false" loading="lazy" src="${esc(thumbnail)}" alt=""></button>`:
  `<div class="assetText"><p class="copyable" title="${esc(text)}">${esc(text)}</p>${strip?'<div>'+strip+'</div>':''}</div>`
 const caption=[type,tags,src&&text].filter(Boolean).join(' · ')
 const edit=src&&!isGif(src)?
  `<button data-do="edit">${icon('edit')}编辑</button><button data-do="style" title="风格迁移与提取">${icon('style')}风格</button>`:''
 const more=job?
  `<button data-do="favorite">${icon('bookmark')}收藏</button><button data-do="reuse">${icon('refresh')}复用参数</button>`:
  `<button data-do="rename">${icon('pencil')}名称与标签</button><button data-do="delete">${icon('trash')}移除</button>`
 return `<article class="assetTile" data-index="${index}">
  <div class="assetMedia">${preview}${pick}</div>
  <strong title="${title}">${title}</strong>
  <p class="copyable" title="${esc(caption)}">${esc(caption)}</p>
  <div class="assetActions toolRow">
   <button data-do="use">${icon('plus')}${src?'加到画布':'用作节点'}</button>${edit}
   <details name="assetOptions"><summary title="更多操作" aria-label="${title} 的更多操作">${icon('more')}</summary><div>${more}</div></details>
  </div></article>`
}
function bindAssetMarquee({page,signal},grid,pick,updateBatch,selectAll){
 let drag,frame,suppressClick=false
 function check(input,value){
  if(input.checked===value)return
  input.checked=value
  pick(input)
 }
 function paint(){
  const {x,y,ax,ay,bounds,box,cards,add}=drag
  const left=Math.min(x,ax),right=Math.max(x,ax)
  const top=Math.min(y,ay-grid.scrollTop),bottom=Math.max(y,ay-grid.scrollTop)
  const visibleTop=Math.max(top,bounds.top)
  Object.assign(box.style,{left:left+'px',top:visibleTop+'px',width:right-left+'px',height:Math.min(bottom,bounds.bottom)-visibleTop+'px'})
  for(const {input,checked,r} of cards){
   const hit=r.left<=right&&r.right>=left&&r.top<=bottom+grid.scrollTop&&r.bottom>=top+grid.scrollTop
   check(input,hit||add&&checked)
  }
 }
 function scroll(){
  if(!drag?.box)return
  const {bounds,y}=drag
  const speed=Math.max(0,y-bounds.bottom+30)-Math.max(0,bounds.top+30-y)
  const before=grid.scrollTop
  grid.scrollTop+=speed/2
  if(grid.scrollTop!==before){
   paint()
   frame=requestAnimationFrame(scroll)
  }
 }
 function finish(cancel){
  if(!drag)return
  const {box,cards,blank,add}=drag
  drag=null
  cancelAnimationFrame(frame)
  if(!box){
   if(!cancel&&blank&&!add)selectAll(false)
   return
  }
  box.remove()
  if(cancel)for(const {input,checked} of cards)check(input,checked)
  updateBatch()
 }
 grid.onpointerdown=e=>{
  suppressClick=false
  if(drag||e.button!==0||e.ctrlKey||e.pointerType==='touch'||e.target.closest('input,.assetActions,.copyable'))return
  const bounds=grid.getBoundingClientRect()
  if(e.clientX>=bounds.left+grid.clientWidth)return
  e.target.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,ax:e.clientX,ay:e.clientY+grid.scrollTop,bounds,add:e.shiftKey||e.metaKey,blank:e.target===grid}
 }
 grid.onpointermove=e=>{
  if(e.pointerId!==drag?.id)return
  const {bounds,ax,ay}=drag
  if(!drag.box){
   if(Math.hypot(e.clientX-ax,e.clientY+grid.scrollTop-ay)<4)return
   suppressClick=true
   page.focus({preventScroll:true})
   drag.cards=Array.from(grid.querySelectorAll('.assetTile'),tile=>{
    const input=tile.querySelector('input'),r=tile.getBoundingClientRect()
    r.y+=grid.scrollTop
    return {input,checked:input.checked,r}
   })
   drag.box=document.createElement('div')
   drag.box.className='assetMarquee'
   page.append(drag.box)
  }
  drag.x=Math.max(bounds.left,Math.min(e.clientX,bounds.right))
  drag.y=Math.max(bounds.top,Math.min(e.clientY,bounds.bottom))
  paint()
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(scroll)
 }
 grid.onpointerup=grid.onlostpointercapture=grid.onpointercancel=e=>{
  if(e.pointerId===drag?.id)finish(e.type!=='pointerup')
 }
 page.addEventListener('click',e=>{
  if(suppressClick&&e.detail&&grid.contains(e.target)){e.preventDefault();e.stopPropagation()}
 },true)
 page.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&drag){e.preventDefault();finish(true)}
 })
 signal.addEventListener('abort',()=>finish(true))
}
function orderedAssets(saved,history){
 return [...saved,...history.filter(j=>j.image&&['done','error'].includes(j.state)).map(job=>({
  key:job.id,type:'生成历史',src:job.image,name:job.image,text:job.prompt,time:job.time,job
 }))].sort((a,b)=>(Number(b.time)||0)-(Number(a.time)||0))
}
function compareReady(picked){
 return picked.size===2&&[...picked.values()].every(a=>!!a.src)
}
function compareAssets(picked,library){
 if(!compareReady(picked))throw Error('请恰好勾选两张图片')
 if(!library.signal.aborted)openImg([],0,null,{compare:[...picked.values()]})
}
async function assetLibrary(){
 const library=studioPage('素材库',action('compare','两图对比','swap')+action('import','导入素材','upload'),`
 <div class="assetPage">
  <div class="assetTabs" role="group" aria-label="素材分类">
   ${assetKinds.map(([name,symbol])=>`<button data-do="tab" data-kind="${name}" aria-pressed="${name==='全部'}">${icon(symbol)}${name}<small></small></button>`).join('')}
  </div>
  <div class="assetMain">
   <div class="assetToolbar"><h2>全部素材</h2><span role="status"></span>
    <label>${icon('search')}<input class="input" type="search" aria-label="搜索素材" placeholder="搜索名称、标签、提示词或文件名"></label>
   </div>
   <div class="assetGrid" role="region" aria-label="素材列表" aria-busy="true">
    ${'<div class="assetPlaceholder" aria-hidden="true"><span class="skeleton"></span><span class="skeleton"></span><span class="skeleton"></span></div>'.repeat(8)}
   </div>
   <div class="assetBatch" hidden>
    <strong aria-live="polite"></strong>
    <div class="toolRow">
     <button data-do="usePicked" hidden>${icon('plus')}加到画布</button>
     <button data-do="pickAll" title="全选当前筛选结果">${icon('check')}全选</button>
     <button data-do="unpick">${icon('close')}取消选择</button>
     <button data-do="deletePicked">${icon('trash')}删除</button>
    </div>
    <input class="input" id="zipPrefix" maxlength="80" aria-label="文件名前缀" placeholder="文件名前缀（选填）">
    <button class="btn" data-do="zip">${icon('download')}批量下载</button>
   </div>
  </div>
 </div>`)
 const {page,exit,signal}=library
 const q=s=>page.querySelector(s),search=q('[type=search]'),grid=q('.assetGrid'),batch=q('.assetBatch')
 const picked=new Map(),thumbnails=new Map()
 const compare=q('[data-do=compare]')
 compare.title='恰好勾选两张图片后对比'
 compare.disabled=true
 let category='全部',items
 search.oninput=()=>display(true)
 async function reload({reset=false,history=false}={}){
  const [saved]=await Promise.all([assetStore(),history&&refresh()])
  if(signal.aborted)return
  syncPreviewURLs(saved,thumbnails,true)
  items=orderedAssets(saved,jobs)
  for(const b of q('.assetTabs').children){
   const kind=b.dataset.kind
   b.querySelector('small').textContent=kind==='全部'?items.length:items.filter(a=>a.type===kind).length
  }
  display(reset)
 }
 function display(reset){
  for(const b of q('.assetTabs').children)b.setAttribute('aria-pressed',b.dataset.kind===category)
  q('.assetToolbar h2').textContent=category==='全部'?'全部素材':category
  if(!items)return
  const query=search.value.trim().toLowerCase()
  const cards=[],visible=new Set()
  items.forEach((a,i)=>{
   if(category!=='全部'&&a.type!==category)return
   if(query&&![a.name,a.text,a.tags].some(v=>v?.toLowerCase().includes(query)))return
   visible.add(a.key)
   cards.push(assetTile(a,i,picked.has(a.key),thumbnails.get(a.src)))
  })
  for(const key of picked.keys())if(!visible.has(key))picked.delete(key)
  q('.assetToolbar span').textContent=cards.length+' 项'
  const emptyAction=!query&&category==='全部'?action('import','导入素材','upload'):''
  grid.innerHTML=cards.join('')||`<div class="assetEmpty">${icon(query?'search':'folder')}${query?'没有匹配的素材':'此分类暂无内容'}${emptyAction}</div>`
  if(reset)grid.scrollTop=0
  updateBatch()
 }
 const item=b=>items[b.closest('[data-index]').dataset.index]
 const canZip=()=>picked.size>0&&[...picked.values()].every(a=>a.job)
 function updateBatch(){
  compare.disabled=!compareReady(picked)
  batch.hidden=!picked.size
  batch.querySelector('strong').textContent='已选 '+picked.size+' 项'
  q('[data-do=usePicked]').hidden=picked.size<2||![...picked.values()].every(a=>a.src)
  q('[data-do=pickAll]').disabled=picked.size===grid.children.length
  q('#zipPrefix').hidden=q('[data-do=zip]').hidden=!canZip()
 }
 function pick(input){
  const a=item(input)
  if(input.checked)picked.set(a.key,a);else picked.delete(a.key)
 }
 function selectAll(checked){
  for(const input of grid.querySelectorAll('input[type=checkbox]')){
   input.checked=checked
   pick(input)
  }
  updateBatch()
 }
 grid.onchange=e=>{pick(e.target);updateBatch()}
 bindAssetMarquee(library,grid,pick,updateBatch,selectAll)
 // The workbench is inert while the drawer owns its shared popup.
 const home=menu.parentElement
 menu.hidden=true
 page.append(menu)
 signal.addEventListener('abort',()=>{
  syncPreviewURLs([],thumbnails)
  menu.hidden=true
  menu.replaceChildren()
  home.append(menu)
 })
 grid.onscroll=()=>{menu.hidden=true}
 grid.oncontextmenu=e=>{
  e.preventDefault()
  if(!items)return
  const tile=e.target.closest('.assetTile')
  const more=q('.assetActions details[open]')
  if(more)more.open=false
  if(tile&&!picked.has(item(tile).key)){
   selectAll(false)
   const input=tile.querySelector('input')
   input.checked=true
   pick(input);updateBatch()
  }
  const buttons=[]
  function include(button,label,symbol){
   if(!button||button.disabled||button.hidden)return
   const entry=menuButton([label||button.textContent,()=>button.click(),symbol])
   if(!symbol)entry.prepend(button.querySelector('svg').cloneNode(true))
   if(button.dataset.do==='deletePicked')entry.className='assetDelete'
   buttons.push(entry)
  }
  if(tile&&picked.size===1){
   include(tile.querySelector('[data-do=preview]'),'预览','image')
   for(const button of tile.querySelectorAll('.assetActions button:not([data-do=delete])'))include(button)
  }
  if(!tile)include(q('[data-do=import]'))
  if(compareReady(picked))include(compare)
  if(picked.size>1)include(q('[data-do=usePicked]'))
  if(picked.size&&canZip())include(q('[data-do=zip]'))
  if(grid.querySelector('.assetTile'))include(q('[data-do=pickAll]'))
  if(picked.size){
   include(q('[data-do=unpick]'))
   include(q('[data-do=deletePicked]'),'删除'+(picked.size>1?' '+picked.size+' 项':''),'trash')
  }
  showMenu(e,buttons)
  buttons[0].focus({preventScroll:true})
 }
 async function deleteAssets(assets){
  if(!assets.length)return
  const histories=assets.filter(a=>a.job).length
  const warning=histories?`其中 ${histories} 条生成历史及对应原图将永久删除，引用这些原图的预览将失效。`:'不会删除历史原图。'
  if(!await ask(`删除所选的 ${assets.length} 项？`+warning,'删除'))return
  let removed=0
  try{
   for(const a of assets){
    if(a.job)await deleteHistory(a.job.id)
    else await assetStore(a.key,null)
    removed++
   }
  }catch(err){throw Error(`已删除 ${removed} 项，删除中断 · ${err.message}`)}
  finally{await reload({history:histories>0})}
  return '已删除 '+removed+' 项'
 }
 page.addEventListener('click',e=>{
  const menu=q('.assetActions details[open]')
  if(menu&&!menu.querySelector('summary').contains(e.target))menu.open=false
 },true)
 async function reference(a,owner){
  const src=await fileImage(a.src,true)
  if(owner!==active)throw Error('已切换标签，请在原画布重新添加图片')
  return {src,title:a.name,role:a.type==='角色'?'角色':defaultRole}
 }
 dispatchStudio(page,{
  exit,
  tab(b){category=b.dataset.kind;display(true)},
  pickAll(){selectAll(true)},
  unpick(){selectAll(false)},
  compare(){return compareAssets(picked,library)},
  deletePicked(){return deleteAssets([...picked.values()])},
  async import(){
   const files=await fileInput(true)
   if(!files.length)return
   try{
    for(const file of files)await saveImport(file,await fileImage(file,true))
   }finally{
    category='导入';search.value='';await reload({reset:true})
   }
  },
  async favorite(b){
   const a=item(b)
   await saveAsset('收藏',a.name,await imageData(a.src),a.text)
   await reload();return '已收藏原图副本'
  },
  async rename(b){
   const a=item(b),name=await ask('素材名称','下一步',a.name)
   if(!name)return
   const tags=await ask('标签，以空格分隔','保存',a.tags||'')
   if(typeof tags!=='string')return
   await assetStore(a.key,{...a,name,tags});await reload()
  },
  delete(b){return deleteAssets([item(b)])},
  preview(b){openImageList(b,grid.querySelectorAll('[data-do="preview"]'),button=>item(button).src)},
  edit(b){return editor(item(b).src,null,library)},
  style(b){openStyleNode(item(b).src);exit()},
  async usePicked(){
   const owner=active,assets=[...picked.values()]
   const ns=[],columns=Math.ceil(Math.sqrt(assets.length))
   for(const [i,a] of assets.entries()){
    const n=node('ref',i%columns*(kinds.ref[3]+60),Math.floor(i/columns)*540,i+1)
    ns.push(Object.assign(n,await reference(a,owner)))
   }
   const [left,top,width]=bounds()
   insertNodes({ns,links:[],groups:[]},g.ns.length?left+width+70:0,g.ns.length?top:0)
   exit();fit()
  },
  async use(b){
   const a=item(b)
   if(a.src)add('ref',null,await reference(a,active))
   else if(a.type==='风格')openStyleNode('',a.text)
   else add('text',null,{text:a.text,title:a.name})
   exit()
  },
  reuse(b){
   const j=item(b).job
   const params={alpha:j.alpha?'透明':'不透明'}
   if(j.gif)Object.assign(params,{outputType:'GIF 动图',gifMethod:j.localGif?'本地合成':'Codex 直出',frames:String(j.gif.frame_count),duration:String(j.gif.frame_duration_ms)})
   reuseGraph('复用生成参数',j.prompt,params)
   exit();toast('已复用最终提示词与输出参数，参考图需重新连接')
  },
  async zip(){
   if(!canZip())throw Error('请只勾选生成历史图片')
   const r=await fetch('/archive',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:[...picked.keys()],prefix:q('#zipPrefix').value})})
   if(!r.ok)throw Error((await r.json()).error)
   saveBlob(await r.blob(),'Flow-'+Date.now()+'.zip')
  }
 })
 const upload=q('[data-do=import]')
 upload.disabled=true
 try{await reload({history:true})}
 catch(err){
  if(!signal.aborted)grid.innerHTML=`<div class="assetEmpty" role="alert">素材加载失败，${esc(err.message)}</div>`
 }finally{
  upload.disabled=false
  grid.removeAttribute('aria-busy')
 }
}
// Keep the original in the graph. Consumers share the same crop descriptor.
const cropSources=new WeakMap()
function referenceSource(n){
 if(!n?.edit?.crop)return n?.src
 const previous=cropSources.get(n.edit)
 if(previous?.src===n.src)return previous
 const source={src:n.src,edit:n.edit}
 cropSources.set(n.edit,source)
 return source
}
function checkCrop({crop,box},width,height){
 if(crop.x+box.w>width||crop.y+box.h>height)throw Error('裁剪范围超出原图，请重新编辑')
}
function cropBitmap(image,edit,limit=Infinity){
 checkCrop(edit,image.naturalWidth,image.naturalHeight)
 const {crop:{x,y},box:{w,h}}=edit
 const scale=Math.min(1,limit/Math.max(w,h))
 const cropped=surface(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)))
 cropped.getContext('2d').drawImage(image,x,y,w,h,0,0,cropped.width,cropped.height)
 return cropped
}
async function imageData(src){
 if(src?.edit?.crop)return cropBitmap(await loadBitmap(src.src),src.edit).toDataURL()
 if(src.startsWith('data:'))return src
 const r=await fetch(src)
 if(!r.ok)throw Error('原图不可用')
 return read(await r.blob())
}
const isRebuild=n=>n.k==='restoreImage'
const isGenerator=n=>n.k==='gen'||isRebuild(n)||n.k==='resolution'
function recentImages(count){
 return jobs.filter(j=>j.state==='done'&&j.image).slice(0,count).reverse().map(j=>j.image)
}
function nodeSources(graph,n){
 if(!['extract','describe','process','psd'].includes(n.k))return [n.src||(n.sample?'sample.png':'')]
 const links=graph.links.filter(([,id,port])=>id===n.id&&port===0)
 if(!links.length)return n.k==='extract'?[n.src]:[]
 return links.flatMap(([from])=>{
  const parent=graph.ns.find(m=>m.id===from)
  if(isGenerator(parent)){
   const last=previewIds(graph,parent.id)[+parent.batch-1]
   return [referenceSource(graph.ns.find(m=>m.id===last&&!m.sample))]
  }
  if(parent.k==='recent'){
   const count=multiInput(n.k,0)?Number(parent.last??1):1
   const images=recentImages(count)
   return images.length===count?images:['']
  }
  if(parent.k==='album')return parent.images?.length?parent.images:['']
  if(parent.sample)return ['']
  const origin=parent.k==='view'?previewSource(graph,parent):parent
  return [origin.edit?.crop?referenceSource(origin):parent.src]
 })
}
function nodeSource(graph,n){return nodeSources(graph,n)[0]}
// Hash the ordered inputs used for extraction. Keep image bytes out of style tasks.
const styleHashes=new WeakMap()
function styleHash(n,sources){
 const prev=styleHashes.get(n)
 if(prev&&prev.sources.length===sources.length&&sources.every((v,i)=>v===prev.sources[i]))return prev.hash
 const hash=sha256(JSON.stringify(sources))
 const cached={sources,hash}
 styleHashes.set(n,cached)
 hash.then(key=>{cached.key=key},()=>{})
 return hash
}
function uiDraftMode(n){
 if(n.uiDraft)return n.uiDraft.edited?'manual':n.uiDraft.hasDesign?'original':'none'
 return /^【原图设计规范】\r?$/m.test(n.text)?'legacy':'none'
}
function jobUiLabel(job){
 const ui=job?.uiTask
 if(!ui)return ''
 const kind=ui.kind==='recreate'?'UI 复刻 · '+(job.referenceCount?'带参考图':'纯提示词'):'UI 文生图 · '+ui.profile
 const spec=({original:'原图规范 v'+ui.version,legacy:'文字版规范',manual:'手动稿',none:'无规范'})[ui.spec]||''
 return [kind,spec,job.uiPrecision?'本地精准文字':'',job.referenceCount+' 张参考图',job.uiGuideCount?'内部线框 '+job.uiGuideCount+' 张':''].filter(Boolean).join(' · ')
}
function uiDraftSourceStatus(graph,n){
 if(!n.uiDraft)return ''
 const sources=nodeSources(graph,n)
 if(!sources.length)return 'saved'
 if(sources.some(src=>!src))return 'unavailable'
 const cached=styleHashes.get(n)
 if(!cached?.key||cached.sources.length!==sources.length||!sources.every((v,i)=>v===cached.sources[i]))return 'checking'
 return cached.key!==n.uiDraft.sourceKey?'changed':''
}
async function refreshUiDrafts(){
 for(const el of all('[data-ui-draft]')){
  if(!el.isConnected)continue
  const graph=g,gen=get(el)
  await Promise.all(uiRecreationInputs(graph,gen).filter(n=>n.uiDraft).map(n=>styleHash(n,nodeSources(graph,n))))
  if(!el.isConnected||g!==graph)continue
  const {spec,note}=uiDraftStatus(graph,gen)
  const value=el.querySelector('[data-ui-draft-spec]'),notice=el.querySelector('[data-ui-draft-note]')
  value.textContent=spec
  notice.textContent=note
  const hidden=!note
  if(notice.hidden!==hidden){notice.hidden=hidden;lines()}
 }
}
function manualStyle(n,feedback=active.feedback){
 delete n.styleSourceKey
 delete n.preparationIds
 feedback.delete(n.id)
}
async function styleWarning(graph,n){
 if(!n.styleSourceKey)return ''
 if(n.styleSourceKey==='unknown')return '旧风格未记录图片来源，请重新提取。'
 const key=await styleHash(n,nodeSources(graph,n))
 return key===n.styleSourceKey?'':'风格图已变化，旧风格已失效，请重新提取。'
}
async function refreshStyleWarnings(){
 for(const box of all('.styleWarning')){
  if(!box.isConnected)continue
  const n=get(box)
  const warning=await styleWarning(g,n)
  if(!box.isConnected)continue
  box.querySelector('span').textContent=warning
  const hidden=!warning
  if(box.hidden===hidden)continue
  box.hidden=hidden
  lines()
 }
}
async function checkStyleInputs(graph,plan){
 const checked=new Set()
 for(const task of plan)for(const id of task.uiChecks||[]){
  if(checked.has(id))continue
  const n=graph.ns.find(item=>item.id===id),sources=nodeSources(graph,n)
  if(sources.length&&(sources.some(src=>!src)||await styleHash(n,sources)!==n.uiDraft.sourceKey))
   throw Object.assign(Error('UI 复刻原图已变化或不可用，请重新反推后再生成。'),{nodeId:id})
  checked.add(id)
 }
 for(const task of plan)for(const [id,key] of task.styleInputs||[]){
  if(checked.has(id))continue
  const n=graph.ns.find(item=>item.id===id)
  const warning=n?.styleSourceKey===key?await styleWarning(graph,n):'风格节点已变化，请重新运行。'
  if(warning)throw Object.assign(Error('风格节点 #'+id+' · '+warning),{nodeId:id})
  checked.add(id)
 }
}
async function analysisImages(sources){
 if(sources.length>5)throw Error('一次最多分析 5 张图片')
 if(!sources.length||sources.some(src=>!src))throw Error('请连接已加载的原图，检查每个图片输入')
 if(sources.some(isGif))throw Error('请选择静态图片')
 const [src,...extraSources]=await Promise.all(sources.map(imageData))
 return extraSources.length?{src,extraSources}:{src}
}
const descriptionFields=['主体','细节','构图','光线','风格',...copyScopes]
const descriptionOutputs=['全部',...descriptionFields.filter(k=>k!=='文案'),copyOutput]
const describeModes=['通用反推','UI 复刻']
const describeUiTypes=['自动识别','手机 App','桌面 App','手机网页','桌面网页']
function normalizeDescribeUiType(value=describeUiTypes[0]){
 return value==='手机 App · iOS'||value==='手机 App · Android'?'手机 App':value
}
function uiDraftTypeChanged(n){
 return !!n.text?.trim()&&normalizeDescribeUiType(n.describeUiType)!==normalizeDescribeUiType(n.uiDraft?.uiType)
}
function refAnalysisControls(graph,ref){
 const find=id=>graph.ns.find(n=>n.id===id)
 const direct=graph.links.filter(([from,,p])=>from===ref.id&&p===0).map(([,to])=>find(to)).filter(n=>n?.k==='describe')
 if(!direct.some(n=>n.describeMode==='UI 复刻'))return {role:true,shortcut:true}
 // Keep the image role when another branch actually consumes it. A ratio link never carries it.
 const sources=new Set([ref.id,...graph.ns.filter(n=>n.k==='view'&&previewSource(graph,n)?.id===ref.id).map(n=>n.id)])
 const usesRole=direct.some(n=>n.describeMode!=='UI 复刻')||graph.links.some(([from,to,p])=>{
  if(!sources.has(from))return false
  const target=find(to)
  if(target?.k==='gen')return p===2
  return target?.k==='series'&&graph.links.some(([list,id,port])=>{
   const gen=find(id)
   return list===target.id&&port===0&&gen?.k==='gen'&&p<+gen.batch
  })
 })
 return {role:usesRole,shortcut:false}
}
function descriptionScopes(ref){
 return ref.describeFields?.length?ref.describeFields:['全部']
}
function descriptionTargets(graph,ref){
 const scopes=descriptionScopes(ref)
 // Keep the transcription and its layout on one output wire.
 const targets=scopes.filter(k=>k!=='文案').map(k=>({
  scope:k==='文字排版'&&scopes.includes('文案')?copyOutput:k
 }))
 for(const [from,to] of graph.links){
  if(from!==ref.id)continue
  const node=graph.ns.find(n=>n.id===to)
  if(node?.k!=='describe'||graph.links.some(([a,b])=>b===to&&a!==ref.id))continue
  if(node.describeMode==='UI 复刻')continue // The picture shortcut only groups ordinary analysis fields.
  // Older filled nodes have no reliable record of the role used to produce them.
  if(node.describeRole==null&&node.text?.trim())continue
  if(node.describeRole!=null&&node.describeRole!==(ref.role??defaultRole))continue
  const target=targets.find(t=>t.scope===(node.describeField??'全部'))
  if(!target)continue
  if(target.node)target.duplicate=true
  else target.node=node
 }
 return targets
}
function describeFromImage(owner,ref){
 const targets=descriptionTargets(owner.graph,ref)
 const conflict=targets.find(t=>t.duplicate)
 if(conflict)throw Error('有多个「'+conflict.scope+'」节点，请在目标节点单独反推')
 if(targets.some(t=>t.node&&descriptionState(t.node)))return
 const {model,effort,useGlobalModel=true}=ref
 const nodes=targets.map(t=>t.node||add('describe',[ref.x+nodeWidth(ref)+90,ref.y],
  {model,effort,useGlobalModel,describeField:t.scope},{id:ref.id,port:0}))
 return trackDescription(owner,nodes,nodes.length===1?nodes[0]:ref)
}
const descriptionRuns=new Map()
function descriptionState(n){
 return descriptionRuns.size?descriptionRuns.get(active.id+':'+n.id):undefined
}
async function trackDescription(owner,nodes,settings,previous){
 const keys=nodes.map(n=>owner.id+':'+n.id)
 if(keys.some(key=>descriptionRuns.has(key)))return
 const unbound=nodes.filter(n=>n.describeMode!=='UI 复刻'&&n.describeRole==null)
 for(const n of unbound){
  const [from]=owner.graph.links.find(([,to])=>to===n.id)??[]
  n.describeRole=owner.graph.ns.find(item=>item.id===from&&item.k==='ref')?.role??defaultRole
 }
 if(unbound.length)persistTabs(owner)
 const sources=nodeSources(owner.graph,nodes[0])
 const recreate=nodes[0].describeMode==='UI 复刻'
 const uiType=normalizeDescribeUiType(nodes[0].describeUiType)
 const fields=nodes.map(n=>n.describeField??'全部')
 const signature=n=>{
  const type=normalizeDescribeUiType(n.describeUiType)
  // Keep pending automatic jobs created by older versions reconnectable.
  const ui=n.describeMode==='UI 复刻'?(type===describeUiTypes[0]?['UI 复刻']:['UI 复刻',type]):[]
  return sha256(JSON.stringify([nodeSources(owner.graph,n),n.text,n.describeField??'全部',n.describeRole,
   owner.graph.links.filter(([,to])=>to===n.id).map(([from])=>from),...ui]))
 }
 const state={phase:'busy',label:previous?'正在恢复反推':'准备反推',elapsed:0}
 for(const key of keys)descriptionRuns.set(key,state)
 for(const n of nodes)owner.feedback.delete(n.id)
 const started=previous?.started??Date.now()
 const id=previous?.id??crypto.randomUUID().replaceAll('-','')
 const current=n=>tabs.includes(owner)&&owner.graph.ns.includes(n)
 if(owner===active)draw(false)
 try{
  const signatures=previous?.signatures??await Promise.all(nodes.map(signature))
  let result
  if(!previous){
   if(recreate&&sources.length>1)throw Error('UI 复刻只支持一张原图')
   const body={id,...(recreate?{describeMode:'UI 复刻',describeUiType:uiType}:{describeRole:nodes[0].describeRole}),
    ...nodeModelSettings(settings),...await analysisImages(sources)}
   if(!recreate&&fields[0]!=='全部')body.fields=fields.flatMap(k=>k===copyOutput?copyScopes:[k])
   keys.forEach((key,i)=>sessionStorage.setItem('describe:'+key,JSON.stringify({id,started,signature:signatures[i]})))
   try{result=await api('describe',body)}
   catch(err){if(!(err instanceof TypeError))throw err}
  }
  while(!result||result.state==='running'){
   if(!nodes.some(current))return
   state.elapsed=Math.floor((Date.now()-started)/1000)
   state.label=result?'正在反推提示词':'正在恢复反推'
   if(owner===active)paintFeedback()
   await new Promise(resolve=>setTimeout(resolve,1000))
   try{result=await api('describe/'+id)}
   catch(err){
    if(!(err instanceof TypeError))throw err
    result=null
   }
  }
  if(result.state!=='done')throw Error(result.error||'反推未返回提示词')
  const texts=fields.map(field=>{
   if(recreate||field==='全部')return result.text
   if(field!==copyOutput)return result.parts?.[field]
   const pair=copyScopes.map(k=>result.parts?.[k])
   if(pair.every(v=>typeof v==='string'&&v.trim()))return pair.join('\n')
  })
  if(texts.some(v=>typeof v!=='string'||!v.trim()))throw Error('反推结果与所选范围不匹配')
  for(const text of texts)checkAnalysis(text)
  const sourceKey=recreate&&result.uiDraft?await styleHash(nodes[0],sources):null
  const latest=await Promise.all(nodes.map(n=>current(n)?signature(n):null))
  let written=0
  nodes.forEach((n,i)=>{
   if(!current(n)||latest[i]!==signatures[i])return
   if(!written&&owner===active)log()
   n.text=texts[i]
   if(sourceKey)n.uiDraft={...result.uiDraft,sourceKey,uiType:normalizeDescribeUiType(result.uiDraft.uiType??uiType),updatedAt:Date.now()}
   else delete n.uiDraft
   n.preparationIds=[result.preparationId].filter(Boolean)
   owner.feedback.set(n.id,{phase:'done',label:'反推完成',elapsed:Math.floor((Date.now()-started)/1000)})
   written++
  })
  if(written)persistTabs(owner)
  if(written<nodes.length)throw Error('处理期间输入已更改，已跳过变化的节点')
 }catch(err){
  for(const n of nodes)if(current(n)&&owner.feedback.get(n.id)?.phase!=='done')
   owner.feedback.set(n.id,{phase:'error',label:'反推失败',detail:err.message})
  throw err
 }finally{
  for(const key of keys){
   descriptionRuns.delete(key)
   sessionStorage.removeItem('describe:'+key)
  }
  if(owner===active)draw(false)
 }
}
function resumeDescriptions(){
 for(const owner of tabs){
  const pending=new Map()
  for(const n of owner.graph.ns){
   if(n.k!=='describe')continue
   const saved=sessionStorage.getItem('describe:'+owner.id+':'+n.id)
   if(!saved)continue
   const {id,started,signature}=JSON.parse(saved)
   if(!pending.has(id))pending.set(id,{id,started,nodes:[],signatures:[]})
   const job=pending.get(id)
   job.nodes.push(n)
   job.signatures.push(signature)
  }
  for(const job of pending.values())trackDescription(owner,job.nodes,null,job).catch(err=>toast(err.message))
 }
}
async function nodeAction(n,a,button){
 const owner=active
 const live=()=>{if(active!==owner||N(n.id)!==n)throw Error('节点已切换，请重新操作')}
 const sourceImage=()=>nodeSource(owner.graph,n)
 if(a==='describe')return n.k==='ref'?describeFromImage(owner,n):trackDescription(owner,[n],n)
 if(a==='refreshStyles')return fetchStyleModels(true)
 if(n.k==='psd'){
  if(psdBusy.has(n)||runningTab)return
  const index=button.dataset.index
  const started=Date.now()
  let timer,state
  function report(label,phase='busy',detail){
   clearInterval(timer)
   state={phase,label,detail}
   owner.feedback.set(n.id,state)
   function paint(){
    state.elapsed=Math.floor((Date.now()-started)/1000)
    if(owner===active&&N(n.id)===n){paintFeedback();highlightLinks()}
   }
   paint()
   if(phase==='busy')timer=setInterval(paint,1000)
  }
  psdBusy.add(n)
  try{
   report('读取原图')
   const {psdAction}=await import('./psd.js')
   await psdAction(n,a,sourceImage,index==null?null:Number(index),report)
  }catch(err){
   report(state.label+'失败','error',err.message)
   const detail='PSD 节点 #'+n.id+' · '+state.label+' · '+state.elapsed+'s · '+err.message
   api('psd-error',{detail}).catch(error=>console.error('写入 PSD 错误日志失败',error))
   throw err
  }finally{
   clearInterval(timer)
   psdBusy.delete(n)
   if(owner.feedback.get(n.id)===state&&state.phase==='busy')owner.feedback.delete(n.id)
   if(active===owner)draw(false)
  }
  return
 }
 const src=sourceImage()
 if(a==='processInput'){
  if(!src)throw Error('请连接已加载的图片或已有结果的预览')
  return src.edit?.crop?editor(src.src,n,null,src.edit):editor(src,n,null,null)
 }
 if(a==='process')return editor(n.src,n)
 if(a==='studio')return editor(src,n)
 if(a==='transfer'){
  const image=src==='sample.png'?await imageData(src):src
  live();openStyleNode(image);return
 }
 if(a==='styleUpload'||a==='album'){
  const files=await fileInput(a==='album')
  if(!files.length)return
  live()
  return upload(files,n,null,true)
 }
 if(a==='collect'){
  const {type,value,image,key}=collectionItem(n)
  if(!image&&!value.trim())throw Error('请先填写内容')
  const id=await key
  if(collectionKeys.has(id))return
  const name=await ask('收藏到'+type+'库','保存',n.title||n.text.slice(0,14)||type)
  if(!name)return
  await saveAsset(type,name,image?await imageData(value):'',image?n.text:value,id)
  toast('已收藏',1500);return
 }
 if(a==='extract')return extractStyle(owner,n)
 const title=button.textContent,children=[...button.childNodes]
 button.disabled=true;button.textContent='处理中…'
 try{
  const result=await assist(a,n.text)
  live()
  add('text',null,{text:result.text,title,preparationIds:[...n.preparationIds||[],result.preparationId].filter(Boolean)})
 }finally{
  button.disabled=false;button.replaceChildren(...children)
 }
}

const extracting=new WeakMap()
async function extractStyle(owner,n){
 if(extracting.has(n))return
 const sources=nodeSources(owner.graph,n),scope=n.scope??defaultScope,focus=n.focus||'',prior=n.text
 if(!sources[0])throw Error('请先选择风格图或连接已有图片的节点')
 if(!scope.length)throw Error('请至少选择一项提取范围')
 const current=()=>tabs.includes(owner)&&owner.graph.ns.includes(n)
 const started=Date.now(),elapsed=()=>Math.floor((Date.now()-started)/1000)
 const state={phase:'busy',label:'正在提取风格',elapsed:0}
 extracting.set(n,state)
 owner.feedback.delete(n.id)
 const timer=setInterval(()=>{
  state.elapsed=elapsed()
  if(owner===active&&current())paintFeedback()
 },1000)
 try{
  if(owner===active)draw(false)
  const result=await assist('style',focus,sources,nodeModelSettings(n),scope)
  const sourceKey=await styleHash(n,sources)
  if(!current())throw Error('原节点已移除，未写入结果')
  if(n.text!==prior||JSON.stringify(nodeSources(owner.graph,n))!==JSON.stringify(sources)||scope!==(n.scope??defaultScope)||focus!==(n.focus||''))throw Error('处理期间输入已更改，未写入结果')
  if(owner===active)log()
  n.text=result.text
  n.styleSourceKey=sourceKey
  n.preparationIds=[result.preparationId].filter(Boolean)
  owner.feedback.set(n.id,{phase:'done',label:'提取完成',elapsed:elapsed()})
  if(owner!==active)persistTabs(owner)
 }catch(err){
  if(current())owner.feedback.set(n.id,{phase:'error',label:'提取失败',detail:err.message})
  throw err
 }finally{
  clearInterval(timer)
  extracting.delete(n)
  if(owner===active&&current())draw()
 }
}

let styleModels,loadingStyles=false
function nodeModelSettings(n){
 const {model='',effort=''}=n.useGlobalModel===false?n:config
 return {model,effort}
}
function globalModelName(){
 if(config.accessMode==='api')return apiConfig?.profiles[apiConfig.baseUrl]?.textModel||'未选择'
 const model=styleModels?.find(m=>config.model?m.id===config.model:m.default)
 return model?.name||config.model||(styleModels?'默认':'读取中…')
}
function nodeModelControls(n){
 if(config.accessMode==='api')return '<div class="modelChoice"><span>API 调度模型</span><span class="globalModelName">'+esc(globalModelName())+'</span></div>'
 const global=n.useGlobalModel!==false
 return '<div class="modelChoice"><label><input type="checkbox" data-style-key="useGlobalModel"'+(global?' checked':'')+'>使用全局模型</label>'+
  (global?'<span class="globalModelName">'+esc(globalModelName())+'</span>':'<button data-act="refreshStyles" title="刷新模型" aria-label="刷新模型">'+icon('refresh')+'</button>')+'</div>'+
  (global?'':'<div class="styleModels">'+styleModelFields(n)+'</div>')
}
function modelControls(models,settings,local){
 const standard=models.find(m=>m.default)
 const current=settings.model||'默认',effort=settings.effort||'默认'
 const chosen=settings.model?models.find(m=>m.id===current):standard
 const label=id=>id==='默认'?(standard?'默认 · '+standard.name:'默认'):models.find(m=>m.id===id)?.name||id
 const level=v=>v==='默认'&&chosen?.defaultEffort?'默认 · '+chosen.defaultEffort:v
 function control(key,title,value,choices,format){
  const attrs=local?'data-style-key="'+key+'"':'id="'+key+'"'
  const input=dropdown(title,value,options(value,choices,format),attrs)
  return local?'<div class="row">'+title+input+'</div>':'<span>'+title+'</span>'+input
 }
 const title=settings.k==='psd'?'拆层模型':settings.k==='extract'?'提取模型':'反推模型'
 return control('model',local?title:'调度模型',current,['默认',...models.map(m=>m.id)],label)+
  control('effort',local?'思考强度':'推理强度',effort,['默认',...(chosen?.efforts||[])],level)+
  (settings.model&&!chosen?'<p>原模型已不可用，请重新选择模型。</p>':'')
}
function styleModelFields(n){
 if(!styleModels)return '<p>正在读取模型…</p>'
 return styleModels.length?modelControls(styleModels,n,true):'<p>未读取到模型，请在「模型」面板检查连接后刷新。</p>'
}
function renderGlobalModelName(){
 const name=globalModelName()
 for(const el of all('.globalModelName'))el.textContent=name
}
function renderStyleModels(){
 renderGlobalModelName()
 for(const box of all('.styleModels')){
  box.innerHTML=styleModelFields(get(box))
 }
}
async function fetchStyleModels(force=false){
 if(config.accessMode==='api')return
 if(loadingStyles||(!force&&styleModels))return
 loadingStyles=true
 try{styleModels=await api('models')}
 catch(err){styleModels=[];toast(err.message)}
 finally{loadingStyles=false;renderStyleModels()}
}
function analysisControls(n,busy=false){
 const style=n.k==='extract'
 const action=style?'extract':'describe'
 const targets=n.k==='ref'?descriptionTargets(g,n):[]
 const linked=targets.length===1&&targets[0].node
 const title=style?'提取风格':targets.length>1?'分项反推（'+targets.length+'）':linked?'再次反推 #'+linked.id:'反推提示词'
 if(!style)busy=targets.length?targets.some(t=>t.node&&descriptionState(t.node)):!!descriptionState(n)
 let picker=''
 if(n.k==='ref'){
  const selected=descriptionScopes(n)
  const choices=['全部',...descriptionFields].map(k=>'<label><input type="checkbox" data-describe value="'+k+'" '+(selected.includes(k)?'checked':'')+'>'+k+'</label>').join('')
  picker='<details data-open="describeOpen" class="prompt-group describe-picker" '+(n.describeOpen?'open':'')+'><summary>反推范围<small>'+selected.join('、')+'</small></summary><div class="prompt-options">'+choices+'</div></details>'
 }
 return picker+(linked?'':nodeModelControls(n))+
  '<div class="analysisActions"><button class="btn" data-act="'+action+'" '+(busy?'disabled':'')+'>'+icon(style?'style':'text')+(busy?'处理中…':title)+'</button></div>'
}
function scopeFields(n,busy){
 const scope=n.scope??defaultScope
 const checks=scopeOptions.map(label=>'<label><input type="checkbox" data-scope value="'+label+'" '+(scope.includes(label)?'checked':'')+'>'+label+'</label>').join('')
 return '<details class="scope prompt-group" '+(n.advanced?'open ':'')+(busy?'inert':'')+'><summary>提取范围<small>'+scope.length+'</small></summary>'+
  '<div class="prompt-options">'+checks+'</div><input class="input" data-key="focus" maxlength="200" aria-label="提取重点" placeholder="提取重点（可选），例如顶部导航和卡片间距" value="'+esc(n.focus)+'"></details>'
}
function styleCard(n,connected){
 const busy=extracting.has(n)
 const warning=n.styleSourceKey&&!busy?'<div class="styleWarning" role="status" hidden><span></span><button data-act="manualStyle" title="保留现有文字，解除与风格图的关联">转为手写</button></div>':''
 const source=connected?'<div class="linkedStyle">'+icon('image')+'已连接 '+connected+' 个风格图输入</div>':
  '<button data-act="styleUpload" class="recipeSource">'+(n.src?'<img data-loading src="'+esc(previewURL(n.src))+'" alt="风格图"><span>'+icon('swap')+'更换</span>':icon('upload')+'选择风格图')+'</button>'
 return '<div class="recipeNode">'+source+warning+scopeFields(n,busy)+analysisControls(n,busy)+
  '<div class="row recipeHeading" '+(busy?'inert':'')+'>'+presetSelector(n)+'</div>'+
  '<p>选择预设会替换下方描述和七色色卡。</p>'+
  '<textarea class="textarea" rows="5" data-key="text" aria-label="风格词" placeholder="提取后可编辑风格词和色卡，也可直接输入。" '+(busy?'readonly':'')+'>'+esc(n.text)+'</textarea>'+
  '<div class="palette" aria-label="估算色卡，点击修改颜色" '+(busy?'inert':'')+'>'+swatches(n.text)+'</div><div class="colorEditor" hidden></div>'+
  '<div class="recipeFooter toolRow"><button data-act="collect">'+icon('bookmark')+'收藏风格</button></div></div>'
}
function openStyleNode(src,text=''){
 const [x,y,w]=bounds()
 const n=add('extract',g.ns.length?[x+w+100,y]:[0,0],{src,text})
 focusNode(n)
}
const uiPlatforms={
 '手机 App':['iOS','Android','微信小程序'],
 '桌面 App':['Windows','macOS'],
 '手机网页':['移动 Web'],
 '桌面网页':['桌面 Web']
}
const uiProfiles={
 '移动 Web':[390,844,24,18,16,12,'移动浏览器网页内容区，使用 4 栏响应式网格和适于触屏的操作；不要绘制原生 App 状态栏、手势条或浏览器外框'],
 '桌面 Web':[1440,900,24,18,14,12,'桌面浏览器网页内容区，使用 12 栏网格，导航和内容列对齐，不绘制原生窗口控件或浏览器工具栏'],
 macOS:[1440,900,22,16,13,11,'原生 macOS 工具栏、侧栏与紧凑控件，使用系统字形'],
 Windows:[1440,900,28,20,14,12,'遵循 Windows Fluent 层级，命令栏和列表对齐'],
 iOS:[390,844,28,20,17,13,'遵循 iOS 导航与安全区，交互热区至少 44 pt'],
 Android:[360,800,24,22,16,12,'遵循 Material 3，保留系统栏安全区，交互热区至少 48 dp'],
 微信小程序:[375,812,24,18,16,12,'保留微信右上角胶囊与导航安全区，底部避开手势条']
}
function uiDesignSelection(n){
 let type=n.uiType,platform=n.uiPlatform
 if(type==='电脑 UI')type=platform==='Windows'||platform==='macOS'?'桌面 App':'桌面网页'
 if(type==='手机 UI')type=['Web','移动 Web'].includes(platform)?'手机网页':'手机 App'
 if(platform==='Web'&&(type==='手机网页'||type==='桌面网页'))platform=uiPlatforms[type][0]
 return {type,platform}
}
const uiDensity={
 精简:{phone:10,desktop:18,rule:'首屏只留核心任务与主操作，合并重复区域，次要模块移到屏外。列表最多 3 行。'},
 标准:{phone:16,desktop:28,rule:'首屏展示核心功能，保留关键状态和导航，其他内容滚动查看。列表最多 5 行。'},
 紧凑:{phone:24,desktop:44,rule:'保留更多功能与关键数据，收紧间距，列表最多 8 行。'}
}
const uiCopy=['原文保留','智能精简','自由生成','指定文字']
const copyMode=n=>n.uiCopy==='仅指定文字'?'指定文字':n.uiCopy??'原文保留'
const ratioOptions=['自动','参考图','1:1','3:2','2:3','16:9','9:16','4:3','3:4','21:9','9:21','自定义']
function imageRatio(w,h){
 // Prefer familiar presets for nearly matching image sizes, then find a small integer pair.
 for(const preset of ratioOptions){
  if(!preset.includes(':'))continue
  const [x,y]=preset.split(':').map(Number)
  if(w*y===h*x)return preset
  if(Math.abs(w*y/(h*x)-1)<=0.015)return '≈'+preset
 }
 const aspect=Math.max(w,h)/Math.min(w,h)
 let best=Infinity,label
 for(let short=1;short<=16;short++){
  const long=Math.round(short*aspect)
  const error=Math.abs(long/short-aspect)
  if(error>=best)continue
  best=error
  label=w>h?long+':'+short:short+':'+long
  if(!error)return label
 }
 return '≈'+label
}
function uiSpec(n){
 const selection=uiDesignSelection(n),{type}=selection
 if(!type||type==='无'||n.outputType==='GIF 动图')return null
 const platform=selection.platform??uiPlatforms[type][0]
 const [width,height,title,heading,body,caption,guide]=uiProfiles[platform]
 const labels=copyMode(n)==='指定文字'?(n.uiText||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean):null
 const density=uiDensity[n.uiDensity??'标准']
 const phone=type==='手机 App'||type==='手机网页'
 const limit=copyMode(n)==='智能精简'?(phone?density.phone:density.desktop):null
 const ratio=n.uiRatio??(n.uiPixels?.trim()?'自定义':'自动')
 return {type,platform,width,height,ratio,sizes:[title,heading,body,caption],guide,labels,density,phone,limit,preserve:copyMode(n)==='原文保留'}
}
function uiControls(n,spec,hasRef){
 const row=(key,title,value,items)=>field({[key]:value},key,title,items)
 const type=row('uiType','设计规范',uiDesignSelection(n).type??'无',['无',...Object.keys(uiPlatforms)])
 if(!spec)return type
 const copy=copyMode(n)
 return type+'<div class="uiSpec">'+
  (uiPlatforms[spec.type].length>1?row('uiPlatform','平台',spec.platform,uiPlatforms[spec.type]):'')+
  row('uiDensity','信息密度',n.uiDensity??'标准',Object.keys(uiDensity))+
  row('uiCopy','文案',copy,uiCopy)+
  (copy==='指定文字'?'<textarea class="textarea" data-key="uiText" aria-label="允许显示的文字" placeholder="每行一条，留空则不显示文字">'+esc(n.uiText??'')+'</textarea>':'')+
  (n.uiExact?'':'<label><input type="checkbox" data-layout-plan '+(n.uiSmart?'checked':'')+'>智能 UI 规划<small>'+(spec.ratio==='自动'?'逻辑 '+spec.width+' × '+spec.height:'按构图比例')+'</small></label>')+
  (spec.preserve?'<p>'+(hasRef?'保留原稿和参考图中的可见文案。':'未连接参考图，只保留文字输入中的文案。')+'</p>':'')+
  '<p>'+(spec.limit?'首屏目标 ≤ '+spec.limit+' 处文字。':'')+(n.uiExact?'逻辑画布 '+spec.width+' × '+spec.height+'。':n.uiSmart?'先核对文案并绘制线框，最多增加 1 次调用。':'生成时整理需求，不增加调用。')+'</p></div>'
}
function uiBrief(n,spec,hasImages,source=''){
 const {platform,width,height,sizes,guide,density,phone,limit}=spec
 const copy=copyMode(n)
 const [title,heading,body,caption]=sizes
 const explicitType=/(?:字号|字重|行高|font-size|font-weight|line-height)\s*(?:[：:=]|为|约)?\s*\d/i.test(source)
 const canvas=spec.ratio==='自动'?'未指定画幅时，逻辑画布 '+width+'×'+height:'逻辑画布宽 '+width+'，高度按指定宽高比计算'
 const layout=[
  '用户明示的布局、字号、字重、颜色与可见文案优先。下列平台值仅补未指定项，不复述、不覆盖已指定项。',
  canvas+'。'+guide+'。',
  explicitType?'采用原稿指定的字级、字重及行高。未指定的文字保持标题、正文和说明的视觉层级，不套用另一套字号。':
   '未指定字号时，页面标题和主名称 '+title+'，分区标题 '+heading+'，正文、对话和按钮文字 '+body+'，属性标签和辅助文字 '+caption+'。未指定强调方式的按钮用字重强化。',
  '未指定间距时用 8 单位网格，默认左右边距 '+(phone?16:32)+'、行高至少为字号的 1.3 倍。采用平台默认尺寸时，按实际画面宽度 ÷ '+width+' 等比缩放，文字与控件同步缩放。',
  '分别遵循主体插画和界面组件各自的绘制方式。除非明确要求转换媒介，卡片、按钮和装饰的材质、高光、投影只作用于对应组件。若角色为扁平矢量插画，保留 2D 色块和画面内渐变，不转成 3D 模型。'
 ].join('\n')
 if(spec.preserve)return [
  '原文保留。按 '+platform+' 设计，默认信息密度'+(n.uiDensity??'标准')+'。尊重原稿已指定的排版，其余用平台默认。',
  layout,
  '逐字保留原稿明确指定的画面文案'+(hasImages?'和用途为整体或 UI 布局的参考图中可辨认的原文':'')+'。核对标题、副标题、正文、对话、按钮、角标、署名和小字，保留语言、标点、数字、大小写、重复次数与阅读顺序。',
  hasImages&&'原稿明确指定的替换优先。同一文案在原稿与参考图重复描述时按原位置呈现，不重复添加。',
  '不删减、不改写、不翻译、不补写。设计说明、位置描述和尺寸参数不作为画面文字。',
  '完整呈现要求的内容和行数。空间不足时优先缩减次要装饰；只有未指定行数或布局的内容才可调整换行。'+(spec.ratio==='自动'?'未限定画幅的长图允许延展高度。':''),
  n.uiSmart&&'最后一张为布局线框，仅参考位置与层级，文案以原稿'+(hasImages?'及原始参考图':'')+'为准。'
 ].filter(Boolean).join('\n')
 const lines=spec.labels
 const words=copy==='指定文字'?(lines.length?'可见文字仅限以下 JSON 列表，逐条原样各用一次，不画引号或列表标点：'+JSON.stringify(lines):'全屏无文字、数字或字母，使用纯图标。'):
  limit?'整屏最多 '+limit+' 处可见文字（每个独立标签、数字、标题、按钮、导航项各计一处，不必用满）。优先保留核心名称、关键数值、操作和必要导航。原稿引号内也是候选，删除副标题、卡片解释、重复徽章字、宣传语和装饰英文。保留项不改数字、价格和专名。常用动作图标化。':'按业务场景补充自然、真实的界面文案。'
 return [
  '输出一张 '+platform+' 单屏 UI 截图，正视、满幅，无设备外框、透视或展示背景。',
  layout,
  '空间不足时只减少未指定的示例项，不压缩指定文字。',
  '未指定密度时：'+density.rule+' 未指定的次要内容可移到屏外，不在底部露出被导航遮挡的半个模块。',
  phone&&limit&&'每行最多 '+(n.uiDensity==='精简'?2:3)+' 张内容卡片，多余项横向滑动查看；每张只放图标、单行短标题和必要状态，禁止说明小字。底部导航不受卡片列数限制。',
  '功能说明、尺寸和排版要求不作为画面文案，忽略参考图内的旧文字。'+words,
  n.uiSmart&&'最后一张参考图是布局线框，仅遵循其位置、大小和文字层级，不复制灰色占位块或线框样式。'
 ].filter(Boolean).join('\n')
}
