// The server owns downloads, including while the dialog is closed.
function openPythonEnvironment(){
 const dialog=document.querySelector('#library-setup')
 if(!dialog)showLibraries()
 else if(!dialog.open||!dialog.querySelector('#python-tab')){
  // A depth-only dialog has no tabs. Wait for it to close without interrupting its transfer.
  dialog.addEventListener('close',openPythonEnvironment,{once:true})
  return
 }
 const tab=document.querySelector('#python-tab')
 if(tab?.getAttribute('aria-pressed')==='false')tab.click()
 else tab?.dispatchEvent(new Event('refresh-environment'))
}

function serviceError(data,status,fallback='服务异常'){
 if(['image-environment-required','depth-model-required'].includes(data.code))openPythonEnvironment()
 return Object.assign(Error(data.error||fallback),{status,code:data.code})
}

async function requireImageEnvironment(features=[]){
 await api('python/require',features)
}

// A missing or failed selection can coexist with a working environment in another mode.
function pythonAction(s){
 if(s.phase==='working')return 'wait'
 if(s.restart)return 'activate'
 if(!s.supported)return 'unsupported'
 if(s.action==='check'&&['error','cancelled'].includes(s.phase))return 'check'
 if(!s.running?.site)return 'install'
 if(s.repairNeeded)return 'repair'
 if(s.phase==='missing'||['error','cancelled'].includes(s.phase)&&s.action!=='depth')return 'install'
 if(s.depthMissing)return 'depth'
 return 'done'
}

