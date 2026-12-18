({
 title:"批量图片", icon:"image", color:"#68d9b8", width:290,
 output:"i", inputs:[], labels:["图片"],
 tip:"直连 ImageGen 时每轮按顺序使用一张。接到预览时可切换图片，下游只读取选中的一张。",
 fields(){return {images:'images'}},
 validate(n){
  if(n.images!=null&&(!Array.isArray(n.images)||n.images.length>8||n.images.some(src=>typeof src!=='string'||!/^data:image\/(png|webp|jpeg);base64,/.test(src))))throw Error('批量图片格式无效')
 },
 render(n){
  return btn('album',n.images?.length?'重新选择 · '+n.images.length+' 张':'选择多张图片','upload')+'<p>每轮使用一张，直连参考图端口。</p>'
 }
})
