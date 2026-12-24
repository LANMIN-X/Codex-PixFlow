const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {generateKeyPairSync,sign,webcrypto}=require('node:crypto')
const {publicKey,privateKey}=generateKeyPairSync('ed25519')
const file=require('node:path').join(__dirname,'../frontend/node-library.js')
const context=vm.createContext({crypto:webcrypto, TextEncoder, atob,
 nodePublicKey:publicKey.export({format:'der',type:'spki'}).subarray(-32).toString('base64'),
 bundledNodes:{api:1,version:'1.0.15',channel:'pixflow-2'}})
const {verifyNodes,newerNodes,nodeCacheKey}=vm.runInContext(fs.readFileSync(file,'utf8')+'\n;({verifyNodes,newerNodes,nodeCacheKey})',context)
const pack={channel:'pixflow-2',api:1,version:'1.0.16',source:'export default {}'}
function signed(values,channelInSignature=true){
 const {channel,api,version,source}=values
 const prefix='Codex PixFlow nodes\n'+(channelInSignature?channel+'\n':'')
 return {...values,signature:sign(null,Buffer.from(prefix+api+'\n'+version+'\n'+source),privateKey).toString('base64')}
}
;(async()=>{
 const valid=signed(pack)
 await verifyNodes(valid)
 assert.equal(nodeCacheKey,'pixFlowNodeLibrary:pixflow-2')
 assert.equal(newerNodes(pack.version),true)
 assert.equal(newerNodes('1.0.15'),false)
 assert.equal(newerNodes('1.0.2'),false)
 await assert.rejects(verifyNodes({...valid,channel:'pixflow-1'}),/不兼容/)
 await assert.rejects(verifyNodes(signed({...pack,api:2})),/不兼容/)
 await assert.rejects(verifyNodes({...valid,source:'export default { changed: true }'}),/签名校验失败/)
 await assert.rejects(verifyNodes(signed(pack,false)),/签名校验失败/)
 await assert.rejects(verifyNodes(signed({...pack,version:'1.16'})),/版本无效/)
 console.log('Node channel tests passed (isolated test key)')
})().catch(error=>{console.error(error);process.exitCode=1})

// Exercise the actual registry, import, live swap and cache with disposable keys.
async function exercise(channel){
 const cache=new Map()
 const make=(version,output='i')=>{
  const def={title:version,icon:'x',color:'#fff',width:120,output,inputs:[],labels:['x'],tip:'x'}
  const nodes=version==='1.0.16'?{one:def}:{one:def,two:def}
  return {version,channel,api:1,groups:[['test','x',Object.keys(nodes)]],nodes}
 }
 const update=(version,output)=>signed({channel,api:1,version,source:'export default '+
  JSON.stringify(make(version,output)).replaceAll('"tip":"x"','"tip":"x",render(){return "ok"}')})
 let remote=update('1.0.17')
 const start=(enabled=true)=>new Function('env',`const {api,crypto,nodePublicKey,bundledNodes,nodeUpdatesEnabled,localStorage}=env
 let kinds,nodeGroups,nodeTips,labels,nodeDefs,runningTab,assisting,drag,panel
 const descriptionRuns=new Set(),tabs=[],node=k=>k,content=k=>nodeDefs[k].render(),draw=()=>{}
 const URL={createObjectURL:b=>'data:text/javascript,'+encodeURIComponent(b.source),revokeObjectURL(){}}
 class Blob{constructor(parts){this.source=parts.join('')}}
 ${fs.readFileSync(file,'utf8')}
 return {checkNodes,applyNodes,restoreNodes,get active(){return activeNodes},get pending(){return nodeUpdate}}`)({
  crypto:webcrypto,nodePublicKey:context.nodePublicKey,nodeUpdatesEnabled:enabled,
  bundledNodes:make('1.0.16'),api:async()=>remote,
  localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)}
 })
 const app=start()
 await app.checkNodes()
 await app.applyNodes(app.pending,true)
 assert.equal(app.active.nodes.one.title,'1.0.17')
 assert.ok(app.active.nodes.two)
 await app.checkNodes()
 assert.equal(app.pending,null)
 await assert.rejects(app.applyNodes(update('1.0.18','t'),true),/端口不兼容/)
 assert.equal(app.active.version,'1.0.17')
 await assert.rejects(app.applyNodes({...update('1.0.18'),channel:'other'},true),/不兼容/)
 const restart=start()
 await restart.restoreNodes()
 assert.equal(restart.active.version,'1.0.17')
 const preview=start(false)
 await preview.restoreNodes()
 await preview.checkNodes()
 assert.equal(preview.active.version,'1.0.16')
 assert.equal(preview.pending,null)
}
Promise.all(['pixflow-3','pixflow-windows-1'].map(exercise)).then(()=>console.log('Live update and restore passed'))
