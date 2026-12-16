// Coordinates in the model response are thousandths of the original canvas.
const weights={Light:300,Regular:400,Medium:500,Bold:700,Heavy:900}
const color=value=>({r:parseInt(value.slice(1,3),16),g:parseInt(value.slice(3,5),16),b:parseInt(value.slice(5),16)})
const point=(x,y)=>({linked:false,points:[x,y,x,y,x,y]})
const path=knots=>({open:false,operation:'exclude',fillRule:'even-odd',knots})

function geometry({kind,left:x,top:y,width:w,height:h}){
 if(kind==='rect')return [path([point(x,y),point(x+w,y),point(x+w,y+h),point(x,y+h)])]
 const rx=w/2,ry=h/2,cx=x+rx,cy=y+ry
 const dx=rx*0.55228475,dy=ry*0.55228475
 const knot=(x,y,a,b)=>({linked:true,points:[x-a,y-b,x,y,x+a,y+b]})
 return [path([knot(cx,y,dx,0),knot(x+w,cy,0,dy),knot(cx,y+h,-dx,0),knot(x,cy,0,-dy)])]
}

function fill(layer){
 const {color:start,endColor:end,angle}=layer
 if(start===end)return {type:'color',color:color(start)}
 return {type:'solid',style:'linear',name:layer.name,angle,align:true,scale:1,smoothness:0,
  colorStops:[{location:0,color:color(start)},{location:1,color:color(end)}],
  opacityStops:[{location:0,opacity:1},{location:1,opacity:1}]}
}

function paintFill(ctx,layer){
 const {width:w,height:h,color:start,endColor:end,angle}=layer
 if(start===end)return start
 const radians=angle*Math.PI/180
 const dx=Math.cos(radians),dy=-Math.sin(radians)
 const length=Math.abs(w*dx)+Math.abs(h*dy)
 const gradient=ctx.createLinearGradient((w-dx*length)/2,(h-dy*length)/2,(w+dx*length)/2,(h+dy*length)/2)
 gradient.addColorStop(0,start)
 gradient.addColorStop(1,end)
 return gradient
}

const coordinate=v=>Number.isInteger(v)&&v>=0&&v<=1000
const visible=value=>typeof value==='string'&&value.length<=2000&&/[^\s\p{Default_Ignorable_Code_Point}]/u.test(value)
const hex=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)

function normalize(layer,index,image){
 const {kind,name,detail,text,family,weight,color,endColor,angle,left,top,right,bottom,contours}=layer||{}
 const label='第 '+(index+1)+' 层'
 if(!Object.hasOwn(psdTypes,kind)||!visible(name))throw Error(label+'类型或名称无效')
 if(psdNeedsImage(kind)&&!visible(detail))throw Error(label+'缺少 ImageGen 绘制指令')
 if((kind==='text'||kind==='artText')&&!visible(text))throw Error(label+'缺少原文')
 if(kind==='text'&&(!hex(color)||!['sans','serif'].includes(family)||!Object.hasOwn(weights,weight)))
  throw Error(label+'字体或文字颜色无效')
 if(['rect','ellipse','icon'].includes(kind)&&(!hex(color)||!hex(endColor)||!Number.isInteger(angle)||Math.abs(angle)>360))
  throw Error(label+'颜色或渐变角度无效')
 if(![left,top,right,bottom].every(coordinate)||right<=left||bottom<=top)
  throw Error(label+'边界无效，左上角 ('+left+', '+top+')，右下角 ('+right+', '+bottom+')')
 if(index===0&&!['background','transparent','rect'].includes(kind))throw Error('底图类型无效：'+kind)
 if(index>0&&['background','transparent'].includes(kind))throw Error(label+'前景重复声明底图：'+kind)
 const x=Math.round(left*image.width/1000),y=Math.round(top*image.height/1000)
 const width=Math.round(right*image.width/1000)-x
 const height=Math.round(bottom*image.height/1000)-y
 if(width<1||height<1)throw Error('图层尺寸小于一个像素')
 const result={kind,name:name.trim().slice(0,100)||psdTypes[kind],detail,text,family,weight,color,endColor,angle,left:x,top:y,width,height}
 if(kind==='icon'){
  if(!Array.isArray(contours)||!contours.length||contours.length>16)throw Error(label+'缺少有效的图标轮廓')
  result.paths=contours.map(vertices=>{
   if(!Array.isArray(vertices)||vertices.length<3||vertices.length>128||
      !vertices.every(v=>coordinate(v?.x)&&coordinate(v?.y)))throw Error(label+'图标顶点无效')
   return path(vertices.map(v=>point(x+v.x*width/1000,y+v.y*height/1000)))
  })
 }
 return result
}

