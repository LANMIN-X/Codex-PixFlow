// Each choice list starts with its default. Only these keys are persisted.
const preferenceGroups=[
 ['画布',[
  ['snap','节点自动吸附',true],
  ['guides','对齐辅助线',true],
  ['tips','节点悬浮提示',true],
  ['restore','启动时恢复上次画布',true],
  ['zoomSpeed','滚轮缩放速度',[100,50,75,125,150,200],'%'],
  ['background','画布背景',['点阵','网格','纯色']]
 ]],
 ['图片',[
  ['limit','参考图长边上限',[2000,1024,1536,2048,2560,3072,4096],' px'],
  ['format','默认导出格式',['原图','PNG','JPEG','WebP']]
 ]],
 ['任务通知',[
  ['notify','通知',true],
  ['sound','提示音',true]
 ]],
 ['通用',[
  ['updates','启动时检查更新',true],
  ['tokens','显示 Token 用量',true],
  ['prices','显示预估费用',true]
 ]]
]

const preferenceTips={
 snap:'拖动节点时，靠近其他节点的边缘或中心线会自动对齐。按住 Option 可暂时关闭吸附。',
 guides:'拖动节点接近对齐位置时显示辅助线。关闭自动吸附后仍可使用。',
 tips:'鼠标停在节点、端口或控件上时，显示跟随鼠标的操作说明。此开关只影响节点提示。',
 restore:'再次打开应用时，恢复上次打开的工作流标签和画布。',
 zoomSpeed:'数值越大，每次滚动鼠标滚轮时画布缩放的幅度越大。',
 background:'切换画布的点阵、网格或纯色背景。导出的图片不受影响。',
 limit:'新导入或替换的静态参考图超出上限时会等比缩小，已有图片保持原尺寸。',
 format:'设置新建「预览与保存」节点的初始导出格式。选择原图可保留生成文件的格式。',
 notify:'任务完成或失败时发送 macOS 通知。需在系统设置中允许通知。',
 sound:'任务通知使用系统默认提示音。关闭通知后，提示音也会暂停。',
 updates:'每次启动时自动检查应用新版本。也可在「关于」中手动检查。',
 tokens:'在节点和任务记录中显示模型返回的 Token 用量。',
 prices:'根据任务用量和模型单价估算费用，实际金额以服务商账单为准。'
}

if(windowsDesktop){
 preferenceGroups[0][1].push(['motion','界面动效',['开启','跟随系统','减少']])
 preferenceTips.motion='控制面板、连线和进度动画，只影响 PixFlow。'
 preferenceTips.notify=preferenceTips.notify.replace('macOS','Windows')
 preferenceTips.snap=preferenceTips.snap.replace('Option','Alt')
 preferenceTips.updates='启动时检查 Windows 应用、风格预设与工作流模板更新。可在「关于」中手动检查。'
}

function readPreferences(saved={}){
 const result={}
 for(const [,fields] of preferenceGroups)for(const [key,,options] of fields){
  const choices=Array.isArray(options)
  const value=saved[key]
  if(value!==undefined&&!(choices?options.includes(value):typeof value==='boolean'))throw Error('设置值无效 '+key)
  result[key]=value??(choices?options[0]:options)
 }
 // Don't re-enable a notification that was muted before the switches merged.
 if(saved.notify===undefined&&(saved.success===false||saved.failure===false))result.notify=false
 return result
}

let prefs=readPreferences()
function reduceMotion(){
 const mode=windowsDesktop?prefs.motion:'跟随系统'
 return mode==='减少'||mode==='跟随系统'&&matchMedia('(prefers-reduced-motion: reduce)').matches
}
function applyMotion(){
 document.documentElement.classList.toggle('reduce-motion',reduceMotion())
}
function loadPreferences(){
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',applyMotion)
 try{prefs=readPreferences(JSON.parse(localStorage.pixFlowSettings||'{}'))}
 catch(err){toast('无法读取设置，已使用默认值。'+err.message)}
 applyMotion()
 main.dataset.background=prefs.background
}

function preferenceField([key,title,values,unit='']){
 const value=prefs[key]
 const tip=' data-tip="'+esc(title)+'" aria-description="'+esc(preferenceTips[key])+'"'
 if(!Array.isArray(values))return '<label class="pref-row"'+tip+'>'+title+'<input type="checkbox" role="switch" data-pref="'+key+'" '+(value?'checked':'')+'></label>'
 const label=v=>v+unit
 const choices=typeof value==='number'?[...values].sort((a,b)=>a-b):values
 return '<div class="pref-row"'+tip+'>'+title+dropdown(title,label(value),options(value,choices,label),'data-pref="'+key+'"')+'</div>'
}

