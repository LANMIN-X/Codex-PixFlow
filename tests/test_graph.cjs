const fs=require('fs'),assert=require('node:assert/strict')
const root=require('node:path').resolve(__dirname,'..')
const frontend=root+'/frontend'
const js=fs.readFileSync(frontend+'/app.js','utf8')
const nodeLibrary=require('node:child_process').execFileSync('python3',
 ['-B','-c','from backend.node_library import builtin_script;print(builtin_script().decode())'],{cwd:root,encoding:'utf8'})+
 fs.readFileSync(frontend+'/node-library.js','utf8')
{
 const {nodeRegistry,bundledNodes:pack,newerNodes}=eval('"use strict";'+nodeLibrary+'\n;({nodeRegistry,bundledNodes,newerNodes})')
 const {kinds}=nodeRegistry(pack)
 assert.equal(Object.keys(kinds).length,16)
 assert.equal(newerNodes(pack.version),false)
 assert.throws(()=>newerNodes('1.2'),/版本无效/)
 const changeGen=change=>({...pack,nodes:{...pack.nodes,gen:{...pack.nodes.gen,...change}}})
 assert.throws(()=>nodeRegistry(changeGen({inputs:pack.nodes.gen.inputs.map(()=>'i')}),pack),/端口不兼容/)
 assert.throws(()=>nodeRegistry(changeGen({render:null}),pack),/定义不完整/)
 assert.throws(()=>nodeRegistry({...pack,groups:[...pack.groups,pack.groups[0]]}),/重复/)
 assert.doesNotThrow(()=>nodeRegistry(changeGen({title:'更新生成器'}),pack))
}
const library=nodeLibrary+'\n'+fs.readFileSync(frontend+'/catalog.js','utf8')+'\n'+fs.readFileSync(frontend+'/templates.js','utf8')+`
templates=JSON.parse(fs.readFileSync(frontend+'/workflows.json','utf8')).templates
const fixture={
 version:'1.0.0',
 examples:{示例:'测试风格\\n色卡：红 #123456、橙 #234567、黄 #345678、绿 #456789、青 #567890、蓝 #678901、紫 #789012'},
 presets:[...new Set(templates.flatMap(t=>[t.style,t.compare]).filter(Boolean))].map(name=>({name,text:'测试描述 '+name,image:'a'.repeat(64)}))
}
fixture.presets.push({name:'案例测试',text:'远程案例描述',url:'https://example.org',image:'b'.repeat(64)})
useCatalog(fixture)
`
// A gallery full of queued thumbnails must not occupy every WebKit connection.
{
 let notify
 class IntersectionObserver{
  constructor(fn){notify=fn}
  observe(){} unobserve(){} disconnect(){} takeRecords(){return []}
 }
 const images=Array.from({length:10},(_,i)=>({dataset:{src:'image'+i}}))
 const load=eval(fs.readFileSync(frontend+'/catalog.js','utf8')+'\n;galleryThumbnails')
 const queue=load({contains:img=>images.includes(img),querySelectorAll:()=>images})
 queue.observe()
 notify(images.map(target=>({target,isIntersecting:true})))
 assert.equal(images.filter(i=>i.src).length,3)
 notify([{target:images[3],isIntersecting:false}])
 images[1].onerror()
 assert.equal(images[3].src,undefined)
 assert.equal(images[4].src,'image4')
 queue.clear()
 images[0].onload()
 assert.equal(images.filter(i=>i.src).length,4)
}
const studio=fs.readFileSync(frontend+'/studio.js','utf8')
const analysisRules=JSON.parse(require('node:child_process').execFileSync('python3',
 ['-B','-c','import json,os,tempfile;d=tempfile.TemporaryDirectory();os.environ["FLOW_DATA"]=d.name;import server;print(json.dumps(server.ANALYSIS_RULES))'],
 {cwd:root}))
