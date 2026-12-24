// The server owns installation state and keeps downloading if this dialog closes.
function openPythonEnvironment(){
 if(!document.querySelector('#library-setup'))showLibraries()
 document.querySelector('#python-tab')?.click()
}

async function requireImageEnvironment(){
 const capability=await api('image-api/status')
 if(capability.localGif)return
 openPythonEnvironment()
 throw Error('此功能需要 Python 图像组件。请在当前窗口配置环境后重试。')
}

function mountPythonEnvironment(dialog){
 const tabs=document.createElement('div')
 tabs.className='runtime-tabs'
 tabs.setAttribute('aria-label','管理内置库')
 tabs.innerHTML='<button type="button" aria-pressed="true">内置资源</button><button type="button" id="python-tab" aria-pressed="false">Python 环境</button>'
 dialog.querySelector('h2').after(tabs)
 const panel=document.createElement('section')
 panel.className='runtime-panel'
 panel.hidden=true
 panel.innerHTML=`
 <fieldset class="runtime-modes"><legend>解释器</legend>
 <label><input name="runtime-mode" value="builtin" type="radio" checked>使用内置 Python（推荐）</label>
 <label><input name="runtime-mode" value="system" type="radio">使用系统 Python</label></fieldset>
 <div class="runtime-system" hidden>
 <label>系统解释器路径<input class="runtime-path" type="text" spellcheck="false" placeholder="Python 可执行文件的完整路径"></label>
 <div class="runtime-buttons"><button class="runtime-discover">检测系统 Python</button><button class="runtime-browse">选择文件…</button></div>
 <select aria-label="检测到的 Python" hidden></select></div>
 <div class="runtime-card"><strong class="runtime-current"></strong><p class="runtime-message" role="status"></p>
 <progress aria-label="Python 依赖下载进度" hidden></progress><small class="runtime-bytes"></small></div>
 <details class="runtime-deps"><summary>依赖检查</summary><ul></ul></details>
 <details class="runtime-options"><summary>下载来源与旧版迁移</summary>
 <p>优先复用本机文件，缺失组件从清华 PyPI 镜像下载。</p>
 <label><input class="runtime-official" type="checkbox">镜像失败时允许使用 PyPI 官方源</label>
 <label>旧版应用或解压目录（可选）<input class="runtime-legacy" type="text" spellcheck="false"></label>
 <button class="runtime-old-folder">选择旧版目录…</button></details>
 <div class="runtime-buttons"><button class="runtime-check">检测并复用</button><button class="runtime-install">安装或修复</button>
 <button class="runtime-cancel" hidden>取消</button><button class="runtime-restart" hidden>重新打开应用</button>
 <button class="runtime-rollback" hidden>回到上一环境</button></div>`
 tabs.after(panel)
 const get=s=>panel.querySelector(s)
 const msg=get('.runtime-message'), path=get('.runtime-path'), list=get('select')
 const mode=()=>get('input[name="runtime-mode"]:checked').value
 let initial=true,state=null,timer,reading=false,submitting=false
 const showMode=()=>{get('.runtime-system').hidden=mode()!=='system'}
 panel.querySelectorAll('input[name="runtime-mode"]').forEach(r=>r.onchange=showMode)
 function render(data){
  state=data
  const selected=data.selected||data.running
  if(initial){
   if(selected?.mode==='system'){get('[value="system"]').checked=true;path.value=selected.path}
   initial=false
   showMode()
  }
  const busy=data.phase==='working'
  const running=data.running
  const interpreter=data.interpreter||selected||{}
  const version=interpreter.version||data.bundled?.version
  const arch=interpreter.arch||data.bundled?.arch||data.platform
  get('.runtime-current').textContent=(running?.site?(running.mode==='system'?'当前使用系统 Python':'当前使用内置 Python'):'当前使用内置 Python · 图像组件待配置')+
    (running?.version||data.bundled?.version?' '+(running.version||data.bundled.version):'')
  const lines=[]
  if(data.interpreter&&version)lines.push('已检测 Python '+version+' · '+arch+' · '+data.interpreter.abi)
  else lines.push(arch+' · CPython 3.13')
  if(data.startupError)lines.push('上次启动校验失败 · '+data.startupError)
  if(data.warning)lines.push(data.warning)
  if(data.detail)lines.push(data.detail)
  if(data.restart)lines.push('已保存选择，重新打开应用后生效。')
  msg.textContent=lines.join('\n')
  const progress=get('progress')
  progress.hidden=!busy
  if(data.total){progress.max=data.total;progress.value=data.done}
  else progress.removeAttribute('value')
  get('.runtime-bytes').textContent=busy&&data.total?formatBytes(data.done)+' / '+formatBytes(data.total):''
  const deps=get('.runtime-deps ul');deps.replaceChildren()
  for(const row of data.required){
   const li=document.createElement('li'),name=document.createElement('span'),status=document.createElement('small')
   name.textContent=row.name+' '+row.version
   status.textContent=data.packages[row.name]||(running?.site?'已就绪':'待检查')
   li.append(name,status);deps.append(li)
  }
  get('.runtime-deps summary').textContent='依赖检查 · '+data.required.length+' 项'
  panel.querySelectorAll('input,select,button').forEach(el=>el.disabled=busy||submitting)
  get('.runtime-cancel').hidden=!busy
  get('.runtime-cancel').disabled=!busy
  get('.runtime-install').textContent=['error','cancelled'].includes(data.phase)?'重试安装':'安装或修复'
  get('.runtime-restart').hidden=!data.restart||!window.mygo?.call
  get('.runtime-rollback').hidden=!data.previous
 }
 async function refresh(){
  if(reading||panel.hidden||!dialog.open||submitting)return
  reading=true
  try{render(await api('python/status'))}catch(e){msg.textContent=e.message}
  finally{reading=false}
 }
 async function start(action){
  if(submitting)return
  submitting=true
  if(state)render(state)
  let issue=''
  try{render(await api('python/start',{action,mode:mode(),path:path.value.trim(),
    legacy:get('.runtime-legacy').value.trim(),official:get('.runtime-official').checked}))}
  catch(e){issue=e.message}
  finally{submitting=false;if(state)render(state);if(issue)msg.textContent=issue;else refresh()}
 }
 get('.runtime-install').onclick=()=>start('install')
 get('.runtime-check').onclick=()=>start('check')
 get('.runtime-rollback').onclick=()=>start('rollback')
 get('.runtime-cancel').onclick=async()=>{try{render(await api('python/cancel',{}))}catch(e){msg.textContent=e.message}}
 get('.runtime-restart').onclick=async()=>{
  try{
   const tasks=await api('jobs/active')
   if(tasks.items.some(j=>['running','waiting'].includes(j.state))||runningTab||assisting||descriptionRuns.size){
    msg.textContent='请等当前任务结束后重新打开应用。';return
   }
   await window.mygo.call('Storage.RestartPython')
  }catch(e){msg.textContent=e.message}
 }
 get('.runtime-discover').onclick=async()=>{
  const button=get('.runtime-discover');button.disabled=true
  try{
   const rows=await api('python/discover',{})
   list.replaceChildren()
   for(const r of rows)list.add(new Option(r.version+' · '+r.arch+(r.compatible?'':' · ABI 不兼容')+' · '+r.path,r.path))
   list.hidden=!rows.length
   if(rows.length){path.value=list.value;msg.textContent='发现 '+rows.length+' 个解释器。选择后可检测并复用依赖。'}
   else msg.textContent='未检测到解释器，可选择本机 Python 可执行文件。'
  }catch(e){msg.textContent=e.message}finally{button.disabled=false}
 }
 list.onchange=()=>{path.value=list.value}
 async function browse(method,input){
  try{const file=await window.mygo.call(method);if(file)input.value=file}catch(e){msg.textContent=e.message}
 }
 get('.runtime-browse').onclick=()=>browse('Storage.ChoosePython',path)
 get('.runtime-old-folder').onclick=()=>browse('Storage.ChooseFolder',get('.runtime-legacy'))
 if(!window.mygo?.call){get('.runtime-browse').hidden=true;get('.runtime-old-folder').hidden=true}
 function select(on){
  panel.hidden=!on;dialog.classList.toggle('python-open',on)
  const title=dialog.querySelector('h2');title.textContent=on?'管理内置库':title.dataset.resourcesTitle
  tabs.children[0].setAttribute('aria-pressed',String(!on));tabs.children[1].setAttribute('aria-pressed',String(on))
  clearInterval(timer)
  if(on){refresh();timer=setInterval(()=>{if(!state||state.phase==='working')refresh()},600)}
 }
 tabs.children[0].onclick=()=>select(false)
 tabs.children[1].onclick=()=>select(true)
 dialog.addEventListener('close',()=>clearInterval(timer),{once:true})
}