function writePreferences(next){
 const updated=readPreferences(next)
 localStorage.pixFlowSettings=JSON.stringify(updated)
 prefs=updated
 applyMotion()
 main.dataset.background=prefs.background
 hideNodeTip()
 paintFeedback()
 return prefs
}

async function checkAgentInstall(action){
 const button=$('#agent-install')
 if(!button||button.getAttribute('aria-busy')==='true')return
 button.setAttribute('aria-busy','true')
 button.disabled=true
 try{
  if(action==='uninstall'){
   if(!await ask('卸载 PixFlow CLI 与技能？仅移除本机链接，已复制的 MCP 配置将保留。','卸载'))return
   button.textContent='卸载中…'
   await window.mygo.call('Bridge.Uninstall')
  }else if(action==='install'){
   button.textContent='安装中…'
   await window.mygo.call('Bridge.Install')
  }
  const {installed}=await api('agent/status')
  if(action&&installed!==(action==='install'))throw Error('安装状态未按预期更新，请重新检查')
  button.textContent=installed?'已安装':'安装 CLI 与技能'
  button.dataset.tip=button.textContent
  button.setAttribute('aria-description',installed?'点击可卸载 PixFlow CLI 与技能。确认后仅移除本机链接，保留 MCP 配置。':'将 pixflow 命令和技能链接到本机。安装后可在新的智能体会话中使用。')
  button.classList.toggle('installed',installed)
  button.onclick=()=>checkAgentInstall(installed?'uninstall':'install')
  if(action)toast(installed?'已安装 pixflow 命令和技能。新会话可使用。':'已卸载 PixFlow CLI 与技能')
 }catch(err){
  button.textContent='重新检查'
  button.dataset.tip=button.textContent
  button.setAttribute('aria-description','重新检查本机的 CLI 与技能链接。')
  button.classList.remove('installed')
  button.onclick=()=>checkAgentInstall()
  toast((action?'操作或状态检查失败，':'检查安装状态失败，')+err.message)
 }finally{
  button.disabled=false
  button.removeAttribute('aria-busy')
 }
}

function setupAgent(content){
 if(!window.mygo?.call)return
 content.insertAdjacentHTML('beforeend','<section class="pref-group"><h4>AI 智能体</h4>'+
  '<div class="agent-access"><button id="agent-install" class="btn" data-variant="secondary" disabled>检查中…</button>'+
  '<button id="agent-config" data-tip="复制 MCP 配置" aria-description="复制连接 PixFlow 的配置，粘贴到支持 MCP 的客户端。使用时请保持 PixFlow 运行。" class="btn" data-variant="secondary">复制 MCP 配置</button></div></section>')
 if(windowsDesktop)$('#agent-install').remove()
 else checkAgentInstall()
 // WebKit requires the clipboard write to start during the click.
 const copy=$('#agent-config')
 copy.disabled=true
 window.mygo.call('Bridge.Command').then(command=>{
  const adapter={command,args:['mcp']}
  const config=JSON.stringify({mcpServers:{pixflow:adapter}},null,2)
  copy.disabled=false
  copy.onclick=async()=>{
   try{
    await navigator.clipboard.writeText(config)
    toast('已复制 MCP 配置')
   }catch(err){toast('复制失败，'+err.message)}
  }
 }).catch(err=>toast('读取 MCP 配置失败，'+err.message))
}

function setupPreferences(content){
 const groups=preferenceGroups.map(([title,fields])=>
  '<section class="pref-group"><h4>'+title+'</h4><div>'+fields.map(preferenceField).join('')+'</div></section>')
 content.insertAdjacentHTML('beforeend',groups.join(''))
 setupAgent(content)
 content.insertAdjacentHTML('beforeend','<button class="btn full" data-variant="secondary" id="reset-preferences" data-tip="恢复默认设置" aria-description="重置本页选项。图片保存位置、模型、缓存、工作流和智能体安装状态将保留。">恢复默认设置</button>')
 function syncSound(){
  const sound=content.querySelector('[data-pref="sound"]')
  sound.disabled=!prefs.notify
  sound.closest('.pref-row').classList.toggle('disabled',!prefs.notify)
 }
 function savePreferences(next){
  try{
   writePreferences(next)
  }catch(err){
   toast('保存设置失败，'+err.message)
   show('settings',false)
   return
  }
  syncSound()
 }
 content.onchange=e=>{
  const key=e.target.closest('[data-pref]')?.dataset.pref
  if(!key)return
  const value=typeof prefs[key]==='boolean'?e.target.checked:typeof prefs[key]==='number'?Number(e.target.value):e.target.value
  savePreferences({...prefs,[key]:value})
 }
 $('#reset-preferences').onclick=async()=>{
  if(!await ask('恢复默认设置？图片保存位置、模型、缓存与工作流将保留。','恢复默认'))return
  savePreferences({})
  show('settings',false)
 }
 syncSound()
}