const settings=fs.readFileSync(frontend+'/settings.js','utf8')
const {prefs,readPreferences,preferenceTips}=eval('"use strict";'+settings+'\n;({prefs,readPreferences,preferenceTips})')
assert.deepEqual(Object.keys(preferenceTips).sort(),Object.keys(prefs).sort())
assert.ok(Object.values(preferenceTips).every(text=>text.trim()))
assert.equal(prefs.limit,2000)
assert.equal(prefs.sound,true)
assert.equal(readPreferences({sound:false}).sound,false)
assert.deepEqual(readPreferences({webp:false,quality:60,dateFolders:true,naming:'任务编号',limit:1536}),{...prefs,limit:1536})
assert.equal(readPreferences({success:false,failure:true}).notify,false)
assert.equal(readPreferences({success:true,failure:false}).notify,false)
assert.equal(readPreferences({notify:true,success:false}).notify,true)
assert.deepEqual(readPreferences({confirmBatch:false}),prefs)
assert.throws(()=>readPreferences({limit:0}),/设置值无效/)
let config={},jobs=[]
{
 const calls=[]
 const document={createElement:()=>({getContext:()=>({drawImage:(...args)=>calls.push(args)})})}
 const cropBitmap=eval('"use strict";'+studio+'\n;cropBitmap')
 const image={naturalWidth:1800,naturalHeight:2400}
 const edit={crop:{x:200,y:64},box:{w:1100,h:2200}}
 cropBitmap(image,edit,1024)
 cropBitmap(image,edit)
 assert.deepEqual(calls,[[image,200,64,1100,2200,0,0,512,1024],[image,200,64,1100,2200,0,0,1100,2200]])
 assert.throws(()=>cropBitmap(image,{...edit,crop:{x:800,y:0}}),/裁剪范围/)
}
eval(studio+'\n'+library+'\n'+js.slice(js.indexOf('const originalPreviews='),js.indexOf('function previewFile('))+
 js.slice(js.indexOf('let {kinds,'),js.indexOf('let g=blankFlow'))+
 js.slice(js.indexOf('const genInputTips='),js.indexOf('const nodeTip='))+
 js.slice(js.indexOf('function valid('),js.indexOf('function connect('))+
 js.slice(js.indexOf('function restore(graph)'),js.indexOf('const tabBar='))+
 js.slice(js.indexOf('function compile('),js.indexOf('async function run('))+`
let g=template()
const migrationNotices=[]
const toast=message=>migrationNotices.push(message)
const active={feedback:new Map()}
for(const term of ['成人题材','裸露','性 暗 示','衣着暴露','Ｒ－１８','ヌード','n u d i t y','ＮＳＦＷ','成人寫真','情欲','不包含色情','色\u200b情']){
 assert.throws(()=>checkAnalysis(term),/已拦截/)
}
checkAnalysis('成年女性交叉双臂，肤色自然，裸粉色背景，蓝色情调，裸眼 3D，Unisex')
{
 const ref={...node('ref',0,0,1),src:'data:image/png;base64,AAAA'}
 const gen={...node('gen',0,0,4),uiType:'手机 UI'}
 const graph={ns:[ref,...[2,3].map(id=>({...node('describe',0,0,id),text:'对话',describeRole:id===2?'整体':'UI 布局'})),gen],links:[[1,2,0],[1,3,0],[2,4,0],[3,4,0]]}
 const task=()=>compile(graph)[0]
 assert.deepEqual(task().sources,[])
 assert.equal(task().uiSource,'对话\\n对话')
 graph.ns[1].text='日式成人影像封面'
 assert.throws(task,{nodeId:2,message:/节点 #2/})
 graph.ns[1].text='平面插画'
 graph.ns[2].text='赤裸身体，私密部位有像素化遮挡'
 assert.throws(task,{nodeId:3,message:/节点 #3/})
 graph.ns[1].text=graph.ns[2].text='对话'
 assert.doesNotMatch(task().prompt,/参考图/)
 assert.match(task().prompt,/逻辑画布 390×844/)
 assert.match(task().prompt,/页面标题和主名称 28，分区标题 20，正文、对话和按钮文字 17，属性标签和辅助文字 13/)
 assert.match(task().prompt,/实际画面宽度 ÷ 390/)
 assert.doesNotMatch(task().prompt,/字号层级参考/)
 gen.uiPixels='658 × 1553'
 gen.uiSmart=true
 assert.deepEqual(task().targetRatio,[658,1553])
 assert.equal(task().outputSize,undefined)
 assert.doesNotMatch(task().prompt,/允许延展高度|390×844/)
 assert.match(task().prompt,/逻辑画布宽 390，高度按指定宽高比计算/)
 assert.deepEqual(task().uiLayout.sizes,[28,20,17,13])
 gen.uiRatio='9:16'
 assert.deepEqual(task().targetRatio,[9,16])
 assert.doesNotMatch(task().uiSource,/658|1553/)
 const previous={graph:structuredClone(graph),tasks:[task()],results:{}}
 gen.uiRatio='9:21'
 assert.deepEqual(retryPlan(previous,graph)[0].targetRatio,[9,21])
 gen.uiRatio='参考图'
 assert.throws(task,/请选择参考图/)
 graph.links.push([1,4,3])
 assert.equal(task().ratioFrom,1)
 assert.deepEqual(task().sources,[])
 assert.equal(task().referenceRatio,undefined)
 assert.doesNotMatch(task().prompt,/参考图|390×844|允许延展高度/)
 assert.match(task().prompt,/逻辑画布宽 390/)
 assert.match(task().prompt,/正文、对话和按钮文字 17/)
 assert.equal(hasImageInput(graph,gen),false)
 assert.throws(()=>valid({...graph,links:[...graph.links,[2,4,3]]}),/同类型/)
 graph.links.pop()
 graph.links.push([1,4,2])
 assert.equal(task().referenceRatio,true)
 assert.equal(task().targetRatio,undefined)
 assert.deepEqual(task().sources,[ref.src])
 assert.match(task().prompt,/逻辑画布宽 390/)
 assert.match(task().prompt,/优先于.*参考图/)
 graph.links.pop()
 gen.uiRatio='自定义'
 gen.uiPixels='9:21'
 assert.deepEqual(task().targetRatio,[9,21])
 for(const value of ['','-1×400','0x2','12001×1','12.5×6','abc']){
  gen.uiPixels=value
  assert.throws(task,/比例|宽高比/)
 }
 gen.uiRatio='自动'
 assert.equal(task().targetRatio,undefined)
 assert.match(task().prompt,/390×844/)
 gen.uiSmart=false
 const saved={graph:structuredClone(graph),tasks:[{...task(),sources:[ref.src]}],results:{}}
 assert.deepEqual(retryPlan(saved,graph)[0].sources,[])
 assert.throws(()=>checkTaskInputs(saved.graph,graph,saved.tasks[0]),/未连接的图片/)
 graph.ns.push({...ref,id:5,src:'data:image/png;base64,BBBB'})
 graph.links.push([5,4,2])
 assert.throws(()=>checkTaskInputs(saved.graph,graph,saved.tasks[0]),/连接已变化/)
 checkTaskInputs(graph,graph,task())
 assert.deepEqual(task().sources,[graph.ns[4].src])
 graph.links.pop()
 gen.uiCopy='自由生成'
 assert.deepEqual(task().sources,[])
 gen.uiCopy='原文保留'
 graph.ns[1].describeRole=graph.ns[2].describeRole='风格'
 assert.deepEqual(task().sources,[])
 assert.doesNotMatch(task().prompt,/参考图/)
 gen.uiRatio='参考图'
 assert.throws(task,/请选择参考图/)
 gen.uiRatio='bad'
 assert.throws(task,/构图比例无效/)
}
{
 const ref={...node('ref',0,0,1),src:'data:image/png;base64,AAAA'}
 const description={...node('describe',0,0,10),text:'画布 480×1040，按钮字号 20px，文案「每日 20 分钟」'}
 const gen={...node('gen',0,0,4),uiType:'手机 UI'}
 const graph={ns:[ref,description,gen],links:[[1,10,0],[10,4,0],[1,4,3]]}
 for(const [type,platforms] of Object.entries(uiPlatforms))for(const platform of platforms){
  const [width,,title,heading,body,caption]=uiProfiles[platform]
  for(const copy of uiCopy)for(const smart of [false,true]){
   Object.assign(gen,{uiType:type,uiPlatform:platform,uiCopy:copy,uiSmart:smart,uiText:'每日 20 分钟'})
   const task=compile(graph,4)[0]
   assert.equal(task.ratioFrom,1)
   assert.deepEqual(task.sources,[])
   assert.equal(task.uiSource,description.text)
   assert.doesNotMatch(task.prompt,/480×1040|20px/)
   assert.ok(task.prompt.includes('逻辑画布宽 '+width)&&task.prompt.includes('实际画面宽度 ÷ '+width))
   assert.ok(task.prompt.includes('页面标题和主名称 '+title+'，分区标题 '+heading+'，正文、对话和按钮文字 '+body+'，属性标签和辅助文字 '+caption))
   assert.match(task.prompt,/优先于原稿、反推描述/)
   assert.match(task.prompt,/主体插画和界面组件.*只作用于对应组件.*保留 2D/)
   if(smart)assert.deepEqual(task.uiLayout.sizes,[title,heading,body,caption])
   else assert.equal(task.uiLayout,undefined)
  }
 }
}
{
 const image={...node('ref',0,0,1),src:'data:image/png;base64,AAAA'}
 const other={...image,id:2,src:'data:image/png;base64,BBBB'}
 for(const k of ['describe','psd','extract','process']){
  const n={...node(k,0,0,3),src:other.src}
  const graph={ns:[image,other,n],links:[[1,3,0]]}
  assert.deepEqual(nodeSources(graph,n),[image.src])
  graph.links=[]
  assert.deepEqual(nodeSources(graph,n),k==='extract'?[other.src]:[])
 }
 const description={...node('describe',0,0,3),text:'标题'}
 const style={...node('extract',0,0,4),src:other.src,text:'蓝色'}
 const gen={...node('gen',0,0,5),uiType:'电脑 UI'}
 const graph={ns:[image,other,description,style,gen],links:[[1,3,0],[2,4,0],[3,5,0],[4,5,1]]}
 for(const uiCopy of ['原文保留','智能精简','自由生成','指定文字']){
  gen.uiCopy=uiCopy
  for(const uiSmart of [true,false]){
   gen.uiSmart=uiSmart
   for(const target of [undefined,5]){
    const task=compile(graph,target)[0]
    assert.deepEqual(task.sources,[])
    assert.equal(task.uiSource,'标题\\n风格：蓝色')
   }
  }
 }
 graph.links.push([2,5,2],[1,5,2])
 assert.deepEqual(compile(graph)[0].sources,[other.src,image.src])
 graph.links.splice(-2)
 assert.deepEqual(compile(graph)[0].sources,[])
}
const N=id=>g.ns.find(n=>n.id===id)
{
 // Test every source/target pair, including invalid type combinations and ratio-only outputs.
 for(const [from,[,,,,out]] of Object.entries(kinds)){
  const source=node(from,0,0,1)
  for(const [to,[,,,,,inputs]] of Object.entries(kinds)){
   for(const [port,type] of inputs.entries()){
    const graph={ns:[source,node(to,0,0,2)],links:[[1,2,port]]}
    if(type==='r'?['ref','process','view'].includes(from):out===type)valid(graph)
    else assert.throws(()=>valid(graph),/同类型/,from+' → '+to+'/'+port)
   }
  }
 }
 const image='data:image/png;base64,AAAA',other='data:image/png;base64,BBBB'
 const prompt={...node('text',0,0,1),text:'海岸'}
 const keep={...node('text',0,0,2),text:'灯塔'}
 const avoid={...node('text',0,0,3),text:'人群',positive:['浅景深']}
 const gen={...node('gen',0,0,4),keep:'构图',avoid:'水印',uiType:'手机 UI'}
 const graph={ns:[prompt,keep,avoid,gen],links:[[1,4,0],[2,4,4],[3,4,5]]}
 const task=()=>compile(graph,4).at(-1)
 assert.match(task().uiSource,/保持不变：构图，灯塔/)
 assert.match(task().uiSource,/避免：水印，人群，浅景深/)
 assert.doesNotMatch(task().prompt,/浅景深/)
 avoid.negative=['成人色情内容']
 assert.equal(task().contentReview,true)
 graph.links.splice(1)
 assert.equal(task().contentReview,undefined)
 assert.doesNotMatch(task().uiSource,/灯塔|人群/)
 const album={...node('album',0,0,5),images:[image,other]}
 const view={...node('view',0,0,6),albumIndex:1,src:other}
 graph.ns.push(album,view)
 graph.links.push([5,6,0],[6,4,2],[6,4,3])
 assert.deepEqual(task().sources,[other])
 assert.equal(task().ratioFrom,6)
 delete view.src
 assert.deepEqual(task().sources,[other])
 assert.equal(task().ratioSource,other)
 graph.links.splice(2,2,[5,4,3])
 gen.batch='2'
 assert.throws(task,/同类型/)
 const up={...node('gen',0,0,7),batch:'2'}
 const slot=node('view',0,0,8)
 graph.ns.push(up,slot,node('view',0,0,9))
 graph.links.splice(2,1,[1,7,0],[7,8,0],[7,9,0],[8,4,3])
 assert.deepEqual(compile(graph,4).map(t=>t.id),[7,7,4,4])
 assert.deepEqual(task().ratioSource,{id:7,index:0})
 assert.deepEqual(task().sources,[])
 slot.src=other
 assert.deepEqual(compile(graph,4).map(t=>t.id),[4,4])
 assert.deepEqual(compile(graph).at(-1).ratioSource,{id:7,index:0})
 graph.links.push([4,7,2])
 assert.throws(task,/循环/)
 graph.links.splice(-2,2,[7,4,3])
 assert.throws(task,/同类型/)
}
{
 for(const key of ['gen','restoreImage','recent','album']){
  const ns=[node(key,0,0,1),node('gen',0,0,2),node('series',0,0,3),node('view',0,0,4),node('gen',0,0,5)]
  ns[2].prompts=['一','二','三','四']
  const keep=[[1,2,2],[1,3,3],[1,4,0],[4,5,3]]
  const graph=restore({ns,links:[...keep,[1,2,3]]})
  assert.deepEqual(graph.links,keep,key)
  assert.match(migrationNotices.pop(),/断开旧版比例/)
  valid(restore(graph))
  assert.equal(migrationNotices.length,0)
 }
}
{
 const gen=node('gen',0,0,3)
 const graph={ns:[{...node('text',0,0,1),text:'山湖'},{...node('ref',0,0,2),src:'data:image/png;base64,AAAA'},gen],links:[[1,3,0]]}
 const task=()=>compile(graph)[0]
 gen.ratio='自定义'
 gen.custom='1080x1920'
 assert.deepEqual(task().outputSize,[1080,1920])
 graph.links.push([2,3,3])
 assert.equal(task().ratioFrom,2)
 assert.equal(task().outputSize,undefined)
 assert.deepEqual(task().sources,[])
 assert.doesNotMatch(task().prompt,/画面比例|1080/)
 graph.links.push([2,3,2])
 assert.deepEqual(task().sources,[graph.ns[1].src])
 assert.equal(task().referenceRatio,undefined)
 graph.links.pop()
 graph.ns.push(node('ref',0,0,4))
 graph.links.push([4,3,3])
 assert.throws(task,/输入端口重复/)
 graph.links.splice(1,1)
 assert.throws(task,/比例来源/)
 graph.links.pop()
 assert.deepEqual(task().outputSize,[1080,1920])
 gen.ratio='1:1'
 assert.match(task().prompt,/画面比例或尺寸：1:1/)
 graph.links.push([2,3,2])
 assert.equal(task().referenceRatio,true)
 assert.match(task().prompt,/保持第一张参考图的宽高比/)
 gen.manualRatio=true
 assert.match(task().prompt,/画面比例或尺寸：1:1/)
 gen.ratio='自动'
 assert.equal(task().referenceRatio,undefined)
 gen.ratio='16:9'
 assert.match(task().prompt,/画面比例或尺寸：16:9/)
 gen.ratio='参考图'
 graph.links.pop()
 assert.match(task().prompt,/画面比例或尺寸：1:1/)
 graph.links.push([2,3,2])
 assert.equal(task().referenceRatio,true)
}
{
 const current={...node('ref',0,0,1),src:'data:image/png;base64,AAAA'}
 const clean={...node('ref',0,0,2),src:'data:image/png;base64,BBBB'}
 const a=node('restoreImage',0,0,3),b=node('depthImage',0,0,4)
 assert.equal(a.execution,'始终生成')
 assert.equal(node('gen',0,0,5).execution,'自动缓存')
 a.execution='自动缓存'
 delete b.execution
 a.rebuildMode='原图保真'
 const graph=restore({ns:[current,clean,a,b],links:[[2,3,1],[1,4,0]]})
 assert.equal(a.execution,'始终生成')
 assert.equal(b.execution,'始终生成')
 for(const execution of ['复用预览','停用']){
  assert.equal(restore({ns:[{...a,execution}],links:[]}).ns[0].execution,execution)
 }
 assert.deepEqual(graph.links,[[1,4,0]])
 assert.equal(a.rebuildMode,undefined)
 assert.equal(b.k,'restoreImage')
 assert.equal(b.rebuildMode,undefined)
 const legacy={...b,rebuildMode:'深度引导',depthLevels:{blur:7,outline:2}}
 restore({ns:[legacy],links:[]})
 assert.equal(legacy.rebuildMode,undefined)
 assert.deepEqual(legacy.depthLevels,{blur:7,outline:2})
 assert.throws(()=>compile(graph),/待修复图/)
 graph.links.push([1,3,0])
 syncPreviews(graph,a)
 syncPreviews(graph,b)
 const [direct,depth]=compile(graph)
 assert.deepEqual(direct.sources,[current.src])
 assert.equal(direct.rebuild,'depthImage')
 assert.equal(direct.referenceRatio,undefined)
 assert.equal(direct.targetRatio,undefined)
 assert.equal(direct.prompt,depth.prompt)
 assert.deepEqual(depth.sources,[current.src])
 assert.equal(depth.rebuild,'depthImage')
 assert.deepEqual(depth.depthLevels,{blur:5,outline:5})
 assert.deepEqual(direct.depthLevels,depth.depthLevels)
 b.depthLevels={blur:2,outline:9}
 assert.deepEqual(compile(graph,4)[0].depthLevels,{blur:2,outline:9})
 for(const blur of [0,11,2.5,'3'])assert.throws(()=>valid({...graph,ns:[{...b,depthLevels:{blur,outline:4}}]}),/强度无效/)
 assert.match(depth.prompt,/图 1.*模糊彩色原图.*配色.*图 2.*深度.*图 3.*描边/)
 assert.match(depth.prompt,/锐化光晕。不要假细节与压缩伪影。保留真实纹理/)
 assert.equal(previewIds(graph,b.id).length,1)
 for(const mode of ['本地去脏','语义重建','请选择']){
  const old={...a,rebuildMode:mode}
  restore({ns:[old],links:[]})
  assert.equal(old.execution,'停用')
 }
 graph.links=graph.links.filter(([,id])=>id!==4)
 graph.links.push([3,4,0])
 assert.deepEqual(compile(graph,4).map(t=>t.sources),[[current.src],[3]])
}
{
 const gen=node('gen',0,0,1),repair=node('restoreImage',0,0,2),view=node('view',0,0,3)
 const graph={ns:[gen,repair,view],links:[[1,2,0],[1,3,0]]}
 gen.execution='复用预览'
 assert.throws(()=>compile(graph,2),/没有可复用的预览/)
 view.src='data:image/png;base64,AAAA'
 const plan=compile(graph,2)
 assert.equal(plan.length,1)
 assert.equal(plan[0].rebuild,'depthImage')
 assert.deepEqual(plan[0].sources,[view.src])
}
assert.deepEqual(nodeGroups.flatMap(([,,keys])=>keys).sort(),Object.keys(kinds).sort())
assert.deepEqual(Object.keys(nodeTips).sort(),Object.keys(kinds).sort())
assert.ok(Object.values(nodeTips).every(text=>text.trim().length>0))
assert.deepEqual(Object.keys(scopeTips).sort(),scopeOptions.slice().sort())
{
 const ref={...node('ref',0,0,1),src:'data:image/png;base64,AAAA'}
 const style=node('extract',0,0,2)
 const copy={...node('describe',0,0,3),describeField:copyOutput,text:'右侧竖排「春の旅！」'}
 const gen=node('gen',0,0,4)
 const graph={ns:[ref,style,copy,gen],links:[[1,2,0],[1,3,0],[3,4,0],[1,4,3]]}
 ref.describeFields=['文案']
 assert.throws(()=>valid(graph),/文字排版/)
 ref.describeFields=['文字排版']
 style.scope=['文字排版']
 valid(graph)
 ref.describeFields=['文字排版','文案']
 valid(graph)
 style.scope=['文字排版','文案']
 assert.throws(()=>valid(graph),/提取范围/)
 style.text='已有风格'
 ref.role=copy.describeRole='普通'
 delete copy.fromImage
 restore(graph)
 assert.equal(ref.role,'整体')
 assert.equal(copy.describeRole,'整体')
 assert.equal(copy.fromImage,true)
 assert.deepEqual(style.scope,['文字排版'])
 assert.equal(style.text,'已有风格')
 assert.deepEqual(ref.describeFields,['文字排版','文案'])
 assert.equal(descriptionTargets(graph,ref)[0].node,copy)
 valid(graph)
 assert.throws(()=>valid({ns:[{...copy,describeField:'文案'}],links:[]}),/反推范围无效/)
 style.text='粗黑体「标题」'
 const task=compile(graph,4)[0]
 assert.ok(task.prompt.includes(copy.text)&&!task.prompt.includes(style.text))
 assert.deepEqual(task.sources,[])
 graph.links.push([2,4,1])
 assert.ok(compile(graph,4)[0].prompt.includes(style.text))
}
assert.equal(genInputTips.length,kinds.gen[5].length)
assert.match(genInputTips[ratioPort],/不传图片内容/)
assert.equal(tipPosition(100,200,800),116)
assert.equal(tipPosition(790,200,800),574)
assert.equal(tipPosition(100,272,288),8)
{
 const a=Object.assign(node('text',0,0,1),{text:'山湖',negative:['多余文字','自定义'],negativeText:'  游船  '})
 const b=Object.assign(node('text',0,0,2),{text:'远山',negative:['模糊噪点','多余文字']})
 const branch=node('branch',0,0,3),gen=Object.assign(node('gen',0,0,4),{avoid:'广告'})
 const graph={ns:[a,b,branch,gen],links:[[1,3,0],[2,3,1],[3,4,0]]}
 const prompt=()=>compile(graph)[0].prompt
 a.preparationIds=['a','b','a']
 b.preparationIds=['c']
 assert.deepEqual(compile(graph)[0].preparationIds,['a','b'])
 a.positive=['自然光影','自定义']
 a.positiveText='  湖边松树  '
 assert.ok(prompt().includes('山湖，自然光影，湖边松树')&&prompt().includes('多余文字、游船'))
 a.positive=['自然光影']
 assert.ok(!prompt().includes('湖边松树'))
 a.positive=[]
 a.k='describe'
 a.positive=['自然光影']
 assert.ok(prompt().includes('山湖，自然光影')&&prompt().includes('多余文字、游船'))
 a.k='text'
 a.positive=[]
 a.negative.push('成人色情内容')
 assert.ok(prompt().includes('反向提示词（画面中请避免）：多余文字、游船、成人色情内容'))
 assert.ok(prompt().includes('得体的日常着装')&&prompt().includes('避免性暗示'))
 a.negative.pop()
 assert.ok(!prompt().includes('避免性暗示'))
 assert.ok(!prompt().includes('成人色情内容'))
 assert.match(prompt(),/避免：广告.*多余文字、游船/s)
 assert.ok(!prompt().includes('模糊噪点'))
 a.text=''
 assert.ok(prompt().includes('模糊噪点')&&!prompt().includes('游船'))
 a.text='山湖'
 a.negative=['多余文字']
 branch.k='join'
 assert.deepEqual(compile(graph)[0].preparationIds,['a','b','c'])
 assert.ok(!prompt().includes('游船')&&prompt().split('多余文字').length===2)
 gen.uiType='手机 UI'
 assert.ok(prompt().includes('多余文字')&&compile(graph)[0].uiSource.includes('模糊噪点'))
 a.positive=['主体突出']
 assert.ok(prompt().includes('正向提示词（画面要求）：主体突出'))
 a.positive=['未知']
 assert.throws(prompt,/正向提示词/)
 a.positive=[]
 a.negative=['未知']
 assert.throws(prompt,/反向提示词/)
}
{
 for(const kind of ['text','describe','series']){
  const input=Object.assign(node(kind,0,0,1),{text:'合影',prompts:['首张','合影']})
  const gen=Object.assign(node('gen',0,0,2),{batch:'2'})
  const graph={ns:[input,gen],links:[[1,2,0]]}
  const saved={graph,tasks:compile(graph).slice(1),results:{2:['first.png']}}
  const live=structuredClone(graph)
  live.ns[0].negative=['成人色情内容']
  const [task]=retryPlan(saved,live)
  assert.equal(task.contentReview,true)
  assert.equal(saved.tasks[0].contentReview,undefined)
  assert.match(task.prompt,/合影.*得体的日常着装.*自然的姿态与互动.*避免性暗示/s)
  assert.ok(!saved.tasks[0].prompt.includes('避免性暗示'))
  assert.equal(retryPlan(saved,graph)[0],saved.tasks[0])
  assert.throws(()=>retryPlan(saved,{...live,links:[]}),/连接已变化/)
  gen.uiType='手机 UI'
  input.negative=['成人色情内容']
  const ui=compile(graph)[0]
  assert.equal(ui.contentReview,true)
  assert.ok(ui.prompt.includes('避免性暗示')&&ui.uiSource.includes('避免性暗示'))
 }
}
const legacy=restore({ns:[{k:'ref',model:'',effort:''},{k:'extract',model:'custom',effort:'high'},{k:'psd',model:'',useGlobalModel:false}]})
assert.deepEqual(legacy.ns.map(n=>n.useGlobalModel),[true,false,false])
assert.throws(()=>valid({ns:[{...node('psd',0,0,1),useGlobalModel:'false'}],links:[]}),/模型开关/)
function checkDemo(graph){
 valid(graph)
 assert.doesNotMatch(JSON.stringify(graph),/\u00b7/,graph.name)
 for(const n of graph.ns){
  assert.ok(n.title?.trim(),graph.name+' #'+n.id)
  if(n.k!=='note')assert.ok(graph.links.some(([a,b])=>a===n.id||b===n.id),graph.name+' #'+n.id)
  if(isGenerator(n))assert.equal(previewIds(graph,n.id).length,+n.batch,graph.name)
 }
}
function demo(name){
 const graph=JSON.parse(fs.readFileSync(root+'/演示/'+name+'.json','utf8'))
 assert.equal(graph.name,name)
 graph.ns=graph.ns.map(n=>Object.assign(node(n.k,n.x,n.y,n.id),n))
 checkDemo(graph)
 return graph
}
{
 const travel=demo('海岸旅行三图同风格')
 const refs=travel.ns.filter(n=>n.k==='ref')
 refs.forEach((n,i)=>n.src='data:image/png;base64,AAA'+i)
 const scenes=compile(travel)
 assert.deepEqual(scenes.map(t=>t.sources),refs.map(n=>[n.src]))
 assert.equal(new Set(scenes.map(t=>t.prompt)).size,3)
 assert.ok(scenes.every(t=>t.prompt.includes(travel.ns.find(n=>n.k==='style').text)))
 const poses=compile(demo('狮子老虎河马六姿势设定'))
 assert.equal(poses.length,3)
 for(const [i,name] of ['狮子','老虎','河马'].entries()){
  assert.ok(poses[i].prompt.includes(name+'，')&&poses[i].alpha)
  assert.equal(poses[i].sources.length,1)
  assert.deepEqual(poses[i].sources,poses[0].sources)
 }
 const lake=demo('雪峰湖畔日落复绘')
 assert.deepEqual(compile(lake)[0].sources,[lake.ns[0].src])
 assert.equal(compile(lake)[0].ratioFrom,lake.ns[0].id)
 const pair=demo('山湖双海报分支与批量生成')
 const prints=compile(pair)
 assert.deepEqual(prints.map(t=>t.sources[1]),pair.ns.find(n=>n.k==='album').images)
 assert.ok(prints.every(t=>t.sources.length===2&&t.prompt.includes('丝网印刷')))
 pair.ns.find(n=>n.k==='branch').condition='B'
 assert.ok(compile(pair).every(t=>t.prompt.includes('水彩')&&!t.prompt.includes('丝网印刷')))
 const repair=demo('按比例画质重建')
 repair.ns[0].src=lake.ns[0].src
 assert.equal(compile(repair)[0].rebuild,'depthImage')
}
for(const type of ['电脑 UI','手机 UI']){
 const graph=demo(type+' 播放器三种布局对照')
 const [normal,rules,smart]=compile(graph)
 assert.equal(normal.uiLayout,undefined)
 assert.equal(rules.uiLayout,undefined)
 assert.equal(smart.uiLayout.width,type==='电脑 UI'?1440:390)
 assert.deepEqual(smart.uiLayout.labels,['山湖夜航','林川','01:42','04:18'])
 assert.ok(!normal.prompt.includes('逻辑画布')&&rules.prompt.includes('逻辑画布'))
 assert.ok(smart.prompt.includes('布局线框')&&!rules.prompt.includes('布局线框'))
 const n=graph.ns.find(n=>n.id===smart.id)
 n.uiText=''
 assert.ok(compile(graph).at(-1).prompt.includes('全屏无文字'))
 n.uiCopy='智能精简'
 n.uiDensity='标准'
 graph.ns[0].text='完整显示四张卡片，每张都写两行说明文字'
 const revised=compile(graph).at(-1)
 assert.equal(revised.uiSource,graph.ns[0].text)
 assert.ok(!revised.prompt.includes('两行说明文字'))
 assert.equal(revised.uiLayout.limit,type==='电脑 UI'?28:16)
 if(type==='手机 UI')assert.match(revised.prompt,/每行最多 3 张/)
 n.uiDensity='精简'
 assert.ok(compile(graph).at(-1).uiLayout.limit<revised.uiLayout.limit)
 n.uiDensity='紧凑'
 assert.ok(compile(graph).at(-1).uiLayout.limit>revised.uiLayout.limit)
 n.uiCopy='原文保留'
 const preserved=compile(graph).at(-1)
 assert.equal(preserved.uiPreserve,true)
 assert.equal(preserved.uiSource,graph.ns[0].text)
 assert.equal(preserved.uiLayout.limit,null)
 assert.equal(preserved.uiLayout.labels,null)
 assert.match(preserved.prompt,/逐字保留.*副标题.*正文.*对话/)
 assert.doesNotMatch(preserved.prompt,/忽略参考图|删除副标题|移到屏外|首屏|禁止说明小字|按业务场景补充/)
 n.uiCopy='自由生成'
 assert.equal(compile(graph).at(-1).uiPreserve,undefined)
 assert.equal(compile(graph).at(-1).uiLayout.limit,null)
 n.outputType='GIF 动图'
 assert.equal(compile(graph).at(-1).uiLayout,undefined)
 assert.equal(compile(graph).at(-1).uiSource,undefined)
 n.uiPlatform='incorrect'
 assert.throws(()=>valid(graph),/界面平台/)
}
const grouped=structuredClone(g)
grouped.groups=[{name:'分组',ids:grouped.ns.slice(0,2).map(n=>n.id)}]
valid(grouped)
grouped.groups.push(structuredClone(grouped.groups[0]))
assert.throws(()=>valid(grouped),/分组成员/)
grouped.groups.pop()
dropNodes(grouped,new Set([grouped.ns[0].id]))
assert.deepEqual(grouped.groups,[])
const folded=structuredClone(g)
folded.ns.forEach(n=>n.collapsed=true)
assert.deepEqual(compile(folded),compile(g))
folded.ns[0].collapsed='false'
assert.throws(()=>valid(folded),/折叠状态/)
const sized=structuredClone(g)
sized.ns[0].size=resizedBox(sized.ns[0],[40,30,314,290],151.2,123.9)
assert.deepEqual(sized.ns[0].size,{w:465,h:414})
assert.equal(nodeWidth(sized.ns[0]),465)
assert.deepEqual(compile(sized),compile(g))
assert.equal(resizedBox({k:'extract'},[0,0,388,595],-500,-500).w,320)
for(const bad of [null,{w:100,h:50},{w:400,h:0},{w:'400',h:300},{w:400,h:Infinity}]){
 sized.ns[0].size=bad
 assert.throws(()=>valid(sized),/节点尺寸/)
}
delete sized.ns[0].size
sized.ns[2].size={w:450,h:450}
assert.throws(()=>valid(sized),/节点尺寸/)
{
 const item=(k,id,text)=>Object.assign(node(k,0,0,id),{text})
 const gen=node('gen',0,0,5)
 const ref=Object.assign(node('ref',0,0,6),{src:'data:image/png;base64,AAAA',role:'UI 布局'})
 const graph={ns:[item('text',1,'主标题'),item('describe',2,'主体'),item('extract',3,'蓝色'),item('text',4,'柔光'),gen,ref],
 links:[[2,5,0],[1,5,0],[3,5,1],[4,5,1],[6,5,2]]}
 const output=()=>compile(graph)[0].prompt
 assert.ok(output().startsWith('主体\\n主标题')&&output().includes('风格：蓝色，柔光')&&output().includes('仅用于UI 布局参考'))
 gen.uiType='手机 UI'
 assert.ok(output().includes('模块层级')&&compile(graph)[0].uiSource.includes('主标题'))
 gen.uiCopy='原文保留'
 assert.match(output(),/参考图 1 保留原文/)
 assert.doesNotMatch(compile(graph)[0].uiSource,/不复制原图文案/)
 gen.uiType='无'
 assert.equal(compile(graph)[0].uiPreserve,undefined)
 assert.throws(()=>valid({...graph,links:[...graph.links,[2,5,0]]}),/重复/)
 const merge=Object.assign(node('join',0,0,7),{sep:'逗号'})
 graph.ns.push(merge)
 graph.links=[[2,7,0],[1,7,0],[4,7,1],[7,5,0]]
 assert.ok(output().startsWith('主体，主标题，柔光'))
 merge.k='branch'
 assert.ok(output().startsWith('主体\\n主标题')&&!output().includes('柔光'))
 merge.condition='B'
 assert.ok(output().startsWith('柔光'))
}
const originalLinks=[[1,3,0],[2,3,1]]
assert.deepEqual(linksWith(originalLinks,2,3,0),[...originalLinks,[2,3,0]])
assert.deepEqual(linksWith(originalLinks,2,3,1),originalLinks)
const slots=[[3,4,0],[3,5,0]]
assert.deepEqual(linksWith(slots,3,6,0,slots[0]),[[3,6,0],[3,5,0]])
assert.deepEqual(linksWith(originalLinks,1,3,1,originalLinks[0]),[[1,3,1],[2,3,1]])
const references=[[7,3,2],[8,3,2]]
assert.deepEqual(linksWith([...references,[7,3,3]],8,3,3),[...references,[8,3,3]])
assert.deepEqual(linksWith(references,9,3,2,references[1]),[[7,3,2],[9,3,2]])
const originalImage='data:image/png;base64,AAAA'
const marks=[{kind:'brush',size:10,note:'杯子',points:[[10,12],[12,14]]},{kind:'arrow',size:0,note:'花朵',points:[[1,2],[40,50]]}]
const edit={w:180,h:120,box:{x:10,y:15,w:160,h:90},items:transformMarks(marks,10,15),fill:'延伸窗台',note:'保留日光'}
assert.deepEqual(edit.items[1].points.at(-1),[50,65])
assert.deepEqual(centeredBounds(160,90,180,120),{width:180,height:120,dx:10,dy:15})
assert.deepEqual(centeredBounds(160,90,119,80),{width:119,height:80,dx:-21,dy:-5})
assert.throws(()=>centeredBounds(160,90,8000,5000),/画布限/)
assert.throws(()=>centeredBounds(160,90,10.5,90),/画布限/)
assert.equal(marks[0].size,10)
const frame=editRegion(80,90,{x:-50,y:10,w:160,h:90})
assert.deepEqual(frame,{box:{x:0,y:10,w:80,h:80},crop:{x:50,y:0}})
assert.deepEqual(editRegion(160,90,{x:0,y:0,w:160,h:90}),{box:{x:0,y:0,w:160,h:90}})
assert.throws(()=>editRegion(160,90,{x:-200,y:0,w:160,h:90}),/包含原图/)
assert.equal(centeredBounds(160,90,121,91).dx+centeredBounds(121,91,160,90).dx,0)
assert.throws(()=>checkEdit({...edit,crop:{x:-1,y:0}}),/裁剪位置/)
const editGraphTest={ns:[{...node('ref',0,0,1),src:originalImage,edit},node('gen',0,0,2)],links:[[1,2,2]]}
const edited=compile(editGraphTest)[0]
assert.deepEqual(edited.sources,[originalImage])
{
 const graph=structuredClone(editGraphTest)
 const ref=graph.ns[0]
 ref.edit={...edit,w:80,h:90,items:[],...frame}
 const [source]=compile(graph)[0].sources
 assert.equal(source.src,originalImage)
 assert.deepEqual(source.edit.crop,{x:50,y:0})
 const analysis={...node('describe',0,0,4)}
 graph.ns.push(analysis)
 graph.links.push([1,4,0])
 assert.equal(nodeSources(graph,analysis)[0],source)
 assert.equal(ref.src,originalImage)
 const g=graph
 assert.equal(displayedPreview(ref),source)
 originalPreviews.set(ref,ref.edit)
 assert.equal(displayedPreview(ref),originalImage)
 assert.equal(compile(graph)[0].sources[0],source)
 ref.edit={...ref.edit,crop:{x:12,y:2}}
 assert.equal(displayedPreview(ref),referenceSource(ref))
}
for(const part of ['延伸窗台','保留日光','[50,65]','[20,27]','180×120','花朵','杯子'])assert.ok(edited.prompt.includes(part),part)
assert.ok(!edited.prompt.includes('1:1'))
assert.throws(()=>checkEdit({...edit,items:[{...marks[0],note:' '}]}),/第 1 条/)
assert.throws(()=>checkEdit({...edit,items:transformMarks(marks,-30,0)}),/画布外/)
const metered={usage:{input_tokens:1000,cached_input_tokens:800,output_tokens:100,reasoning_output_tokens:80}}
const priced={...metered,pricing:{usd:.013}}
assert.doesNotMatch(tokenSummary([priced,priced]).detail,/估价|USD/)
assert.equal(tokenSummary([]),null)
assert.equal(tokenSummary([{}]).label,'Token 未返回')
assert.equal(tokenSummary([metered,metered]).label,'2,200 Token')
assert.equal(tokenSummary([metered,{}]).label,'已知 1,100 Token')
assert.match(tokenSummary([metered,{}]).detail,/1 次未返回/)
assert.match(tokenSummary([metered]).detail,/输入 1,000\\n输出 100\\n缓存命中 800\\n推理 80/)
assert.equal(psdImageLabel(0,1,'背景'),'第 1/1 张 · 背景')
assert.equal(psdImageLabel(2,4,'插画'),'第 3/4 张 · 插画')
assert.equal(progressPercent(0,1),0)
assert.equal(progressPercent(1,2),50)
assert.ok(progressPercent(1,2,60)>progressPercent(1,2,0))
assert.ok(progressPercent(7,8,900)<100)
assert.equal(progressPercent(8,8),100)
assert.equal(compile(g).length,1)
assert.ok(!('gif' in compile(g)[0]))
g.ns[2].outputType='GIF 动图'
assert.deepEqual(compile(g)[0].gif,{frame_count:9,frame_duration_ms:200})
assert.equal(compile(g)[0].localGif,true)
g.ns[2].gifMethod='Codex 直出'
assert.equal(compile(g)[0].localGif,false)
g.ns[2].duration='25'
assert.throws(()=>compile(g),{nodeId:3,message:/每帧/})
Object.assign(g.ns[2],{duration:'20',frames:'17'})
assert.throws(()=>compile(g),{nodeId:3,message:/帧数/})
g.ns[2].frames='16'
assert.deepEqual(compile(g)[0].gif,{frame_count:16,frame_duration_ms:20})
g=template()
g.ns[2].batch='4'
assert.ok(syncPreviews(g,g.ns[2]))
assert.deepEqual(previewIds(g,3),[4,5,6,7])
assert.equal(syncPreviews(g,g.ns[2]),false)
assert.equal(g.ns[4].x,g.ns[3].x)
assert.ok(g.ns[4].y>g.ns[3].y)
g.ns.push(node('gen',1200,0,8))
g.links.push([1,8,0],[5,8,2])
assert.deepEqual(compile(g).at(-1).sources,[{id:3,index:1}])
g.ns[4].src='20261213+1800000000001.png'
assert.deepEqual(compile(g,8)[0].sources,[g.ns[4].src])
g.ns[2].batch='1'
assert.throws(()=>compile(g),/超出上游生成张数/)
assert.equal(compile(g,3).length,1)
const feedback=new Map([[4,'done'],[5,'done']])
assert.ok(syncPreviews(g,g.ns[2],feedback))
assert.deepEqual(previewIds(g,3),[4])
assert.deepEqual([...feedback.keys()],[4])
assert.deepEqual(g.ns.map(n=>n.id),[1,2,3,4,8])
valid(g)
g.ns[2].batch='3'
syncPreviews(g,g.ns[2])
assert.deepEqual(previewIds(g,3),[4,9,10])
dropNodes(g,new Set([9]),feedback)
assert.equal(g.ns[2].batch,'2')
for(const src of ['20261213+1800000000001.png','202612131800000000001.png']){
 g.ns[3].src=src
 valid(g)
}
g=template()
g.ns[2].batch='2'
g.ns[2].alpha='透明'
assert.equal(compile(g)[1].alpha,true)
let n=node('gen',0,0,6)
g.ns.unshift(n);g.links.push([1,6,0],[3,6,2])
assert.deepEqual(compile(g).map(t=>t.id),[3,3,6])
assert.deepEqual(compile(g,3).map(t=>t.id),[3,3])
assert.deepEqual(compile(g,6).map(t=>t.id),[3,3,6])
g.links.push([6,3,2]);assert.throws(()=>compile(g),/循环/)
g=template()
const preview=g.ns[3]
g.ns.unshift(node('gen',0,0,5))
g.links.push([1,5,0],[4,5,2])
assert.deepEqual(compile(g,5).map(t=>t.id),[3,5])
assert.deepEqual(compile(g,5)[1].sources,[3])
const chosen='a'.repeat(32)+'.png'
Object.assign(preview,{sample:false,src:chosen,results:[chosen,'b'.repeat(32)+'.png']})
assert.deepEqual(compile(g,5).map(t=>[t.id,t.sources]),[[5,[chosen]]])
assert.deepEqual(compile(g).map(t=>[t.id,t.sources]),[[3,[]],[5,[3]]])
g.ns.push(node('gen',0,0,6))
assert.deepEqual(compile(g,3).map(t=>t.id),[3])
assert.throws(()=>compile(g),{nodeId:6})
g.links.push([4,3,2])
assert.throws(()=>compile(g,3),/循环/)
g=template()
g.ns.push(node('view',0,0,7))
g.links.push([7,3,2])
assert.throws(()=>compile(g,3),{nodeId:3,sourceId:7})
g=template(templates.find(t=>t.name=='背景替换'));assert.throws(()=>compile(g),{message:/选择参考图/,nodeId:3,sourceId:2})
g.ns[1].src='data:image/png;base64,AAAA'
assert.equal(compile(g)[0].sources.length,1)
g.links.push([2,3,0]);assert.throws(()=>compile(g),/同类型/)
g=template();g.ns.push(node('recent',2,2,7));g.links.push([7,3,2])
assert.throws(()=>compile(g),/数量不足/)
jobs=[{image:'wrong-size.png',state:'error',sizeWarning:'重建比例不符'},{image:'abc.png',state:'done'}]
assert.deepEqual(compile(g)[0].sources,['abc.png'])
jobs[0].state='done'
jobs[0].sizeWarning='生成比例不符'
assert.deepEqual(compile(g)[0].sources,['wrong-size.png'])
jobs=Array.from({length:5},(_,i)=>({image:i+'.png',state:'done'}))
{
 const recent={...node('recent',0,0,1),last:'3'}
 for(const key of ['describe','extract','process','psd']){
  const dest=node(key,0,0,2)
  const sources=nodeSources({ns:[recent,dest],links:[[1,2,0]]},dest)
  assert.deepEqual(sources,['process','psd'].includes(key)?['0.png']:['2.png','1.png','0.png'])
 }
}
g.ns.at(-1).last='5'
assert.equal(compile(g)[0].sources.length,5)
g.ns.push(node('recent',2,2,8));g.links.push([8,3,2])
assert.throws(()=>compile(g),{nodeId:3,message:/5 张/})
g=template()
for(const p of presets){
 assert.match(p.image,/^styles[/][a-f0-9]{64}[.]webp$/)
 setStyle(g.ns[1],p.name)
 assert.ok(compile(g)[0].prompt.includes('风格：'+(p.url?'':p.name+'，')+p.text))
}
{
 const existing=g.ns[1]
 styleByName.clear()
 assert.ok(compile(g)[0].prompt.includes('风格：远程案例描述'))
 const pending=template()
 assert.throws(()=>compile(pending),{nodeId:2,message:/尚未加载/})
 const manual={...pending.ns[1],text:'新输入的手写风格',presetPending:false}
 useCatalog(fixture)
 assert.equal(resolvePreset(manual),false)
 assert.equal(resolvePreset(existing),false)
 assert.equal(resolvePreset(pending.ns[1]),true)
 assert.equal(pending.ns[1].text,styleByName.get(pending.ns[1].style).text)
}
assert.equal(new Set(templates.map(t=>t.name)).size,templates.length)
assert.equal(new Set(templates.filter(t=>t.recipe).map(t=>t.recipe)).size,7)
for(const t of templates){
 const graph=template(t)
 checkDemo(graph)
 if(t.format==='PSD'){
  assert.deepEqual(graph.ns.map(n=>n.k),['ref','psd'])
  assert.deepEqual(graph.links,[[1,2,0]])
  assert.throws(()=>compile(graph),/PSD 拆层/)
  continue
 }
 if(t.recipe){
  g=graph
  const find=k=>g.ns.find(n=>n.k===k)
  const ref=find('ref'),gen=find('gen'),look=find('extract'),album=find('album'),list=find('series')
  const previews=()=>previewIds(g,gen.id).length
  assert.throws(()=>compile(g),/请先/)
  if(ref)ref.src=originalImage
  if(t.recipe==='remake'){
   const describe=find('describe')
   assert.deepEqual(g.links.filter(([a])=>a===ref.id),[[ref.id,describe.id,0],[ref.id,look.id,0]])
   assert.throws(()=>compile(g),/反推提示词/)
   describe.text='海边灯塔'
  }
  if(album){
   album.images=[originalImage,'data:image/png;base64,BBBB']
   syncLists(album)
   assert.equal(previews(),2)
  }
  if(look){
   assert.throws(()=>compile(g),/提取风格/)
   look.src='data:image/png;base64,CCCC'
   look.text='纸雕'
  }
  if(t.recipe==='repaint'||t.recipe==='expand'){
   const error=t.recipe==='repaint'?/添加标注/:/向外拖动/
   assert.throws(()=>compile(g),error)
   const expanded={...edit,items:[]}
   const marked={...edit,box:{x:0,y:0,w:edit.w,h:edit.h},fill:''}
   ref.edit=t.recipe==='repaint'?expanded:marked
   assert.throws(()=>compile(g),error)
   ref.edit=t.recipe==='repaint'?marked:expanded
  }
  const plan=compile(g)
  assert.equal(plan.length,t.lines?.length||album?.images.length||1,t.name)
  assert.equal(previews(),plan.length)
  for(const [i,task] of plan.entries()){
   assert.deepEqual(task.sources,t.recipe==='remake'?[]:[album?album.images[i]:originalImage])
   if(look)assert.match(task.prompt,/风格：纸雕/)
   if(t.recipe==='remake')assert.match(task.prompt,/海边灯塔/)
   if(t.recipe==='repaint')assert.match(task.prompt,/涂抹.*杯子[\\s\\S]*箭头.*花朵/)
   if(t.recipe==='expand')assert.match(task.prompt,/左侧 10 px.*上侧 15 px.*180×120[\\s\\S]*延伸窗台/)
   if(t.recipe==='character')assert.match(task.prompt,/角色参考/)
   if(t.lines)assert.ok(task.prompt.includes((t.recipe==='styles'?'风格：':'')+t.lines[i]))
  }
  if(album){
   album.images.pop()
   syncLists(album,{previousCount:2})
   assert.equal(previews(),1)
  }
  if(list){
   gen.batch='4'
   syncPreviews(g,gen)
   assert.deepEqual(promptValues(list,promptCount(g,list)),[...t.lines,''])
   assert.throws(()=>compile(g),{nodeId:list.id,message:/第 4 条提示词为空/})
   gen.batch='1'
   syncPreviews(g,gen)
   assert.equal(previews(),1)
   assert.deepEqual(promptValues(list,promptCount(g,list)),[t.lines[0]])
   assert.equal(compile(g).length,1)
   gen.batch=String(t.lines.length)
   syncPreviews(g,gen)
   assert.equal(previews(),3)
   assert.deepEqual(compile(g),plan)
   list.prompts=['']
   assert.throws(()=>compile(g),/提示词|风格列表/)
  }
  continue
 }
 if(!t.text){
  assert.deepEqual(graph.ns.map(n=>n.k),['ref','view'])
  assert.equal(graph.ns[1].format,t.format)
  assert.deepEqual(graph.links,[[1,2,0]])
  continue
 }
 if(t.refs)assert.throws(()=>compile(graph),/选择参考图/)
 const refs=graph.ns.filter(n=>n.k=='ref')
 refs.forEach((n,i)=>n.src='data:image/png;base64,AAA'+i)
 const plan=compile(graph)
 assert.equal(plan.length,t.variants?.length||(t.next||t.compare?2:1),t.name)
 if(t.variants)for(const [i,v] of t.variants.entries())assert.ok(plan[i].prompt.includes(t.text)&&plan[i].prompt.includes(v))
 if(t.follow)assert.ok(plan.every(task=>task.ratioFrom===refs[0].id))
 if(t.compare)assert.equal(graph.ns.filter(isGenerator)[1].ratio,t.ratio)
 assert.equal(plan[0].sources.length,t.refs?.length||Number(t.recent)||0)
 assert.equal(plan[0].alpha,t.alpha=='透明')
 assert.equal(!!plan[0].gif,!!t.gif)
 if(t.extra)assert.ok(plan[0].prompt.includes(t.extra))
 if(t.style)assert.ok(plan[0].prompt.includes(styleByName.get(t.style).text))
 if(t.compare)assert.ok(plan[1].prompt.includes(styleByName.get(t.compare).text))
 if(t.next){
  assert.deepEqual(plan[1].sources,[plan[0].id])
  assert.equal(!!plan[1].gif,!!t.nextGif)
  assert.equal(compile(graph,plan[0].id).length,1)
 }
}
g=template()
Object.assign(g.ns[0],{k:'series',text:' one \\r\\n\\ntwo'})
restore(g)
assert.deepEqual(g.ns[0].prompts,['one','two'])
assert.ok(!('text' in g.ns[0]))
g.ns[2].batch='3'
g.ns.push({...node('album',0,0,5),images:['data:image/png;base64,AAAA','data:image/png;base64,BBBB']})
g.links.push([5,3,2])
assert.throws(()=>compile(g),/第 3 条提示词为空/)
g.ns[0].prompts.push('three')
assert.deepEqual(compile(g).map(t=>t.prompt.split('\\n')[0]),['one','two','three'])
assert.deepEqual(compile(g).map(t=>t.sources[0].slice(-4)),['AAAA','BBBB','AAAA'])
{
 const list=node('series',0,0,1),gen=node('gen',0,0,2)
 const [a,b,c,d]=['AAAA','BBBB','CCCC','DDDD'].map(s=>'data:image/webp;base64,'+s)
 list.prompts=['一','二','三','四']
 list.promptImages=[[a,b],[],[c]]
 gen.batch='4'
 const ref={...node('ref',0,0,3),src:d,role:'角色'}
 const common={...node('ref',0,0,4),src:c}
 const graph={ns:[list,gen,ref,common],links:[[1,2,0],[3,1,3],[4,1,3]]}
 const legacy=structuredClone(graph)
 legacy.links.push([3,1,0])
 restore(legacy)
 assert.deepEqual(compile(legacy)[0].sources,[a,b,d])
 assert.throws(()=>restore({ns:[{...list,promptImages:[['https://invalid.example/image.png']]}],links:[]}),/提示词参考图格式/)
 restore(graph)
 assert.equal(list.promptImages,undefined)
 assert.deepEqual(graph.ns.slice(4).map(n=>[n.k,n.src]),[['ref',a],['ref',b],['ref',c]])
 assert.deepEqual(graph.links.slice(0,3),[[5,1,0],[6,1,0],[7,1,2]])
 const tasks=()=>compile(graph)
 const refs=()=>tasks().map(t=>t.sources)
 assert.deepEqual(refs(),[[a,b],[],[c],[d,c]])
 assert.deepEqual(tasks().map(t=>!!t.referenceRatio),[true,false,true,true])
 assert.ok(tasks().slice(0,3).every(t=>!t.prompt.includes('角色参考')))
 assert.match(tasks()[3].prompt,/参考图 1 仅用于角色参考/)
 assert.equal(outputPort('series',3),-1)
 assert.equal(outputPort('gen',3),-2)
 assert.throws(()=>valid({...graph,links:[...graph.links,[3,1,4]]}),/缺少对应条目/)
 const saved=JSON.parse(JSON.stringify(graph))
 restore(saved)
 assert.deepEqual(compile(saved),tasks())
 tasks().forEach((task,i)=>checkTaskInputs(saved,graph,task,i))
 assert.throws(()=>checkTaskInputs(saved,graph,tasks()[0],1),/未连接的图片/)
 graph.links.shift()
 assert.deepEqual(refs()[0],[b])
 assert.throws(()=>checkTaskInputs(saved,graph,tasks()[0]),/连接已变化/)
 graph.links.unshift([5,1,0])
 graph.links.push([3,2,2])
 assert.deepEqual(refs(),[[d,a,b],[d],[d,c],[d,d,c]])
 gen.batch='2'
 assert.deepEqual(refs(),[[d,a,b],[d]])
 gen.batch='4'
 graph.links.pop()
 removePromptRow(graph,list,1)
 gen.batch='3'
 assert.deepEqual(list.prompts,['一','三','四'])
 assert.deepEqual(refs(),[[a,b],[c],[d,c]])
 removePromptRow(graph,list,2)
 gen.batch='2'
 assert.deepEqual(graph.links,[[5,1,0],[6,1,0],[7,1,1],[1,2,0]])
 assert.deepEqual(refs(),[[a,b],[c]])
 graph.links.push([7,1,0],[3,1,0],[4,1,0])
 graph.links.push([3,2,2])
 assert.throws(tasks,/第 1 轮.*5 张参考图/)
 graph.links.pop()
 Object.assign(gen,{uiType:'手机 UI',uiSmart:true})
 assert.throws(tasks,/最多 4 张参考图/)
 graph.links=[[1,2,1],[8,2,0],[5,1,0],[6,1,1]]
 graph.ns.push({...node('text',0,0,8),text:'共用画面'})
 assert.deepEqual(refs(),[[],[]])
}
g.ns[2].execution='停用'
assert.throws(()=>compile(g),/执行方式/)
g=template()
{
 const list=g.ns[0]=node('series',0,0,1),gen=g.ns[2]
 assert.deepEqual(list.prompts,[''])
 list.prompts=['狮子\\n金色鬃毛','老虎','河马']
 syncLists(list,{previousCount:1})
 assert.equal(gen.batch,'3')
 const ids=previewIds(g,gen.id)
 assert.equal(ids.length,3)
 const saved=restore(JSON.parse(JSON.stringify(g)))
 assert.deepEqual(compile(saved).map(job=>job.prompt.split('\\n风格：')[0]),list.prompts)
 const savedList=saved.ns[0]
 savedList.positive=['质感真实']
 savedList.negative=['自定义']
 savedList.negativeText='杂物'
 assert.ok(compile(saved).every((job,i)=>job.prompt.startsWith(list.prompts[i]+'，质感真实')&&job.prompt.endsWith('请避免）：杂物')))
 list.prompts.splice(1,1)
 syncLists(list,{previousCount:3,removedIndex:1})
 assert.equal(gen.batch,'2')
 assert.deepEqual(previewIds(g,gen.id),[ids[0],ids[2]])
 assert.deepEqual(compile(g).map(job=>job.prompt.split('\\n风格：')[0]),['狮子\\n金色鬃毛','河马'])
 list.prompts.push('  ')
 syncLists(list,{previousCount:2})
 assert.throws(()=>compile(g),{nodeId:1,message:/第 3 条提示词为空/})
 list.prompts[2]='老虎'
 assert.equal(compile(g).length,3)
 const pinned=previewIds(g,gen.id)[1]
 N(pinned).pinned=true
 list.prompts.splice(1,1)
 syncLists(list,{previousCount:3,removedIndex:1})
 assert.equal(gen.batch,'3')
 assert.ok(N(pinned).pinned)
 for(const bad of [[],['x',42],Array(9).fill('x'),'one',null]){
  list.prompts=bad
  assert.throws(()=>valid(g),/提示词列表/)
 }
}
g=template()
{
 const list=node('series',0,0,5),gen=g.ns[2]
 g.ns.push(list)
 gen.batch='3'
 syncPreviews(g,gen)
 linkNodes(list.id,gen.id,0,true)
 const visible=()=>promptValues(list,promptCount(g,list))
 assert.deepEqual(visible(),['','',''])
 list.prompts=['狮子','老虎','河马']
 const ids=previewIds(g,gen.id)
 dropNodes(g,new Set(ids.slice(1)))
 assert.deepEqual(visible(),['狮子'])
 assert.equal(compile(g).length,1)
 const imported=restore(JSON.parse(JSON.stringify(g)))
 const copy=imported.ns.find(n=>n.id===list.id)
 assert.equal(promptCount(imported,copy),1)
 assert.deepEqual(copy.prompts,['狮子','老虎','河马'])
 gen.batch='3'
 syncPreviews(g,gen)
 assert.deepEqual(visible(),list.prompts)
 const second=node('gen',0,0,9)
 g.ns.push(second)
 linkNodes(list.id,second.id,0,true)
 assert.equal(second.batch,'3')
 gen.batch='1'
 syncPreviews(g,gen)
 assert.equal(promptCount(g,list),3)
 assert.equal(compile(g,gen.id).length,1)
 assert.equal(compile(g,second.id).length,3)
 list.prompts[2]=''
 assert.equal(compile(g,gen.id).length,1)
 assert.throws(()=>compile(g,second.id),/第 3 条提示词为空/)
}
g=template()
g.ns[1].k='extract';g.ns[1].text=''
assert.throws(()=>compile(g),/提取风格/)
g.ns[1].text='ink'
assert.match(compile(g)[0].prompt,/风格：ink/)
g=template()
const branch=node('branch',0,0,5)
g.ns.push(branch)
g.links=g.links.filter(([a])=>a!==1)
g.links.push([1,5,1],[5,3,0])
assert.ok(compile(g)[0].prompt.includes(g.ns[0].text))
branch.condition='A'
assert.throws(()=>compile(g),/非空提示词/)
g=template(templates.find(t=>t.next))
const upstream=g.ns.find(n=>n.k==='gen')
const cached=g.ns.find(n=>n.k==='view')
upstream.execution='复用预览'
assert.throws(()=>compile(g),/复用/)
cached.src='202612131800000000001.png'
cached.sample=false
assert.deepEqual(compile(g).map(t=>t.sources),[[cached.src]])`)

