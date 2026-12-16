({
 title:"最近生成", icon:"clock", color:"#68d9b8", width:255,
 output:"i", inputs:[], labels:["图片"],
 tip:"参考图和反推、风格提取按从旧到新的顺序取图。比例、预览及其他单图输入取最新一张。",
 validate(n){
  if(n.last!=null&&(!Number.isInteger(+n.last)||+n.last<1||+n.last>5))throw Error('最近生成张数范围 1–5')
 },
 render(n,f){
  return f('last','最近张数',['1','2','3','4','5'])+'<p>按生成时间从旧到新排列</p>'
 }
})
