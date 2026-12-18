({
 title:"提示词列表", icon:"text", color:"#80c8ff", width:340,
 output:"t", inputs:["i"], labels:["提示词","参考图 1"],
 tip:"每条可通过左侧绿色接点连接多张参考图。直连 ImageGen 的「提示词」时每轮只用对应条目的图片，生成器的参考图由各轮共用。",
 fields(){return {prompts:'strings'}},
 init(n){
  delete n.text
  n.prompts=['']
 },
 validate(n){
  if(!Array.isArray(n.prompts)||!n.prompts.length||n.prompts.length>maxPrompts||n.prompts.some(p=>typeof p!=='string'))throw Error('提示词列表需要 1–'+maxPrompts+' 条文本')
 },
 render(n){
  return n.collapsed?'':promptList(n)
 }
})
