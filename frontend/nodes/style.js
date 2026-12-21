({
 title:"风格预设", icon:"style", color:"#f8b76f", width:314,
 output:"t", inputs:[], labels:["风格"],
 tip:"浏览预设并编辑风格描述，接到 ImageGen 的「风格」。预设的示例图不会作为参考图传入。",
 fields(){return {text:'string',style:'preset'}},
 init(n){
  setStyle(n,'01 雪山留白')
 },
 render(n,f,area){
  return styleButton(n)+area+btn('collect','收藏风格','bookmark')
 }
})