async function textLayer(ctx,layer){
 const {text,family,weight,width,height,left,top}=layer
 const serif=family==='serif'
 const font=serif?'SourceHanSerifSCVF-':'SourceHanSansSC-'
 const name=font+weight
 const familyName='PixFlow-'+name
 if(![...document.fonts].some(f=>f.family===familyName)){
  const face=new FontFace(familyName,'local("'+name+'")')
  try{await face.load()}catch{throw Error('请先安装字体 '+name+' 后再导出')}
  document.fonts.add(face)
 }
 ctx.font=weights[weight]+' 100px "'+(serif?'Source Han Serif SC VF':'Source Han Sans SC')+'", "'+familyName+'", '+(serif?'serif':'sans-serif')
 const m=ctx.measureText(text)
 const sx=width/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft)
 const sy=height/(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)
 if(!Number.isFinite(sx+sy))throw Error('无法排版文字「'+text+'」')
 const x=m.actualBoundingBoxLeft*sx,y=m.actualBoundingBoxAscent*sy
 ctx.fillStyle=layer.color
 ctx.setTransform(sx,0,0,sy,x,y)
 ctx.fillText(text,0,0)
 return {text,transform:[sx/sy,0,0,1,left+x,top+y],style:{font:{name},fontSize:100*sy,fillColor:color(layer.color)}}
}

function drawVector(ctx,layer){
 const paths=layer.paths||geometry(layer)
 ctx.fillStyle=paintFill(ctx,layer)
 ctx.save()
 ctx.translate(-layer.left,-layer.top)
 ctx.beginPath()
 for(const {knots} of paths){
  const last=knots.at(-1).points
  ctx.moveTo(last[2],last[3])
  let prev=last
  for(const {points:p} of knots){
   ctx.bezierCurveTo(prev[4],prev[5],p[0],p[1],p[2],p[3])
   prev=p
  }
  ctx.closePath()
 }
 ctx.restore()
 ctx.fill('evenodd')
 return {vectorMask:{paths},vectorFill:fill(layer)}
}

function alphaBounds(canvas){
 const {width:w,height:h}=canvas
 const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data
 let left=w,top=h,right=-1,bottom=-1,clear=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  if(pixels[(y*w+x)*4+3]<8){clear++;continue}
  left=Math.min(left,x);right=Math.max(right,x)
  top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 if(!clear||right<0)return null
 return [left,top,right-left+1,bottom-top+1]
}

function uniqueTextLayers(layers){
 const seen=new Set()
 return layers.filter(layer=>{
  if(layer.kind!=='text')return true
  if(!visible(layer.text))return false
  const {text,left,top,width,height,family,weight,color}=layer
  const key=JSON.stringify([text,left,top,width,height,family,weight,color])
  if(seen.has(key))return false
  seen.add(key)
  return true
 })
}

async function assemble(layout,report){
 const {writePsd}=await import('./vendor/psd-writer.js')
 const canvas=surface(layout.width,layout.height)
 const composite=canvas.getContext('2d'),children=[]
 let lastPaint=performance.now()
 for(const [index,layer] of layout.layers.entries()){
  const {left,top,width,height,name,kind}=layer
  report('合成图层 '+(index+1)+'/'+layout.layers.length+' · '+name)
  if(performance.now()-lastPaint>50){
   await new Promise(resolve=>setTimeout(resolve,16))
   lastPaint=performance.now()
  }
  if(kind==='transparent')continue
  const part=surface(width,height),ctx=part.getContext('2d')
  const child={left,top,name,canvas:part}
  if(kind==='text')child.text=await textLayer(ctx,layer)
  else if(psdNeedsImage(kind)){
   if(!layer.image)throw Error('「'+name+'」尚未生成')
   const response=await fetch(layer.image)
   if(!response.ok)throw Error('无法读取素材「'+name+'」')
   const bitmap=await createImageBitmap(await response.blob())
   try{
    if(kind==='background')ctx.drawImage(bitmap,0,0,width,height)
    else{
     const asset=surface(bitmap.width,bitmap.height)
     asset.getContext('2d').drawImage(bitmap,0,0)
     const bounds=alphaBounds(asset)
     if(!bounds)throw Error('「'+name+'」没有有效透明背景，请重新生成该层')
     ctx.drawImage(bitmap,...bounds,0,0,width,height)
    }
   }finally{bitmap.close()}
  }else Object.assign(child,drawVector(ctx,layer))
  composite.drawImage(part,left,top)
  children.push(child)
 }
 report('写入 PSD 文件')
 await new Promise(resolve=>setTimeout(resolve,20))
 return new Blob([writePsd({width:canvas.width,height:canvas.height,canvas,children},{noBackground:true})],{type:'image/vnd.adobe.photoshop'})
}

async function fingerprint(src){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(src))
 return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}

