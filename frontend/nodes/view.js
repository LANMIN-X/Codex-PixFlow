({
 title:"预览与保存", icon:"image", color:"#69dfbc", width:372,
 output:"i", inputs:["i"], labels:["输出","图片"],
 tip:"预览上游图片，点击图片可放大。展开导出设置可选择下载格式和尺寸，不改变原图。",
 fields(){return {format:['原图','PNG','JPEG','WebP'], width:'string',height:'string',compression:'string',prefix:'string'}},
 render(n,f){
  let src=n.src||(n.sample?'sample.png':'')
  const preview='<div class="preview-loading" aria-hidden="true">'+icon('gen')+'</div><div class="preview-result">'+
  (src?previewButton(src,'放大预览',n.sample?'示例图':isGif(src)?'GIF 动图':'生成结果'):'<div class="empty-preview">'+icon('image')+'等待生成</div>')+
  (n.results?.length>1?'<div class="row nodeTools toolRow">'+toolButton('prev','left','上一张')+'<span>'+(n.results.indexOf(n.src)+1)+' / '+n.results.length+'</span>'+toolButton('next','right','下一张')+'</div>':'')+'</div>'
  if(isGif(src))return preview+f('prefix','文件前缀',null,'日期时间戳')+btn('download','下载 GIF 动图','download')
  const compare=src&&n.generationCache?.image===src&&n.generationCache.before?btn('compareClean','修复前后对比','swap'):''
  return preview+compare+studioButtons(src)+editSummary(n)+
  '<details '+(n.advanced?'open':'')+'><summary>'+icon('download')+'导出设置 · '+esc(n.format)+'</summary>'+f('prefix','文件前缀',null,'日期时间戳')+f('format','格式',this.fields().format)+(n.format=='原图'?'':f('width','宽度 px',null,'自动')+f('height','高度 px',null,'自动')+(['JPEG','WebP'].includes(n.format)?f('compression','质量 1–100'):'')+'<p>双边指定时等比留边。JPEG 使用白底。</p>')+'</details>'+(src?btn('download','下载图片','download'):'')
 }
})
