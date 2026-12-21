let templates=[],workflowVersion='',workflowError='',workflowRequest,workflowUpdate='',workflowBundled=true

const exampleInputs={
 'UI 复刻 (仅用提示词)':['ui-demo.png'],
 'UI 复刻 (保留参考图)':['ui-demo.png'],
 '图像分层导出 PSD':['market-poster.png'],
 '参考图编辑':['portrait.jpg'],
 '风格预设重绘':['landscape.jpg'],
 '双参考图编辑':['landscape.jpg','watercolor.jpg'],
 '选区重绘':['cup.jpg'],
 '自定义画布扩展':['cabin-outpaint.jpg'],
 '图像反推与复绘':['watercolor.jpg'],
 '提取风格词并重绘':['watercolor.jpg','landscape.jpg'],
 '同一角色多场景生成':['character.jpg'],
 '批量统一画风':['watercolor.jpg',['landscape.jpg','cup.jpg','scene.jpg']],
 '同图多媒介对比':['landscape.jpg'],
 '静图转 GIF':['seaside-flag.jpg'],
 'GIF 风格重绘':['boat.gif'],
 'GIF 取帧与封面制作':['boat.gif'],
 '同场景四季变换':['landscape.jpg']
}

const exampleUiDraft=`【原图结构】
1200×760 的桌面界面。左侧浅蓝灰固定侧栏约154px，顶部左对齐「轻页」。下列四项依次为「概览」「全部应用」「常用工具」「设置」；第二项用白色圆角选中态。右侧顶栏「应用中心」。横幅左侧「工作台」「把常用工具放在一个地方。」，右侧蓝底按钮「查看详情」。
横幅下方两个并排的白色圆角卡片，标题「常用工具」「协作空间」，两者右上角都写「更多」。左卡按行排列：日历／安排每周计划、便签／随手记录想法；文件／整理项目资料、计时器／开启专注时间。右卡按行排列：消息／查看团队更新、看板／跟进任务进度；成员／查找同事与角色、动态／浏览最近的修改。左下小字「总共 8 个应用」。
【原图设计规范】
背景蓝灰 #EEF2F6，侧栏 #E4ECF4，白卡无边线，浅蓝横幅约 974×153px；卡片距约 16px。主标题约 32px、600，分区标题 18px、600；条目名 16px、500，说明 13px、400，保留单行。蓝色主按钮约 192×53px。每项图标使用 42×42px 圆角方框，蓝、紫、绿、橙四色淡底，中心小方线框等比居中；不要拉伸，不加分割线。`
const exampleWatercolor='透明水彩与冷压纸纹。湿画法轻叠天空和海面，靛蓝长笔触铺水，橙金夕照作冷暖对比；干笔勾岩石，留纸白表现浪花。'

async function exampleGraph(t,loadImage=imageData){
 const graph=template(t),inputs=t.exampleAsset?[t.exampleAsset]:exampleInputs[t.name]
 if(!inputs)return graph
 const targets=graph.ns.filter(n=>n.k==='ref'||n.k==='album'||
  (n.k==='extract'&&!graph.links.some(([,to])=>to===n.id)))
 // A newer catalog can reuse a name with different inputs. Still open its graph.
 if(targets.length!==inputs.length)return graph
 const loaded=await Promise.all(inputs.map(input=>Promise.all(
  (Array.isArray(input)?input:[input]).map(name=>loadImage('example-inputs/'+name)))))
 targets.forEach((n,i)=>{
  if(n.k==='album'){
   n.images=loaded[i]
   for(const [from,to] of graph.links.slice())if(from===n.id){
    const gen=graph.ns.find(node=>node.id===to)
    if(!isGenerator(gen))continue
    gen.batch=String(n.images.length)
    syncPreviews(graph,gen,null)
    previewIds(graph,to).forEach((id,j)=>{graph.ns.find(view=>view.id===id).title='第 '+(j+1)+' 张预览'})
   }
  }else n.src=loaded[i][0]
 })
 // Seed matching bundled inputs, not old user canvases or results from a model.
 if(t.recipe==='repaint'&&inputs[0]==='cup.jpg'){
  targets[0].edit={w:1200,h:900,box:{x:0,y:0,w:1200,h:900},fill:'',note:'',
   items:[{kind:'brush',size:32,points:[[470,425],[550,438],[640,442],[734,434]],note:'沿选区给杯身加一道细白釉线，只改这条线。'}]}
 }else if(t.recipe==='expand'&&inputs[0]==='cabin-outpaint.jpg'){
  targets[0].edit={w:1200,h:800,box:{x:0,y:0,w:645,h:800},items:[],
   note:'保留原图的木屋、河岸和光线。',fill:'在右侧延续溪流、草岸和树影，保持透视。'}
 }else if(t.recipe==='ui-recreate'&&inputs[0]==='ui-demo.png'){
  const draft=graph.ns.find(n=>n.k==='describe')
  draft.text=exampleUiDraft
  draft.uiDraft={version:2,sourceKey:await styleHash(draft,nodeSources(graph,draft)),sourceSize:[1200,760],
   hasDesign:true,uiType:'自动识别',updatedAt:Date.now()}
 }else if(['remake','transfer','album'].includes(t.recipe)&&inputs[0]==='watercolor.jpg'){
  const extract=graph.ns.find(n=>n.k==='extract')
  extract.text=exampleWatercolor
  extract.styleSourceKey=await styleHash(extract,nodeSources(graph,extract))
  const describe=graph.ns.find(n=>n.k==='describe')
  if(describe)describe.text='横幅：白墙红顶灯塔位于左侧岩岸，右侧夕阳沉向海平面，暖橙霞光映在海面，前景白浪拍岸。保留构图与黄昏光线。'
 }
 return graph
}