eval(`
const map={setPointerCapture:id=>assert.equal(id,4),getScreenCTM:()=>({inverse:()=>({scale:10,left:500,top:300})})}
const $=()=>map,window={},main={clientWidth:800,clientHeight:600}
const DOMPoint=class{
 constructor(x,y,z=0,w=1){Object.assign(this,{x,y,w})}
 matrixTransform({scale,left,top}){return {x:(this.x-left*this.w)*scale,y:(this.y-top*this.w)*scale}}
}
let drag,canvasPinch,x=60,y=-40,z=.5,mapFrame
const frames=[],requestAnimationFrame=fn=>frames.push(fn),performance={now:()=>0},matchMedia=()=>({matches:false})
const queueViewport=()=>{},moveViewport=()=>{},clearFocus=()=>{},closeSelect=()=>{}
`+js.slice(js.indexOf("$('#map').onpointerdown="),js.indexOf('const macCanvas='))+
 js.slice(js.indexOf('window.onpointermove='),js.indexOf('window.onpointerup='))+`
const press={currentTarget:map,pointerId:4,button:0,clientX:550,clientY:330,preventDefault(){}}
map.onpointerdown(press)
assert.deepEqual([x,y],[60,-40])
window.onpointermove({...press,clientX:561,clientY:327})
assert.deepEqual([x,y],[5,-25])
finishDrag({...press,type:'pointerup',clientX:562,clientY:328})
assert.deepEqual([x,y,frames.length,drag],[0,-30,0,null])
map.onpointerdown(press)
finishDrag({...press,type:'pointercancel'})
assert.equal(frames.length,0)
map.onpointerdown(press)
finishDrag({...press,type:'pointerup'})
frames.shift()(90)
assert.ok(x>0&&x<150&&y>-30&&y<150)
frames.shift()(180)
assert.deepEqual([x,y,z,frames.length],[150,150,.5,0])
`)

