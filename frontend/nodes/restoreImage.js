({
 title:"画质重建", icon:"refresh", color:"#68d9b8", width:324,
 output:"i", inputs:["i"], labels:["图片","待修复图"],
 tip:"自动跟随待修复图的比例，保留模型返回的像素尺寸。比例不符时显示原图和生成图的尺寸。",
 fields(){return {execution:['始终生成','复用预览','停用'], depthLevels:{blur:'1–10',outline:'1–10'},keep:'string',preserveDetail:'boolean'}},
 init(n){
  n.depthLevels=defaultDepth()
  n.preserveDetail=false
 },
 validate(n){
  if(n.preserveDetail!==undefined&&typeof n.preserveDetail!=='boolean')throw Error('保留细节选项无效')
  if(Object.keys(depthLabels).some(key=>{
   const v=n.depthLevels?.[key]
   return !Number.isInteger(v)||v<1||v>10
  }))throw Error('模糊和描边强度无效')
 },
 build(n,{batchSources}){
  const guide='三张参考图来自同一画面，按相同位置对齐。图 1 是模糊彩色原图，作为构图、配色、人物外观、光影和材质的主要依据；图 2 是相对深度图，近亮远暗，只参考前后层次；图 3 是白底深色描边，用来校准轮廓、五官、肢体姿态、物体边界和文字位置。保持原画幅、动作和布局，重建清晰自然的细节。只输出一张完整彩色图，不保留模糊、描边、深度效果或拼图。'
  const prompt=[guide,'重建一张干净自然的高质量图像。清除多轮生成造成的杂色、颗粒堆积、重复伪纹理和锐化光晕。不要假细节与压缩伪影。保留真实纹理、原有风格和清晰边缘，不磨皮，不新增元素。',n.keep&&'必须保留：'+n.keep].filter(Boolean).join('\n')
  return {id:n.id,rebuild:'depthImage',depthLevels:n.depthLevels,...(n.preserveDetail?{preserveDetail:true}:{}),prompt,alpha:false,sources:batchSources}
 },
 render(n,f){
  return Object.entries(depthLabels).map(([key,label])=>
   '<label class="row depth-level">'+label+'<input type="range" min="1" max="10" data-depth="'+key+'" aria-label="'+label+'" value="'+n.depthLevels[key]+'"><output>'+n.depthLevels[key]+'</output></label>').join('')+
  '<label class="row detail-check">保留细节<input type="checkbox" data-preserve-detail'+(n.preserveDetail?' checked':'')+'></label>'+
  f('keep','保留内容',null,'如人物五官、文字排版')+
  '<details '+(n.advanced?'open':'')+'><summary>'+icon('settings')+'高级选项</summary>'+
  f('execution','执行方式',this.fields().execution)+'</details>'+
  '<button class="btn generate" data-act="generate">'+icon('gen')+'重建图片</button>'
 }
})
