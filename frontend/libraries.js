let librariesReady=false,starterTab,libraryCheck

function hasLibraryUpdate(){return !!(nodeUpdate||catalogUpdate||workflowUpdate)}

function missingLibraries(){
 if(!librariesReady)return []
 return [nodeUpdate&&'节点库',(!catalogVersion||catalogUpdate||missingImages)&&'风格预设',(workflowUpdate||!workflowVersion)&&'工作流库'].filter(Boolean)
}

function tryStarter(){
 if(!starterTab||!templates.length||catalogRequest||$('#library-setup'))return
 openStarter(starterTab)
 starterTab=null
}

async function initLibraries(){
 const styles=loadCatalog()
 await loadWorkflows()
 await styles
 tryStarter()
 librariesReady=true
 renderAbout()
 if(prefs.updates)checkLibraries()
 if(!catalogVersion&&!localStorage.pixFlowLibrariesSeen)showLibraries()
 setInterval(()=>{if(!document.hidden&&!$('#library-setup'))checkLibraries()},3600000)
}

async function checkLibraries(manual=false){
 if(!librariesReady)return
 if(!libraryCheck){
  const before=[catalogUpdate,workflowUpdate,nodeUpdate?.version]
  const stylesAtStart=presets,flowsAtStart=templates
  libraryCheck=Promise.allSettled([
   catalogVersion?api('catalog/check',{}):null,
   api('workflows/check',{}),checkNodes()
  ]).then(([styles,flows,nodes])=>{
   // An install may have finished while the remote checks were in flight.
   if(stylesAtStart===presets&&catalogVersion){
    if(styles.status==='fulfilled'){
     catalogUpdate=styles.value.update||''
     missingImages=styles.value.missing
     catalogError=''
    }else catalogError=styles.reason.message
   }
   if(flowsAtStart===templates){
    if(flows.status==='fulfilled'){
     workflowUpdate=flows.value.update||''
     workflowError=''
    }else workflowError=flows.reason.message
   }
   if(nodes.status==='rejected')nodeCheckError=nodes.reason.message
   const changed=[nodeUpdate&&nodeUpdate.version!==before[2]&&'节点库',catalogUpdate&&catalogUpdate!==before[0]&&'风格预设',workflowUpdate&&workflowUpdate!==before[1]&&'工作流库'].filter(Boolean)
   if(changed.length&&!manual&&!$('dialog[open]'))toast(changed.join('、')+'有更新，可在「关于」中热更新')
   if(catalogError||workflowError||nodeCheckError)console.warn('内置库检查失败',catalogError,workflowError,nodeCheckError)
  }).finally(()=>{
   libraryCheck=null
   renderWorkflowUpdate()
   renderAbout()
  })
  renderWorkflowUpdate()
  renderAbout()
 }
 await libraryCheck
 if(!manual)return
 if(missingLibraries().length)return showLibraries()
 const error=nodeCheckError||catalogError||workflowError
 if(error)toast('内置库检查失败，'+error)
 else if(nodeLocalSnapshot)toast('节点更新包尚未上线，继续使用当前版本。其他内置库已是最新版本。')
 else toast('内置库已是最新版本')
}

// Read progress as it arrives. EOF alone cannot confirm validation or installation.
async function downloadLibrary(name,id,progress){
 const response=await fetch('/libraries/update',{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,id})
 })
 if(!response.ok)throw Error('更新请求失败 '+response.status)
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let buffer=''
 for(;;){
  const {done,value}=await reader.read()
  if(done)throw Error('下载中断，请重试')
  buffer+=decoder.decode(value,{stream:true})
  const lines=buffer.split('\n')
  buffer=lines.pop()
  for(const line of lines){
   const event=JSON.parse(line)
   if('error' in event)throw Error(event.error||'更新失败')
   if(event.complete)return
   progress(event)
  }
 }
}

let installingLibrary=''
async function installLibrary(name,id,progress){
 if(installingLibrary)throw Error('内置库正在更新')
 installingLibrary=name
 try{
  if(name==='nodes')return await applyNodes(nodeUpdate,true)
  await downloadLibrary(name,id,progress)
  if(name==='depth')return
  const {catalog,missing,bundled,legacy,previews}=await api(name)
  if(!catalog)throw Error('未找到已下载的缓存')
  if(name==='catalog'){
   if(missing)throw Error('仍有 '+missing+' 张预览图未缓存')
   useCatalog(catalog,0,legacy,previews,bundled)
   refreshCatalogNodes()
  }else useWorkflows(catalog,bundled)
 }finally{
  installingLibrary=''
  renderAbout()
 }
}

