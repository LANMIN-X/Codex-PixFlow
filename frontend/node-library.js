// One signed package owns all node types. The host owns graph traversal and storage.
let activeNodes=bundledNodes,nodeUpdate=null,nodeCheckError='',nodeLocalSnapshot=false
const nodeCacheKey='pixFlowNodeLibrary:'+bundledNodes.channel

function nodeRegistry(pack,previous){
 const {nodes:nodeDefs,groups:nodeGroups}=pack
 const kinds=Object.create(null),labels=Object.create(null),nodeTips=Object.create(null)
 for(const [group,symbol,keys] of nodeGroups){
  if(!group||!symbol||!Array.isArray(keys))throw Error('节点库分组无效')
  for(const key of keys){
   const def=nodeDefs[key]
   if(!/^[a-z][a-zA-Z0-9]*$/.test(key)||kinds[key]||!def)throw Error('节点标识无效或重复：'+key)
   const {title,icon,color,width,output,inputs,tip}=def
   if(!title||!icon||!color||!tip||!Number.isInteger(width)||width<100||
      !Array.isArray(inputs)||!inputs.every(p=>['i','t','r'].includes(p))||!['','i','t'].includes(output)||
      !Array.isArray(def.labels)||def.labels.length!==inputs.length+1||typeof def.render!=='function')
    throw Error('节点定义不完整：'+key)
   kinds[key]=[title,icon,color,width,output,inputs]
   labels[key]=def.labels
   nodeTips[key]=tip
  }
 }
 if(Object.keys(nodeDefs).length!==Object.keys(kinds).length)throw Error('存在未分组节点')
 for(const [key,old] of Object.entries(previous?.nodes||{})){
  const next=nodeDefs[key]
  if(!next||old.output!==next.output||old.inputs.some((p,i)=>next.inputs[i]!==p)||
     ['build','read'].some(hook=>typeof old[hook]!==typeof next[hook]))
   throw Error('节点或端口不兼容：'+old.title)
 }
 return {kinds,nodeGroups,nodeTips,labels,nodeDefs}
}

function newerNodes(version){
 if(typeof version!=='string'||!/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version))throw Error('节点库版本无效')
 const current=activeNodes.version.split('.').map(Number)
 for(const [i,n] of version.split('.').map(Number).entries()){
  if(n!==current[i])return n>current[i]
 }
 return false
}

async function verifyNodes(pack){
 const {version,api,channel,source,signature}=pack||{}
 if(channel!==bundledNodes.channel||api!==bundledNodes.api)throw Error('节点库与当前应用不兼容')
 newerNodes(version)
 if(typeof source!=='string'||typeof signature!=='string')throw Error('节点包不完整')
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const key=await crypto.subtle.importKey('raw',bytes(nodePublicKey),'Ed25519',false,['verify'])
 const message=new TextEncoder().encode('Codex PixFlow nodes\n'+channel+'\n'+api+'\n'+version+'\n'+source)
 if(!await crypto.subtle.verify('Ed25519',key,bytes(signature),message))throw Error('节点库签名校验失败')
}

async function checkNodes(){
 if(bundledNodes.channel==='pixflow-windows-1')return
 const pack=await api('nodes/check',{})
 await verifyNodes(pack)
 nodeLocalSnapshot=pack.localSnapshot===true
 nodeUpdate=newerNodes(pack.version)?pack:null
 nodeCheckError=''
}

function swapNodes(pack,previous){
 const registry=nodeRegistry(pack,previous)
 ;({kinds,nodeGroups,nodeTips,labels,nodeDefs}=registry)
 activeNodes=pack
}

async function applyNodes(pack,live){
 if(!newerNodes(pack.version))throw Error('节点库版本已失效，请重新检查')
 await verifyNodes(pack)
 const url=URL.createObjectURL(new Blob([pack.source],{type:'text/javascript'}))
 let next
 try{next=(await import(url)).default}finally{URL.revokeObjectURL(url)}
 if(next.version!==pack.version||next.api!==pack.api||next.channel!==pack.channel)throw Error('节点包版本不匹配')
 if(live&&(runningTab||assisting||descriptionRuns.size||drag))throw Error('请在画布任务结束后更新节点库')
 const previous=activeNodes
 swapNodes(next,previous)
 try{
  // Check even the node types that are absent from the current canvas.
  for(const key of Object.keys(nodeDefs)){
   const example=node(key,0,0,-1)
   nodeDefs[key].validate?.(example)
   if(typeof content(example)!=='string')throw Error('节点渲染失败：'+key)
  }
  if(live){
   for(const tab of tabs)valid(tab.graph)
   draw(false)
   if(panel==='nodes')show('nodes',false)
   localStorage.setItem(nodeCacheKey,JSON.stringify(pack))
   nodeUpdate=null
  }
 }catch(err){
  // A rejected update must not replace the last working cache or node registry.
  swapNodes(previous)
  if(live){
   draw(false)
   if(panel==='nodes')show('nodes',false)
  }
  throw err
 }
}

async function restoreNodes(){
 if(bundledNodes.channel==='pixflow-windows-1')return
 try{
  const saved=localStorage.getItem(nodeCacheKey)
  if(!saved)return
  const pack=JSON.parse(saved)
  if(newerNodes(pack.version))await applyNodes(pack,false)
 }catch(err){
  nodeCheckError=err.message
  toast('节点库载入失败，已使用内置版本。'+err.message)
 }
}