for(const platform of ['MacIntel','Linux x86_64'])eval(`
const navigator={platform},document={activeElement:null},handlers={},frames=[]
const window={addEventListener:(type,fn)=>handlers[type]=fn}
const main={...window,getBoundingClientRect:()=>({left:100,top:50,right:900,bottom:650,width:800,height:600})}
let x=10,y=20,z=.5,drag,paints=0
const clearFocus=()=>{},closeSelect=()=>{},hideNodeTip=()=>{},moveViewport=()=>paints++
const requestAnimationFrame=fn=>frames.push(fn)
`+js.slice(js.indexOf('let viewportFrame'),js.indexOf("$('#fit').onclick"))+
 js.slice(js.indexOf('const macCanvas='),js.indexOf('window.onresize='))+`
const event={clientX:360,clientY:220,preventDefault(){},target:{closest:()=>null},deltaMode:0,deltaX:3.5,deltaY:-6}
const anchor=()=>[(260-x)/z,(170-y)/z].map(Math.round)
main.onwheel(event)
if(platform==='MacIntel'){
 main.onwheel(event)
 assert.deepEqual([x,y,z,frames.length],[3,32,.5,1])
 frames.shift()()
 assert.equal(paints,1)
 const vertical={...event,deltaX:0,deltaY:-40}
 const wheelAnchor=anchor()
 window.pixFlowMouseWheel=true
 main.onwheel(vertical)
 assert.ok(z>.5)
 assert.deepEqual(anchor(),wheelAnchor)
 main.onwheel({...vertical,deltaY:40})
 assert.ok(Math.abs(z-.5)<1e-12)
 window.pixFlowMouseWheel=false
 const panY=y
 main.onwheel(vertical)
 assert.equal(y,panY+40)
 assert.ok(Math.abs(z-.5)<1e-12)
 const before=anchor()
 handlers.gesturestart(event)
 handlers.gesturechange({...event,scale:1.5})
 handlers.gesturechange({...event,scale:2,clientX:420})
 assert.equal(z,1)
 assert.deepEqual(anchor(),before)
 main.onwheel({...event,ctrlKey:true})
 assert.equal(z,1)
 handlers.gesturechange({...event,scale:10})
 assert.equal(z,2.6)
 handlers.gesturechange({...event,scale:.01})
 assert.equal(z,.1)
 assert.deepEqual(anchor(),before)
 handlers.gestureend(event)
 for(const key of ['metaKey','ctrlKey']){
  const scale=z
  main.onwheel({...event,[key]:true})
  assert.ok(z>scale)
  assert.deepEqual(anchor(),before)
 }
 const camera=[x,y,z]
 const textarea={clientHeight:80,scrollHeight:120,closest:s=>s==='textarea'?textarea:null}
 main.onwheel({...event,target:textarea,preventDefault:()=>assert.fail('blocked text scrolling')})
 assert.deepEqual([x,y,z],camera)
 drag={type:'wire'}
 main.onwheel(event)
 assert.deepEqual([x,y,z],camera)
}else{
 assert.ok(z>.5)
 assert.deepEqual(anchor(),[500,300])
}
`)

