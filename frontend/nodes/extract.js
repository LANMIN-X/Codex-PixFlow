({
 title:"风格迁移与提取", icon:"style", color:"#f8b76f", width:388,
 output:"t", inputs:["i"], labels:["风格","风格图"],
 tip:"从图片提取风格词和可选的七色色卡。勾选「媒介」可区分平面插画与立体渲染。输出为文字。",
 fields(){return {
   src:'image',text:'string',scope:{multiple:scopeOptions},focus:'string',useGlobalModel:'boolean',model:'string',effort:'string'
  }},
 init(n){
  n.scope=defaultScope.slice()
  n.focus=''
 },
 validate(n){
  if(n.styleSourceKey!==undefined&&n.styleSourceKey!=='unknown'&&(typeof n.styleSourceKey!=='string'||!/^[A-Za-z0-9+/]{43}=$/.test(n.styleSourceKey)))throw Error('风格图来源记录无效')
  if(n.focus!==undefined&&(typeof n.focus!=='string'||n.focus.length>200))throw Error('提取内容无效')
  if(n.scope!==undefined)validateScopes(n.scope,scopeOptions,'提取范围')
 },
 render(n){
  return styleCard(n,g.links.filter(([,id])=>id===n.id).length,g.links.some(([a,b,p])=>a===n.id&&p===1&&N(b).k==='gen'))
 }
})