function mountPythonEnvironment(dialog){
 const bar=document.createElement('div')
 bar.className='runtime-tabs'
 bar.innerHTML='<button type="button" aria-pressed="true">内置资源</button><button type="button" id="python-tab" aria-pressed="false">Python 环境</button>'
 dialog.querySelector('h2').after(bar)
 const panel=document.createElement('section')
 panel.className='runtime-panel'
 panel.hidden=true
 panel.innerHTML=`
 <div class="runtime-modes" role="radiogroup" aria-label="Python 环境">
 <label><input name="runtime-mode" value="builtin" type="radio" checked>使用内置 Python（推荐）</label>
 <label><input name="runtime-mode" value="system" type="radio">使用系统 Python</label></div>
 <div class="runtime-card">
 <strong class="runtime-current" role="status"></strong><small class="runtime-version"></small>
 ${progressMarkup('环境配置进度')}
 <p class="runtime-message" hidden></p></div>
 <div class="runtime-buttons"><button class="btn runtime-cancel" hidden>取消</button>
 <button class="btn primary runtime-install" disabled>下载依赖</button></div>`
 bar.after(panel)
 const get=s=>panel.querySelector(s)
 const head=get('strong'),msg=get('p'),main=get('.runtime-install'),cancel=get('.runtime-cancel')
 const progress=get('.flow-progress')
 const mode=()=>get('input:checked').value
 let timer,pending=false,applying=false,fallback=false,refreshAgain=false,cancelling=false
 function note(text){msg.textContent=text;msg.hidden=!text}
 function lock(busy){
  for(const el of panel.querySelectorAll('input,button'))el.disabled=busy
  bar.children[0].disabled=applying
  dialog.querySelector('.setup-close').disabled=applying
 }
 function render(s){
  const action=pythonAction(s)
  const busy=action==='wait',failed=['error','cancelled'].includes(s.phase)
  const repair=action==='repair',incomplete=action==='depth',ready=action==='done'
  if(!busy)cancelling=false
  const choice=s.mode||s.requested||s.selected?.mode||'builtin'
  get('[value="'+choice+'"]').checked=true
  fallback=fallback||s.fallback
  const info=s.interpreter||s.selected||s.bundled
  const arch=info?.arch==='win-amd64'?'x64':'ARM64'
  get('small').textContent=info?.version?'Python '+info.version+' · '+arch:''
  const percent=s.total?Math.min(100,Math.floor(s.done*100/s.total)):0
  if(busy)setProgress(progress,s.testing?null:percent)
  progress.hidden=!busy||(!s.total&&!s.testing)
  lock(busy)
  cancel.hidden=!busy
  cancel.disabled=!busy||cancelling
  main.hidden=busy
  main.onclick=ready?()=>dialog.close():()=>refresh(action==='activate'?undefined:action)
  if(action==='unsupported'){
   lock(true)
   main.hidden=true
   head.textContent='当前服务不支持安装依赖'
   note('请在完整的 PixFlow 桌面安装包中配置 Python 环境。')
   return
  }
  main.textContent=action==='check'?'重新检查':ready?'完成':incomplete?'补齐依赖':failed?'重试':s.restart?'立即启用':repair?'修复依赖':'下载依赖'
  head.textContent=busy?(s.testing?'正在应用图像组件…':s.total?
     (s.unpacking?'正在安装依赖':'正在下载依赖')+' · '+percent+'%':'正在检查环境…'):
    incomplete?(failed?'画质重建组件未下载完成':'画质重建组件待下载'):
    failed?(s.phase==='cancelled'?(s.action==='check'?'检查已取消':'下载已取消'):s.downloading?'下载失败，请检查网络后重试':'检查未通过，请重试'):
    s.restart?'依赖已就绪':repair?'当前环境无法加载图像组件':ready?'图像功能已就绪':'下载依赖后即可使用图像功能'
  const hints=[]
  if(fallback||s.startupError&&ready&&choice==='builtin')hints.push('系统 Python 不可用，已切换到内置 Python。')
  else if(s.startupError&&!ready)hints.push('上次使用的环境已失效，将自动修复。')
  if(incomplete&&!busy)hints.push('其他图像功能可正常使用，补齐后即可使用画质重建。')
  else if(s.phase==='missing'&&Object.values(s.packages).some(v=>v.includes('冲突')))hints.push('部分依赖版本不匹配，将自动修复。')
  else if(failed&&s.running?.site&&!repair)hints.push('原来的环境仍可使用。')
  note(hints.join(' '))
 }
 async function activate(s){
  applying=true
  lock(true);main.hidden=true;cancel.hidden=false;cancel.style.visibility='hidden'
  setProgress(progress,null);progress.hidden=false
  head.textContent='正在启用图像功能…'
  try{
   const jobs=await api('jobs/active')
   if(tabs.some(busyWorkflow)||descriptionRuns.size||resolutionResuming.size||installingLibrary||jobs.items.some(inProgress)){
    render(s);note('有任务正在运行，请完成后再启用。');return
   }
   if(!window.mygo?.call){render(s);note('重新打开应用后生效。');return}
   await window.mygo.call('Storage.RestartPython')
   const [current]=await Promise.all([api('python/status'),loadApiCapabilities()])
   applying=false
   render(current)
   if(!current.running?.site||!localGifAvailable||current.restart||
      ['mode','path','generation'].some(k=>current.running[k]!==s.selected?.[k])){
    head.textContent=current.running?.site?'已恢复可用环境':'所选环境未能启动'
    note(current.running?.site?'未能启用所选环境，请检查解释器和依赖。':'请重新配置 Python 环境。')
   }
  }finally{applying=false;cancel.style.visibility='';progress.hidden=true;lock(false)}
 }
 async function refresh(action){
  if(panel.hidden||!dialog.open)return
  if(pending){if(!action)refreshAgain=true;return}
  pending=true
  clearTimeout(timer)
  if(action||!main.hidden)lock(true)
  try{
   let s=action?await api('python/start',{mode:mode(),action}):await api('python/status')
   if(!dialog.open||panel.hidden)return
   if(!action&&s.phase==='idle'&&!s.running?.site&&!s.restart&&s.supported)
    s=await api('python/start',{mode:'builtin',action:'check'})
   if(!dialog.open||panel.hidden)return
   // Keep the animation alive across the service restart, including jobs/active.
   if(pythonAction(s)==='activate'){
    await activate(s)
   }else{
    render(s)
    if(s.phase==='working')timer=setTimeout(()=>refresh(),400)
   }
  }catch(e){
   progress.hidden=true;cancel.hidden=true
   lock(false);head.textContent='暂时无法启用，请重试';note('若问题持续，请重新打开应用。')
   console.warn('Python 环境',e.message)
   // A lost response may already have started a transfer. Re-read before another POST.
   main.hidden=false;main.textContent='重试';main.onclick=()=>refresh()
  }finally{
   pending=false
   if(refreshAgain){refreshAgain=false;refresh()}
  }
 }
 for(const input of panel.querySelectorAll('input'))input.onchange=()=>{fallback=false;refresh('check')}
 cancel.onclick=async()=>{
  cancelling=true
  cancel.disabled=true
  try{await api('python/cancel',{});refresh()}catch(e){cancelling=false;note('取消失败，请重试。');cancel.disabled=false}
 }
 function select(on){
  panel.hidden=!on;dialog.classList.toggle('python-open',on)
  const title=dialog.querySelector('h2');title.textContent=on?'管理内置库':title.dataset.resourcesTitle
  bar.children[0].setAttribute('aria-pressed',String(!on));bar.children[1].setAttribute('aria-pressed',String(on))
  clearTimeout(timer)
  if(on)refresh()
 }
 bar.children[0].onclick=()=>select(false)
 bar.children[1].onclick=()=>select(true)
 bar.children[1].addEventListener('refresh-environment',()=>{if(!applying)refresh()})
 dialog.addEventListener('cancel',e=>{if(applying)e.preventDefault()})
 dialog.addEventListener('close',()=>clearTimeout(timer),{once:true})
}
