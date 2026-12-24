// One frontend for both native hosts and the browser development server.
// Native WebView platform names come from MyGo, independent of CPU architecture.
function detectPlatform(host, browser){
 if(host)return host
 if(/^Win/i.test(browser))return 'win32'
 if(/^Mac/i.test(browser))return 'darwin'
 return 'other'
}
const desktopPlatform=detectPlatform(globalThis.mygo?.platform,
 globalThis.navigator?.userAgentData?.platform||globalThis.navigator?.platform||'')
const windowsDesktop=desktopPlatform==='win32'
const fileManager=windowsDesktop?'资源管理器':'Finder'

if(windowsDesktop){
 document.documentElement.classList.add('windows')
 document.querySelector('#undo').title='撤销 Ctrl+Z'
 document.querySelector('#redo').title='重做 Ctrl+Shift+Z'
 document.querySelector('#run kbd').textContent='Ctrl ↵'
 if(window.mygo?.call)setupWindowIcon().catch(err=>console.error('加载窗口图标失败',err))
}
async function setupWindowIcon(){
 const {image,doubleClickMS}=await window.mygo.call('Bridge.WindowIcon')
 const button=document.createElement('button'),img=new Image()
 button.id='windowIcon'
 button.setAttribute('aria-label','Codex PixFlow 窗口菜单')
 button.setAttribute('aria-haspopup','menu')
 img.alt=''
 img.draggable=false
 img.src=image
 button.append(img)
 let pending
 function cancel(){clearTimeout(pending)}
 function activate(close){
  cancel()
  window.mygo.call('Bridge.WindowMenu',close).catch(err=>toast('窗口操作失败 · '+err.message))
 }
 // A native popup takes mouse capture. Wait for the second click before opening it.
 button.onclick=e=>{
  cancel()
  if(!e.detail)activate(false)
  else if(e.detail===2)activate(true)
  else pending=setTimeout(()=>activate(false),doubleClickMS)
 }
 button.oncontextmenu=e=>{e.preventDefault();activate(false)}
 button.onblur=cancel
 window.addEventListener('blur',cancel)
 document.querySelector('#flowTabs').before(button)
}