eval(js.slice(js.indexOf('function zoomImage'),js.indexOf('function openImg'))+`
const fit={scale:1,x:0,y:0}
const zoomed=zoomImage(fit,2,100,-30)
assert.deepEqual(zoomed,{scale:2,x:-100,y:30})
assert.deepEqual(zoomImage(zoomed,.5,100,-30),fit)
assert.equal(zoomImage(fit,100,0,0).scale,16)
assert.equal(zoomImage(fit,0,0,0).scale,.1)
const previews=['same.png','second.gif','same.png'].map(src=>({querySelector:()=>({getAttribute:()=>src})}))
let snapshot
function openImg(images,index){snapshot={images,index}}
openImageList(previews[2],previews)
previews.shift()
assert.deepEqual(snapshot,{images:['same.png','second.gif','same.png'],index:2})
`)
eval(js.slice(js.indexOf('function toolButton('),js.indexOf('function studioButtons('))+
 js.slice(js.indexOf('function tokenSummary('),js.indexOf('async function run('))+js.slice(js.indexOf('function usageRow('),js.indexOf('let jobClock'))+`
const now=new Date(2026,0,2,15,30).getTime()
for(const [minutes,label] of [[0,'刚刚'],[1,'1分钟前'],[10,'10分钟前'],[59,'59分钟前'],[60,'1小时前'],[359,'5小时前'],[360,'今天 09:30']]){
 assert.equal(relativeTime(now-minutes*60000,now),label)
}
assert.equal(relativeTime(new Date(2026,0,1,23,58).getTime(),new Date(2026,0,2,0,1).getTime()),'昨天 23:58')
assert.equal(relativeTime(new Date(2025,11,30,23,59).getTime(),now),'3天前')
const btn=a=>'<button>'+a+'</button>',icon=()=>'',esc=s=>String(s).replaceAll('<','&lt;')
const job={time:1,id:'1',prompt:'<prompt>',state:'running'}
const running=jobMarkup(job)
assert.match(running,/<time data-time="1" title="[^"]+">[0-9]+天前/)
assert.match(running,/<details class="history-info">/)
assert.match(running,/<\\/details><button>cancel/)
const done=jobMarkup({...job,state:'done',image:'a.png'})
assert.match(done,/Token 未返回/)
assert.match(done,/job-meter.*GPT Image 2.*参考单价/s)
assert.match(jobMarkup({...job,state:'done',reviewedPrompt:'<new>'}),/&lt;prompt>.*内容检查改写稿.*&lt;new>/s)
assert.match(jobMarkup({...job,state:'done',rebuildStyle:'<tone>'}),/滤镜与明亮度.*&lt;tone>/)
assert.doesNotMatch(jobMarkup({...job,state:'done'}),/滤镜与明亮度/)
assert.match(jobMarkup({...job,state:'done',originalText:'<title>'}),/原图文字.*&lt;title>/)
assert.match(jobMarkup({...job,state:'done',contentReviewed:true}),/内容检查通过，沿用原稿/)
const usage={input_tokens:1000,output_tokens:123}
const pricing={usd:0.008,at:1,parts:[{model:'model-a',default:true,context:'Short',rates:{input:2,output:4}}]}
assert.equal(jobTokens({state:'done',localClean:true}),'')
prefs.tokens=false
assert.doesNotMatch(jobTokens({state:'done',usage,pricing}),/用量|1123 Token/)
prefs.prices=false
assert.equal(jobTokens({state:'done',usage,pricing}),'')
prefs.tokens=true
assert.doesNotMatch(jobTokens({state:'done',usage,pricing}),/估价|参考单价/)
prefs.prices=true
const charged=jobTokens({state:'done',usage,pricing})
const onDemand=jobTokens({state:'done',usage,usageSteps:[{stage:'生图',usage,tokens:1123}]})
assert.match(onDemand,/codex-rates.*点击估算/)
assert.doesNotMatch(onDemand,/model-rates/)
assert.ok(charged.includes('<summary>历史 API 估价<strong>$0.008')&&charged.includes('model-a')&&charged.includes('class="model-rates"')&&charged.includes('输入</dt><dd>$2'))
assert.doesNotMatch(charged,/·|默认/)
assert.match(jobTokens({state:'done',usage,priceError:'查价失败'}),/无法估价.*查价失败/)
const pricedJob=jobTokens({state:'done',usage,pricing:{...pricing,parts:[{...pricing.parts[0],stage:'生图'}]}})
assert.ok(pricedJob.includes('Codex 调度模型')&&!pricedJob.includes('生图模型'))
assert.match(done,/class="thumb"/)
assert.match(done,/<p class="copyable">&lt;prompt>/)
assert.doesNotMatch(done,/<summary[^>]*copyable/)
assert.doesNotMatch(done,/cancel/)
for(const label of ['提示词','参考图','编辑'])assert.ok(done.includes('>'+label+'</button>'))
assert.ok(done.includes('title="用作参考图"'))
assert.doesNotMatch(jobMarkup({...job,state:'done',image:'test.gif'}),/data-act="studio"/)
const failed=jobMarkup({...job,state:'error',gif:{frame_count:9,frame_duration_ms:200},msg:'未启用 GIF 输出 <raw>',usage:{input_tokens:28664,output_tokens:215}})
const rejected={...job,state:'error',msg:'没有找到本次生成的图片。Image generation failed. The safety system rejected the output as sexual content. No image was produced. Request ID: test-123 <raw>'}
assert.match(jobMarkup({...job,state:'done',image:'test.png',sizeWarning:'要求 658×1553，模型返回 1018×1544'}),/要求 658×1553，模型返回 1018×1544/)
assert.match(jobError(rejected),/色情内容.*安全系统拦截/)
assert.match(jobMarkup(rejected),/安全系统拦截.*原始错误.*Request ID: test-123 &lt;raw>/s)
assert.equal(jobError({...rejected,msg:'没有找到本次生成的图片。'}),'没有找到本次生成的图片。')
for(const msg of ['moderation_blocked','没有找到本次生成的图片。图像生成工具的安全审核拦截了输出','图像生成工具的输出被安全系统拦截，未生成可用图片路径。']){
 const blocked={...rejected,msg}
 assert.equal(jobError(blocked),'图像生成未通过安全审核，未返回图片。')
 assert.ok(jobMarkup(blocked).includes('原始错误')&&jobMarkup(blocked).includes(msg))
}
assert.match(failed,/本地合成/)
assert.match(failed,/原始错误/)
assert.match(failed,/&lt;raw>/)
assert.match(failed,/28,879 Token/)
assert.match(failed,/9 帧 · 200 ms/)
assert.doesNotMatch(failed,/data-act="ref"/)
`)

eval(js.slice(js.indexOf('function quotaMarkup'),js.indexOf('function renderAccount'))+js.slice(js.indexOf('function windowLabel'),js.indexOf('let accountRequest'))+js.slice(js.indexOf('function showTokens'),js.indexOf('function isGif'))+`
const weekly={minutes:10080,remaining:80},fiveHours={minutes:300,remaining:0}
assert.equal(quotaSummary([weekly]),'每周限额：80%')
assert.equal(quotaSummary([fiveHours,weekly]),'5 小时限额：0% · 每周限额：80%')
assert.equal(quotaSummary([fiveHours]),'5 小时限额：0%')
assert.equal(quotaSummary([]),'额度暂不可用')
assert.match(quotaMarkup({minutes:10080,remaining:0}),/7 天额度.*剩余 0%.*value="0"/)
assert.match(quotaMarkup({minutes:300,remaining:75,resetsAt:123}),/5 小时额度.*剩余 75%.*重置/)
const el={},$=()=>el,runningTab=null,active={attempts:[]},jobs=[{state:'done'}]
showTokens()
assert.equal(el.hidden,true)
jobs[0].usage={input_tokens:0,output_tokens:0}
const tokenSummary=()=>({label:'0 Token',detail:'输入 0 · 输出 0'})
showTokens()
assert.equal(el.hidden,false)
assert.match(el.textContent,/0 Token/)
`)

eval(studio+'\n'+library+'\n'+js.slice(js.indexOf('const paths='),js.indexOf("all('[data-i]"))+
 js.slice(js.indexOf('const esc='),js.indexOf('let g=blankFlow'))+
 js.slice(js.indexOf('function options('),js.indexOf('function paintFeedback('))+
 js.slice(js.indexOf('function isGif('),js.indexOf('async function frameGrid('))+`
const g={links:[]},selected=new Set()
const manual={...node('describe',0,0,1),describeRole:'整体'}
assert.match(card(manual),/class="node-title">反推提示词</)
assert.match(card({...manual,fromImage:true}),/class="node-title">整体反推</)
assert.match(card({...manual,fromImage:true,describeRole:'角色',describeField:'主体'}),/角色反推 [/] 主体</)
assert.match(card({...manual,fromImage:true,title:'保留命名'}),/class="node-title">保留命名</)
const styleOptions=card(node('extract',0,0,2))
assert.match(styleOptions,/data-scope value="文字排版"/)
assert.doesNotMatch(styleOptions,/data-scope value="文案"/)
const imageOptions=card({...node('ref',0,0,3),src:'sample.png'})
assert.match(imageOptions,/data-describe value="文案"/)
assert.match(imageOptions,/data-value="整体" aria-selected="true"/)
assert.doesNotMatch(imageOptions,/data-value="普通"/)
styleModels=[{id:'test',name:'测试',efforts:['low'],default:true},{id:'other',name:'其他模型'}]
assert.equal(globalModelName(),'测试')
config.model='other'
assert.equal(globalModelName(),'其他模型')
delete config.model
const custom={useGlobalModel:false,model:'test',effort:'low'}
for(const k of ['psd','ref','describe','extract']){
 const n={...node(k,0,0,1),src:'sample.png'}
 const markup=card(n)
 assert.match(markup,/data-style-key="useGlobalModel" checked/)
 assert.match(markup,/class="globalModelName">测试</)
 assert.doesNotMatch(markup,/data-style-key="(model|effort)"/)
 const local=card({...n,...custom})
 assert.doesNotMatch(local,/globalModelName/)
 assert.match(local,/data-style-key="model"/)
 assert.match(local,/思考强度/)
 assert.ok(local.includes(k==='psd'?'拆层模型':k==='extract'?'提取模型':'反推模型'))
}
const reconstruction=node('restoreImage',0,0,12)
assert.match(card(reconstruction),/画质重建.*Beta/)
assert.doesNotMatch(card(reconstruction),/自动缓存/)
assert.match(card(reconstruction),/data-value="始终生成" aria-selected="true"/)
assert.doesNotMatch(card(reconstruction),/使用全局模型/)
assert.doesNotMatch(card(reconstruction),/重建方式|原图保真|干净原图|语义重建|本地去脏|data-p="1"/)
assert.match(card(reconstruction),/原图模糊.*data-depth="blur".*描边强度.*data-depth="outline".*重建图片/)
assert.equal(imageRatio(1080,1920),'9:16')
assert.equal(imageRatio(688,922),'≈3:4')
assert.equal(imageRatio(1086,1448),'3:4')
assert.equal(imageRatio(512,512),'1:1')
assert.equal(imageRatio(658,1553),'≈9:21')
assert.equal(imageRatio(1920,1080),'16:9')
assert.equal(imageRatio(941,1672),'≈9:16')
assert.equal(imageRatio(1018,1544),'≈2:3')
assert.equal(imageRatio(900,2100),'9:21')
assert.equal(imageRatio(1553,658),'≈21:9')
assert.equal(imageRatio(640,800),'4:5')
assert.equal(imageRatio(852,1846),'6:13')
assert.match(imageRatio(981,1602),/^≈[0-9]+:[0-9]+$/)
assert.deepEqual(uiCopy,['原文保留','智能精简','自由生成','指定文字'])
assert.equal(copyMode({}),'原文保留')
assert.equal(copyMode({uiCopy:'仅指定文字'}),'指定文字')
const design=node('gen',0,0,9)
assert.doesNotMatch(card(design),/智能 UI 规划/)
assert.match(card(design),/data-value="参考图" aria-disabled="true"/)
g.links.push([1,9,2])
assert.match(card(design),/data-value="参考图" aria-selected="true"/)
g.links.pop()
g.links.push([1,9,3])
assert.match(card(design),/data-ratio-source="1"/)
assert.doesNotMatch(card(design),/data-key="ratio"/)
assert.match(card(design),/data-p="3" title="比例/)
g.links.pop()
for(const [uiType,platforms] of Object.entries(uiPlatforms))for(const uiPlatform of platforms){
 Object.assign(design,{uiType,uiPlatform,uiCopy:'仅指定文字',uiText:'</textarea><script>'})
 const html=card(design)
 assert.ok(html.includes('data-key="uiRatio"')&&html.includes('data-value="指定文字" aria-selected="true"'))
 assert.ok(html.includes('智能 UI 规划')&&html.includes('&lt;script&gt;')&&html.includes('构图比例'))
 assert.match(card({...design,uiPixels:'658×1553'}),/data-value="自定义" aria-selected="true".*data-key="uiPixels".*658×1553/)
 assert.match(card({...design,uiRatio:'9:16'}),/data-value="9:16" aria-selected="true"/)
}
const refMarkup=card({...node('ref',0,0,1),src:'sample.png',...custom})
assert.match(refMarkup,/data-p="-2" title="比例/)
assert.match(refMarkup,/class="imageFrame".*class="preview-open".*class="imageInfo".*复制分辨率.*复制宽高比/)
const describeMarkup=card(node('describe',0,0,2))
assert.match(describeMarkup,/data-act="describe"/)
assert.match(describeMarkup,/textarea.*data-key="text"/)
const historyTile=assetTile({name:'a.png',src:'a.png',type:'生成历史',job:{},text:'<prompt>'},2,true)
assert.match(historyTile,/type="checkbox"[^>]*checked/)
assert.ok(historyTile.includes('&lt;prompt&gt;')&&!historyTile.includes('<prompt>'))
for(const key of ['use','edit','style','favorite','reuse'])assert.match(historyTile,new RegExp('data-do="'+key+'"[^>]*><svg'))
const styleTile=assetTile({type:'风格',name:'样例',text:Object.values(styleExamples)[0]},3,false)
assert.equal(styleTile.match(/<i style=/g).length,7)
assert.match(styleTile,/type="checkbox"/)
assert.doesNotMatch(styleTile,/data-do="preview"/)
assert.match(styleTile,/data-do="rename"/)
assert.doesNotMatch(assetTile({type:'素材',src:'a.gif',name:'a.gif'},0,false),/data-do="edit"/)
assert.match(refMarkup,/data-value="low" aria-selected="true"/)
for(const [key,[title,symbol,,,out,ins]] of Object.entries(kinds)){
 const n=node(key,0,0,1),markup=card(n)
 assert.ok(markup.includes('aria-description="'+nodeTips[key]+'"'),key)
 assert.ok(markup.includes(title)&&markup.includes('class="feedback"'),key)
 const compact=card({...n,collapsed:true})
 assert.match(compact,/class="node collapsed"/)
 const hasGrip=['text','series','note','describe','style','extract','join','branch'].includes(key)
 assert.equal(markup.match(/class="nodeResize"/g)?.length||0,Number(hasGrip),key)
 assert.doesNotMatch(compact,/nodeResize/)
 if(hasGrip){
  const sized={...n,size:{w:480,h:550}}
  assert.match(card(sized),/--node-width:480px;.*--node-height:550px/)
  assert.doesNotMatch(card({...sized,collapsed:true}),/nodeResize|--node-height/)
 }
 for(const [html,expanded] of [[markup,true],[compact,false]]){
  assert.equal(html.includes('class="psd-beta">Beta</span>'),['psd','restoreImage'].includes(key),key)
  assert.equal(html.match(/data-act="collapse"/g)?.length,1,key)
  assert.ok(html.includes('aria-expanded="'+expanded+'">'+icon(symbol)+'</button><span class="node-title">'),key)
 }
 assert.deepEqual(compact.match(/data-p="[-0-9]+"/g),markup.match(/data-p="[-0-9]+"/g))
 const hasRatio=['ref','process','view'].includes(key)
 assert.equal(markup.match(/data-p="/g)?.length||0,ins.length+Number(!!out)+Number(hasRatio),key)
 assert.equal(markup.includes('data-p="-2" title="比例'),hasRatio,key)
 for(const p of ins.keys())assert.ok(markup.includes('data-p="'+p+'" title="'+labels[key][p+1]),key)
 assert.equal(markup.match(/class="portSide"/g)?.length||0,markup.match(/data-p="/g)?.length||0,key)
 assert.ok(!markup.includes('undefined'),key)
 if(['text','describe','series'].includes(key)){
  assert.equal(markup.match(/class="prompt-group"/g).length,2)
  assert.ok(markup.includes('自定义正向提示词')&&markup.includes('自定义反向提示词'))
 }
 if(key==='series'){
  assert.match(markup,/data-act="removePrompt"[^>]*disabled/)
  assert.match(markup,/data-act="addPrompt"[^>]*>.*添加提示词/)
  n.prompts=Array(8).fill('</textarea><script>')
  const full=card(n)
  assert.doesNotMatch(full,/data-act="addPromptImage"/)
  for(let i=0;i<8;i++)assert.ok(full.includes('data-p="'+i+'" title="参考图 '+(i+1)))
  assert.equal(full.match(/<textarea [^>]*data-prompt=/g).length,8)
  assert.equal(full.match(/data-act="removePrompt"/g).length,8)
  assert.match(full,/data-act="addPrompt" disabled/)
  assert.ok(full.includes('&lt;script&gt;')&&!full.includes('<script>'))
 }
 if(key==='text'){
  assert.match(markup,/class="hint copyable"/)
  for(const [action,symbol,label] of [['polish','gen','优化'],['translate','translate','翻译'],['collect','bookmark','收藏']]){
   assert.ok(markup.includes('data-act="'+action+'" aria-label="'+label+'提示词" title="'+label+'提示词">'+icon(symbol)+label+'</button>'),action)
  }
 }
 assert.doesNotMatch(markup,/<select\b/)
 if(key==='style'){
  assert.equal(markup.match(/data-act="styles"/g)?.length,1)
  assert.doesNotMatch(markup,/role="listbox"/)
  assert.ok(markup.includes(n.style))
 }
 if(key==='gen'){
  assert.match(markup,/data-key="quality"><button/)
  assert.match(markup,/role="listbox" aria-label="生成张数"/)
 }
 if(key==='ref'||key==='view'){
  assert.match(markup,/empty-(upload|preview)/)
  n.src='sample.png'
  assert.match(card(n),/data-act="open"/)
 }
}
`)

