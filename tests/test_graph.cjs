const fs=require('fs'),assert=require('node:assert/strict')
const root=require('node:path').resolve(__dirname,'..')
const frontend=root+'/frontend'
const js=fs.readFileSync(frontend+'/app.js','utf8')
const htmlEscape=eval(js.match(/^const esc=(.+)$/m)[1])
const bundle=JSON.parse(require('node:child_process').execFileSync('go',
 ['run','./cmd/nodebundle','..','pixflow-3'],{cwd:root+'/native',encoding:'utf8',env:{...process.env,GOTOOLCHAIN:'go1.27.5',GOSUMDB:'sum.golang.org'}}))
assert.ok(bundle.source.startsWith('export default '))
const nodeLibrary='const nodeUpdatesEnabled=true,nodePublicKey='+JSON.stringify(fs.readFileSync(root+'/native/update.pub','utf8').trim())+
 ',bundledNodes='+bundle.source.slice('export default '.length)+';\n'+
 fs.readFileSync(frontend+'/node-library.js','utf8')
{
 const {nodeRegistry,bundledNodes:pack,newerNodes,nodeCacheKey}=eval('"use strict";'+nodeLibrary+'\n;({nodeRegistry,bundledNodes,newerNodes,nodeCacheKey})')
 const {kinds}=nodeRegistry(pack)
 assert.equal(Object.keys(kinds).length,17)
 assert.equal(pack.channel,'pixflow-3')
 assert.equal(nodeCacheKey,'pixFlowNodeLibrary:pixflow-3')
 assert.deepEqual(kinds.resolution.slice(4),['i',['i']])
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
require('node:test').test('pre-comparison drafts only regain a proven original, never a changed input',async()=>{
 const full='data:image/png;base64,aW5wdXQ=',other='data:image/png;base64,b3RoZXI='
 const gen={id:1,k:'restoreImage'},view={id:2,k:'view',src:'output.png'}
 const g={ns:[gen,view],links:[[1,2,0]]},settings={model:'test',effort:'',imageModel:''}
 let input=full,draws=0,fetches=0
 const compile=()=>[{id:1,rebuild:'depthImage',prompt:'keep',sources:[input]}]
 const runSettings=()=>settings,previewIds=()=>[view.id],draw=()=>draws++
 const fetch=async()=>{fetches++;throw Error('no remote source may be read')}
 const {recoverRebuildPair,generationKey,sourceHash}=eval('"use strict";'+studio+'\n'+js.slice(js.indexOf('async function sourceHash'),js.indexOf('async function cachedPlan'))+
  '\n;({recoverRebuildPair,generationKey,sourceHash})')
 const key=await generationKey(compile()[0],settings,[await sourceHash(full)])
 const old=()=>view.generationCache={key,image:view.src}
 old();await recoverRebuildPair(g,view);assert.equal(view.generationCache.before,full);assert.equal(draws,1)
 input=other;old();await recoverRebuildPair(g,view);assert.equal(view.generationCache.before,undefined)
 input=full;settings.model='different';old();await recoverRebuildPair(g,view);assert.equal(view.generationCache.before,undefined)
 settings.model='test';input='https://example.invalid/private.png';old();await recoverRebuildPair(g,view);assert.equal(fetches,0)
 input=full;gen.k='resolution';old();await recoverRebuildPair(g,view);assert.equal(view.generationCache.before,undefined)
 gen.k='restoreImage';old();const pending=recoverRebuildPair(g,view);view.src='newer-output.png';await pending
 assert.equal(view.generationCache.before,undefined);assert.equal(draws,1)
})
const analysisRules=JSON.parse(fs.readFileSync(frontend+'/analysis-rules.json','utf8'))
const librariesJS=fs.readFileSync(frontend+'/libraries.js','utf8')
const serviceErrorJS=librariesJS.slice(librariesJS.indexOf('function serviceError('),librariesJS.indexOf('function hasLibraryUpdate('))
const platformJS=fs.readFileSync(frontend+'/platform.js','utf8')
function loadPlatform(host,platform){
 const elements={},classes=new Set()
 const document={documentElement:{classList:{add:name=>classes.add(name)}},querySelector:name=>elements[name]??={}}
 const env={navigator:{platform},document,mygo:host?{platform:host}:undefined}
 env.window=env
 const result=require('node:vm').runInNewContext(platformJS+'\n;({detectPlatform,desktopPlatform,windowsDesktop,fileManager})',env)
 assert.equal(classes.has('windows'),result.windowsDesktop)
 assert.equal(elements['#run kbd']?.textContent,result.windowsDesktop?'Ctrl ↵':undefined)
 return result
}
const {detectPlatform,windowsDesktop,fileManager}=loadPlatform('darwin','Win32')
assert.equal(windowsDesktop,false)
assert.equal(fileManager,'Finder')
assert.equal(loadPlatform('win32','MacIntel').fileManager,'资源管理器')
assert.equal(loadPlatform(undefined,'macOS').desktopPlatform,'darwin')
assert.equal(loadPlatform(undefined,'Windows').desktopPlatform,'win32')
assert.equal(loadPlatform(undefined,'Linux x86_64').desktopPlatform,'other')
const settings=fs.readFileSync(frontend+'/settings.js','utf8')
const {prefs,readPreferences,preferenceTips}=eval('"use strict";'+settings+'\n;({prefs,readPreferences,preferenceTips})')
assert.deepEqual(Object.keys(preferenceTips).sort(),Object.keys(prefs).sort())
assert.ok(Object.values(preferenceTips).every(text=>text.trim()))
{
 const win=require('node:vm').runInNewContext(settings+'\n;({reduceMotion,set(mode){prefs=readPreferences({motion:mode})}})',{windowsDesktop:true,matchMedia:()=>({matches:true})})
 assert.equal(win.reduceMotion(),false)
 win.set('跟随系统');assert.equal(win.reduceMotion(),true)
 win.set('减少');assert.equal(win.reduceMotion(),true)
 win.set('开启');assert.equal(win.reduceMotion(),false)
}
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
 js.match(/^function isGif\(.+$/m)[0]+'\n'+
 js.slice(js.indexOf('function compile('),js.indexOf('async function run('))+`
const esc=htmlEscape,icon=()=>'<svg></svg>'
let g=template()
{
 const ref=node('ref',0,0,1),scale=node('resolution',350,0,2),view=node('view',760,0,3)
 const graph={name:'分辨率',ns:[ref,scale,view],links:[[1,2,0],[2,3,0]]}
 ref.src='data:image/png;base64,eA=='
 for(const count of [2,4,8,16,24,32]){
  scale.resolutionTiles=count+' 张'
  const [task]=compile(graph,scale.id)
  assert.deepEqual(task.resolution,{tiles:count,neighborGuide:true,focusProtection:true})
  assert.deepEqual(task.sources,[ref.src])
  assert.equal(task.alpha,false)
 }
 assert.equal(nodeDefs.resolution.icon,'stitch')
 assert.equal(scale.resolutionNative,undefined)
 scale.resolutionNative=true // old saved setting cannot silently select native for a new run
 assert.deepEqual(compile(graph,scale.id)[0].resolution,{tiles:32,neighborGuide:true,focusProtection:true})
 assert.doesNotMatch(nodeDefs.resolution.render(scale,()=>''),/原位重制|data-resolution-native/)
 delete scale.resolutionNative
 assert.match(nodeDefs.resolution.render(scale,()=>''),/邻边参考/)
 scale.resolutionGuide=false
 assert.equal(compile(graph,scale.id)[0].resolution.neighborGuide,false)
 scale.focusProtection=false
 assert.equal(compile(graph,scale.id)[0].resolution.focusProtection,false)
 delete scale.focusProtection
 assert.equal(compile(graph,scale.id)[0].resolution.focusProtection,true)
 assert.doesNotMatch(nodeDefs.resolution.render(scale,()=>''),/每块|各调用|最多重试/)
 assert.doesNotMatch(nodeDefs.resolution.render(scale,()=>''),/本地保真|4K|输出尺寸/)
 const legacy=structuredClone(graph),old=legacy.ns[1]
 delete old.resolutionTiles
 old.resolutionNative=true
 old.resolutionMode='本地保真'
 old.resolutionTarget='长边 4K'
 restore(legacy)
 assert.equal(old.resolutionTiles,'请选择')
 assert.equal(old.resolutionNative,undefined)
 assert.equal(old.resolutionMode,undefined)
 assert.equal(old.resolutionTarget,undefined)
 assert.throws(()=>compile(legacy,old.id),/请先选择分块数量/)
 ref.src='data:image/gif;base64,eA=='
 assert.throws(()=>compile(graph,scale.id),/仅支持静态图/)
 graph.links.shift()
 assert.throws(()=>compile(graph,scale.id),/连接一张静态原图/)
 graph.ns.push(node('view',760,290,4));graph.links.push([2,4,0])
 assert.throws(()=>valid(graph),/只直接连接一个预览/)
}
for(const [name,inputs] of Object.entries(exampleInputs)){
 const t=templates.find(item=>item.name===name)
 assert.ok(t,'示例工作流不存在：'+name)
 const graph=template(t)
 const targets=graph.ns.filter(n=>n.k==='ref'||n.k==='album'||(n.k==='extract'&&!graph.links.some(([,to])=>to===n.id)))
 assert.equal(targets.length,inputs.length,name+' 的素材数量不匹配')
 inputs.flat().forEach(file=>assert.ok(fs.existsSync(frontend+'/example-inputs/'+file),name+' 缺少素材 '+file))
}
require('node:test').test('album renders every thumbnail in input order',()=>{
 const previewURL=src=>'blob:'+src,esc=s=>s,icon=()=>'<svg></svg>'
 const render=eval(js.slice(js.indexOf('function albumThumbnails('),js.indexOf('function content('))+';albumThumbnails')
 assert.equal(render([]),'')
 const markup=render(['first','second','third','fourth'])
 assert.deepEqual(Array.from(markup.matchAll(/data-index="([0-9])"[^>]*><img[^>]*src="blob:([^"]+)"/g),m=>m.slice(1)),
  [['0','first'],['1','second'],['2','third'],['3','fourth']])
 assert.deepEqual(Array.from(markup.matchAll(/data-act="albumRemove" data-index="([0-9])"/g),m=>m[1]),['0','1','2','3'])
 const gaps=render(['first',undefined,'third','fourth'],3)
 assert.match(gaps,/data-act="albumFill" data-index="1"/)
 assert.doesNotMatch(gaps,/fourth/)
})
require('node:test').test('all built-in demos fit their input/step/output cards and never seed generated results',async()=>{
 const mockImage=path=>'data:image/'+(path.endsWith('.gif')?'gif':path.endsWith('.png')?'png':'jpeg')+';base64,'+Buffer.from(path).toString('base64')
 const size=n=>[nodeWidth(n),({ref:n.src?460:122,extract:n.src?530:215,album:n.images?.length?380:160,gen:440,view:245,series:450,psd:340})[n.k]||220]
 let withAssets=0
 for(const t of templates){
  const graph=await exampleGraph(t,async path=>{
   assert.ok(fs.existsSync(frontend+'/'+path),t.name+' 缺少 '+path)
   return mockImage(path)
  })
  checkDemo(graph)
  for(const [a,b] of graph.links)assert.ok(graph.ns.some(n=>n.id===a)&&graph.ns.some(n=>n.id===b))
  for(const n of graph.ns.filter(n=>n.k==='view'))assert.ok(!n.sample&&!n.src,t.name+' 的预览被误用为输入')
  if(exampleInputs[t.name]||t.exampleAsset)withAssets++
  if(t.format==='PSD'){
   assert.ok(graph.ns.find(n=>n.k==='ref').src)
   assert.deepEqual(graph.links,[[1,2,0]])
  }else{
   const plan=compile(graph)
   await checkStyleInputs(graph,plan)
   assert.ok(plan.every(task=>task.prompt.trim()),t.name+' 缺少可运行提示词')
   if(t.recipe==='ui-recreate'){
    assert.equal(plan[0].uiTask.spec,'original')
    assert.deepEqual(plan[0].sources,t.uiReference?[mockImage('example-inputs/ui-demo.png')]:[])
    assert.equal(plan[0].ratioFrom,graph.ns.find(n=>n.k==='ref').id)
    assert.match(plan[0].prompt,/原图设计规范/)
    assert.doesNotMatch(plan[0].prompt,/移动浏览器|Windows Fluent/)
    const stale=structuredClone(graph)
    stale.ns.find(n=>n.k==='ref').src='data:image/png;base64,AAAA'
    await assert.rejects(checkStyleInputs(stale,compile(stale)),/原图已变化/)
   }
   if(t.recipe==='repaint'){
    assert.match(plan[0].prompt,/涂抹.*细白釉线/)
    assert.strictEqual(graph.ns.find(n=>n.k==='ref').edit.items.length,1)
   }
   if(t.recipe==='expand')assert.match(plan[0].prompt,/右侧 555 px.*1200×800/)
   if(t.name==='同场景四季变换')assert.equal(plan.length,4)
  }
  if(t.recipe==='album'){
   const album=graph.ns.find(n=>n.k==='album'),gen=graph.ns.find(isGenerator)
   assert.deepEqual(album.images,['landscape.jpg','cup.jpg','scene.jpg'].map(n=>mockImage('example-inputs/'+n)))
   const styleRef=graph.ns.find(n=>n.k==='ref')
   const extract=graph.ns.find(n=>n.k==='extract')
   assert.equal(styleRef.src,mockImage('example-inputs/watercolor.jpg'))
   assert.deepEqual(graph.links.filter(([,to])=>to===extract.id),[[styleRef.id,extract.id,0]])
   assert.deepEqual(graph.links.filter(([from])=>from===extract.id),[[extract.id,gen.id,1]])
   assert.equal(Number(gen.batch),3)
   assert.deepEqual(previewIds(graph,gen.id).map(id=>graph.ns.find(n=>n.id===id).title),['第 1 张预览','第 2 张预览','第 3 张预览'])
  }
  if(t.name==='静图转 GIF')assert.equal(graph.ns.find(n=>n.k==='ref').src,mockImage('example-inputs/seaside-flag.jpg'))
  if(t.recent)assert.ok(graph.ns.some(n=>n.k==='recent')&&!graph.ns.some(n=>n.k==='ref'))
  const oldLinks=JSON.stringify(graph.links)
  arrangeExample(graph,size)
  const byId=new Map(graph.ns.map(n=>[n.id,n]))
  assert.equal(JSON.stringify(graph.links),oldLinks,'排版不得改变连线和输出顺序')
  for(const [a,b] of graph.links){
   const from=byId.get(a),to=byId.get(b)
   assert.ok(from.x+size(from)[0]<to.x,t.name+' 反向连线 '+a+' → '+b)
  }
  for(let i=0;i<graph.ns.length;i++)for(const b of graph.ns.slice(i+1)){
   const a=graph.ns[i],[aw,ah]=size(a),[bw,bh]=size(b)
   assert.ok(a.x+aw<=b.x||b.x+bw<=a.x||a.y+ah<=b.y||b.y+bh<=a.y,t.name+' 节点重叠 '+a.id+' / '+b.id)
  }
  if(t.recipe==='prompt-series'){
   const views=graph.ns.filter(n=>n.k==='view')
   for(const a of views)for(const b of views.filter(n=>n.id>a.id)){
    const [aw]=size(a),[bw]=size(b)
    assert.ok(a.x+aw<=b.x||b.x+bw<=a.x||a.y+aw+220<=b.y||b.y+bw+220<=a.y,
              t.name+' 出图后预览不得重叠')
   }
  }
  for(const k of ['text','keep','avoid','extra','next'])
   if(t[k])assert.ok(t[k].length<=(t.sourceUrl?200:72),t.name+' 的 '+k+' 过长')
 }
 assert.equal(withAssets,17)
 const changed={...templates.find(t=>t.name==='参考图编辑'),refs:['第一张图','第二张图']}
 const graph=await exampleGraph(changed,()=>{throw Error('不应套用旧模板素材')})
 assert.equal(graph.ns.filter(n=>n.k==='ref').length,2)
})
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
 assert.match(task().prompt,/平台值仅补未指定项/)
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
   assert.match(task.prompt,/采用原稿指定的字级、字重及行高/)
   assert.doesNotMatch(task.prompt,/页面标题和主名称 \d/)
   assert.match(task.prompt,/字号、字重、颜色与可见文案优先/)
   assert.doesNotMatch(task.prompt,/优先于原稿/)
   assert.match(task.prompt,/主体插画和界面组件.*只作用于对应组件.*保留 2D/)
   if(smart)assert.deepEqual(task.uiLayout.sizes,[title,heading,body,caption])
   else assert.equal(task.uiLayout,undefined)
  }
 }
}
{
 const ref={...node('ref',0,0,1),src:'data:image/png;base64,AAAA',role:'UI 布局'}
 const description={...node('describe',0,0,2),describeMode:'UI 复刻'}
 const gen={...node('gen',0,0,3),uiType:'电脑 UI',uiSmart:true}
 const graph={ns:[ref,description,gen],links:[[1,2,0],[2,3,0],[1,3,3]]}
 const compileRecreation=()=>compile(graph,3)[0]
 assert.throws(compileRecreation,/请先在「UI 复刻」节点点「反推提示词」/)
 description.text='应用区 2 行 × 2 列。原文：Claude、ChatGPT'
 const plain=compileRecreation()
 assert.match(plain.prompt,/UI 复刻：.*不重新排版/)
 assert.match(plain.prompt,/应用区 2 行 × 2 列。原文：Claude、ChatGPT/)
 assert.deepEqual(plain.sources,[])
 assert.equal(plain.ratioFrom,1)
 assert.equal(plain.uiSource,undefined)
 assert.equal(plain.uiLayout,undefined)
 assert.equal(plain.uiPreserve,undefined)
 description.text+='\\n【原图设计规范】\\n字级｜说明：12px、单行不换行\\n图标｜应用：框约 40×40px'
 const specified=compileRecreation()
 assert.match(specified.prompt,/按下文【原图设计规范】优先锁定字号/)
 assert.match(specified.prompt,/字级｜说明：12px、单行不换行/)
 assert.match(specified.prompt,/图标｜应用：框约 40×40px/)
 assert.match(specified.prompt,/图标等比置入原框/)
 assert.deepEqual(specified.sources,[])
 assert.equal(specified.outputSize,undefined)
 assert.equal(specified.uiLayout,undefined)
 assert.deepEqual(specified.uiTask,{kind:'recreate',spec:'legacy',version:null})
 for(const type of Object.keys(uiPlatforms)){
  gen.uiType=type
  assert.equal(compileRecreation().uiSource,undefined)
  assert.equal(compileRecreation().uiLayout,undefined)
 }
 gen.uiExact=true
 assert.throws(compileRecreation,/没有可完整绘制的平面排版/)
 description.uiDraft={version:2,sourceSize:[1920,1032],sourceKey:'A'.repeat(43)+'=',updatedAt:1,hasDesign:true,flatPlan:{supported:true}}
 const exact=compileRecreation()
 assert.equal(exact.uiExact,true)
 assert.deepEqual(exact.uiPlan.sourceSize,[1920,1032])
 assert.deepEqual(exact.uiChecks,[description.id])
 graph.links.push([1,3,2])
 assert.throws(compileRecreation,/不使用参考图/)
 graph.links.pop()
 gen.uiExact=false
 graph.links.push([1,3,2])
 const image=compileRecreation()
 assert.deepEqual(image.sources,[ref.src])
 assert.doesNotMatch(image.prompt,/不复制原图文案/)
 assert.match(image.prompt,/核对与原稿对应的布局和可辨原文/)
 for(const legacy of ['手机 App · iOS','手机 App · Android']){
  const prior=structuredClone(graph),d=prior.ns[1]
  d.describeUiType=legacy
  d.uiDraft.uiType=legacy
  const saved=restore(prior),migrated=saved.ns[1]
  assert.equal(migrated.describeMode,'UI 复刻')
  assert.equal(migrated.describeUiType,'手机 App')
  assert.equal(migrated.uiDraft.uiType,'手机 App')
  assert.equal(migrated.text,description.text)
  assert.equal(uiDraftTypeChanged(migrated),false)
  assert.equal(compile(saved,3)[0].prompt,image.prompt)
 }
 description.describeUiType='手机 App'
 assert.equal(compileRecreation().uiSource,undefined)
 assert.equal(compileRecreation().prompt,image.prompt)
 const saved=restore(structuredClone(graph))
 assert.throws(()=>valid({...saved,ns:saved.ns.map(n=>n.k==='describe'?{...n,describeUiType:'其他'}:n)}),/UI 类型无效/)
 delete description.describeMode
 assert.equal(restore(structuredClone(graph)).ns[1].describeMode,'通用反推')
 assert.match(compileRecreation().prompt,/尊重原稿已指定的排版/)
}
{
 assert.deepEqual(Object.keys(uiPlatforms),['手机 App','桌面 App','手机网页','桌面网页'])
 const text={...node('text',0,0,1),text:'音乐播放器'}
 const cases=[
  ['电脑 UI',undefined,'桌面网页','桌面 Web',1440,900,12,/桌面浏览器网页内容区/],
  ['电脑 UI','Web','桌面网页','桌面 Web',1440,900,12,/桌面浏览器网页内容区/],
  ['电脑 UI','macOS','桌面 App','macOS',1440,900,11,/原生 macOS 工具栏/],
  ['电脑 UI','Windows','桌面 App','Windows',1440,900,12,/Windows Fluent/],
  ['手机 UI',undefined,'手机 App','iOS',390,844,13,/iOS 导航与安全区/],
  ['手机 UI','Android','手机 App','Android',360,800,12,/Material 3/],
  ['手机 UI','微信小程序','手机 App','微信小程序',375,812,12,/微信右上角胶囊/],
  ['手机 UI','Web','手机网页','移动 Web',390,844,12,/4 栏响应式网格/]
 ]
 for(const [prior,uiPlatform,type,platform,width,height,caption,phrase] of cases){
  const gen={...node('gen',0,0,2),uiType:prior,uiPlatform,uiSmart:true,uiCopy:'智能精简'}
  const graph={ns:[text,gen],links:[[1,2,0]]}
  const original=compile(graph)[0]
  const saved=restore(structuredClone(graph))
  assert.equal(saved.ns[1].uiType,type)
  assert.equal(uiSpec(saved.ns[1]).platform,platform)
  const replay=compile(saved)[0]
  assert.equal(replay.prompt,original.prompt)
  assert.deepEqual([replay.uiLayout.width,replay.uiLayout.height,replay.uiLayout.sizes[3]],[width,height,caption])
  assert.equal(replay.uiLayout.limit,type.startsWith('手机')?16:28)
  assert.match(replay.prompt,phrase)
  saved.ns[1].uiExact=true
  saved.ns[1].uiSmart=false
  const exact=compile(saved)[0]
  assert.equal(exact.uiExact,true)
  assert.ok(exact.uiLayout)
  assert.equal(exact.uiPlan,undefined)
  assert.deepEqual(exact.sources,[])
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
 assert.equal(depth.preserveDetail,undefined)
 b.preserveDetail=true
 assert.equal(compile(graph,4)[0].preserveDetail,true)
 assert.throws(()=>valid({...graph,ns:[{...b,preserveDetail:'yes'}]}),/保留细节选项无效/)
 b.preserveDetail=false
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
 graph.ns=graph.ns.map(n=>{
  const imported=Object.assign(node(n.k,n.x,n.y,n.id),n)
  if(n.k==='style'&&!n.presetPending&&Object.hasOwn(n,'text'))imported.presetPending=false
  return imported
 })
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
{
 const batch=template(templates.find(t=>t.name==='连续分镜生成'))
 const previews=batch.ns.filter(n=>n.k==='view')
 assert.deepEqual(previews.map(n=>n.title),Array.from({length:9},(_,i)=>'第 '+(i+1)+' 张预览'))
 assert.deepEqual(previews.slice(0,5).map(n=>n.y),[0,740,0,740,0])
 assert.equal(new Set(previews.map(n=>n.x)).size,3)
 const gen=node('gen',100,200,1),graph={ns:[gen],links:[]}
 for(let count=1;count<=8;count++){
  const placed=structuredClone(graph.ns.slice(1))
  gen.batch=String(count)
  syncPreviews(graph,gen)
  assert.deepEqual(graph.ns.slice(1,count),placed)
  assert.deepEqual(previewIds(graph,1),graph.ns.slice(1).map(n=>n.id))
  const view=graph.ns.at(-1)
  assert.equal(new Set(graph.ns.slice(1).map(n=>n.x)).size,Math.ceil(count/2))
  for(const other of placed)assert.ok(Math.abs(view.x-other.x)>=nodeWidth(other)||Math.abs(view.y-other.y)>=664)
 }
 const saved=restore(structuredClone(batch))
 assert.deepEqual(saved.ns.map(n=>[n.x,n.y]),batch.ns.map(n=>[n.x,n.y]))
 const moved=saved.ns.find(n=>n.k==='view')
 moved.x+=73
 moved.y+=82
 const custom=structuredClone(saved.ns)
 const generator=saved.ns.find(n=>n.k==='gen')
 generator.batch='6'
 syncPreviews(saved,generator)
 assert.deepEqual(saved.ns.filter(n=>n.k==='view').slice(0,9),custom.filter(n=>n.k==='view'))
}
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
g=template(templates.find(t=>t.name=='参考图编辑'));assert.throws(()=>compile(g),{message:/选择参考图/,nodeId:3,sourceId:2})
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
 const oldGallery=presets
 useCatalog({...fixture,presets:[]},0,[{...fixture.presets[0],text:'伪造的旧版同名风格'}])
 assert.ok(styleByName.has('贴纸风')&&styleByName.has('瑞士平面')&&styleByName.has('图标集'),'旧画布仍可解析旧风格')
 const saved=template({name:'旧模板示例',text:'旧图',style:'复古旅行海报'})
 assert.match(compile(saved)[0].prompt,/复古旅行海报/)
 for(const t of templates.filter(t=>t.style)){
  const offline=template(t)
  for(const ref of offline.ns.filter(n=>n.k==='ref'))ref.src=originalImage
  const plan=compile(offline)
  for(const [i,field] of ['style','compare'].filter(key=>t[key]).entries()){
   const text=t[field+'Fallback']
   const n=offline.ns.filter(n=>n.k==='style')[i]
   assert.equal(n.style,'自定义',t.name)
   assert.ok(text?.trim()&&plan[i].prompt.includes('风格：'+text),t.name)
   assert.doesNotMatch(plan[i].prompt,/伪造的旧版同名风格/)
   if(t.recipe==='prompt-series')assert.ok(plan.every(task=>task.prompt.includes(text)))
  }
 }
 const firstRun=template()
 const offlineText=firstRun.ns[1].text
 const unknown=template({name:'远程案例',text:'场景示例',style:'案例测试'})
 assert.throws(()=>compile(unknown),{nodeId:2,message:/尚未加载/})
 useCatalog(fixture,0,[])
 assert.equal(resolvePreset(manual),false)
 assert.equal(resolvePreset(existing),false)
 assert.equal(resolvePreset(pending.ns[1]),true)
 assert.equal(pending.ns[1].text,styleByName.get(pending.ns[1].style).text)
 assert.equal(resolvePreset(unknown.ns[1]),true)
 assert.ok(compile(unknown)[0].prompt.includes('风格：远程案例描述'))
 assert.equal(resolvePreset(firstRun.ns[1]),false)
 assert.equal(firstRun.ns[1].text,offlineText)
 assert.equal(template().ns[1].text,'测试描述 '+pending.ns[1].style)
 assert.equal(presets.length,oldGallery.length)
}
{
 const markup=eval(js.slice(js.indexOf('function resolutionSeamMarkup('),js.indexOf('function openImg('))+';resolutionSeamMarkup')
 const detail={outputSize:[500,400],seamBands:[[0,110,0,150,400],[1,150,240,500,270]]}
 assert.match(markup(detail,500,400),/viewBox="0 0 500 400".*hidden/)
 assert.match(markup(detail,500,400),/M130 0V400M150 255H500/)
 assert.match(markup({...detail,seamPaths:[[[119,0],[124,200],[139,400]],null]},500,400),/M119 0L124 200L139 400M150 255H500/)
 assert.match(markup({...detail,seamPaths:[[[119,0],[200,200]]]},500,400),/M130 0V400/)
 assert.equal(markup(detail,499,400),'')
 assert.equal(markup({outputSize:[500,400]},500,400),'')
 assert.equal(markup({...detail,seamBands:[[0,110,0,501,400]]},500,400),'')
 assert.equal(markup({...detail,seamBands:[[0,'unsafe',0,200,400]]},500,400),'')
}
assert.equal(new Set(templates.map(t=>t.name)).size,templates.length)
assert.equal(templates.length,26)
assert.equal(new Set(templates.filter(t=>t.recipe).map(t=>t.recipe)).size,8)
assert.ok(templates.every(t=>!t.sourceUrl&&!t.group.startsWith('Vane ')))
assert.deepEqual(templates.filter(t=>t.group==='UI 界面设计').map(t=>t.name),[
 'UI 复刻 (仅用提示词)','UI 复刻 (保留参考图)','桌面设计图','移动端设计图'])
{
 const shipped=process.env.PIXFLOW_STYLE_MANIFEST
 const examples=[['01 雪山留白','层次留白'],'xianyu110','ai-boost'].map((x,i)=>Array.isArray(x)?
  x:[x+' 测试','可编辑视觉示范 '+(i+1),x+'/test'])
 const used=templates.flatMap(t=>['style','compare'].filter(k=>t[k]).map(k=>[t[k],t[k+'Fallback']]))
 const entries=[...new Map([...examples,...used].map(e=>[e[0],e])).values()]
 const fallback={version:'3.1.0',collection:'pixflow-style-collection',gallerySchema:1,originalOnly:true,
  categories:['海报封面'],examples:{},presets:entries.map(([name,text,caseSource],i)=>({
   name,text,caseSource,url:'https://example.com/source',author:'Test',kind:'海报封面',group:'测试',
   image:(i+1).toString(16).padStart(64,'0')
  }))}
 const collection=shipped?JSON.parse(fs.readFileSync(shipped,'utf8')):fallback
 const prior={name:'旧预设',text:'旧笔触与保留的提示词',kind:'旧库',group:'测试',image:'a'.repeat(64)}
 const cover='f'.repeat(64)
 useCatalog(collection,0,[...fixture.presets,prior],{[collection.presets[0].image]:cover})
 assert.equal(node('style',0,0,1).style,'01 雪山留白')
 assert.equal(presets.length,shipped?250:entries.length)
 const defaults=new Map(collection.presets.map(p=>[p.name,p]))
 let demoLinks=0
 for(const t of templates.filter(t=>t.style)){
  const graph=template(t)
  for(const n of graph.ns.filter(n=>n.k==='ref'))n.src=originalImage
  const plans=compile(graph)
  for(const [i,field] of ['style','compare'].filter(key=>t[key]).entries()){
   const p=defaults.get(t[field])
   const n=graph.ns.filter(n=>n.k==='style')[i]
   assert.ok(p?.url&&p.image.length===64,t.name+' 引用已离开当前图库')
   assert.equal(n.style,p.name)
   assert.equal(n.text,p.text)
   assert.equal(t[field+'Fallback'],p.text)
   assert.equal(n.presetSource,true)
   assert.equal(n.presetPending,false)
   assert.ok(plans[i].prompt.includes('风格：'+p.text))
   assert.ok(!plans[i].prompt.includes(p.name)&&!plans[i].prompt.includes(p.image))
   if(t.recipe==='prompt-series')assert.ok(plans.every(task=>task.prompt.includes(p.text)))
   demoLinks++
  }
 }
 assert.equal(demoLinks,10)
 assert.ok(!templates.find(t=>t.name==='模块化提示词生图').style)

 assert.deepEqual(styleCategories,collection.categories)
 for(const kind of styleCategories)assert.ok(galleryItems(kind,[],[]).every(p=>p.kind===kind))
 assert.equal(presets[0].originalImage,'style-covers/'+cover+'.webp')
 assert.match(styleButton({style:presets[0].name}),/original-cover/)
 assert.match(styleThumbnail(presets[0],true),/data-original-only/)
 assert.doesNotMatch(styleThumbnail(presets[0],true),/data-fallback/)
 assert.ok(!styleThumbnail(presets[0],true).includes('styles/'))
 assert.match(styleThumbnail(presets[1],true),/暂无原图/)
 assert.doesNotMatch(styleThumbnail(presets[1],true),/<img/)
 assert.equal(coverURL('../style.webp',true),'')
 assert.equal(styleByName.get(prior.name).text,prior.text)
 const nameOnly=restore({ns:[{k:'style',style:prior.name}]}).ns[0]
 assert.equal(nameOnly.presetPending,true)
 assert.equal(resolvePreset(nameOnly),true)
 assert.equal(nameOnly.text,prior.text)
 assert.ok(!galleryItems('全部',[],[]).some(p=>p.name===prior.name))
 assert.equal(galleryItems('最近使用',[],[prior.name])[0].text,prior.text)
 assert.equal(galleryItems('收藏',[{key:'test',name:'旧收藏',text:prior.text}],[])[0].text,prior.text)
 const graph=template(templates.find(t=>t.name==='文生图'))
 setStyle(graph.ns.find(n=>n.k==='style'),presets[0].name)
 const [task]=compile(graph)
 assert.deepEqual(task.sources,[])
 assert.ok(task.prompt.includes(presets[0].text)&&!task.prompt.includes(presets[0].url)&&!task.prompt.includes(cover))
 for(const repo of ['xianyu110/','ai-boost/']){
  const p=presets.find(item=>item.caseSource?.startsWith(repo))
  setStyle(graph.ns.find(n=>n.k==='style'),p.name)
  const [chosen]=compile(graph)
  assert.deepEqual(chosen.sources,[])
  assert.ok(chosen.prompt.includes(p.text)&&!chosen.prompt.includes(p.url)&&!chosen.prompt.includes(p.image))
 }
 useCatalog({...fixture,presets:[]},0,[prior])
 assert.equal(galleryItems('全部',[],[]).length,0)
 assert.equal(galleryItems('收藏',[{key:'keep',name:'保留收藏',text:prior.text}],[])[0].text,prior.text)
 useCatalog(fixture,0,[])
}
for(const t of templates.filter(t=>!t.sourceUrl)){
 const graph=template(t)
 checkDemo(graph)
 if(t.format==='PSD'){
  assert.deepEqual(graph.ns.map(n=>n.k),['ref','psd'])
  assert.deepEqual(graph.links,[[1,2,0]])
  assert.throws(()=>compile(graph),/PSD 拆层/)
  continue
 }
 if(t.recipe==='prompt-series'){
  const refs=graph.ns.filter(n=>n.k==='ref')
  const generators=graph.ns.filter(isGenerator)
  if(refs.length)assert.throws(()=>compile(graph),/选择参考图/)
  refs.forEach(n=>n.src=originalImage)
  const plan=compile(graph)
  assert.deepEqual(generators.map(n=>Number(n.batch)),[5,4])
  assert.equal(plan.length,9)
  assert.ok(plan.every((task,i)=>task.prompt.includes(t.text)&&task.prompt.includes(t.lines[i])&&
                               task.prompt.includes(styleByName.get(t.style).text)))
  assert.ok(plan.every(task=>task.sources.length===refs.length&&task.sources.every(src=>src===originalImage)))
  assert.ok(plan.every(task=>!task.gif))
  assert.deepEqual(generators.map(n=>compile(graph,n.id).length),[5,4])
  const labels=generators.flatMap(n=>previewIds(graph,n.id)).map(id=>graph.ns.find(n=>n.id===id).title)
  assert.deepEqual(labels,Array.from({length:9},(_,i)=>'第 '+(i+1)+' 张预览'))
  if(refs.length){
   for(const n of generators)Object.assign(n,{outputType:'GIF 动图',gifMethod:'本地合成'})
   assert.ok(compile(graph).every(task=>task.localGif&&task.gif&&task.sources.length===1))
  }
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
  if(t.recipe==='ui-recreate'){
   const describe=find('describe')
   assert.equal(describe.describeMode,'UI 复刻')
   assert.throws(()=>compile(g),/反推提示词/)
   describe.text='应用中心'
   assert.equal(compile(g)[0].uiTask.kind,'recreate')
   assert.equal(compile(g)[0].ratioFrom,ref.id)
  }
  if(album){
   album.images=[originalImage,'data:image/png;base64,BBBB']
   syncLists(album)
   assert.equal(albumCapacity(g,album),1)
   gen.batch='2'
   syncPreviews(g,gen)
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
   assert.deepEqual(task.sources,t.recipe==='remake'||t.recipe==='ui-recreate'&&!t.uiReference?[]:[album?album.images[i]:originalImage])
   if(look)assert.match(task.prompt,/风格：纸雕/)
   if(t.recipe==='remake')assert.match(task.prompt,/海边灯塔/)
   if(t.recipe==='repaint')assert.match(task.prompt,/涂抹.*杯子[\\s\\S]*箭头.*花朵/)
   if(t.recipe==='expand')assert.match(task.prompt,/左侧 10 px.*上侧 15 px.*180×120[\\s\\S]*延伸窗台/)
   if(t.recipe==='character')assert.match(task.prompt,/角色参考/)
   if(t.lines)assert.ok(task.prompt.includes((t.recipe==='styles'?'风格：':'')+t.lines[i]))
  }
  if(album){
   const [first,second]=album.images
   setAlbumSlots(album,[undefined,second])
   assert.equal(previews(),2)
   assert.equal(albumCapacity(g,album),2)
   assert.throws(()=>compile(g),/第 1 张图/)
   setAlbumSlots(album,[first,second])
   gen.batch='1'
   syncPreviews(g,gen)
   assert.equal(previews(),1)
   assert.deepEqual(compile(g).map(t=>t.sources),[[first]])
   assert.deepEqual(album.images,[first,second])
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
 if(t.uiType){
  const task=compile(graph)[0]
  assert.deepEqual(task.uiTask,{kind:'design',profile:t.uiType})
  assert.deepEqual(task.sources,[])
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
assert.throws(()=>compile(g),/第 3 张图/)
g.ns.at(-1).images.push('data:image/png;base64,CCCC')
assert.throws(()=>compile(g),/第 3 条提示词为空/)
g.ns[0].prompts.push('three')
assert.deepEqual(compile(g).map(t=>t.prompt.split('\\n')[0]),['one','two','three'])
assert.deepEqual(compile(g).map(t=>t.sources[0].slice(-4)),['AAAA','BBBB','CCCC'])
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

eval('const window={};'+js.slice(js.indexOf('function panelInset('),js.indexOf('function stepNode('))+
 js.slice(js.indexOf('function nodeSearchText('),js.indexOf("all('nav [data-panel]').forEach(b=>b.onclick"))+
 js.slice(js.indexOf('window.onkeydown='),js.indexOf('function loadWorkspace('))+`
const g={ns:[{id:1,k:'text',title:'画面要求',text:'海报'},{id:2,k:'ref',title:'封面'},{id:12,k:'gen',title:'海报'}]}
const N=id=>g.ns.find(n=>n.id===id),kinds={text:['提示词'],ref:['加载图片'],gen:['ImageGen']}
assert.deepEqual(canvasMatches('封面'),[N(2)])
assert.deepEqual(canvasMatches('imagegen'),[N(12)])
assert.deepEqual(canvasMatches('提示词'),[N(1)])
assert.deepEqual(canvasMatches('2'),[N(2)])
assert.deepEqual(canvasMatches('#12'),[N(12)])
assert.deepEqual(canvasMatches('#9'),[])
let panel='',x,y,z,focusedId,selected=new Set(),jobClock,drag
const narrow={matches:false},panelOverlay={matches:false},focusSize={observe(){},disconnect(){}}
const active={feedback:new Map()},document={body:{}},menu={}
const closeSelect=()=>{},cancelAnimationFrame=()=>{},moveViewport=()=>{},transform=()=>{},selectNodes=ids=>selected=new Set(ids)
const bounds=()=>[0,0,1700,1060],nodeBox=n=>[340*n.id,0,300,280]
const side={querySelector:()=>({}),getBoundingClientRect:()=>({right:490})}
const main={get clientWidth(){return panel&&!panelOverlay.matches?850:1140},clientHeight:830,getBoundingClientRect:()=>({left:200,right:1340,bottom:830})}
const search={focus(){this.focused=true},select(){}}
const all=()=>[],icon=()=>'',card={left:260,right:606,top:500,bottom:800}
const $=selector=>({
 '#map':{getBoundingClientRect:()=>({height:0,top:0})},footer:{offsetHeight:28},'#search':search,
 '#queueBtn':{classList:{toggle(){}}},'nav [data-panel].active':{},'.workflow-bar':{getBoundingClientRect:()=>({bottom:108})},
 '#zoom':{getBoundingClientRect:()=>({top:740})},'#n1':{getBoundingClientRect:()=>card}
})[selector]
layout()
assert.equal(focusedId,2)
assert.equal(z,1.12)
for(const overlay of [false,true]){
 panelOverlay.matches=overlay
 const center=canvasCenter()-x
 show('test')
 assert.deepEqual([canvasCenter()-x,focusedId,z],[center,2,1.12])
 show('')
 assert.deepEqual([canvasCenter()-x,focusedId,z],[center,2,1.12])
}
fit()
assert.equal(focusedId,null)
assert.ok(z<.65)
show('test')
locateNode(N(12))
assert.deepEqual([panel,focusedId,z],['',12,1.12])
active.feedback.set(1,{phase:'error'})
revealError(N(1))
assert.equal(focusedId,1)
panel='nodes'
const find={key:'f',metaKey:true,target:{closest:()=>true},preventDefault(){this.prevented=true}}
window.onkeydown(find)
assert.ok(!find.prevented&&!search.focused)
find.target.closest=()=>false
window.onkeydown(find)
assert.ok(find.prevented&&search.focused)
`)

eval(`
const map={setPointerCapture:id=>assert.equal(id,4),getScreenCTM:()=>({inverse:()=>({scale:10,left:500,top:300})})}
const $=()=>map,window={},main={clientWidth:800,clientHeight:600}
const DOMPoint=class{
 constructor(x,y,z=0,w=1){Object.assign(this,{x,y,w})}
 matrixTransform({scale,left,top}){return {x:(this.x-left*this.w)*scale,y:(this.y-top*this.w)*scale}}
}
let drag,canvasPinch,x=60,y=-40,z=.5,mapFrame
const frames=[],requestAnimationFrame=fn=>frames.push(fn),performance={now:()=>0},reduceMotion=()=>false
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

for(const platform of ['MacIntel','Win32','Linux x86_64'])eval(`
const desktopPlatform=detectPlatform(undefined,platform)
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
assert.equal(zoomImage(fit,0,0,0,.02).scale,.02)
assert.equal(zoomImage(fit,8,0,0,.02,4).scale,4)
const previews=['same.png','second.gif','same.png'].map(src=>({src}))
let snapshot
function openImg(images,index){snapshot={images,index}}
openImageList(previews[2],previews,item=>item.src)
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
const queued={...job,id:'2',state:'waiting'}
const canceled={...job,id:'3',state:'cancel'}
const lost={...job,id:'4',state:'done',image:'4.png',historyError:'原图已保存，历史记录写入失败',workflow:{name:'旅行<海报>',nodeId:7}}
const retry={...job,id:'5',state:'error'}
const allJobs=[job,queued,canceled,lost,retry,{...job,state:'error',id:'6'}]
assert.deepEqual(visibleJobs(allJobs,true,new Set(['5'])),[job,queued,lost,retry])
assert.deepEqual(visibleJobs(allJobs,false,null,'','cancel'),[canceled])
assert.deepEqual(visibleJobs(allJobs,false,null,'旅行'),[lost])
assert.deepEqual(visibleJobs(allJobs,false,null,'#7'),[lost])
assert.match(jobMarkup(lost,{linked:true}),/旅行&lt;海报>.*#7.*原图已保存.*saveHistory.*folder/)
assert.doesNotMatch(jobMarkup(job,{managed:true}),/cancel/)
assert.match(jobMarkup(retry,{retry:true}),/retry/)
assert.match(jobMarkup({...retry,resolutionResume:{accepted:0,total:32,retryTile:1}}),/首块已拒收.*resumeResolution/)
assert.match(jobMarkup({...retry,resolutionResume:{accepted:1,total:32,repaired:true}}),/等待继续.*resumeResolution/)
const stopped={...job,state:'error',resolution:{tiles:16},resolutionStop:{code:'moderation',saved:9,total:16,exportable:true},id:'denied'}
assert.deepEqual(visibleJobs([...allJobs,stopped],true,new Set(['5'])),[job,queued,lost,retry,stopped])
assert.match(jobMarkup(stopped,{retry:true}),/审核中止.*已保留 9.16 块.*exportResolution/)
assert.doesNotMatch(jobMarkup(stopped,{retry:true}),/>retry<|resumeResolution/)
assert.doesNotMatch(jobMarkup({...stopped,resolutionStop:{...stopped.resolutionStop,saved:0,exportable:false}},{retry:true}),/exportResolution|resumeResolution|>retry</)

assert.match(running,/<time data-time="1" title="[^"]+">[0-9]+天前/)
assert.match(running,/<details class="history-info">/)
assert.match(running,/<\\/details><button>cancel/)
const result={...job,state:'done',image:'a.png'}
const summary=jobMarkup(result)
assert.match(summary,/class="thumb".*data-loading/)
assert.doesNotMatch(summary,/job-detail|job-meter|data-act="reuse"/)
const done=jobDetail(result)
const legacyMerge={...result,warning:'已合成，部分接缝可能可见',resolution:{tiles:8,degraded:true,issues:[{where:'1行2列 ↔ 2行1列',reason:'接缝不符',kind:'corner'}]}}
assert.doesNotMatch(jobMarkup(legacyMerge)+jobDetail(legacyMerge),/接缝|1行2列/)
assert.match(jobDetail({...legacyMerge,state:'error',msg:'缺少分块，未输出合成图'}),/缺少分块/)
assert.match(done,/Token 未返回/)
assert.match(done,/job-meter.*GPT Image 2.*参考单价/s)
assert.match(jobDetail({...job,state:'done',reviewedPrompt:'<new>'}),/&lt;prompt>.*内容检查改写稿.*&lt;new>/s)
assert.match(jobDetail({...job,state:'done',rebuildStyle:'<tone>'}),/滤镜与明亮度.*&lt;tone>/)
assert.doesNotMatch(jobDetail({...job,state:'done'}),/滤镜与明亮度/)
assert.match(jobDetail({...job,state:'done',originalText:'<title>'}),/原图文字.*&lt;title>/)
assert.match(jobDetail({...job,state:'done',contentReviewed:true}),/内容检查通过，沿用原稿/)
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
assert.match(done,/<p class="copyable">&lt;prompt>/)
assert.doesNotMatch(summary+done,/<summary[^>]*copyable/)
assert.doesNotMatch(summary+done,/cancel/)
for(const label of ['提示词','参考图','编辑'])assert.ok(done.includes('>'+label+'</button>'))
assert.ok(done.includes('title="用作参考图"'))
assert.doesNotMatch(jobDetail({...job,state:'done',image:'test.gif'}),/data-act="studio"/)
const failed=jobDetail({...job,state:'error',gif:{frame_count:9,frame_duration_ms:200},msg:'未启用 GIF 输出 <raw>',usage:{input_tokens:28664,output_tokens:215}})
const rejected={...job,state:'error',msg:'没有找到本次生成的图片。Image generation failed. The safety system rejected the output as sexual content. No image was produced. Request ID: test-123 <raw>'}
assert.match(jobDetail({...job,state:'done',image:'test.png',sizeWarning:'要求 658×1553，模型返回 1018×1544'}),/要求 658×1553，模型返回 1018×1544/)
assert.match(jobError(rejected),/色情内容.*安全系统拦截/)
assert.match(jobDetail(rejected),/安全系统拦截.*原始错误.*Request ID: test-123 &lt;raw>/s)
assert.equal(jobError({...rejected,msg:'没有找到本次生成的图片。'}),'没有找到本次生成的图片。')
for(const msg of ['moderation_blocked','没有找到本次生成的图片。图像生成工具的安全审核拦截了输出','图像生成工具的输出被安全系统拦截，未生成可用图片路径。']){
 const blocked={...rejected,msg}
 assert.equal(jobError(blocked),'图像生成未通过安全审核，未返回图片。')
 assert.ok(jobDetail(blocked).includes('原始错误')&&jobDetail(blocked).includes(msg))
}
assert.match(failed,/本地合成/)
assert.match(failed,/原始错误/)
assert.match(failed,/&lt;raw>/)
assert.match(failed,/28,879 Token/)
assert.match(failed,/9 帧 · 200 ms/)
assert.doesNotMatch(failed,/data-act="ref"/)
`)

// Page only completed history. Filtering and the image viewer use every matching job.
eval(js.slice(js.indexOf('function visibleJobs('),js.indexOf('function jobMarkup('))+
 js.slice(js.indexOf('const historyPageSize='),js.indexOf('let jobClock'))+
 js.slice(js.indexOf('function list()'),js.indexOf('function formatBytes('))+`
const jobs=Array.from({length:85},(_,i)=>({id:String(i),state:'done',image:i+'.png',prompt:'图'+i}))
const tabs=[],panel='history',runningTab=null,search={value:''}
const box={dataset:{},isConnected:true,children:[],scrollTop:0,scrollHeight:3200,clientHeight:600,
 get childElementCount(){return this.children.length},querySelectorAll(){return this.children},
 replaceChildren(...rows){this.children=rows},append(...rows){this.children.push(...rows)}}
const $=s=>({'#list':box,'#historySearch':search})[s],updateJobTimes=()=>{},jobNode=()=>{}
const jobMarkup=j=>j.id,jobDetail=j=>j.prompt
const document={createElement(){return {set innerHTML(id){
 const details={open:false,insertAdjacentHTML(_,html){this.detail=html}}
 this.content={firstElementChild:{dataset:{id},querySelector:s=>s==='.history-info'?details:null}}
}}}}
let viewed
const openImageList=(item,items,source)=>{viewed=[item.id,items.length,source(items.at(-1))]}
list()
assert.equal(box.children.length,40)
const details=box.children[0].querySelector('.history-info')
assert.equal(details.detail,undefined)
details.open=true;details.ontoggle()
assert.equal(details.detail,'图0')
box.onclick({target:{closest:()=>({dataset:{act:'open'},closest:()=>box.children[0]})}})
assert.deepEqual(viewed,['0',85,'84.png'])
box.onscroll();assert.equal(box.children.length,40)
box.scrollTop=2500;box.onscroll()
assert.equal(box.children.length,80)
assert.equal(box.children[0].querySelector('.history-info'),details)
search.value='图84';list()
assert.equal(box.children.length,1)
assert.equal(box.children[0].dataset.id,'84')
assert.equal(box.onscroll,null)
`)

eval(js.slice(js.indexOf('function progressMarkup'),js.indexOf('function renderAccount'))+js.slice(js.indexOf('function windowLabel'),js.indexOf('let accountRequest'))+js.slice(js.indexOf('function showTokens'),js.indexOf('function isGif'))+`
const esc=htmlEscape
assert.match(progressMarkup('下载'),/role="progressbar".*hidden/)
assert.match(progressMarkup('下载',120),/aria-valuenow="100"/)
const weekly={minutes:10080,remaining:80},fiveHours={minutes:300,remaining:0}
assert.equal(quotaSummary([weekly]),'每周限额：80%')
assert.equal(quotaSummary([fiveHours,weekly]),'5 小时限额：0% · 每周限额：80%')
assert.equal(quotaSummary([fiveHours]),'5 小时限额：0%')
assert.equal(quotaSummary([]),'额度暂不可用')
assert.match(quotaMarkup({minutes:10080,remaining:0}),/7 天额度.*剩余 0%.*aria-valuenow="0"/)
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
 js.slice(js.indexOf('function isGif('),js.indexOf('async function frameGrid('))+
 js.slice(js.indexOf('function previewRoot('),js.indexOf('// Codex reports job states'))+`
const g={links:[],ns:[]},selected=new Set(),N=id=>g.ns.find(n=>n.id===id)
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
assert.match(card(reconstruction),/保留细节<input type="checkbox" data-preserve-detail>/)
assert.match(card({...reconstruction,preserveDetail:true}),/data-preserve-detail checked/)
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
for(const choice of ['手机 App','桌面 App','手机网页','桌面网页'])assert.ok(card(design).includes('data-value="'+choice+'"'))
assert.doesNotMatch(card(design),/data-value="(?:电脑|手机) UI"/)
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
const recreate={...node('describe',0,0,2),describeMode:'UI 复刻'}
assert.match(card(recreate),/class="node-title">UI 复刻</)
assert.match(card(recreate),/data-value="UI 复刻" aria-selected="true"/)
assert.doesNotMatch(card(recreate),/data-key="describeField"/)
assert.doesNotMatch(describeMarkup,/aria-label="UI 类型"/)
assert.match(card(recreate),/aria-label="UI 类型".*data-value="自动识别" aria-selected="true"/)
assert.match(card({...recreate,text:'保存的提示词',describeUiType:'手机 App'}),/data-value="手机 App" aria-selected="true".*data-ui-type-warning/)
assert.doesNotMatch(card(recreate),/data-value="手机 App ·/)
assert.doesNotMatch(card({...recreate,text:'新稿',describeUiType:'手机 App',uiDraft:{uiType:'手机 App · iOS'}}),/data-ui-type-warning/)
assert.doesNotMatch(card({...recreate,text:'新稿',describeUiType:'手机 App',uiDraft:{uiType:'手机 App · Android'}}),/data-ui-type-warning/)
{
 const source={...node('ref',0,0,1),src:'sample.png',role:'UI 布局'},list=node('series',0,0,25),view=node('view',0,0,26),regular=node('describe',0,0,27)
 g.ns.push(source,recreate,design,list,view,regular)
 const form=()=>card(source)
 const role=/data-key="role"/,
  shortcut=/data-act="describe"|反推范围|data-style-key="useGlobalModel"/
 assert.match(form(),role);assert.match(form(),shortcut)
 g.links.push([1,2,0],[2,9,0],[1,9,3]);
 assert.doesNotMatch(form(),role);assert.doesNotMatch(form(),shortcut)
 g.links.push([1,9,2]);assert.match(form(),role);assert.doesNotMatch(form(),shortcut);g.links.pop()
 g.links.push([1,25,0],[25,9,0]);assert.match(form(),role);assert.doesNotMatch(form(),shortcut);g.links.splice(-2)
 g.links.push([1,25,1],[25,9,0]);assert.doesNotMatch(form(),role);g.links.splice(-2)
 g.links.push([1,26,0],[26,9,2]);assert.match(form(),role);g.links.splice(-2)
 g.links.push([1,27,0]);assert.match(form(),role);assert.doesNotMatch(form(),shortcut);g.links.pop()
 g.links.shift();assert.match(form(),role);assert.match(form(),shortcut)
 assert.equal(source.role,'UI 布局')
 g.links.length=0;g.ns.length=0
}
const origin={...node('ref',0,0,31),src:'saved-source.png'}
g.ns.push(recreate,origin,design)
g.links.push([2,design.id,0])
const status=()=>uiDraftStatus(g,design)
const spec=expected=>assert.equal(status().spec,expected)
assert.deepEqual(status(),{method:'纯提示词',spec:'待反推',note:''})
assert.match(card(design),/复刻方式<[/]span><span class="ui-draft-value">纯提示词/)
assert.match(card(design),/原图规范<[/]span><span class="ui-draft-value" data-ui-draft-spec>待反推/)
assert.match(card(design),/data-ui-draft-note role="status" hidden/)
assert.doesNotMatch(card(design),/智能 UI 规划/)
recreate.text='旧稿，只有原文和布局';spec('未包含')
recreate.text+='\\n【原图设计规范】\\n字号约 12px';spec('文字版')
recreate.uiDraft={hasDesign:true,sourceKey:'known',uiType:'自动识别'};spec('沿用保存稿')
g.links.push([31,2,0],[31,design.id,2]);spec('核对中')
assert.equal(status().method,'带参考图')
styleHashes.set(recreate,{sources:[origin.src],key:'known'});spec('已就绪')
recreate.describeUiType='桌面网页';spec('待更新')
assert.equal(status().note,'UI 类型已变更，请重新反推')
assert.match(card(design),/data-ui-draft-note role="status">UI 类型已变更，请重新反推/)
assert.doesNotMatch(card(design),/已就绪/)
styleHashes.set(recreate,{sources:[origin.src],key:'stale'});spec('待更新')
assert.equal(status().note,'原图已变更，请重新反推')
origin.src='';spec('原图不可用')
assert.equal(status().note,'连接原图后重新反推')
recreate.describeUiType='自动识别';recreate.uiDraft.edited=true;spec('手动稿')
assert.equal(status().note,'')
g.links.length=0
assert.doesNotMatch(card(design),/data-ui-draft/)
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
assert.doesNotMatch(assetTile({type:'导入',src:'data:image/gif;base64,R0lGODlh',name:'a.gif'},0,false,'blob:gif'),/data-do="edit"|base64/)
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
 js.slice(js.indexOf('function workflowFingerprint('),js.indexOf('function fitNewExample('))+
 js.slice(js.indexOf('function readActiveTab('),js.indexOf("window.addEventListener('focus',readActiveTab)"))+
 js.slice(js.indexOf('function taskFinished('),js.indexOf('function renderTabs('))+
 js.slice(js.indexOf('function activate(tab,'),js.indexOf('async function closeTab('))+`
const crypto=require('node:crypto')
const events=[],window={mygo:{call(...args){events.push(args);return Promise.resolve()}}}
const document={hidden:false,hasFocus:()=>!document.hidden},showTabCount=()=>{}
const main={clientWidth:1000,clientHeight:600},panel='',valid=()=>{},closeSelect=()=>{},clearFocus=()=>{}
const sha256=async s=>crypto.createHash('sha256').update(s).digest('base64')
const flushInput=()=>{},save=()=>{},persistTabs=()=>{},draw=()=>{},renderTabs=()=>{},markActiveTab=()=>{},transform=()=>{},layout=()=>{}
let g={name:'新工作流',ns:[{id:1,text:'原稿'}],links:[]},active=workflowTab(g),tabs=[active]
let x=20,y=10,z=.8,selected=new Set([1])
active.undo.push('before')
active.feedback.set(1,'busy')
openTab({name:'新工作流',ns:[],links:[]})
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
assert.deepEqual(events.at(-1),['TaskAlerts.Finished',false,true,true,false])
document.hidden=true
prefs.notify=false
taskFinished(active,done)
assert.equal(active.unread,1)
assert.deepEqual(events.at(-1),['TaskAlerts.Finished',true,false,true,false])
prefs.notify=true
prefs.sound=false
taskFinished(active,{state:'error'})
assert.deepEqual(events.at(-1),['TaskAlerts.Finished',false,true,false,false])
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

require('node:test').test('close baselines ignore viewing controls, not graph edits',async()=>{
 const get=eval(js.slice(js.indexOf('function workflowFingerprint('),js.indexOf('function fitNewExample('))+
  ';({workflowFingerprint,flowCloseState})')
 const base={name:'示范',ns:[{id:1,k:'ref',x:100,y:200,src:'example.png'},
  {id:2,k:'view',x:430,y:200,direct:true,src:'example.png',albumIndex:0}],links:[[1,2,0]],groups:[]}
 const before=get.workflowFingerprint(base),after=structuredClone(base)
 Object.assign(after.ns[1],{src:'another-preview.png',albumIndex:3,advanced:true})
 after.ns[0].positiveOpen=true
 assert.equal(get.workflowFingerprint(after),before)
 after.ns[0].x++
 assert.notEqual(get.workflowFingerprint(after),before)
 after.ns[0].x--
 assert.equal(get.workflowFingerprint(after),before)
 after.ns[0].src='new.png'
 assert.notEqual(get.workflowFingerprint(after),before)
 after.ns[0].src='example.png'
 after.groups=[{name:'新分组',ids:[1,2]}]
 assert.notEqual(get.workflowFingerprint(after),before)
 assert.equal((await get.flowCloseState({graph:base,baseline:null,undo:[]})).clean,false)
 assert.equal((await get.flowCloseState({graph:{name:'新工作流',ns:[],links:[]},baseline:null,undo:[]})).clean,true)
})

eval(js.slice(js.indexOf('function persistTabs('),js.indexOf('function log('))+`
const writes=[],messages=[],active={id:'a',graph:{}},tabs=[active]
const timers=new Map()
let serial=0
const setTimeout=fn=>{timers.set(++serial,fn);return serial}
const clearTimeout=key=>timers.delete(key)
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
writes.length=0
for(let i=0;i<10;i++)saveInput()
assert.equal(timers.size,1)
assert.deepEqual(writes,[])
timers.get(serial)()
assert.deepEqual(writes,['workspace','a'])
assert.equal(timers.size,0)
saveInput();flushInput();flushInput()
assert.deepEqual(writes,['workspace','a','workspace','a'])
saveInput();save()
assert.equal(timers.size,0)
assert.equal(writes.length,6)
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
const mixed=orderedAssets([{key:'import',time:200},{key:'favorite',time:60}],[
 {id:'current',state:'done',image:'current.png',time:300},
 {id:'past',state:'error',image:'past.png',time:100},
 {id:'unfinished',state:'running',image:'unfinished.png',time:400},
 {id:'missing',state:'done',time:500}
])
assert.deepEqual(mixed.map(a=>a.key),['current','import','past','favorite'])
const selections=new Map()
assert.equal(compareReady(selections),false)
selections.set('a',{src:'a.png'})
assert.equal(compareReady(selections),false)
selections.set('text',{text:'no image'})
assert.equal(compareReady(selections),false)
selections.delete('text')
selections.set('b',{src:'b.png'})
assert.equal(compareReady(selections),true)
let shown
const openImg=(images,index,labels,options)=>{shown=options}
compareAssets(selections,{signal:new AbortController().signal})
assert.deepEqual(shown.compare.map(a=>a.src),['a.png','b.png'])
assert.deepEqual([...selections.keys()],['a','b'])
selections.set('c',{src:'c.png'})
assert.equal(compareReady(selections),false)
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

// Wires share port measurements only for this pass. Crossing routes stay local
// to previews belonging to the same generator, regardless of link order.
{
 const gen={id:1,k:'gen',x:0},near={id:2,k:'view',x:300,y:100},far={id:3,k:'view',x:800,y:100}
 const g={ns:[gen,near,far,{...gen,id:4},{...far,id:5}],links:[[1,3,0],[4,5,0],[1,2,0],[2,4,3]]}
 const isGenerator=n=>n.k==='gen',nodeWidth=()=>370,drawGroups=()=>{},highlightLinks=()=>{}
 const outputPort=(kind,input)=>input===3?-2:-1,outputColor=()=>'green'
 const x=0,y=0,z=1,svg={},measures=[]
 let drag,offset=0
 const main={getBoundingClientRect(){measures.push('main');return {left:offset,top:0}}}
 const $=key=>key==='#lines'?svg:{getBoundingClientRect(){measures.push(key);return {x:10,y:20,width:10,height:10}}}
 const lines=eval('"use strict";'+js.slice(js.indexOf('function pos('),js.indexOf('function groupBox('))+
  js.slice(js.indexOf('function lines('),js.indexOf('function highlightLinks('))+';lines')
 lines()
 assert.equal(measures.filter(m=>m==='main').length,1)
 assert.equal(measures.filter(m=>m==='#n1 [data-p="-1"]').length,1)
 assert.ok(measures.includes('#n2 [data-p="-2"]'))
 assert.deepEqual([...svg.innerHTML.matchAll(/<path d="([^"]+)"/g)].map(m=>m[1].includes(' H')),[true,false,false,false])
 offset=5
 drag={type:'wire',link:g.links[0],end:[20,30]}
 lines()
 assert.match(svg.innerHTML,/^<path d="M10 25 C[^"]+ 20 30"/)
 assert.doesNotMatch(svg.innerHTML,/ H/)
}
{
 const result={id:1,k:'view',src:'new.gif'},recent={id:2,k:'recent'},preview={id:3,k:'view',src:'old.png'}
 const copy={...preview,id:4},pinned={...copy,id:5,pinned:true},psd={id:6,k:'psd'}
 const g={ns:[copy,preview,pinned,recent,result,psd],links:[[1,4],[1,5],[2,3]]}
 const runningTab=null,recoverRebuildPair=()=>{}
 const recentImages=()=>['new.gif'],selected=new Set(),panel='',focusedId=null
 const rendered=[],bound=[],main={classList:{toggle(){}}}
 const card=n=>{rendered.push(n);return String(n.id)}
 const $=key=>key==='.modelChoice'?null:{key,querySelectorAll:()=>[]}
 const refreshCollections=root=>bound.push(root.key),refreshStyleWarnings=async()=>{},refreshUiDrafts=async()=>{}
 const hideNodeTip=()=>{},hideDepth=()=>{},localExportView=()=>{},renderRunAction=()=>{},syncPreviewURLs=()=>{}
 let saved=0,painted=0,layout=0
 const save=()=>saved++,paintFeedback=()=>painted++,buttons=()=>{},transform=()=>layout++
 const draw=eval('"use strict";'+js.slice(js.indexOf('function syncPreviewImages('),js.indexOf('function get(el)'))+';draw')
 draw(true,result)
 assert.deepEqual(rendered,[result,copy,preview])
 assert.deepEqual(bound,['#n1','#n4','#n3'])
 assert.deepEqual([copy.src,preview.src,pinned.src],['new.gif','new.gif','old.png'])
 rendered.length=0
 draw(true,psd)
 assert.deepEqual(rendered,[psd])
 assert.deepEqual([saved,painted,layout],[2,2,2])
}
// Preserve every sample even if capture ends before the next frame.
{
 const controller=new AbortController(),signal=controller.signal
 const frames=new Map(),painted=[],undo=[],q=()=>({setAttribute(){},dataset:{},focus(){}})
 let next=0
 const requestAnimationFrame=callback=>{frames.set(next,callback);return next++}
 const cancelAnimationFrame=id=>frames.delete(id)
 class ResizeObserver{observe(){} disconnect(){}}
 const marks={},pen={clearRect(){}},drawMark=(_,m)=>painted.push(structuredClone(m.points))
 const w=100,h=100,pane='paint',point=e=>[e.clientX,3],items=[{points:[[0,3]]}]
 let tool='brush',gesture={id:1}
 const start=studio.indexOf('const observer=new ResizeObserver(()=>fitPaper')
 eval(studio.slice(start,studio.indexOf(' function refresh()',start))+
  studio.slice(studio.indexOf(' marks.onpointermove='),studio.indexOf(' const inputBounds='))+'\nfunction refresh(){render()}')
 const move=clientX=>marks.onpointermove({pointerId:1,clientX})
 move(2);move(4);move(6)
 assert.equal(frames.size,1)
 assert.equal(painted.length,0)
 frames.get(0)()
 assert.deepEqual(painted,[[[0,3],[2,3],[4,3],[6,3]]])
 move(8);move(10)
 marks.onlostpointercapture({pointerId:1})
 assert.equal(frames.size,0)
 assert.deepEqual(painted[1],[[0,3],[2,3],[4,3],[6,3],[8,3],[10,3]])
 gesture={id:1};tool='arrow';items[0].points=[[0,3]]
 move(2);move(120)
 assert.deepEqual(items[0].points,[[0,3],[100,3]])
 controller.abort()
 assert.equal(frames.size,0)
}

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
 const bind=eval(js.slice(js.indexOf('function pos('),js.indexOf('\n',js.indexOf('function pos(')))+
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
  if(content==='oversize')return Response.json({error:'图片像素过多'},{status:413})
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
 const warnings=[],maxPrompts=8,isGenerator=n=>n.k==='gen'
 const ensureDepthModel=async()=>assert.fail('静态导入不应触发深度模型安装')
 eval(serviceErrorJS+
  studio.slice(studio.indexOf('async function fileImage('),studio.indexOf('function reuseGraph('))+
  studio.slice(studio.indexOf('async function saveCanvasImports('),studio.indexOf('function studioNumber('))+
  js.slice(js.indexOf('function log()'),js.indexOf('function buttons()'))+
  'function buttons(){}'+js.slice(js.indexOf('function back('),js.indexOf("$('#undo').onclick"))+
  js.slice(js.indexOf('function albumSlots('),js.indexOf('function albumSelection('))+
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
 await document.onpaste({...event,clipboardData:{files:[{type:'image/png',data:'oversize'}]}})
 assert.equal(warnings.pop(),'图片像素过多')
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
 let request,holdUi=false,finishUi
 const requests=[]
 const api=async (path,body)=>{
  assert.equal(path,'describe')
  request=body
  if(body.describeMode==='UI 复刻'){
   const done={state:'done',text:'2 行 × 2 列，Claude（海外）',preparationId:'recreated',
    uiDraft:{version:2,hasDesign:true,sourceSize:[1920,1032],uiType:body.describeUiType}}
   return holdUi?new Promise(resolve=>{finishUi=()=>resolve({...done,text:'不应替换旧稿'})}):done
  }
  if(body.fields)return new Promise(resolve=>requests.push({body,resolve}))
  return {state:'done',text:'日落'}
 }
 const {describe,descriptionState,checkStyleInputs}=eval(studio+'\nstyleModels=[{id:"test"}];({describe:(n=prompt)=>nodeAction(n,"describe",button),descriptionState,checkStyleInputs})')
 await describe()
 assert.match(request.id,/^[a-f0-9]{32}$/)
 assert.deepEqual(request,{id:request.id,src:ref.src,model:'test',effort:'low',describeRole:'整体'})
 assert.equal(prompt.text,'日落')
 const uiRecreate={...prompt,id:99,text:'',describeMode:'UI 复刻',describeField:'主体'}
 g.ns.push(uiRecreate)
 g.links.push([ref.id,uiRecreate.id,0])
 await describe(uiRecreate)
 assert.equal(request.describeMode,'UI 复刻')
 assert.equal(request.describeUiType,'自动识别')
 assert.equal(request.describeRole,undefined)
 assert.equal(request.src,ref.src)
 assert.equal(request.fields,undefined)
 assert.match(uiRecreate.text,/2 行 × 2 列/)
 assert.deepEqual(uiRecreate.preparationIds,['recreated'])
 assert.match(uiRecreate.uiDraft.sourceKey,/^[A-Za-z0-9+/]{43}=$/)
 assert.equal(uiRecreate.uiDraft.version,2)
 assert.equal(uiRecreate.uiDraft.uiType,'自动识别')
 const original=uiRecreate.text
 holdUi=true
 uiRecreate.describeUiType='桌面网页'
 const oldTypeRun=describe(uiRecreate)
 for(let i=0;i<100&&!finishUi;i++)await new Promise(r=>setTimeout(r,1))
 assert.equal(request.describeUiType,'桌面网页')
 uiRecreate.describeUiType='手机 App · Android'
 assert.equal(uiRecreate.text,original)
 finishUi();await assert.rejects(oldTypeRun,/输入已更改/)
 assert.equal(uiRecreate.text,original)
 assert.equal(uiRecreate.uiDraft.uiType,'自动识别')
 holdUi=false
 await describe(uiRecreate)
 assert.equal(request.describeUiType,'手机 App')
 assert.equal(uiRecreate.uiDraft.uiType,'手机 App')
 const check=()=>checkStyleInputs(g,[{uiChecks:[uiRecreate.id]}])
 await check()
 ref.src='data:image/png;base64,ZZZZ'
 await assert.rejects(check,/原图已变化/)
 ref.src=request.src
 g.links.pop()
 g.ns.pop()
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
 const {collectionItem,collectionKeys,updateCollection,assetStore}=eval(studio+'\n;({collectionItem,collectionKeys,updateCollection,assetStore})')
 const db={transaction(){return {objectStore:()=>({getAll:range=>({result:range})}),set oncomplete(fn){fn()}}}}
 const IDBKeyRange={bound:(from,to)=>[from,to]}
 assert.deepEqual(await assetStore(),['asset:','asset:\uffff'])
 assert.deepEqual(await assetStore('asset:node:风格:'),['asset:node:风格:','asset:node:风格:\uffff'])
 assert.equal(collectionKeys.size,0)
 await assert.rejects(assetStore('draft'),/无效的素材标识/)
 await assert.rejects(assetStore(undefined,{}),/无效的素材标识/)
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
async function testStyleGallery(){
 'use strict'
 const localStorage={},api=async()=>({catalog:null}),g={ns:[]},renderAbout=()=>{}
 const icon=()=>'',esc=String
 const {loadCatalog,useCatalog,galleryItems,readRecentStyles,rememberStyle,styleButton}=eval(
  fs.readFileSync(frontend+'/catalog.js','utf8')+'\n;({loadCatalog,useCatalog,galleryItems,readRecentStyles,rememberStyle,styleButton})')
 await loadCatalog()
 const saved=[{key:'a',name:'别名',text:'色块',tags:'配色'},{key:'b',name:'手写',text:'我的配色'}]
 const items=kind=>galleryItems(kind,saved,readRecentStyles())
 assert.match(styleButton({style:'复古旅行海报'}),/内置风格词/)
 assert.doesNotMatch(styleButton({style:'复古旅行海报'}),/<img/)
 assert.equal(items('全部').length,0)
 assert.deepEqual(items('最近使用'),[])
 const p={name:'复古旅行海报',text:'色块',kind:'原有风格',group:'版画',image:'a'.repeat(64)}
 useCatalog({version:'1',presets:[p]})
 assert.deepEqual(items('原有风格'),items('全部'))
 const [renamed,custom]=items('收藏')
 assert.equal(renamed.label,'别名')
 assert.equal(renamed.group,p.group)
 assert.equal(renamed.tags,'配色')
 assert.equal(custom.text,'我的配色')
 assert.equal(custom.name,undefined)
 for(const entry of [p,custom,renamed])rememberStyle(entry,readRecentStyles())
 assert.deepEqual(items('最近使用').map(p=>p.text),['色块','我的配色'])
 useCatalog({version:'2',presets:[{...p,text:'新描述'}]})
 assert.equal(items('最近使用')[0].text,'新描述')
 assert.equal(items('收藏')[0].text,'色块')
 assert.equal(items('收藏')[0].name,undefined)
 saved.pop()
 assert.equal(items('最近使用').length,1)
 for(let i=0;i<30;i++)rememberStyle({name:String(i)},readRecentStyles())
 assert.equal(readRecentStyles().length,24)
 localStorage.pixFlowRecentStyles='{}'
 assert.throws(readRecentStyles,/无效/)
}
async function testAssetSelection(){
 const src='data:image/png;base64,iVBORw0KGgo='
 const saved=[{key:'asset:1',type:'收藏',name:'sky',src},{key:'asset:2',type:'提示词',name:'sea'}]
 const jobs=[{id:'original',image:'sky.png',state:'done'},{id:'pending',state:'running'}]
 const search={value:''},count={},batch={querySelector:()=>count},zip={},all={},upload={}
 const grid={
  set innerHTML(html){
   this.html=html
   this.children=Array.from(html.matchAll(/data-index="(\d+)"[^]*?type="checkbox"([^>]*)>/g),m=>({
    checked:m[2].includes('checked'),closest:()=>({dataset:{index:m[1]}})
   }))
  },
  removeAttribute(key){assert.equal(key,'aria-busy')},
  querySelectorAll(){return this.children}
 }
 const elements={'.assetTabs':{children:[]},'.assetGrid':grid,'.assetBatch':batch,'[type=search]':search,'[data-do=zip]':zip,'[data-do=pickAll]':all,'[data-do=import]':upload}
 const menu={parentElement:{append(){}},replaceChildren(){}},page={append(){},addEventListener(){},querySelector:s=>elements[s]||{}}
 let handlers,warning,confirm=false,fail=false,preview,initial,loadError
 const icon=()=>'',esc=s=>s,isGif=()=>false,action=()=>'',refresh=async()=>{if(loadError)throw Error(loadError)}
 const openImg=(images,index)=>{preview={images,index}}
 const {syncPreviewURLs,openImageList}=eval('"use strict";'+js.slice(js.indexOf('const previewURLs='),js.indexOf('function previewButton('))+
  js.slice(js.indexOf('function openImageList('),js.indexOf('function openImg('))+'\n;({syncPreviewURLs,openImageList})')
 const studioPage=(title,actions,body)=>{
  initial=body
  const controller=new AbortController()
  return {page,signal:controller.signal,exit:()=>controller.abort()}
 }
 const dispatchStudio=(_,h)=>{handlers=h}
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
 const opening=openLibrary()
 assert.match(initial,/aria-busy="true"[^]*class="skeleton"/)
 assert.ok(upload.disabled)
 await opening
 assert.ok(batch.hidden&&!upload.disabled)
 const thumbnail=grid.html.match(/<img [^>]*src="([^"]+)"/)[1]
 if(Uint8Array.fromBase64)assert.match(thumbnail,/^blob:/)
 grid.children[0].checked=true;grid.onchange({target:grid.children[0]})
 assert.equal(count.textContent,'已选 1 项')
 assert.ok(!batch.hidden&&!all.disabled&&zip.hidden)
 handlers.pickAll()
 assert.equal(count.textContent,'已选 3 项')
 assert.ok(all.disabled&&grid.children.every(c=>c.checked))
 search.value='sky';search.oninput()
 assert.ok(grid.html.includes(thumbnail))
 handlers.preview(grid.children[0])
 assert.deepEqual(preview,{images:[src,'sky.png'],index:0})
 assert.equal(count.textContent,'已选 2 项')
 await handlers.deletePicked()
 assert.match(warning,/2 项.*1 条生成历史及对应原图/)
 assert.equal(saved.length,2);assert.equal(jobs.length,2)
 handlers.unpick()
 assert.ok(batch.hidden&&grid.children.every(c=>!c.checked))
 handlers.pickAll();confirm=true;fail=true
 await assert.rejects(handlers.deletePicked(),/已删除 1 项.*只读/)
 if(Uint8Array.fromBase64)await assert.rejects(fetch(thumbnail),TypeError)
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
 handlers.exit()
 saved.push({type:'导入',key:'asset:import:b',name:'other photo',src})
 const previous=grid.html
 const cancelled=openLibrary()
 handlers.exit()
 await cancelled
 assert.equal(grid.html,previous)
 await openLibrary()
 const fresh=grid.html.match(/<img [^>]*src="([^"]+)"/)[1]
 handlers.exit()
 if(Uint8Array.fromBase64)await assert.rejects(fetch(fresh),TypeError)
 loadError='失去连接'
 await openLibrary()
 assert.match(grid.html,/role="alert"[^]*失去连接/)
 assert.doesNotMatch(grid.html,/skeleton/)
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
async function testLocalFlow(){
 'use strict'
 const ref={k:'ref',id:1},view={k:'view',id:2,direct:true,format:'PNG'}
 const graph={name:'本机导出',ns:[ref,view],links:[[1,2,0]]}
 const isGif=src=>src?.endsWith('.gif')
 const requests=[]
 async function imageData(src){
  requests.push(src)
  if(src==='missing.png')throw Error('原图不可用')
  return 'data:image/png;base64,AAAA'
 }
 const {portableFlow,primaryAction,outputSize}=eval(
  js.slice(js.indexOf('async function portableFlow('),js.indexOf('async function exportFlow('))+
  js.slice(js.indexOf('function localExportView('),js.indexOf('function acceptsImage('))+
  js.slice(js.indexOf('function primaryAction('),js.indexOf('function renderRunAction('))+
  js.slice(js.indexOf('function outputSize('),js.indexOf('function renderExportSize('))+
  ';({portableFlow,primaryAction,outputSize})')
 assert.equal(primaryAction({ns:[]}).label,'从模板开始')
 assert.equal(primaryAction(graph).label,'选择原图')
 assert.equal(primaryAction({...graph,links:[]}).label,'运行工作流')
 ref.src=view.src='source.png'
 for(const format of ['PNG','JPEG','WebP']){
  view.format=format
  assert.equal(primaryAction(graph).label,'下载 '+format)
 }
 assert.deepEqual(outputSize({width:'1024',height:''},1600,900),[1024,576])
 assert.deepEqual(outputSize({width:'',height:'600'},1600,900),[1067,600])
 for(const width of ['abc','0','-1','1.5','13000'])assert.throws(()=>outputSize({width},1600,900),/整数/)
 graph.ns.push({...view,id:3,pinned:true,edit:{crop:true},generationCache:{key:'obsolete'}})
 assert.equal(primaryAction(graph).label,'运行工作流')
 const copy=await portableFlow(structuredClone(graph))
 assert.deepEqual(requests,['source.png'])
 assert.equal(ref.src,'source.png')
 assert.equal(copy.ns[0].src,'data:image/png;base64,AAAA')
 assert.equal(copy.ns[2].src,copy.ns[0].src)
 assert.deepEqual(copy.ns[2].edit,{crop:true})
 assert.equal(copy.ns[2].generationCache,undefined)
 assert.equal(copy.ns[1].src,undefined)
 graph.ns[2].src=ref.src='missing.png'
 await assert.rejects(portableFlow(structuredClone(graph)),/#1、#3/)
}
async function testExecution(){
 'use strict'
 const crypto=require('node:crypto').webcrypto,clone=structuredClone
 const active={id:'draft',feedback:new Map()},config={model:'first',effort:'',imageModel:''}
 let db=null
 const sessionStorage={},panel='',uiLayoutAvailable=true,button={classList:{add(){},remove(){}}}
 const $=()=>button,paintFeedback=()=>{},highlightLinks=()=>{},show=()=>{},transform=()=>{}
 const updated=[],draw=(persist,result)=>updated.push(result)
 const taskFinished=()=>{},renderRunAction=()=>{},refreshAccount=()=>{},requestAnimationFrame=()=>{}
 const check=async()=>true,modelValues=()=>({...config}),isGif=()=>false
 const fetch=async src=>new Response(src),read=blob=>blob.text(),setTimeout=fn=>fn()
 const messages=[],toast=message=>messages.push(message)
 const calls=[],choices=[]
 let runningTab,stop,current,tasks,jobs,scenario,checks,cancels,polls,choice
 const ask=async(title,action,value,alternative)=>{
  if(!alternative)return true
  choices.push([action,alternative])
  return choice
 }
 async function api(path,body){
  if(path==='cancel'){
   cancels++
   if(scenario==='late')throw Error('任务状态已变化')
   if(scenario==='cancel-failure')throw Error('取消服务不可用')
   return {}
  }
  if(path!=='run')throw Error(path)
  if(scenario==='rejected')throw Error('提交未受理')
  calls.push(body)
  if(scenario==='submitting')stopWorkflow()
  return {id:'job'+calls.length}
 }
 async function refresh(){
  if(!current)return
  if(++polls>10)throw Error('轮询未终止')
  const job={id:current,state:'done',image:'20261218180000000000'+calls.length+'.png'}
  if(scenario==='late'||scenario==='cancel-failure'){
   stopWorkflow();stopWorkflow()
   if(scenario==='cancel-failure'&&polls<3){job.state='running';delete job.image}
  }
  if(scenario==='submitting'){job.state=cancels?'cancel':'waiting';delete job.image}
  if(scenario==='early'&&calls.length===1){
   const first=active.graph.ns[3],second=active.graph.ns[4]
   assert.equal(active.feedback.get(5).label,'排队中')
   if(polls===1){
    assert.equal(first.src,original)
    job.state='running'
    delete job.image
   }else if(polls===2){
    assert.equal(active.feedback.get(4).phase,'busy')
    assert.equal(second.src,original)
    job.state='running'
    job.msg='正在确认用量'
   }else{
    assert.equal(first.src,job.image)
    assert.equal(active.feedback.get(4).label,'已收到图片')
    assert.equal(active.feedback.get(2).label,'正在确认用量 · 1/2')
    job.usage={input_tokens:42}
   }
  }
  if(scenario==='fail'||scenario==='fail-second'&&calls.length===2)Object.assign(job,{state:'error',msg:'模拟失败'})
  jobs=[job]
 }
 const {run,stopWorkflow,node,retryPlan}=eval(studio+'\n'+library+'\n'+
  js.slice(js.indexOf('let {kinds,'),js.indexOf('let g=blankFlow'))+
  js.slice(js.indexOf('function valid('),js.indexOf('function connect('))+
  js.slice(js.indexOf('function compile('),js.indexOf('function primaryAction('))+
  js.slice(js.indexOf('function jobError('),js.indexOf('function jobMessage('))+
  ';checkStyleInputs=async()=>{if(++checks===2&&scenario==="before-post")stopWorkflow()};({run,stopWorkflow,node,retryPlan})')
 const original='data:image/png;base64,AAAA',replacement='data:image/png;base64,BBBB'
 function reset(mode){
  scenario=mode
  calls.length=choices.length=messages.length=checks=cancels=polls=0
  config.model='first'
  active.retry=null
  const prompt={...node('text',0,0,1),text:'旧提示词'}
  const gen={...node('gen',0,0,2),batch:'2',manualRatio:true}
  const ref={...node('ref',0,0,3),src:original}
  const views=[4,5].map(id=>({...node('view',0,0,id),src:original,generationCache:{image:original,key:'old'}}))
  active.graph={name:'双图',ns:[prompt,gen,ref,...views],links:[[1,2,0],[3,2,2],[2,4,0],[2,5,0]]}
  return {prompt,gen,ref,views}
 }
 for(const mode of ['before-post','submitting','late','cancel-failure','fail']){
  const {views}=reset(mode)
  await run()
  assert.equal(calls.length,mode==='before-post'?0:1,mode)
  assert.equal(cancels,['late','submitting','cancel-failure'].includes(mode)?1:0,mode)
  assert.equal(views[1].src,original)
  assert.equal(views[1].generationCache.key,'old')
  assert.equal(active.feedback.get(5).label,'上次结果')
  if(mode==='late'||mode==='cancel-failure')assert.match(views[0].src,/1\.png$/)
  else assert.equal(views[0].src,original)
  if(mode==='late')assert.deepEqual(messages,[])
  if(mode==='cancel-failure')assert.match(messages.join(' '),/取消服务不可用/)
 }
 {
  const {views}=reset('early')
  await run()
  assert.equal(calls.length,2)
  assert.match(views[0].src,/1\.png$/)
  assert.match(views[1].src,/2\.png$/)
  assert.deepEqual(active.attempts[0].usage,{input_tokens:42})
 }
 {
  reset('fail')
  await run()
  const saved=active.retry
  scenario='rejected'
  await run({resume:true})
  assert.equal(active.retry,saved)
  db={transaction:()=>({objectStore:()=>({delete(){}})})}
  sessionStorage.flowRun=JSON.stringify({key:'running:test',requestId:'request',jobId:'job1'})
  runningTab=active
  stopWorkflow()
  runningTab=null
  const token=JSON.parse(sessionStorage.flowRun)
  assert.equal(token.stopped,true)
  scenario='done'
  await run({recovery:{...saved,...token,attempts:[]}})
  assert.equal(calls.length,1)
  assert.equal(cancels,1)
  assert.match(active.graph.ns[3].src,/1\.png$/)
  assert.equal(active.graph.ns[4].src,original)
  db=null
 }
 for(const restart of [null,false,true]){
  const {prompt,ref,gen,views}=reset('fail-second')
  await run()
  assert.equal(active.retry.jobId,'job2')
  assert.deepEqual(calls[1].workflow,{tabId:'draft',name:'双图',nodeId:2})
  assert.equal(active.feedback.get(4).phase,'done')
  assert.equal(views[1].src,original)
  prompt.text='新提示词'
  assert.match(retryPlan(active.retry,active.graph)[0].prompt,/新提示词/)
  ref.src=replacement
  assert.equal(retryPlan(active.retry,active.graph),null)
  ref.src=original
  gen.alpha='透明'
  assert.equal(retryPlan(active.retry,active.graph),null)
  gen.alpha='不透明'
  config.model='second'
  assert.equal(retryPlan(active.retry,active.graph),null)
  ref.src=replacement
  if(restart===false)Object.assign(views[0],{src:replacement,pinned:true})
  choice=restart
  scenario='done'
  await run({resume:true})
  assert.deepEqual(choices,[['按当前画布运行','沿用原批次']])
  assert.equal(calls.length,restart===null?2:restart?4:3)
  if(restart===null){
   assert.equal(active.retry.jobId,'job2')
   assert.equal(active.feedback.get(5).label,'运行失败')
   continue
  }
  const last=calls.at(-1)
  assert.equal(last.model,restart?'second':'first')
  assert.deepEqual(last.refs,[restart?replacement:original])
  assert.match(last.prompt,restart?/新提示词/:/旧提示词/)
  if(!restart){
   assert.equal(views[0].src,replacement)
   assert.match(active.feedback.get(4).label,/与本批次结果不同/)
  }
 }
 // A full run follows the fresh upstream slot, even though the old image remained visible.
 const {gen,views}=reset('fail-second')
 updated.length=0
 gen.batch='1'
 active.graph.name='🌄'.repeat(300)
 active.graph.ns.push({...node('gen',0,0,6),manualRatio:true},{...node('text',0,0,7),text:'下游'})
 active.graph.links=[[1,2,0],[2,4,0],[4,6,2],[7,6,0],[6,5,0]]
 await run()
 assert.equal(calls[0].workflow.name,'🌄'.repeat(256))
 assert.equal(calls[1].refs[0],views[0].src)
 assert.deepEqual(updated,[views[0]])
 assert.equal(views[1].src,original)
 active.graph.ns.at(-1).text='修改下游'
 scenario='done'
 await run({resume:true})
 assert.equal(choices.length,0)
 assert.equal(calls.length,3)
 assert.equal(calls[2].refs[0],views[0].src)
 assert.match(calls[2].prompt,/修改下游/)
 assert.equal(active.feedback.get(5).phase,'done')
 assert.deepEqual(updated,views)
}
async function testJobPolling(){
 'use strict'
 const previous={id:'old',state:'done'},other={id:'other',state:'waiting'}
 const job={id:'new',requestId:'request',state:'running',msg:'正在生成',time:Date.now()}
 const done={...job,state:'done',image:'new.png',usage:{output_tokens:3}}
 let jobs=[previous],current='',panel='queue',tokens
 const stop=false,tasks=[{cached:'existing'},{}],setTimeout=fn=>fn()
 const count={},$=()=>count,counts=[],list=()=>counts.push(count.textContent)
 const refreshStyleWarnings=async()=>{},showTokens=()=>{tokens=jobs[0]?.usage}
 const paths=[],messages=[]
 async function api(path){
  paths.push(path)
  switch(paths.length){
   case 1:return {items:[],total:1}
   case 2:return {items:[job,other],total:3}
   case 3:throw new TypeError('interrupted')
   case 4:return {items:[done,other],total:3}
   case 5:return {items:[],total:3}
   case 6:return [done,{...other,state:'cancel'},previous]
   case 7:return {items:[done],total:3}
   default:throw Error('unexpected poll')
  }
 }
 const {refresh,waitForJob}=eval(js.slice(js.indexOf('async function refresh('),js.indexOf('function showTokens('))+
  js.slice(js.indexOf('async function waitForJob('),js.indexOf('function resolveSource('))+
  js.slice(js.indexOf('function inProgress('),js.indexOf('function visibleJobs('))+';({refresh,waitForJob})')
 assert.equal(await waitForJob('request',message=>messages.push(message)),done)
 assert.deepEqual(paths,['jobs/request','jobs/request','jobs/new','jobs/new'])
 assert.deepEqual(messages,['正在生成','等待服务重连'])
 assert.deepEqual(jobs,[done,other,previous])
 assert.equal(tokens,done.usage)
 panel='history'
 await refresh('active')
 assert.deepEqual(paths.slice(-2),['jobs/active','jobs'])
 assert.deepEqual(counts,[1,3,2,1])
 assert.equal(jobs[1].state,'cancel')
 jobs=[jobs[1],job,previous]
 await refresh(job.id)
 assert.deepEqual(jobs,[{...other,state:'cancel'},done,previous])
}
async function testGenerationCache(){
 'use strict'
 const crypto=require('node:crypto').webcrypto
 const files=new Map([['one.png','A'],['two.png','B'],['final.png','C']])
 const requests=[]
 const fetch=async (src,{method,cache})=>{
  assert.equal(cache,'no-store')
  requests.push([src,method])
  if(files.get(src)===null)return new Response(null,{status:503})
  return new Response(method==='HEAD'?null:files.get(src),{status:files.has(src)?200:404})
 }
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
 assert.deepEqual(requests.filter(([,method])=>method==='GET'),[['two.png','GET']])
 assert.deepEqual(requests.filter(([src])=>src!=='two.png'),[['one.png','HEAD'],['final.png','HEAD']])
 files.delete('final.png')
 await hits([true,true,false])
 files.set('final.png',null)
 await assert.rejects(hits([]),/无法检查缓存图片 · 503/)
 files.set('final.png','C')
 const completed={1:['one.png']}
 const remaining=structuredClone(tasks.slice(1))
 await cachedPlan(graph,remaining,settings,undefined,completed)
 assert.deepEqual(remaining.map(t=>t.cached),['two.png','final.png'])
 assert.deepEqual(completed,{1:['one.png']})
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
 let windowsDesktop=false
 const panel='',api=async(path,data)=>({path,...data})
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
  js.slice(js.indexOf('function syncPreviewImages('),js.indexOf('function bindCards('))+
  js.slice(js.indexOf('function remember('),js.indexOf('function buttons()'))+
  js.slice(js.indexOf('function setNodeField('),js.indexOf('main.oninput='))+
  fs.readFileSync(frontend+'/actions.js','utf8')+`
  ;({call:(action,params)=>dispatchAction({action,params}),addType(){
   const extra={...nodeDefs.note,title:'新节点',fields:()=>({caption:'string'})}
   swapNodes({...activeNodes,version:'2.0.0',nodes:{...nodeDefs,extra},groups:[...nodeGroups,['新分组','plus',['extra']]]},activeNodes)
  }})`)
 const schema=await call('schema')
 assert.equal((await call('storage.set',{folder:'/tmp'})).folder,'/tmp')
 windowsDesktop=true
 assert.equal((await call('storage.set',{folder:'C:\\图 片'})).folder,'C:\\图 片')
 await assert.rejects(call('storage.set',{folder:'C:relative'}),/绝对目录/)
 windowsDesktop=false
 assert.equal(schema.nodes.length,17)
 const resolutionSchema=schema.nodes.find(n=>n.k==='resolution')
 assert.equal(resolutionSchema.defaults.resolutionTiles,'2 张')
 assert.equal(resolutionSchema.defaults.resolutionGuide,true)
 assert.equal(resolutionSchema.defaults.resolutionNative,undefined)
 assert.equal(resolutionSchema.fields.resolutionNative,undefined)
 assert.equal(resolutionSchema.fields.resolutionGuide,'boolean')
 assert.deepEqual(resolutionSchema.fields.resolutionTiles,['2 张','4 张','8 张','16 张','24 张','32 张'])
 const describeSchema=schema.nodes.find(n=>n.k==='describe')
 assert.deepEqual(describeSchema.fields.describeMode,['通用反推','UI 复刻'])
 assert.equal(describeSchema.defaults.describeMode,'通用反推')
 assert.deepEqual(describeSchema.fields.describeUiType,['自动识别','手机 App','桌面 App','手机网页','桌面网页'])
 assert.equal(describeSchema.defaults.describeUiType,'自动识别')
 for(const n of schema.nodes)assert.equal(n.outputs.some(o=>o.type==='r'),['ref','process','view'].includes(n.k))
 assert.deepEqual(schema.nodes.find(n=>n.k==='gen').fields.uiType,['无','手机 App','桌面 App','手机网页','桌面网页'])
 assert.deepEqual(schema.nodes.find(n=>n.k==='gen').fields.uiPlatform.slice(0,3),['iOS','Android','微信小程序'])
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
 const recreation={op:'node.add',k:'describe',as:'recreate',data:{describeMode:'UI 复刻',describeUiType:'桌面 App'}}
 const toCreate={...args,baseRev:(await call('inspect',{tabId:'B'})).rev,ops:[recreation]}
 await assert.rejects(call('apply',{...toCreate,ops:[{...recreation,data:{describeMode:'bad'}}]}),/字段/)
 const trial=await call('apply',{...toCreate,dryRun:true})
 assert.ok(!other.graph.ns.some(n=>n.id===trial.ids.recreate))
 const changed=await call('apply',toCreate)
 const saved=await call('inspect',{tabId:'B',id:changed.ids.recreate})
 assert.equal(saved.nodes[0].describeMode,'UI 复刻')
 assert.equal(saved.nodes[0].describeUiType,'桌面 App')
 assert.equal(saved.nodes[0].text,'')
 await assert.rejects(call('apply',{...args,baseRev:(await call('inspect',{tabId:'B'})).rev,
  ops:[{op:'node.update',id:changed.ids.recreate,data:{describeUiType:'bad'}}]}),/字段/)
 addType()
 assert.equal((await call('schema')).nodes.at(-1).fields.caption,'string')
 await call('apply',{...args,baseRev:(await call('inspect',{tabId:'B'})).rev,ops:[{op:'node.add',k:'extra',data:{caption:'热更新'}}]})
 assert.equal(other.graph.ns.at(-1).caption,'热更新')
 await assert.rejects(call('constructor'),/未知操作/)
}
Promise.all([testAgentActions(),testPreviewURLs(),testStyleProgress(),testStyleInputs(),testExecution(),testLocalFlow(),testJobPolling(),testGenerationCache(),testPaste(),testDescribe(),testCollections(),testStyleGallery(),testAssetSelection()]).then(()=>console.log('Graph tests passed'))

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

require('node:test').test('resolution continuation refreshes before asking and never resubmits a stale confirmation',async()=>{
 const source=js.slice(js.indexOf('const resolutionResuming=new Set()'),js.indexOf('function bindJobActions('))
 const id='fixture',makePlan=accepted=>({
  id,state:'error',resolutionResumeRevision:'step-'+accepted,resolutionResumeV7:true,
  resolutionResume:{accepted,total:16,remaining:16-accepted,maxCalls:(16-accepted)*3}
 })
 let jobs=[makePlan(10)],latest=makePlan(14)
 const dialogs=[],posts=[],opened=[],notices=[]
 const toast=m=>notices.push(m),show=panel=>opened.push(panel),refresh=async()=>{jobs=[latest]}
 const inProgress=j=>j.state==='waiting'||j.state==='running'
 const prepareResolutionCanvas=async()=>({source:'a'.repeat(64),views:[]})
 const ask=async message=>{dialogs.push(message);return dialogs.length===1}
 const api=async (name,body)=>{
  assert.equal(name,'resolution/resume')
  posts.push(body)
  latest=makePlan(15)
  throw Object.assign(Error('stale'),{status:409,code:'resolution-resume-stale'})
 }
 const resume=eval(source+'\n;resumeResolution')
 const a={},b={}
 await Promise.all([resume(id,a),resume(id,b)])
 assert.equal(dialogs.length,2)
 assert.match(dialogs[0],/14／16.*剩余 2 块.*最多 6 次/)
 assert.match(dialogs[1],/进度已更新.*15／16.*剩余 1 块.*最多 3 次/)
 assert.equal(posts.length,1)
 assert.equal(posts[0].revision,'step-14')
 assert.equal(posts[0].remaining,2)
 assert.deepEqual(opened,[])
 assert.deepEqual(notices,[])
 assert.equal(a.disabled,false)
})

require('node:test').test('resolution node offers only the latest compatible interrupted checkpoint',async()=>{
 const source=js.slice(js.indexOf('const resolutionResuming=new Set()'),js.indexOf('function bindJobActions('))
 const node={id:3,k:'resolution',resolutionTiles:'16 张',resolutionGuide:true}
 const active={id:'FlowA',graph:{ns:[node]}},db={}
 const config={}
 let currentSource='image',runningTab,settings={model:'m',effort:'',imageModel:''}
 const modelValues=()=>settings,inProgress=j=>j.state==='waiting'||j.state==='running'
 const sameResolutionSource=(a,b)=>a?.uri===b?.uri
 const resolutionCanvasState=()=>({uri:currentSource})
 const resolutionSourceDigest=async s=>s.uri
 const job=(id,style={})=>({
  id,state:'error',workflow:{tabId:'FlowA',nodeId:3},
  resolution:{tiles:16,neighborGuide:true},resolutionResume:{accepted:14,total:16,remaining:2,maxCalls:6},
  resolutionResumeRevision:'fresh-'+id,resolutionResumeSource:'image',resolutionResumeOptions:settings,time:+id,
  ...style
 })
 const first=job('10'),latest=job('11'),badImage=job('12',{resolutionResumeSource:'alt'}),
  otherTab=job('13',{workflow:{tabId:'FlowB',nodeId:3}}),
  noCheckpoint=job('14',{resolutionResumeRevision:undefined}),done=job('15',{state:'done',image:'already.png'})
 const native=job('17',{resolution:{tiles:16,neighborGuide:true,nativePaste:true}})
 const jobs=[first,latest,badImage,otherTab,noCheckpoint,done]
 const actions=eval(source+'\n;({paintResolutionNodeAction,resolutionNodeBusy})')
 const button={hidden:true,dataset:{},isConnected:true},el={querySelector:()=>button}
 const settled=async()=>{actions.paintResolutionNodeAction(active,node,el);await new Promise(setImmediate)}
 await settled()
 assert.equal(button.hidden,false)
 assert.equal(button.dataset.jobId,'11')
 jobs.push(native); await settled(); assert.equal(button.dataset.jobId,'17') // legacy job, normal canvas
 jobs.pop(); await settled(); assert.equal(button.dataset.jobId,'11')
 const firstBlock=job('18',{resolutionResume:{accepted:0,total:16,remaining:16,maxCalls:46}})
 jobs.push(firstBlock); await settled(); assert.equal(button.dataset.jobId,'18')
 jobs.pop(); await settled(); assert.equal(button.dataset.jobId,'11')
 node.resolutionGuide=false; await settled(); assert.equal(button.hidden,true)
 node.resolutionGuide=true; await settled(); assert.equal(button.dataset.jobId,'11')
 settings={...settings,model:'another'}; await settled(); assert.equal(button.hidden,true)
 settings={...settings,model:'m'}; config.accessMode='api'; await settled(); assert.equal(button.hidden,true)
 config.accessMode='codex'
 currentSource='alt'; await settled(); assert.equal(button.dataset.jobId,'12')
 currentSource='changed'; await settled(); assert.equal(button.hidden,true)
 currentSource='image'; jobs.push(job('16',{state:'running'}))
 await settled(); assert.equal(button.hidden,true); assert.equal(actions.resolutionNodeBusy(active,node),true)
 jobs.pop()
 node.collapsed=true; await settled(); assert.equal(button.hidden,true)
 node.collapsed=false; await settled(); assert.equal(button.dataset.jobId,'11')
})

require('node:test').test('resolution node rechecks the current image after the billing dialog',async()=>{
 const source=js.slice(js.indexOf('const resolutionResuming=new Set()'),js.indexOf('function bindJobActions('))
 const id='fixture',node={id:3,k:'resolution',resolutionTiles:'16 张',resolutionGuide:true}
 const active={id:'FlowA',graph:{ns:[node]}},db={},config={}
 const modelValues=()=>({model:'m',effort:'',imageModel:''}),inProgress=()=>false
 let jobs=[{id,state:'error',workflow:{tabId:'FlowA',nodeId:3},resolution:{tiles:16,neighborGuide:true},
  resolutionResume:{accepted:14,total:16,remaining:2,maxCalls:6},resolutionResumeRevision:'rev',resolutionResumeSource:'image',
  resolutionResumeOptions:modelValues()}],runningTab
 const refresh=async()=>{},paintFeedback=()=>{},resolutionCanvasState=()=>({})
 const notices=[],toast=msg=>notices.push(msg)
 let unchanged=true,posts=0
 const prepareResolutionCanvas=async()=>unchanged?{source:'a'.repeat(64),views:[]}:null
 const ask=async title=>{assert.match(title,/剩余 2 块/);unchanged=false;return true}
 const api=async()=>{posts++}
 await eval(source+'\n;resumeResolution')(id,{}, {tab:active,node})
 assert.equal(posts,0)
 assert.match(notices[0],/未提交续跑/)
})

require('node:test').test('new tiles are ordinary; persisted native and empty resume keep their call limits',()=>{
 const initial=eval(js.slice(js.indexOf('function resolutionRunMessage('),js.indexOf('function inProgress('))+'\n;resolutionRunMessage')
 const resume=eval(js.slice(js.indexOf('function resolutionResumeMessage('),js.indexOf('async function resumeResolution('))+'\n;resolutionResumeMessage')
 assert.match(resume({retryTile:1,accepted:0,remaining:32}),/只重绘第 1 块.*一次.*暂停/)
 assert.match(resume({retryTile:4,accepted:3,remaining:1}),/只重绘第 4 块.*自动拼合/)
 const standard={resolution:{tiles:4}},native={resolution:{tiles:4,nativePaste:true}}
 assert.match(initial('',[native],1,4),/共 4 次.*本次最多 10 次/)
 assert.match(initial('',[standard],1,4),/共 4 次.*本次最多 10 次/)
 assert.match(initial('先 8 次',[standard,native],2,8),/先 8 次.*本次最多 20 次/)
 assert.match(resume({accepted:0,total:4,remaining:4,maxCalls:10}),/重试第一块.*10 次.*可能已计入用量/)
 assert.match(resume({accepted:1,total:4,remaining:3,maxCalls:3,nativePaste:true}),/已通过的 1／4.*3 次，不自动重试/)
 assert.match(resume({accepted:4,total:4,remaining:0,maxCalls:0,nativePaste:true}),/不调用 Codex/)
})

require('node:test').test('only a missing depth model opens installation and cached models proceed immediately',async()=>{
 let info={available:true,cached:false,bytes:42},choice=false,shown=[]
 const api=async(path,body)=>{
  assert.equal(path,'libraries/size')
  assert.deepEqual(body,{name:'depth'})
  return info
 }
 const showLibraries=async model=>{shown.push(model);return choice}
 const toast=message=>assert.fail(message)
 const {ensureDepthModel,serviceError}=eval('"use strict";'+serviceErrorJS+librariesJS.slice(librariesJS.indexOf('async function ensureDepthModel('),librariesJS.indexOf('function showLibraries('))+
  '\n;({ensureDepthModel,serviceError})')
 assert.equal(await ensureDepthModel(),false)
 assert.deepEqual(shown,[info])
 choice=true
 assert.equal(await ensureDepthModel(),true)
 const failure=serviceError({code:'depth-model-required',error:'缺少模型'},400)
 assert.equal(failure.code,'depth-model-required')
 await new Promise(setImmediate)
 assert.equal(shown.length,3)
 serviceError({error:'图片格式无效'},400)
 info={available:true,cached:true}
 assert.equal(await ensureDepthModel(),true)
 info={available:false,cached:false}
 await assert.rejects(ensureDepthModel(),/组件缺失/)
 assert.equal(shown.length,3)
})

require('node:test').test('streamed resource updates require an explicit completion event',async()=>{
 let lines=[]
 const fetch=async(path,opts)=>{
  assert.equal(path,'/libraries/update')
  assert.deepEqual(JSON.parse(opts.body),{name:'depth',id:'test'})
  return new Response(lines.map(msg=>JSON.stringify(msg)+'\n').join(''))
 }
 const download=eval(serviceErrorJS+librariesJS.slice(librariesJS.indexOf('async function downloadLibrary('),librariesJS.indexOf('let installingLibrary='))+'\n;downloadLibrary')
 const progress=[]
 lines=[{started:true},{done:42,total:42}]
 await assert.rejects(download('depth','test',msg=>progress.push(msg)),/下载中断/)
 assert.deepEqual(progress,lines)
 lines.push({error:'校验失败'})
 await assert.rejects(download('depth','test',()=>{}),/校验失败/)
 lines=[{started:true},{complete:true}]
 await download('depth','test',()=>{})
})