// Lay out new demo tabs from the real card sizes. Existing canvases are never moved.
function arrangeExample(graph,measure){
 const {ns,links}=graph
 if(!ns.length)return
 const inputs=new Map(ns.map(n=>[n.id,[]])),outputs=new Map(ns.map(n=>[n.id,[]]))
 for(const [from,to] of links){
  if(!inputs.get(to).includes(from))inputs.get(to).push(from)
  if(!outputs.get(from).includes(to))outputs.get(from).push(to)
 }
 const ranks=new Map()
 function rank(id){
  if(!ranks.has(id))ranks.set(id,Math.max(0,...inputs.get(id).map(from=>rank(from)+1)))
  return ranks.get(id)
 }
 for(const n of ns)rank(n.id)
 // A prompt for the second step belongs next to the first result, not at the far left.
 for(const n of ns)if(['text','style','series'].includes(n.k)&&!inputs.get(n.id).length&&outputs.get(n.id).length){
  ranks.set(n.id,Math.min(...outputs.get(n.id).map(rank))-1)
 }
 const blocks=new Map(ns.map(n=>[n.id,measure(n)]))
 const groups=new Map((graph.groups||[]).flatMap(group=>group.ids.map(id=>[id,group.name])))
 const last=Math.max(...ranks.values())
 const columns=Array.from({length:last+1},()=>[])
 for(const n of [...ns].sort((a,b)=>a.y-b.y||a.x-b.x||a.id-b.id))columns[ranks.get(n.id)].push(n)
 const gap=(a,b)=>groups.get(a.id)!==groups.get(b.id)&&(groups.has(a.id)||groups.has(b.id))?84:28
 const plans=columns.map((nodes,i)=>{
  const batches=i===last&&nodes.length>2&&nodes.every(n=>n.k==='view'&&!outputs.get(n.id).length&&inputs.get(n.id).length===1)
  const byParent=new Map()
  if(batches)for(const n of nodes){
   const source=inputs.get(n.id)[0]
   if(!byParent.has(source))byParent.set(source,[])
   byParent.get(source).push(n)
  }
  const positions=[]
  let width=0,height=0
  if(batches){
   // Keep each generator's result order in its own two-row grid.
   const cellWidth=Math.max(...nodes.map(n=>blocks.get(n.id)[0]))
   for(const [source,views] of byParent){
    if(height)height+=80
    const ordered=links.filter(([a,b])=>a===source&&views.some(n=>n.id===b)).map(([,b])=>views.find(n=>n.id===b))
    const rowHeights=[0,0]
   ordered.forEach((n,j)=>{
    const [w,h]=blocks.get(n.id)
    // Multi-batch demos fit their loaded previews, not just the empty slots.
    const reserved=byParent.size>1?w+240:0
    rowHeights[j%2]=Math.max(rowHeights[j%2],h,reserved)
   })
    ordered.forEach((n,j)=>positions.push([n,Math.floor(j/2)*(cellWidth+32),height+(j%2?rowHeights[0]+28:0)]))
    width=Math.max(width,Math.ceil(views.length/2)*(cellWidth+32)-32)
    height+=rowHeights[0]+(rowHeights[1]?rowHeights[1]+28:0)
   }
  }else{
   nodes.forEach((n,j)=>{
    if(j)height+=gap(nodes[j-1],n)
    const [w,h]=blocks.get(n.id)
    positions.push([n,0,height])
    width=Math.max(width,w);height+=h
   })
  }
  return {width,height,positions}
 })
 // Keep the two style branches in matching rows, even when preview cards are taller.
 const compareGroups=(graph.groups||[]).filter(group=>group.name==='方案一'||group.name==='方案二')
 if(compareGroups.length===2){
  let row=0
  for(const group of compareGroups){
   let h=0
   for(const plan of plans)for(const pos of plan.positions)if(group.ids.includes(pos[0].id)){
    pos[2]=row;h=Math.max(h,blocks.get(pos[0].id)[1]);plan.compare=true
   }
   row+=h+84
  }
  for(const plan of plans)if(plan.compare)plan.height=row-84
 }
 const height=Math.max(...plans.map(p=>p.height))
 let x=0
 for(const p of plans){
  const top=Math.round((height-p.height)/2)
  for(const [n,dx,dy] of p.positions){n.x=x+dx;n.y=top+dy}
  if(p.positions.length)x+=p.width+100
 }
}

