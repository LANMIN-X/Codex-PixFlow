({
 title:"便签", icon:"text", color:"#f6d67d", width:260,
 output:"", inputs:[], labels:[""],
 tip:"记录思路或操作说明。便签只在画布上显示，不参与生成。",
 fields(){return {text:'string'}},
 render(n,f,area){
  return area
 }
})