eval(js.slice(js.indexOf('function bounds('),js.indexOf('function transform('))+
 js.slice(js.indexOf('function snapAxis('),js.indexOf('const marquee='))+`
const group=bounds([[10,20,100,60],[130,40,80,100]])
assert.deepEqual(group,[10,20,200,120])
const targets=[[350,-300,100,100],[-100,200,50,80]]
const aligned=snapMove(group,targets,237,145,1)
assert.deepEqual([aligned.dx,aligned.dy],[240,140])
assert.ok(aligned.guides.includes('M450 -300 V280')&&aligned.guides.includes('M-100 280 H450'))
prefs.snap=false
assert.equal(snapMove(group,targets,237,145,1).dx,237)
assert.ok(snapMove(group,targets,237,145,1).guides)
prefs.snap=true
prefs.guides=false
assert.equal(snapMove(group,targets,237,145,1).guides,'')
prefs.guides=true
assert.equal(snapMove(group,targets,237,145,2.1).guides,'')
assert.deepEqual(snapMove(group,[],237,145,1),{dx:237,dy:145,guides:''})
assert.equal(snapMove(group,targets,294,0,1).dx,290)
assert.equal(snapMove(group,targets,136,0,1).dx,140)
assert.equal(snapMove(group,targets,330,0,.5).dx,340)
assert.equal(snapMove(group,[[100,0,100,40],[103,0,100,40]],92,60,1).dx,93)
`)

eval(js.slice(js.indexOf('function bounds('),js.indexOf('function transform('))+
 js.slice(js.indexOf('function detachGroups('),js.indexOf('function dropNodes('))+
 js.slice(js.indexOf('function groupBox('),js.indexOf('function drawGroups('))+`
const positions=new Map(),N=id=>id,nodeBox=id=>[positions.get(id)??id*100,100,80,140]
const a={ids:[1,2]},b={ids:[3,4]},graph={groups:[a,b],links:[]}
const move=(...ids)=>groupDrag(graph,ids.map(id=>({node:{id}})))
assert.deepEqual(groupBox(a),[76,44,228,220])
assert.equal(dropGroup(move(5),[290,150]),b)
finishGroupMove(graph,move(5,6),[150,150])
assert.deepEqual(a.ids,[1,2,5,6])
finishGroupMove(graph,move(5),[150,150])
assert.deepEqual(a.ids,[1,2,5,6])
graph.links=[[5,9,0],[8,6,1]]
const attached=move(5,6)
assert.equal(attached,undefined)
positions.set(6,900)
assert.equal(visibleGroupBox(a,attached)[2],928)
positions.set(6,600)
assert.equal(visibleGroupBox(a,attached)[2],628)
graph.links.shift()
const mixed=move(5,6)
assert.deepEqual([...mixed.ids],[5])
positions.set(6,900)
assert.equal(visibleGroupBox(a,mixed)[2],928)
finishGroupMove(graph,mixed,[75,150])
positions.clear()
graph.links=[]
assert.deepEqual(a.ids,[1,2,6])
finishGroupMove(graph,move(6),[350,150])
assert.deepEqual(a.ids,[1,2])
assert.deepEqual(b.ids,[3,4,6])
finishGroupMove(graph,move(1,2),[750,150])
assert.deepEqual(a.ids,[1,2])
finishGroupMove(graph,move(1),[750,150])
assert.deepEqual(graph.groups,[b])
`)

eval(js.slice(js.indexOf('function remove(ids)'),js.indexOf('function popup('))+`
const g={ns:[1,2,3].map(id=>({id,x:id*100,y:0})),links:[[1,2,0],[2,3,1]]}
let selected=new Set([1,2]),changes=0
const log=()=>changes++,draw=()=>{},clearFocus=()=>{},clone=structuredClone,active={feedback:new Map()}
duplicateSelection()
assert.deepEqual([...selected],[4,5])
assert.deepEqual(g.links,[[1,2,0],[2,3,1],[4,5,0]])
assert.equal(changes,1)
remove(new Set([1,2]))
assert.deepEqual(g.ns.map(n=>n.id),[3,4,5])
assert.deepEqual(g.links,[[4,5,0]])
assert.equal(changes,2)
g.groups=[{name:'组',ids:[4,5]}]
const saved=structuredClone(selectedGraph())
g.ns[1].x=-999
g.ns=[];g.groups=[];g.links=[]
insertNodes(saved,10,20)
assert.deepEqual(g.groups,[{name:'组',ids:[1,2]}])
assert.deepEqual(g.links,[[1,2,0]])
assert.equal(g.ns[0].x,145)
assert.equal(saved.ns[0].x,135)
assert.deepEqual([...selected],[1,2])
insertNodes(saved,10,20)
assert.deepEqual(g.groups[1].ids,[3,4])
assert.notEqual(g.ns[0].x,g.ns[2].x)
`)

eval(js.slice(js.indexOf('function workflowTab('),js.indexOf('let active=workflowTab'))+
 js.slice(js.indexOf('function readActiveTab('),js.indexOf("window.addEventListener('focus',readActiveTab)"))+
 js.slice(js.indexOf('function taskFinished('),js.indexOf('function renderTabs('))+
 js.slice(js.indexOf('function activate(tab,'),js.indexOf('async function closeTab('))+`
const crypto=require('node:crypto')
const events=[],window={mygo:{call(...args){events.push(args);return Promise.resolve()}}}
const document={hidden:false,hasFocus:()=>!document.hidden},showTabCount=()=>{}
const main={clientWidth:1000,clientHeight:600},panel='',valid=()=>{},closeSelect=()=>{},clearFocus=()=>{}
const save=()=>{},persistTabs=()=>{},draw=()=>{},renderTabs=()=>{},markActiveTab=()=>{},transform=()=>{},layout=()=>{}
let g={name:'新工作流',ns:[{id:1,text:'原稿'}]},active=workflowTab(g),tabs=[active]
let x=20,y=10,z=.8,selected=new Set([1])
active.undo.push('before')
active.feedback.set(1,'busy')
openTab({name:'新工作流',ns:[]})
assert.equal(tabs.length,2)
assert.notEqual(tabs[0].id,tabs[1].id)
assert.equal(g.name,'新工作流 2')
assert.equal(active.undo.length,0)
assert.equal(active.feedback.size,0)
const done={state:'done',image:'file.png'}
taskFinished(active,done)
assert.ok(!active.unread)
taskFinished(tabs[0],done)
taskFinished(tabs[0],done)
taskFinished(tabs[0],{state:'error'})
taskFinished(tabs[0],{state:'cancel'})
assert.equal(tabs[0].unread,2)
assert.equal(events.length,4)
assert.deepEqual(events.at(-1),['TaskAlerts.Finished',false,true,true])
document.hidden=true
prefs.notify=false
taskFinished(active,done)
assert.equal(active.unread,1)
assert.deepEqual(events.at(-1),['TaskAlerts.Finished',true,false,true])
prefs.notify=true
prefs.sound=false
taskFinished(active,{state:'error'})
assert.deepEqual(events.at(-1),['TaskAlerts.Finished',false,true,false])
prefs.sound=true
document.hidden=false
readActiveTab()
assert.equal(active.unread,0)
assert.equal(tabs[0].unread,2)
x=100
switchTab(tabs[0])
assert.equal(active.unread,0)
assert.equal(g.ns[0].text,'原稿')
assert.equal(x,20)
assert.equal(active.feedback.get(1),'busy')
assert.equal(active.undo.length,1)
`)

eval(js.slice(js.indexOf('function persistTabs('),js.indexOf('function log('))+`
const writes=[],messages=[],active={id:'a',graph:{}},tabs=[active]
let tx,panel=''
const db={transaction:()=>tx={objectStore:()=>({put:(_,key)=>writes.push(key)})}}
const toast=message=>messages.push(message),show=assert.fail
persistTabs();tx.oncomplete()
assert.deepEqual(writes,['workspace'])
save();tx.oncomplete()
persistTabs(active,null,'user:test')
assert.equal(messages.length,0)
tx.oncomplete()
assert.deepEqual(messages,['工作流已保存'])
save();tx.onabort()
assert.ok(active.failed)
assert.match(messages.at(-1),/保存失败/)
`)

eval(js.slice(js.indexOf('function moveTab('),js.indexOf('function showTabCount('))+`
const [a,b,c]=[{id:1},{id:2},{id:3}],tabs=[a,b,c]
let saved=0
const renderTabs=()=>{},persistTabs=()=>saved++
moveTab(a,c,true)
assert.deepEqual(tabs,[b,c,a])
moveTab(a,b,false)
assert.deepEqual(tabs,[a,b,c])
moveTab(b,c,false)
moveTab(c,c,true)
assert.equal(saved,2)
`)

eval(js.slice(js.indexOf('function bounds('),js.indexOf('function transform('))+
 js.slice(js.indexOf('function arrangeNodes('),js.indexOf('function actions('))+`
const nodeBox=n=>[n.x,n.y,n.w,n.h]
const ns=[1,2,3,4,5].map(id=>({id,x:600-id*100,y:id*10,w:100+id,h:100*id}))
const graph={ns,links:[[1,3,0],[2,3,1],[3,4,0],[4,5,0]]}
const ids=new Set([1,2,3,4])
const fixed=structuredClone(ns[4])
arrangeNodes(graph,ids)
assert.equal(ns[0].x,ns[1].x)
assert.ok(ns[1].y>ns[0].y+ns[0].h)
assert.ok(ns[2].x>ns[1].x+ns[1].w&&ns[3].x>ns[2].x+ns[2].w)
assert.deepEqual(ns[4],fixed)
const first=structuredClone(graph)
arrangeNodes(graph,ids)
assert.deepEqual(graph,first)
graph.links=[]
arrangeNodes(graph,ids)
assert.equal(ns[0].y,ns[2].y)
assert.equal(ns[0].x,ns[3].x)
assert.ok(ns[3].y>ns[2].y+ns[2].h)
assert.deepEqual(ns[4],fixed)
`)

eval(js.slice(js.indexOf('function actions('),js.indexOf('function nextNode('))+`
const g={ns:[{id:1},{id:2},{id:3}]}
let selected=new Set([1,2]),removed
const selectNodes=ids=>selected=new Set(ids),duplicateSelection=()=>{},copyNodes=()=>{}
let options
const popup=(_,items)=>{options=items;items.find(([name])=>name.startsWith('删除'))[1]()}
const remove=ids=>removed=[...ids]
actions({}, {id:2})
assert.deepEqual(removed,[1,2])
assert.ok(options.some(([name])=>name==='创建分组'))
assert.ok(options.some(([name])=>name==='自动整理'))
g.groups=[{name:'组',ids:[1,2]}]
actions({}, {id:1})
assert.ok(!options.some(([name])=>name==='解散分组'||name==='重命名分组'))
actions({}, {id:1},true)
assert.ok(options.some(([name])=>name==='解散分组'))
actions({}, {id:3})
assert.ok(!options.some(([name])=>name==='创建分组'||name==='自动整理'))
assert.deepEqual(removed,[3])
`)

eval(js.slice(js.indexOf('async function output('),js.indexOf('function browseStyles('))+`
let exported
function download(url,name){exported=name}
for(const url of ['20261213+1800000000001.png','202612131800000000001.png']){
 output({format:'原图'},url)
 assert.equal(exported,'202612131800000000001.png')
}
`)

eval(studio+'\n'+library+`
const box={x:0,y:0,w:160,h:90}
for(const edge of ['n','s','e','w','ne','nw','se','sw']){
 const mx=edge.includes('w')?-12:12,my=edge.includes('n')?-8:8
 const x=/[ew]/.test(edge)?12:0,y=/[ns]/.test(edge)?8:0
 assert.deepEqual(dragBounds(160,90,box,edge,mx,my,false,6),{width:160+x,height:90+y,dx:edge.includes('w')?12:0,dy:edge.includes('n')?8:0})
 assert.deepEqual(dragBounds(160,90,box,edge,mx,my,true,6),{width:160+2*x,height:90+2*y,dx:x,dy:y})
}
assert.deepEqual(dragBounds(160,90,box,'nw',10,5,true,3),{width:140,height:80,dx:-10,dy:-5})
const crop={x:-40,y:-20,w:160,h:90}
const drag=(edge,x,y,alt=false)=>dragBounds(80,50,crop,edge,x,y,alt,6)
assert.deepEqual(drag('move',16,-9),{width:80,height:50,dx:-16,dy:9})
assert.deepEqual(drag('move',-36,-24),{width:80,height:50,dx:40,dy:20})
assert.deepEqual(drag('move',45,16),{width:80,height:50,dx:-40,dy:-20})
assert.deepEqual(drag('move',47,0),{width:80,height:50,dx:-47,dy:0})
assert.deepEqual(drag('se',39,21),{width:120,height:70,dx:0,dy:0})
assert.deepEqual(drag('nw',-37,-18,true),{width:160,height:90,dx:40,dy:20})
assert.equal(expansionPlan(160,90,box),'')
assert.match(expansionPlan(160,120,box),/下侧 30 px.*160×120/)
assert.match(expansionPlan(181,90,{...box,x:10}),/左侧 10 px、右侧 11 px/)
for(const text of Object.values(styleExamples)){
 assert.equal(palette(text).length,7)
 assert.equal(palette(editColor(text,4,'#abcdef'))[4].hex,'#ABCDEF')
}
assert.deepEqual(palette('色卡：主色 #112233'),[])
const transcribed='【标题】「色卡：春の旅！」\\n'+Object.values(styleExamples)[0]
assert.equal(palette(transcribed).length,7)
assert.ok(editColor(transcribed,0,'#010203').startsWith('【标题】「色卡：春の旅！」'))
`)
eval(studio+`
const root={inert:false},$=()=>root,esc=s=>s,icon=k=>'<svg>'+k+'</svg>'
const document={
 body:{append(node){node.isConnected=true}},
 createElement(tag){
  return {tag,classList:new Set(),firstElementChild:{getAnimations:()=>[]},
   setAttribute(k,v){this[k]=v},focus(){document.activeElement=this},remove(){this.isConnected=false}}
 }
}
const library=studioPage('素材库','','')
assert.equal(library.page.tag,'section')
assert.equal(library.page.role,'dialog')
assert.equal(library.page['aria-modal'],'true')
assert.match(library.page.innerHTML,/class="studioDrawer"/)
assert.match(library.page.innerHTML,/class="titlebar studioTop"/)
assert.ok(library.page.innerHTML.includes('data-do="exit" aria-label="关闭素材库"><svg>close</svg></button>'))
assert.match(action('apply','应用','check'),/data-variant="secondary"/)
assert.ok(root.inert)
assert.throws(()=>studioPage('素材库','',''),/已有打开的页面/)
const editing=studioPage('图像编辑器','','',library.page)
assert.ok(editing.page.innerHTML.includes('data-do="exit" aria-label="关闭图像编辑器"><svg>close</svg></button>'))
assert.ok(root.inert&&library.page.inert)
const bar={setPointerCapture(){},querySelector(){return {click:()=>dismissals++}}}
let dismissals=0
const drawer=editing.page.firstElementChild
Object.assign(drawer,{querySelector:()=>bar,clientHeight:600,classList:{add(){},remove(){}},style:{setProperty(){},removeProperty(){}}})
bindDrawer(editing.page)
const press={pointerId:1,clientY:50,button:0,target:{closest:()=>null}}
for(const [type,clientY,total] of [['pointerup',90,0],['lostpointercapture',200,0],['pointerup',200,1]]){
 bar.onpointerdown(press)
 bar.onpointermove({...press,clientY})
 bar.onpointerup({...press,type,clientY})
 assert.equal(dismissals,total)
}
assert.ok(editing.page.isConnected)
editing.exit()
assert.ok(editing.signal.aborted&&!editing.page.isConnected)
assert.ok(root.inert&&library.page.isConnected&&!library.page.inert)
assert.equal(document.activeElement,library.page)
library.exit()
assert.ok(!root.inert&&!library.page.isConnected)
`)