function useWorkflows(data,bundled=false){
 templates=data.templates
 workflowVersion=data.version
 workflowBundled=bundled
 workflowUpdate=workflowError=''
 if(panel==='flows')renderTemplateList()
}

function renderWorkflowUpdate(){
 const button=$('#refresh-workflows')
 if(!button)return
 button.disabled=!!workflowRequest||!!libraryCheck
 button.classList.toggle('available',!!workflowUpdate)
 button.innerHTML=icon('refresh')+(workflowUpdate?'热更新':'')
 const label=workflowUpdate?'热更新工作流库':'检查工作流更新'
 button.setAttribute('aria-label',label)
 button.title=workflowError||label
}

async function loadWorkflows(){
 try{
  workflowRequest=api('workflows')
  const {catalog,bundled,warning}=await workflowRequest
  useWorkflows(catalog,bundled)
  if(warning)toast(warning)
 }catch(err){
  workflowError=err.message
  console.warn('工作流库读取失败',err)
 }finally{
  workflowRequest=null
  if(!templates.length&&panel==='flows')renderTemplateList()
  renderWorkflowUpdate()
  renderAbout()
 }
}

function updateWorkflows(){
 if(workflowUpdate||!templates.length)return showLibraries()
 return checkLibraries(true)
}

// Only seed a new workspace while the initial tab is untouched.
function openStarter(tab){
 if(tab!==active||tabs.length!==1||tab.undo.length||g.ns.length||g.name!=='新工作流')return
 if(!templates.length)return
 tab.graph=template()
 activate(tab,true,true)
 save()
}

function renderTemplateList(){
 const listEl=$('.template-list')
 const search=$('#flow-search')
 renderWorkflowUpdate()
 if(!templates.length){
  $('#template-count').textContent=''
  if(workflowRequest)listEl.innerHTML=loadingRows('正在加载工作流')
  else listEl.textContent='工作流库加载失败，点击刷新重试'
  return
 }
 const top=listEl.scrollTop
 const expanded=new Map(Array.from(listEl.querySelectorAll('details'),el=>[el.dataset.group,el.dataset.expanded?el.dataset.expanded==='true':el.open]))
 listEl.replaceChildren()
 const symbols={'UI 界面设计':'nodes','静态生成':'image','参考图编辑':'style','风格与角色':'style','GIF 动图':'play','批量与串联':'nodes','本地导出':'download'}
 const initial=templates.find(t=>t.name===g.name)||templates[0]
 for(const group of new Set(templates.map(t=>t.group))){
  const section=document.createElement('details')
  section.className='template-group'
  section.dataset.group=group
  section.open=expanded.get(group)??(group===initial.group)
  section.innerHTML='<summary>'+icon(Object.hasOwn(symbols,group)?symbols[group]:'nodes')+'<span>'+esc(group)+'</span><small></small></summary>'
  const entries=templates.filter(t=>t.group===group)
  for(const t of entries){
   const entry=document.createElement('button')
   entry.textContent=t.name
   section.append(entry)
   entry.onclick=async()=>{
    entry.disabled=true
    try{
     await catalogRequest?.catch(()=>{})
     openTab(await exampleGraph(t),null,true)
    }catch(err){toast('模板打开失败：'+err.message)}
    finally{entry.disabled=false}
   }
   entry.dataset.query=[group,t.name,t.style,t.compare,t.text,t.hint,t.guide,
    t.recipe==='repaint'?'局部重绘':t.recipe==='expand'?'自由扩图':''].join(' ').toLowerCase()
  }
  listEl.append(section)
 }
 listEl.insertAdjacentHTML('beforeend','<p id="empty-templates" hidden>没有匹配的模板</p>')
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
 listEl.scrollTop=top
}
