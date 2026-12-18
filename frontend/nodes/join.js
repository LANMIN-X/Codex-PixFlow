({
 title:"合并文本", icon:"plus", color:"#80c8ff", width:255,
 output:"t", inputs:["t","t"], labels:["文本","文本 A","文本 B"],
 tip:"先读文本 A，再读文本 B，用选定的分隔符合并。每个输入都可以连接多条文字。",
 fields(){return {sep:['换行','逗号','空格','无']}},
 read(n,read){
  const sep=({换行:'\n',逗号:'，',空格:' ',无:''})[n.sep]
  return [0,1].map(p=>read(p,sep)).filter(Boolean).join(sep)
 },
 render(n,f){
  return f('sep','分隔符',this.fields().sep)
 }
})
