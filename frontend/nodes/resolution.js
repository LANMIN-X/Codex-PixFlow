({
 title:'重构分辨率', icon:'stitch', color:'#68d9b8', width:322,
 output:'i', inputs:['i'], labels:['拼合结果','原图'],
 tip:'分块重绘一张静态图。用模型回图拼合，按实际可用像素导出。',
 fields(){return {resolutionTiles:['2 张','4 张','8 张','16 张','24 张','32 张'],resolutionGuide:'boolean',focusProtection:'boolean',execution:['自动缓存','始终生成','复用预览','停用']}},
 init(n){n.resolutionTiles='2 张';n.resolutionGuide=true;n.focusProtection=true},
 validate(n){
  if(n.focusProtection!==undefined&&typeof n.focusProtection!=='boolean')throw Error('虚焦保护选项无效')
  if(n.resolutionGuide!==undefined&&typeof n.resolutionGuide!=='boolean')throw Error('邻边参考选项无效')
  if(+n.batch!==1||!['请选择',...this.fields().resolutionTiles].includes(n.resolutionTiles))
   throw Error('重构分辨率设置无效，只支持单张输出')
 },
 build(n,{batchSources,invalid}){
  if(n.resolutionTiles==='请选择')invalid('旧版节点已迁移，请先选择分块数量')
  if(batchSources.length!==1)invalid('请连接一张静态原图')
  if(typeof batchSources[0]==='string'&&isGif(batchSources[0]))invalid('重构分辨率仅支持静态图')
  const tiles=parseInt(n.resolutionTiles,10)
  return {id:n.id,resolution:{tiles,neighborGuide:n.resolutionGuide!==false,focusProtection:n.focusProtection!==false},
   prompt:'分块重绘 · '+n.resolutionTiles,alpha:false,sources:batchSources}
 },
 render(n,f){
  return f('resolutionTiles','分块数量',this.fields().resolutionTiles,'',value=>value.replace(' 张',' 块'))+
   '<label class="row detail-check" title="只参考可信相邻块的重叠带，不增加生图次数">邻边参考<input type="checkbox" data-resolution-guide'+(n.resolutionGuide!==false?' checked':'')+'></label>'+
   '<label class="row detail-check" title="仅在回片与原图的虚焦结构明显冲突时，优先选可信回片，必要时局部混入原图低频。关闭后 V7 只用回片。">虚焦保护<input type="checkbox" data-focus-protection'+(n.focusProtection!==false?' checked':'')+'></label>'+
   '<button class="btn generate" data-act="generate">'+icon('gen')+'重绘并拼合</button>'
 }
})
