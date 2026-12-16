({
 title:"图片处理", icon:"image", color:"#68d9b8", width:322,
 output:"i", inputs:["i"], labels:["编辑结果","图片"],
 tip:"打开上游图片进行编辑。点击「应用」保存编辑结果，再从右侧连接下游。",
 render(n){
  return (n.src?previewButton(n.src,'预览编辑结果')+editSummary(n)+btn('process','继续编辑','edit'):'')+
    (!n.src||hasImageInput(g,n)?btn('processInput',n.src?'从当前输入图重新编辑':'编辑输入图','edit'):'')+
    '<p>点击「应用」更新输出。更换上游后可从当前输入图重新编辑。</p>'
 }
})