function taskFor(layer,index,layout,src,id){
 const {left,top,width,height,name,detail,kind}=layer
 const location='原图画布 '+layout.width+'×'+layout.height+'，左上角为原点。'
 const background=kind==='background'
 const instruction=background?
  '仅绘制全画布干净底图。移除以下前景并补全被遮挡区域：'+layout.layers.slice(1).map(l=>l.name).join('、')+'。':
  '仅绘制原图中 x='+left+'、y='+top+'、宽 '+width+'、高 '+height+' 的「'+name+'」。保持比例、方向、光照，补全被遮挡部分。单独居中，四周少量透明留白，真实透明 alpha 通道，禁止棋盘格和底色。'
 const constraints=kind==='artText'?'只绘制这一组艺术字，逐字保留原文：'+layer.text:'不要绘制任何文字、坐标、标签或其他图层。'
 const excluded=background?[]:layout.layers.filter((l,i)=>i!==index&&l.kind==='asset'&&
  l.left<left+width&&l.left+l.width>left&&l.top<top+height&&l.top+l.height>top).map(l=>l.name)
 const isolation=excluded.length?'以下重叠元素已有独立图层，绝对不要画入当前素材：'+excluded.join('、')+'。仅补全目标本身。':''
 const prompt=location+instruction+'\n'+detail+'\n'+isolation+constraints
 return {id,layerIndex:index,layoutId:layout.id,alpha:!background,prompt,sources:[src]}
}

async function savePsd(blob,report){
 const name='PixFlow-'+Date.now()+'.psd'
 if(!window.mygo?.on){
  saveBlob(blob,name)
  report('已请求浏览器下载 · '+name,'done')
  return
 }
 report('选择 PSD 保存位置')
 const url=URL.createObjectURL(blob)
 let off,timer
 try{
  const path=await new Promise((resolve,reject)=>{
   off=window.mygo.on('psd-save',result=>{
    if(result.url!==url)return
    if(result.error)reject(Error(result.error))
    else resolve(result.path)
   })
   timer=setTimeout(()=>reject(Error('未收到保存结果，请检查目标文件夹')),600000)
   download(url,name)
  })
  if(!path)return report('已取消保存','cancel')
  report('已保存 · '+path,'done')
  toast('PSD 已保存到 '+path)
 }finally{
  clearTimeout(timer)
  off?.()
  URL.revokeObjectURL(url)
 }
}

export async function psdAction(n,action,source,index,report){
 const owner=active,src=source()
 if(!src||isGif(src))throw Error('请连接一张已有的静态图片')
 const data=await imageData(src)
 const hash=await fingerprint(data)
 function checkSource(){
  if(!tabs.includes(owner)||!owner.graph.ns.includes(n)||source()!==src)throw Error('图片或节点已变化，请重新操作')
 }
 checkSource()
 if(action==='analyzePsd'){
  report('等待确认')
  if(!await ask('将原图提交给 Codex 分析图层和排版，消耗一次模型调用。已有拆层方案会被替换。','分析图层'))return
  checkSource()
  report('检查图片尺寸')
  const image=await loadBitmap(data)
  checkSize(image.width,image.height)
  report('Codex 分析图层与排版')
  const result=await api('assist',{mode:'psd',src:data,...nodeModelSettings(n)})
  report('校验图层清单')
  checkSource()
  if(!Array.isArray(result?.layers)||result.layers.length<2||result.layers.length>64)throw Error('图层清单无效，请重新分析')
  const layers=uniqueTextLayers(result.layers.filter(l=>l?.kind!=='text'||visible(l.text)).map((layer,i)=>normalize(layer,i,image)))
  if(layers.length<2)throw Error('清单中没有可见的前景层')
  const pixels=layers.reduce((sum,l)=>sum+l.width*l.height,0)
  if(pixels>64000000)throw Error('图层总面积超过 6400 万像素，请缩小图片后重试')
  if(active===owner)log()
  n.psd={version:psdVersion,preparationId:result.preparationId,id:crypto.randomUUID(),hash,width:image.width,height:image.height,layers}
  report('分析完成 · '+layers.length+' 层','done')
  if(active===owner)draw()
  else persistTabs(owner)
  return
 }
 const layout=n.psd
 if(layout?.version!==psdVersion)throw Error('旧版拆层清单需要重新分析')
 if(layout?.hash!==hash)throw Error('输入图片已更换，请重新分析图层')
 if(action==='exportPsd'){
  report('准备导出 PSD')
  const layers=uniqueTextLayers(layout.layers)
  const blob=await assemble({...layout,layers},report)
  checkSource()
  await savePsd(blob,report)
  return
 }
 const plan=[]
 layout.layers.forEach((layer,i)=>{
  if(!psdNeedsImage(layer.kind))return
  if(index==null?!!layer.image:i!==index)return
  const task=taskFor(layer,i,layout,src,n.id)
  if(layout.preparationId)task.preparationIds=[layout.preparationId]
  plan.push(task)
 })
 if(!plan.length)throw Error('没有待生成的图层')
 await run({target:n.id,prepared:plan,owner})
}
