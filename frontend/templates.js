const migrationPrompt='将指定风格迁移到内容图。保留主体身份和原有文字，仅迁移风格描述中指定的特征，其余内容保持不变。'
let templates=[],workflowVersion='',workflowError='',workflowRequest,workflowUpdate='',workflowBundled=true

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
 activate(tab)
 save()
}

function renderTemplateList(){
 const listEl=$('.template-list')
 const search=$('#flow-search')
 renderWorkflowUpdate()
 if(!templates.length){
  $('#template-count').textContent=''
  listEl.textContent=workflowRequest?'正在加载工作流…':'工作流库加载失败，点击刷新重试'
  return
 }
 const top=listEl.scrollTop
 const expanded=new Map(Array.from(listEl.querySelectorAll('details'),el=>[el.dataset.group,el.dataset.expanded?el.dataset.expanded==='true':el.open]))
 listEl.replaceChildren()
 const symbols={'静态生成':'image','参考图编辑':'style','风格与角色':'style','GIF 动图':'play','批量与串联':'nodes','本地导出':'download'}
 const initial=templates.find(t=>t.name===g.name)||templates[0]
 for(const group of new Set(templates.map(t=>t.group))){
  const section=document.createElement('details')
  section.className='template-group'
  section.dataset.group=group
  section.open=expanded.get(group)??(group===initial.group)
  section.innerHTML='<summary>'+icon(Object.hasOwn(symbols,group)?symbols[group]:'nodes')+'<span>'+esc(group)+'</span><small></small></summary>'
  for(const t of templates.filter(t=>t.group==group)){
   const hint=t.hint||(!t.text?'本地':t.variants?t.variants.length+' 张':t.recent?'历史 ×'+t.recent:t.refs?'上传 ×'+t.refs.length:t.next||t.compare?'2 次':'')
   const entry=document.createElement('button')
   entry.textContent=t.name
   section.append(entry)
   entry.onclick=()=>{
    openTab(template(t))
    if(t.guide)toast(t.guide,5200)
    else if(!t.text)toast('选择一张静态图后直接下载，无需调用 Codex')
    else if(t.refs)toast('请先在加载图片节点选择 '+t.refs.length+' 张参考图')
    else if(t.recent)toast('运行时将使用最近 '+t.recent+' 张生成结果')
   }
   if(t.format==='PSD')entry.insertAdjacentHTML('beforeend',psdBeta)
   entry.dataset.query=[group,t.name,t.style,t.compare,t.guide,hint].join(' ').toLowerCase()
   if(hint)entry.insertAdjacentHTML('beforeend','<small>'+esc(hint)+'</small>')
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
