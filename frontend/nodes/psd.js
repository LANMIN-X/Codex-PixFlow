({
 title:"PSD 拆层", icon:"download", color:"#68d9b8", width:350,
 output:"", inputs:["i"], labels:["","原图"],
 tip:"分析静态图片中的文字、形状和图像图层。补齐所需素材后，可导出分层 PSD。",
 fields(){return {useGlobalModel:'boolean',model:'string',effort:'string'}},
 render(n){
  return nodeModelControls(n)+psdCard(n)
 }
})