async function testPreviewURLs(){
 'use strict'
 const {syncPreviewURLs,previewURL}=eval(js.slice(js.indexOf('const previewURLs='),js.indexOf('function previewButton('))+
  '\n;({syncPreviewURLs,previewURL})')
 const src='data:image/png;base64,iVBORw0KGgo='
 const nodes=[{id:1,src},{id:2,src},{id:3,src:'other.png'},{id:4,src:'data:image/gif;base64,R0lGODlh'}]
 const original=structuredClone(nodes)
 syncPreviewURLs(nodes)
 assert.deepEqual(nodes,original)
 assert.equal(previewURL(nodes[2].src),'other.png')
 assert.equal(previewURL(nodes[3].src),nodes[3].src)
 const url=previewURL(src)
 if(!Uint8Array.fromBase64)return assert.equal(url,src)
 assert.match(url,/^blob:/)
 const blob=await (await fetch(url)).blob()
 assert.equal(blob.type,'image/png')
 assert.equal(Buffer.from(await blob.arrayBuffer()).toString('base64'),src.split(',')[1])
 syncPreviewURLs(nodes.slice(1))
 assert.equal(previewURL(src),url)
 syncPreviewURLs([])
 assert.equal(previewURL(src),src)
 await assert.rejects(fetch(url),TypeError)
}
{
 const main={getBoundingClientRect:()=>({left:400,top:50})},x=-50,y=20,z=.5
 const added=[],add=(kind,at)=>added.push([kind,at]),kinds={ref:[]}
 const bind=eval(js.slice(js.indexOf('function pos(e)'),js.indexOf('\n',js.indexOf('function pos(e)')))+
  js.slice(js.indexOf('let draggedNode'),js.indexOf('// WebKit can expose'))+'\n;bindNodeDrag')
 const entry={},e={dataTransfer:{setData(){}},clientX:600,clientY:170,target:{closest:()=>null},preventDefault(){},stopPropagation(){}}
 bind(entry,'ref')
 main.ondrop(e)
 entry.ondragstart(e);entry.ondragend();main.ondrop(e)
 entry.ondragstart(e);main.ondrop({...e,target:{closest:()=>true}})
 assert.deepEqual(added,[])
 entry.ondragstart(e);main.ondragover(e);main.ondrop(e)
 assert.equal(e.dataTransfer.dropEffect,'copy')
 assert.deepEqual(added,[['ref',[500,200]]])
}
async function testPaste(){
 const location={href:'http://localhost/',origin:'http://localhost'}
 const fetch=async(url,options)=>{
  if(url!=='/reference-image')return globalThis.fetch(url,options)
  assert.equal(options.method,'POST')
  const content=options.body.data??await options.body.text()
  if(content==='invalid')return Response.json({error:'转换失败'},{status:400})
  return new Response('webp:'+content,{headers:{'Content-Type':'image/webp'}})
 }
 const nodeClipboard=null,document={},main={},active={undo:[],redo:[],feedback:new Map()},runningTab=null
 const ref={id:1,k:'ref',role:'角色',model:'test',src:'old',edit:{note:'old edit'}}
 let g={name:'paste',ns:[ref,{id:2,k:'gen'}],links:[[1,2,2]]},selected=new Set([1])
 const snap=()=>structuredClone(g),N=id=>g.ns.find(n=>n.id===id),draw=()=>{},$=()=>false
 const read=async f=>f.data??await f.text(),add=(k,at,props)=>g.ns.push({k,...props,at}),toast=message=>warnings.push(message)
 const get=el=>el.id==null?undefined:N(el.id),pos=e=>e.at
 main.contains=()=>true
 const imports=[],saveImport=async(file,src)=>imports.push(src)
 const warnings=[],syncs=[],syncLists=(n,opts)=>syncs.push([n.images.length,opts.previousCount])
 eval(studio.slice(studio.indexOf('async function fileImage('),studio.indexOf('function reuseGraph('))+
  studio.slice(studio.indexOf('async function saveCanvasImports('),studio.indexOf('function studioNumber('))+
  js.slice(js.indexOf('function log()'),js.indexOf('function buttons()'))+
  'function buttons(){}'+js.slice(js.indexOf('function back('),js.indexOf("$('#undo').onclick"))+
  js.slice(js.indexOf('async function upload('),js.indexOf('function download('))+
  'document.undo=()=>back(active.undo,active.redo)')
 const event={target:{closest:()=>null},clipboardData:{files:[{type:'image/png',size:70000000,data:'new'}]},preventDefault(){}}
 const before=snap()
 await document.onpaste(event)
 assert.deepEqual(g.ns,[{id:1,k:'ref',role:'角色',model:'test',src:'webp:new'},before.ns[1]])
 assert.deepEqual(g.links,before.links)
 document.undo()
 assert.deepEqual(g,before)
 await document.onpaste({...event,clipboardData:{files:[{type:'image/png',data:'invalid'}]}})
 assert.equal(warnings.pop(),'转换失败')
 assert.deepEqual(imports,['webp:new'])
 assert.deepEqual(g,before)
 delete g.ns[0].src
 await document.onpaste(event)
 assert.equal(g.ns[0].src,'webp:new')
 assert.equal(g.ns.length,2)
 for(const ids of [[],[2],[1,2]]){
  selected=new Set(ids)
  const count=g.ns.length
  await document.onpaste(event)
  assert.equal(g.ns.length,count+1)
  assert.deepEqual(g.ns.at(-1),{k:'ref',src:'webp:new',at:undefined})
 }
 const count=g.ns.length
 event.clipboardData.files[0].size=1024
 await document.onpaste({...event,target:{closest:()=>true}})
 await document.onpaste({...event,clipboardData:{files:[]}})
 assert.equal(g.ns.length,count)
 g.ns.push({id:3,k:'extract',text:'保留风格'},{id:4,k:'album',images:['first']})
 selected=new Set([3])
 await document.onpaste(event)
 assert.equal(N(3).src,'new')
 assert.equal(N(3).text,'保留风格')
 g.links.push([1,3,0])
 await document.onpaste({...event,clipboardData:{files:[{type:'image/png',data:'blocked'}]}})
 assert.match(warnings.pop(),/断开/)
 assert.equal(N(3).src,'new')
 selected=new Set([4])
 const paste=files=>document.onpaste({...event,clipboardData:{files}})
 await paste(['a','b'].map(data=>({type:'image/jpeg',data})))
 assert.deepEqual(N(4).images,['first','a','b'])
 assert.deepEqual(syncs,[[3,1]])
 await paste(Array(6).fill(event.clipboardData.files[0]))
 assert.match(warnings.pop(),/8 张/)
 await paste([{type:'image/gif',data:'gif'}])
 assert.match(warnings.pop(),/PNG/)
 assert.equal(N(4).images.length,3)
 assert.equal(g.ns.length,count+2)
 document.undo()
 assert.deepEqual(N(4).images,['first'])
 const card={id:4,classList:{add(){},remove(){}},closest(){return this},contains:()=>false}
 Object.assign(main,{dataset:{},style:{setProperty(){}},toggleAttribute(name,state){this.blocked=state},getBoundingClientRect:()=>({left:0,top:0})})
 const hover={target:card,dataTransfer:{types:['Files'],items:[{kind:'file',type:'image/png'}]},preventDefault(){}}
 document.ondragover(hover)
 assert.equal(main.dataset.imageDrop,'松开追加图片')
 card.id=3
 document.ondragover(hover)
 assert.equal(main.blocked,true)
 assert.match(main.dataset.imageDrop,/断开/)
 document.ondragleave(hover)
 assert.equal(main.dataset.imageDrop,undefined)
 const drag=async (id,src='data:image/png,preview')=>{
  const img={id:1,src}
  document.ondragstart({target:{closest:()=>img}})
  await document.ondrop({target:{id},at:[18,24],dataTransfer:{files:[]},preventDefault(){}})
  document.ondragend()
 }
 g.links.pop()
 assert.deepEqual(imports.slice(-3),['new','a','b'])
 const beforeDrag=g.ns.length,imported=imports.length
 await drag(1)
 await drag(3)
 await drag(4)
 assert.equal(g.ns.length,beforeDrag)
 assert.equal(N(1).src,'webp:new')
 assert.equal(N(3).src,'preview')
 assert.deepEqual(N(4).images,['first','preview'])
 await drag()
 assert.deepEqual(g.ns.at(-1),{k:'ref',src:'webp:preview',at:[18,24]})
 N(1).src='data:image/png,original'
 await drag(3,'blob:preview-only')
 assert.equal(N(3).src,'original')
 assert.equal(imports.length,imported)
 assert.deepEqual(warnings,[])
}
async function testDescribe(){
 'use strict'
 const crypto=require('node:crypto').webcrypto
 const sessionStorage={setItem(){},removeItem(){}},persistTabs=()=>{}
 const ref={id:1,k:'ref',src:'data:image/png;base64,AAAA'}
 const prompt={id:2,k:'describe',useGlobalModel:false,model:'test',effort:'low',text:''}
 const active={id:'tab',feedback:new Map(),graph:{ns:[ref,prompt],links:[[1,2,0]]}},tabs=[active],g=active.graph
 const N=id=>active.graph.ns.find(n=>n.id===id),draw=()=>{},log=()=>{},isGif=()=>false
 const button={childNodes:[],closest:()=>({querySelector:()=>({})}),replaceChildren(){}}
 let request
 const requests=[]
 const api=async (path,body)=>{
  assert.equal(path,'describe')
  request=body
  if(body.fields)return new Promise(resolve=>requests.push({body,resolve}))
  return {state:'done',text:'日落'}
 }
 const {describe,descriptionState}=eval(studio+'\nstyleModels=[{id:"test"}];({describe:(n=prompt)=>nodeAction(n,"describe",button),descriptionState})')
 await describe()
 assert.match(request.id,/^[a-f0-9]{32}$/)
 assert.deepEqual(request,{id:request.id,src:ref.src,model:'test',effort:'low',describeRole:'整体'})
 assert.equal(prompt.text,'日落')
 const second={id:3,k:'ref',src:'data:image/png;base64,BBBB'}
 g.ns.push(second)
 g.links.push([3,2,0])
 await describe()
 assert.deepEqual(request.extraSources,[second.src])
 g.links.pop()
 g.ns.pop()
 prompt.useGlobalModel=true
 const config={model:'global',effort:'medium'}
 await describe()
 assert.equal(request.model,'global')
 config.effort='high'
 await describe()
 assert.equal(request.effort,'high')
 prompt.useGlobalModel=false
 await describe()
 assert.equal(request.effort,'low')
 const pending=describe()
 assert.equal(descriptionState(prompt).phase,'busy')
 await describe(ref)
 ref.src='data:image/png;base64,BBBB'
 await assert.rejects(pending,/输入已更改/)
 assert.equal(descriptionState(prompt),undefined)
 const nodeWidth=()=>300
 const add=(k,at,copy,from)=>{
  const n={...copy,k,id:Math.max(...g.ns.map(item=>item.id))+1,text:''}
  g.ns.push(n)
  g.links.push([from.id,n.id,from.port])
  return n
 }
 ref.role='UI 布局'
 await describe(ref)
 const ui=g.ns.at(-1)
 assert.notEqual(ui,prompt)
 assert.equal(ui.describeRole,'UI 布局')
 assert.equal(request.describeRole,'UI 布局')
 ui.text='UI 旧内容'
 ref.role='整体'
 await describe(ref)
 assert.equal(g.ns.length,3)
 assert.equal(request.describeRole,'整体')
 assert.equal(ui.text,'UI 旧内容')
 await describe(ui)
 assert.equal(request.describeRole,'UI 布局')
 ref.role='UI 布局'
 await describe(ref)
 assert.equal(g.ns.length,3)
 ref.role='整体'
 const fields=['主体','细节','构图','光线','风格']
 ref.describeFields=fields
 const nodes=fields.map((describeField,i)=>({...prompt,describeField,id:10+i,text:''}))
 g.ns.push(...nodes)
 g.links.push(...nodes.slice().reverse().map(n=>[ref.id,n.id,0]))
 const batch=describe(ref)
 const next=async()=>{
  for(let i=0;i<100&&!requests.length;i++)await new Promise(r=>setTimeout(r,1))
  assert.equal(requests.length,1)
  return requests.shift()
 }
 const first=await next()
 assert.deepEqual(first.body.fields,fields)
 assert.equal(first.body.model,'global')
 first.resolve({state:'done',parts:Object.fromEntries(fields.slice().reverse().map(k=>[k,k+'内容'])),preparationId:'shared'})
 await batch
 assert.deepEqual(nodes.map(n=>n.text),fields.map(k=>k+'内容'))
 assert.ok(nodes.every(n=>n.preparationIds[0]==='shared'))
 const unsafe=describe(ref),unsafeJob=await next()
 unsafeJob.resolve({state:'done',parts:{主体:'新人物',细节:'不出现裸露',构图:'竖幅',光线:'自然',风格:'平面'}})
 await assert.rejects(unsafe,/已拦截/)
 assert.deepEqual(nodes.map(n=>n.text),fields.map(k=>k+'内容'))
 assert.ok(nodes.every(n=>n.preparationIds[0]==='shared'))
 assert.equal(prompt.text,'日落')
 const one=describe(nodes[0]),oneJob=await next()
 const two=describe(nodes[1]),twoJob=await next()
 twoJob.resolve({state:'done',parts:{细节:'新细节'}})
 await two
 oneJob.resolve({state:'done',parts:{主体:'新主体'}})
 await one
 assert.deepEqual(nodes.map(n=>n.text),['新主体','新细节','构图内容','光线内容','风格内容'])
 const changed=describe(ref),pendingJob=await next()
 nodes[1].text='手动修改'
 pendingJob.resolve({state:'done',parts:Object.fromEntries(fields.map(k=>[k,k]))})
 await assert.rejects(changed,/输入已更改/)
 assert.equal(nodes[1].text,'手动修改')
 assert.equal(nodes[2].text,'构图')
 ref.role='UI 布局'
 const uiBatch=describe(ref),uiJob=await next()
 assert.equal(uiJob.body.describeRole,'UI 布局')
 ref.role='整体'
 const ordinary=describe(ref),ordinaryJob=await next()
 assert.equal(ordinaryJob.body.describeRole,'整体')
 ordinaryJob.resolve({state:'done',parts:Object.fromEntries(fields.map(k=>[k,'整体'+k]))})
 await ordinary
 uiJob.resolve({state:'done',parts:Object.fromEntries(fields.map(k=>[k,'界面'+k]))})
 await uiBatch
 assert.deepEqual(nodes.map(n=>n.text),fields.map(k=>'整体'+k))
 assert.deepEqual(g.ns.slice(-5).map(n=>n.text),fields.map(k=>'界面'+k))
 g.ns.push({...nodes[0],id:20})
 g.links.push([ref.id,20,0])
 await assert.rejects(describe(ref),/多个「主体」/)
 ref.describeFields=['文字排版','文案']
 const count=g.ns.length,paired=describe(ref),pairJob=await next()
 assert.deepEqual(pairJob.body.fields,ref.describeFields)
 assert.equal(g.ns.length,count+1)
 const combined=g.ns.at(-1)
 assert.equal(combined.describeField,'文字排版与文案')
 pairJob.resolve({state:'done',parts:{文字排版:'竖排',文案:'「春の旅！」'}})
 await paired
 assert.equal(combined.text,'竖排\n「春の旅！」')
 const again=describe(combined),againJob=await next()
 assert.deepEqual(againJob.body.fields,['文字排版','文案'])
 againJob.resolve({state:'done',parts:{文案:'缺少排版'}})
 await assert.rejects(again,/反推结果与所选范围不匹配/)
 assert.equal(combined.text,'竖排\n「春の旅！」')
 ref.describeFields=['文字排版']
 const only=describe(ref),onlyJob=await next()
 assert.deepEqual(onlyJob.body.fields,['文字排版'])
 onlyJob.resolve({state:'done',parts:{文字排版:'黑体'}})
 await only
 assert.equal(g.ns.at(-1).text,'黑体')
 assert.equal(combined.text,'竖排\n「春の旅！」')
 delete ref.src
 await assert.rejects(describe(),/连接已加载的原图/)
}
async function testCollections(){
 'use strict'
 const crypto=require('node:crypto').webcrypto
 const {collectionItem,collectionKeys,updateCollection}=eval(studio+'\n;({collectionItem,collectionKeys,updateCollection})')
 const n={k:'text',text:'天空'},get=()=>n
 const button={disabled:false,isConnected:true,lastChild:{textContent:'收藏'},setAttribute(k,v){this[k]=v}}
 const key=await collectionItem(n).key
 collectionKeys.add(key)
 await updateCollection(button)
 assert.equal(button.lastChild.textContent,'已收藏')
 assert.equal(button['aria-pressed'],'true')
 assert.ok(button.disabled)
 n.text='海洋'
 await updateCollection(button)
 assert.equal(button.lastChild.textContent,'收藏')
 assert.ok(!button.disabled)
 n.text='天空'
 await updateCollection(button)
 assert.ok(button.disabled)
 collectionKeys.delete(key)
 await updateCollection(button)
 assert.ok(!button.disabled)
 const id=n=>collectionItem(n).key
 assert.notEqual(await id({k:'style',text:n.text}),key)
 assert.equal(await id({k:'style',text:n.text}),await id({k:'extract',text:n.text}))
 const ref={k:'ref',src:'sky.png'}
 assert.equal(await id(ref),await id({k:'view',src:ref.src}))
 assert.notEqual(await id(ref),await id({...ref,role:'角色'}))
 assert.notEqual(await id(ref),await id({...ref,src:'sea.png'}))
}
async function testAssetSelection(){
 const saved=[{key:'asset:1',type:'收藏',name:'sky',src:'copy.png'},{key:'asset:2',type:'提示词',name:'sea'}]
 const jobs=[{id:'original',image:'sky.png',state:'done'},{id:'pending',state:'running'}]
 const search={value:''},count={},batch={querySelector:()=>count},zip={},all={}
 const grid={
  set innerHTML(html){
   this.children=Array.from(html.matchAll(/data-index="(\d+)"[^]*?type="checkbox"([^>]*)>/g),m=>({
    checked:m[2].includes('checked'),closest:()=>({dataset:{index:m[1]}})
   }))
  },
  querySelectorAll(){return this.children}
 }
 const elements={'.assetTabs':{children:[]},'.assetGrid':grid,'.assetBatch':batch,'[type=search]':search,'[data-do=zip]':zip,'[data-do=pickAll]':all}
 const menu={},page={append(){},addEventListener(){},querySelector:s=>elements[s]||{}}
 let handlers,warning,confirm=false,fail=false
 const icon=()=>'',esc=s=>s,isGif=()=>false,action=()=>'',refresh=async()=>{}
 const studioPage=()=>({page,signal:new AbortController().signal}),dispatchStudio=(_,h)=>{handlers=h}
 const ask=async message=>{warning=message;return confirm}
 const assetStore=async(key,value)=>{
  if(!key)return [...saved]
  assert.equal(value,null)
  const i=saved.findIndex(a=>a.key===key)
  assert.ok(i>=0);saved.splice(i,1)
 }
 const deleteHistory=async id=>{
  assert.equal(id,'original')
  if(fail)throw Error('只读')
  jobs.shift()
 }
 const openLibrary=eval(studio.slice(studio.indexOf('const assetKinds='),studio.indexOf('async function imageData('))+'\nassetLibrary')
 await openLibrary()
 assert.ok(batch.hidden)
 grid.children[0].checked=true;grid.onchange({target:grid.children[0]})
 assert.equal(count.textContent,'已选 1 项')
 assert.ok(!batch.hidden&&!all.disabled&&zip.hidden)
 handlers.pickAll()
 assert.equal(count.textContent,'已选 3 项')
 assert.ok(all.disabled&&grid.children.every(c=>c.checked))
 search.value='sky';search.oninput()
 assert.equal(count.textContent,'已选 2 项')
 await handlers.deletePicked()
 assert.match(warning,/2 项.*1 条生成历史及对应原图/)
 assert.equal(saved.length,2);assert.equal(jobs.length,2)
 handlers.unpick()
 assert.ok(batch.hidden&&grid.children.every(c=>!c.checked))
 handlers.pickAll();confirm=true;fail=true
 await assert.rejects(handlers.deletePicked(),/已删除 1 项.*只读/)
 assert.equal(count.textContent,'已选 1 项')
 assert.ok(!zip.hidden&&grid.children[0].checked)
 fail=false;await handlers.deletePicked()
 assert.ok(batch.hidden)
 assert.deepEqual(jobs.map(j=>j.id),['pending'])
 assert.deepEqual(saved.map(a=>a.name),['sea'])
 search.value='';search.oninput();handlers.pickAll()
 handlers.tab({dataset:{kind:'生成历史'}})
 assert.ok(batch.hidden)
 handlers.tab({dataset:{kind:'提示词'}});handlers.pickAll();await handlers.deletePicked()
 assert.match(warning,/不会删除历史原图/)
 assert.equal(saved.length,0)
 saved.push({type:'导入',key:'asset:import:a',name:'photo',src:'photo.png'},{type:'素材',key:'asset:b',name:'other'})
 await openLibrary()
 handlers.tab({dataset:{kind:'导入'}})
 assert.equal(grid.children.length,1)
 handlers.pickAll();await handlers.deletePicked()
 assert.deepEqual(saved.map(a=>a.name),['other'])
}
async function testStyleProgress(){
 'use strict'
 const crypto=require('node:crypto').webcrypto
 const n={id:1,k:'extract',src:'data:image/png;base64,AAAA',text:'旧风格',scope:['文字排版']}
 const active={graph:{ns:[n],links:[]},feedback:new Map()},tabs=[active]
 const draw=()=>{},log=()=>{},isGif=()=>false
 let calls=0
 const api=async(path,body)=>{
  assert.equal(path,'assist')
  assert.deepEqual(body.scope,['文字排版'])
  if(++calls>1)throw Error('模拟失败')
  return {text:'标题竖排'}
 }
 const {extract,extracting}=eval(studio+'\n;({extract:()=>nodeAction(n,"extract"),extracting})')
 const pending=extract()
 assert.equal(extracting.get(n).phase,'busy')
 const duplicate=extract()
 await Promise.all([pending,duplicate])
 assert.equal(calls,1)
 assert.equal(extracting.has(n),false)
 assert.equal(active.feedback.get(1).phase,'done')
 assert.equal(n.text,'标题竖排')
 await assert.rejects(extract(),/模拟失败/)
 assert.equal(extracting.has(n),false)
 assert.deepEqual(active.feedback.get(1),{phase:'error',label:'提取失败',detail:'模拟失败'})
 assert.equal(n.text,'标题竖排')
}
async function testStyleInputs(){
 'use strict'
 const crypto=require('node:crypto').webcrypto
 const active={feedback:new Map()}
 const {node,compile,restore,styleHash,checkStyleInputs,manualStyle,styleWarning}=eval(studio+'\n'+library+'\n'+
  js.slice(js.indexOf('let {kinds,'),js.indexOf('let g=blankFlow'))+
  js.slice(js.indexOf('function valid('),js.indexOf('function connect('))+
  js.slice(js.indexOf('function restore(graph)'),js.indexOf('const tabBar='))+
  js.slice(js.indexOf('function compile('),js.indexOf('async function run('))+
  '\n;({node,compile,restore,styleHash,checkStyleInputs,manualStyle,styleWarning})')
 const ref={...node('ref',0,0,1),src:'data:image/png;base64,AAAA'}
 const style={...node('extract',0,0,2),src:'data:image/png;base64,CCCC',text:'手写风格'}
 const gen=node('gen',0,0,3)
 const subject={...node('text',0,0,4),text:'角色'}
 const graph={ns:[ref,style,gen,subject],links:[[1,2,0],[2,3,1],[4,3,0]]}
 const check=()=>checkStyleInputs(graph,compile(graph))
 restore(graph)
 assert.equal(compile(graph)[0].styleInputs,undefined)
 style.preparationIds=['old']
 restore(graph)
 await assert.rejects(check,/旧风格未记录图片来源/)
 style.styleSourceKey=await styleHash(style,[ref.src])
 const plan=compile(graph)
 await checkStyleInputs(structuredClone(graph),plan)
 assert.deepEqual(plan[0].sources,[])
 ref.src='data:image/png;base64,BBBB'
 await assert.rejects(check,/旧风格已失效/)
 assert.equal(style.text,'手写风格')
 assert.match(await styleWarning(graph,style),/风格图已变化/)
 ref.src='data:image/png;base64,AAAA'
 await check()
 graph.links.shift()
 await assert.rejects(check,/失效/)
 style.src=ref.src
 await check()
 const album={...node('album',0,0,5),images:['data:image/png;base64,AAAA','data:image/png;base64,BBBB']}
 graph.ns.push(album)
 graph.links.push([5,2,0])
 await assert.rejects(check,/失效/)
 style.styleSourceKey=await styleHash(style,album.images.slice())
 await check()
 album.images.reverse()
 await assert.rejects(check,/失效/)
 graph.ns.push({...node('branch',0,0,6),condition:'A'})
 graph.links=[[5,2,0],[4,6,0],[2,6,1],[6,3,0]]
 style.text='Ｎ．Ｓ．Ｆ．Ｗ'
 await check()
 graph.ns.at(-1).condition='B'
 assert.throws(()=>compile(graph),{nodeId:2,message:/节点 #2/})
 style.text='手写风格'
 await assert.rejects(check,/失效/)
 manualStyle(style)
 assert.equal(style.text,'手写风格')
 assert.equal(style.preparationIds,undefined)
 await check()
 await assert.rejects(()=>checkStyleInputs(graph,plan),/重新运行/)
}
async function testGenerationCache(){
 'use strict'
 const crypto=require('node:crypto').webcrypto
 const files=new Map([['one.png','A'],['two.png','B'],['final.png','C']])
 const fetch=async src=>new Response(files.get(src),{status:files.has(src)?200:404})
 const Image=class{async decode(){
  const sizes={'one.png':[658,1553],'two.png':[852,1846]}
  const [width,height]=sizes[this.src]
  this.naturalWidth=width
  this.naturalHeight=height
 }}
 const {cachedPlan,generationKey,sha256,prepareTaskSources,resolveTaskRatio,imageTargetRatio}=eval(studio+'\n'+js.slice(js.indexOf('function previewIds('),js.indexOf('function promptCount('))+
  js.slice(js.indexOf('function resolveSource('),js.indexOf('async function run('))+'\n;({cachedPlan,generationKey,sha256,prepareTaskSources,resolveTaskRatio,imageTargetRatio})')
 const dynamic={ratioFrom:8,ratioSource:{id:7,index:1},sources:[]}
 const pending={ns:[{id:8,src:'one.png'}]}
 await prepareTaskSources(pending,[dynamic])
 assert.equal(dynamic.targetRatio,undefined)
 assert.equal(await resolveTaskRatio(pending,dynamic,{7:['one.png','two.png']},new Map()),true)
 assert.deepEqual(dynamic,{targetRatio:[6,13],sources:[]})
 const linked=[{ratioFrom:1,sources:[]},{ratioFrom:1,prompt:'动图',gif:{},sources:[]}]
 await prepareTaskSources({ns:[{id:1,src:'one.png'}]},linked)
 assert.deepEqual(linked[0],{targetRatio:[9,21],sources:[]})
 assert.deepEqual(await imageTargetRatio('one.png'),linked[0].targetRatio)
 assert.deepEqual(await imageTargetRatio('two.png'),[6,13])
 assert.match(linked[1].prompt,/每帧画面宽高比 9:21/)
 assert.equal(linked[1].targetRatio,undefined)
 const cropRatio={ratioFrom:1,sources:[]}
 await prepareTaskSources({ns:[{id:1,src:'one.png',edit:{crop:{x:30,y:0},box:{w:300,h:400}}}]},[cropRatio])
 assert.deepEqual(cropRatio,{targetRatio:[3,4],sources:[]})
 const settings={model:'m',effort:'high',imageModel:'i'}
 const uiTask={prompt:'UI',uiSource:'A'}
 assert.notEqual(await generationKey({...uiTask,targetRatio:[9,16]},settings,[]),
                 await generationKey({...uiTask,targetRatio:[9,21]},settings,[]))
 assert.notEqual(await generationKey(uiTask,settings,[]),
                 await generationKey({...uiTask,referenceRatio:true},settings,[]))
 assert.notEqual(await generationKey({prompt:'A'},settings,[]),await generationKey({prompt:'A',contentReview:true},settings,[]))
 assert.notEqual(await generationKey({prompt:'rules',uiSource:'A'},settings,[]),
                 await generationKey({prompt:'rules',uiSource:'B'},settings,[]))
 const gen={id:1,k:'gen'},second={id:4,k:'gen'}
 const view=(id,src)=>({id,k:'view',src})
 const a=view(2,'one.png'),b=view(3,'two.png'),c=view(5,'final.png')
 const graph={ns:[gen,a,b,second,c],links:[[1,2,0],[1,3,0],[4,5,0]]}
 const tasks=[{id:1,prompt:'a',sources:[]},{id:1,prompt:'b',sources:[]},{id:4,prompt:'c',sources:[{id:1,index:1}]}]
 for(const [i,v] of [a,b,c].entries()){
  v.generationCache={image:v.src,key:await generationKey(tasks[i],settings,i===2?[await sha256('B')]:[])}
 }
 async function hits(expected,target){
  const plan=structuredClone(tasks)
  await cachedPlan(graph,plan,settings,target)
  assert.deepEqual(plan.map(t=>!!t.cached),expected)
 }
 await hits([true,true,true])
 await hits([true,true,false],4)
 tasks[0].prompt='changed'
 await hits([false,true,true])
 tasks[1].alpha=true
 await hits([false,false,false])
 delete tasks[1].alpha
 tasks[0].prompt='a'
 settings.model='new'
 await hits([false,false,false])
 settings.model='m'
 gen.execution='始终生成'
 await hits([false,false,false])
 gen.execution='自动缓存'
 b.pinned=true
 await hits([true,false,false])
 b.pinned=false
 files.set('two.png','edited')
 await hits([true,true,false])
 files.delete('two.png')
 await hits([true,false,false])
}
async function testAgentActions(){
 const window={},document={body:{},querySelector:()=>null}
 const crypto=require('node:crypto').webcrypto
 const selected=new Set(),appVersion='test',db={},drag=null,runningTab=null,assisting=0
 const active={id:'A',graph:{name:'A',ns:[],links:[]},feedback:new Map(),undo:[],redo:[]}
 const other={...active,id:'B',graph:structuredClone(active.graph),feedback:new Map(),undo:[],redo:[]}
 const tabs=[active,other],clone=structuredClone
 const persistTabs=()=>({addEventListener:(name,fn)=>{if(name==='complete')fn()}})
 const {call,addType}=eval(studio+'\n'+library+'\n'+
  js.slice(js.indexOf('let {kinds,'),js.indexOf('let g=blankFlow'))+
  js.slice(js.indexOf('function valid('),js.indexOf('function connect('))+
  js.slice(js.indexOf('function syncPreviewImages('),js.indexOf('function draw(persist=true)'))+
  js.slice(js.indexOf('function remember('),js.indexOf('function buttons()'))+
  js.slice(js.indexOf('function setNodeField('),js.indexOf('main.oninput='))+
  fs.readFileSync(frontend+'/actions.js','utf8')+`
  ;({call:(action,params)=>dispatchAction({action,params}),addType(){
   const extra={...nodeDefs.note,title:'新节点',fields:()=>({caption:'string'})}
   swapNodes({...activeNodes,version:'2.0.0',nodes:{...nodeDefs,extra},groups:[...nodeGroups,['新分组','plus',['extra']]]},activeNodes)
  }})`)
 const schema=await call('schema')
 assert.equal(schema.nodes.length,16)
 for(const n of schema.nodes)assert.equal(n.outputs.some(o=>o.type==='r'),['ref','process','view'].includes(n.k))
 assert.deepEqual((await call('tabs')).map(t=>t.active),[true,false])
 const args={tabId:'B',baseRev:(await call('inspect',{tabId:'B'})).rev,ops:schema.example}
 assert.equal((await call('apply',{...args,dryRun:true})).links,2)
 assert.equal(other.undo.length,0)
 await assert.rejects(call('apply',{...args,ops:[...args.ops,{op:'node.update',id:'image',data:{quality:'invalid'}}]}),/字段/)
 await assert.rejects(call('apply',{...args,ops:[...args.ops,{op:'link.connect',from:'prompt',to:'image',port:2}]}),/同类型/)
 assert.equal(other.graph.ns.length,0)
 const {ids}=await call('apply',args)
 assert.equal(other.undo.length,1)
 assert.equal(active.graph.ns.length,0)
 await assert.rejects(call('apply',args),/版本/)
 const rev=(await call('inspect',{tabId:'B'})).rev
 const edit={op:'node.update',id:ids.prompt,data:{text:'修改后的提示词'}}
 await assert.rejects(call('apply',{...args,baseRev:rev,ops:[{...edit,data:{k:'gen'}}]}),/不可写/)
 await call('apply',{...args,baseRev:rev,ops:[edit]})
 assert.equal(other.graph.ns[0].text,edit.data.text)
 addType()
 assert.equal((await call('schema')).nodes.at(-1).fields.caption,'string')
 await call('apply',{...args,baseRev:(await call('inspect',{tabId:'B'})).rev,ops:[{op:'node.add',k:'extra',data:{caption:'热更新'}}]})
 assert.equal(other.graph.ns.at(-1).caption,'热更新')
 await assert.rejects(call('constructor'),/未知操作/)
}
Promise.all([testAgentActions(),testPreviewURLs(),testStyleProgress(),testStyleInputs(),testGenerationCache(),testPaste(),testDescribe(),testCollections(),testAssetSelection()]).then(()=>console.log('Graph tests passed'))

const psdSource=fs.readFileSync(frontend+'/psd.js','utf8')
eval(psdSource.slice(0,psdSource.indexOf('export async function psdAction'))+`
${js.slice(js.indexOf('const psdVersion='),js.indexOf('function psdCard('))}
const item={kind:'text',name:'标题',text:'可编辑',family:'sans',weight:'Bold',color:'#000000',left:100,right:900,top:50,bottom:100}
const image={width:800,height:600}
const text=normalize(item,1,image)
assert.deepEqual([text.left,text.top,text.width,text.height],[80,30,640,30])
assert.equal(psdNeedsImage(text.kind),false)
assert.throws(()=>normalize({...item,text:' '},1,image),/缺少原文/)
assert.throws(()=>normalize({...item,right:0},1,image),/边界无效/)
const plate={kind:'background',name:'背景',detail:'摄影棚'}
const art=normalize({...item,kind:'artText',detail:'烫金'},2,image)
const subject=normalize({...item,kind:'asset',name:'商品',text:undefined,detail:'完整商品'},3,image)
const poster={...image,layers:uniqueTextLayers([plate,text,{...text,name:'副本'},art,subject])}
assert.equal(poster.layers.length,4)
assert.deepEqual(uniqueTextLayers([text,{...text,text:'\u200b '},{...text,text:'\u200d'}]),[text])
const tasks=poster.layers.flatMap((l,i)=>psdNeedsImage(l.kind)?[taskFor(l,i,poster,'source',2)]:[])
assert.deepEqual(tasks.map(t=>[t.layerIndex,t.alpha]),[[0,false],[2,true],[3,true]])
assert.match(tasks[0].prompt,/移除.*商品/)
const stacked={...poster,layers:[...poster.layers,{...subject,name:'遮挡物'},{...subject,name:'远处',left:790}]}
const isolated=taskFor(subject,3,stacked,'source',2).prompt
assert.match(isolated,/不要画入当前素材：遮挡物/)
assert.doesNotMatch(isolated,/远处/)
assert.match(tasks[1].prompt,/烫金.*原文：可编辑/s)
assert.match(tasks[2].prompt,/x=80、y=30、宽 640、高 30/)
const icon={...item,kind:'icon',endColor:'#ffffff',angle:45}
assert.throws(()=>normalize(icon,4,image),/轮廓/)
const vector=normalize({...icon,contours:[[{x:0,y:0},{x:500,y:1000},{x:1000,y:0}]]},4,image)
assert.deepEqual(vector.paths[0].knots[1].points,[400,60,400,60,400,60])
`)
