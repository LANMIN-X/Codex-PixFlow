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
