({
 title:"条件分支", icon:"plus", color:"#80c8ff", width:270,
 output:"t", inputs:["t","t"], labels:["文本","文本 A","文本 B"],
 tip:"选择输出文本 A 或 B。使用「优先 A，空时 B」时，只有 A 为空才会读取 B。",
 fields(){return {condition:['优先 A，空时 B','A','B']}},
 read(n,read){
  if(n.condition==='B')return read(1)
  return read(0)||(n.condition==='A'?'':read(1))
 },
 render(n,f){
  return f('condition','选择分支',this.fields().condition)
 }
})