async function ensureDepthModel(){
 const info=await api('libraries/size',{name:'depth'})
 if(!info.available)await requireImageEnvironment()
 if(!info.available)throw Error(windowsDesktop?'画质重建需要可用的桌面版深度组件':'画质重建需要图像组件，请到「管理内置库 → Python 环境」配置')
 if(info.cached)return true
 if(windowsDesktop){
  openPythonEnvironment()
  throw Error('请在「Python 环境」中补齐画质重建组件。')
 }
 return showLibraries(info)
}

function showLibraries(depth=null){
 if($('#library-setup'))return false
 const d=document.createElement('dialog')
 d.id='library-setup'
 d.setAttribute('aria-labelledby','setup-title')
 d.innerHTML='<button class="setup-close" aria-label="关闭">'+icon('close')+'</button>'+
  '<h2 id="setup-title" autofocus tabindex="-1">更新内置库</h2><p class="setup-sub" role="status"></p>'+
  '<div class="setup-list"></div>'+
  '<div class="setup-stats"><span></span><strong></strong></div>'+
  '<div class="setup-actions"><button class="later">稍后更新</button><button class="btn primary">立即更新</button></div>'
 document.body.append(d)
 const find=s=>d.querySelector(s)
 const main=find('.primary'),later=find('.later'),close=find('.setup-close')
 const title=find('h2'),sub=find('.setup-sub')
 let phase='ready',transfer=null,stopping=false
 let pending=missingLibraries()
 function item(name,label,symbol,desc){
  const row=document.createElement('label')
  row.className='setup-item download-fill'
  row.innerHTML='<span class="setup-icon">'+icon(symbol)+'</span><span class="setup-info"><strong>'+label+
   '</strong><small></small></span><span class="setup-status"><span></span><small></small></span>'+
   progressMarkup(label+'下载进度')
  find('.setup-list').append(row)
  const input=document.createElement('input')
  input.type='checkbox'
  input.setAttribute('aria-label',label)
  input.onchange=render
  row.querySelector('.setup-info small').textContent=desc
  const entry={name,label,row,input,bar:row.querySelector('.flow-progress'),bytes:0,done:0,status:'',complete:false}
  configure(entry)
  return entry
 }
 function choice(entry,available,checked=false){
  const {input,row,bar}=entry
  input.checked=checked
  input.disabled=!available
  if(available)row.insertBefore(input,bar)
  else input.remove()
 }
 function configure(entry){
  const {input,name,label}=entry
  const pendingItem=!!depth||pending.includes(label)
  choice(entry,name!=='depth'&&pendingItem,pendingItem)
  entry.status=''
  if(depth){
   entry.bytes=depth.bytes
   choice(entry,depth.available&&!depth.cached,depth.available&&!depth.cached)
   return
  }
  if(name==='nodes'){
   entry.status=nodeUpdate?'':activeNodes===bundledNodes?'已内置':'已安装'
   entry.bytes=nodeUpdate?new TextEncoder().encode(nodeUpdate.source).length:0
   return
  }
  if(name!=='depth'&&!input.checked){
   if(name==='catalog'){
    if(typeof catalogBundled==='boolean')entry.status=catalogBundled?'已内置':'已缓存'
   }else entry.status=workflowBundled?'已内置':'已安装'
   return
  }
  if(name==='catalog')return
  api('libraries/size',{name}).then(info=>{
   if(!d.open||entry.started)return
   entry.bytes=info.bytes
   if(name==='depth'){
    entry.cached=info.cached
    if(phase==='ready')choice(entry,info.available&&!info.cached,input.checked)
    if(info.cached||!info.available)entry.status=info.cached?'已缓存':'暂不可用'
   }
   render()
  }).catch(err=>{
   entry.row.title='无法读取大小，'+err.message
   if(name==='depth')entry.status='检查失败'
   render()
  })
 }
 const items=depth?[]:[
  item('nodes','节点库','nodes',Object.keys(nodeDefs).length+' 个节点，版本 '+activeNodes.version),
  item('catalog','风格预设','style',catalogUpdate?'提示词和预览图可热更新':missingImages?'待补齐 '+missingImages+' 张预览图':presets.length?presets.length+' 项预设与案例':'提示词、案例和预览图'),
  item('workflows','工作流库','nodes',workflowUpdate?'可热更新，无需重启':templates.length?templates.length+' 个工作流模板':'可直接使用的工作流模板'),
 ]
 const model=windowsDesktop&&!depth?null:item('depth','深度模型','layers','')
 if(model)items.push(model)
 // First launch can display the local list before the online check returns.
 if(libraryCheck&&!depth)libraryCheck.then(()=>{
  if(!d.open||phase!=='ready')return
  const previous=pending
  pending=missingLibraries()
  for(const i of items){
   if(i===model||previous.includes(i.label)===pending.includes(i.label))continue
   configure(i)
   if(i.input.checked)i.row.querySelector('.setup-info small').textContent='可热更新，无需重启'
  }
  render()
 })
 function selected(){return items.filter(i=>i.input.checked)}
 function render(){
  const ready=phase==='ready',busy=phase==='running'||phase==='paused'
  const chosen=selected()
  const viewing=ready&&!pending.length&&!chosen.length
  const installed=viewing&&(!model||model.cached)
  const bytes=chosen.reduce((sum,i)=>sum+i.bytes,0)
  const done=chosen.reduce((sum,i)=>sum+i.done,0)
  const known=chosen.every(i=>i.bytes>0)
  const percent=bytes&&known?Math.min(99,Math.floor(done*100/bytes)):0
  const labels={
   ready:depth?['画质重建需要深度模型','下载并继续','取消']:
    viewing?[installed?'内置库已就绪':'管理内置库','关闭','']:['更新内置库','立即更新','稍后更新'],
   running:depth?['正在下载深度模型','暂停下载','取消下载']:['正在更新内置库','暂停更新','取消更新'],
   paused:depth?['下载已暂停','继续下载','取消下载']:['更新已暂停','继续更新','取消更新'],
   done:[missingLibraries().length?'所选资源已就绪':'内置库已就绪','进入画布',''],
   error:depth?['深度模型未就绪','重试','取消']:['部分资源未更新','重试失败项','稍后更新']
  }
  const [heading,action,secondary]=labels[phase]
  title.dataset.resourcesTitle=heading
  title.textContent=d.classList.contains('python-open')?'管理内置库':heading
  main.textContent=action
  later.textContent=secondary
  later.hidden=!secondary
  close.hidden=busy
  main.disabled=(!viewing&&!chosen.length)||stopping||busy&&(!transfer?.started||transfer.finishing)
  later.disabled=stopping||busy&&(!transfer?.started||transfer.finishing)
  sub.textContent=ready&&depth?'安装后自动继续重建。模型会保存在本机，供下次使用。':
   viewing?(installed?'当前没有待更新的资源。':'节点、风格预设和工作流已就绪。'):
   stopping?'正在取消…':ready?(hasLibraryUpdate()?'更新后立即生效，已打开的画布保持不变。':missingImages?'补齐预览图后，离线也能浏览风格库。':!catalogVersion?'下载后可使用风格词和原图封面。':'选择要更新的资源，完成后将自动缓存。'):
   phase==='done'?'已将所选资源保存到本机。':phase==='paused'?'下载已暂停，可随时继续。':
   phase==='error'?items.filter(i=>i.error).map(i=>i.label+'更新失败，'+i.error).join('。'):
   transfer?.finishing?(transfer.name==='depth'?'正在编译深度模型…':'正在校验'+transfer.label+'…'):'正在下载所选资源，完成后将自动缓存。'
  find('.setup-stats').hidden=viewing||ready&&!!depth
  const hideSelection=!!depth||!ready||installed
  d.classList.toggle('updating',hideSelection)
  for(const i of items){
   const checked=i.input.checked
   const ratio=i.count?i.images/i.count:i.bytes?i.done/i.bytes:0
   const value=i.complete?100:Math.min(99,Math.floor(ratio*100))
   i.input.hidden=hideSelection
   if(!ready)i.input.disabled=true
   if(i.name==='nodes'&&nodeUpdate)i.row.querySelector('.setup-info small').textContent=activeNodes.version+' → '+nodeUpdate.version
   if(i.name==='depth')i.row.querySelector('.setup-info small').textContent=i.cached||checked?'用于画质重建':'首次重建时提示下载'
   const active=i===transfer
   i.row.classList.toggle('downloading',active&&phase==='running'&&!stopping)
   i.row.classList.toggle('complete',i.complete)
   if(i.name==='catalog'&&active)i.row.querySelector('.setup-info small').textContent=i.count?'缓存预览图 '+i.images+' / '+i.count:i.stage||'正在连接…'
   i.row.classList.toggle('indeterminate',active&&!i.bytes&&!i.count)
   i.row.style.setProperty('--progress',(active||i.complete?value:0)+'%')
   i.bar.hidden=!active
   if(active)setProgress(i.bar,i.bytes||i.count?value:null)
   i.row.classList.toggle('failed',!!i.error)
   const size=i.row.querySelector('.setup-status span'),status=i.row.querySelector('.setup-status small')
   size.textContent=(!ready&&!checked)||ready&&i.input.disabled&&i.status?'':i.bytes?formatBytes(i.bytes):i.name==='catalog'?(active?formatBytes(i.done):'含预览图'):'—'
   if(i.status||ready)status.textContent=i.status
   else if(!checked)status.textContent=i.name==='depth'?'按需下载':'已跳过'
   else if(!active)status.textContent='等待中'
   else if(phase==='paused')status.textContent='已暂停'
   else if(i.finishing)status.textContent='处理中'
   else status.textContent=i.bytes||i.count?value+'%':'下载中'
  }
  find('.setup-stats span').textContent=ready?'已选 '+chosen.length+' 项'+(known&&chosen.length?'，共 '+formatBytes(bytes):''):
   phase==='done'?'已下载 '+formatBytes(done):formatBytes(done)+(known?' / '+formatBytes(bytes):'')
  find('.setup-stats strong').textContent=busy&&known&&chosen.length>1?'总进度 '+percent+'%':''
 }
 async function runUpdate(){
  for(const i of selected()){
   if(stopping)break
   if(i.complete)continue
   phase='running'
   transfer=i
   if(i.name==='catalog')i.bytes=0
   Object.assign(i,{id:crypto.randomUUID(),count:0,stage:'',error:'',status:'',done:0,started:false,finishing:false})
   render()
   try{
    await installLibrary(i.name,i.id,e=>{
     if(e.started)i.started=true
     else{
      i.done=e.done
      if(e.total)i.bytes=e.total
      i.count=e.count
      i.images=e.images
      i.stage=e.stage
      i.finishing=i.count?i.images===i.count:e.total>0&&e.done>=e.total
     }
     render()
    })
    const label=i.row.querySelector('.setup-info small')
    if(i.name==='nodes')label.textContent=Object.keys(nodeDefs).length+' 个节点，版本 '+activeNodes.version
    if(i.name==='catalog')label.textContent=presets.length+' 项预设与案例'
    if(i.name==='workflows')label.textContent=templates.length+' 个工作流模板'
    i.complete=true
    i.input.remove()
    i.bytes=i.done||i.bytes
    i.done=i.bytes
    i.status='已完成'
   }catch(err){
    if(!stopping){i.error=err.message;i.status='失败'}
   }finally{
    transfer=null
   }
  }
  renderAbout()
  if(stopping){d.close();return}
  phase=selected().some(i=>i.error)?'error':'done'
  if(depth&&phase==='done'){d.close();return}
  render()
 }
 async function control(action){
  const item=transfer
  if(!item)return
  const id=item.id
  if(action==='cancel'){stopping=true;render()}
  main.disabled=later.disabled=true
  try{
   await api('libraries/control',{id,action})
   if(transfer?.id!==id)return
   if(action!=='cancel')phase=action==='pause'?'paused':'running'
   render()
  }catch(err){
   if(transfer?.id!==id)return
   stopping=false
   render()
   sub.textContent=err.message
  }
 }
 later.onclick=()=>transfer?control('cancel'):d.close()
 close.onclick=()=>d.close()
 main.onclick=async()=>{
  if(!transfer&&phase!=='done'&&selected().some(i=>i.name==='catalog')){
   try{await requireImageEnvironment()}catch(e){sub.textContent=e.message;return}
  }
  if(phase==='done'||!selected().length)d.close()
  else if(transfer)control(phase==='paused'?'resume':'pause')
  else runUpdate()
 }
 d.oncancel=e=>{if(transfer)e.preventDefault()}
 render()
 d.showModal()
 if(!depth)mountPythonEnvironment(d)
 return new Promise(resolve=>{
  d.onclose=()=>{
   d.remove()
   resolve(phase==='done')
   if(depth)return
   localStorage.pixFlowLibrariesSeen='1'
   renderAbout()
   tryStarter()
  }
 })
}
