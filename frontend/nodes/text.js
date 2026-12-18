({
 title:"提示词", icon:"text", color:"#80c8ff", width:314,
 output:"t", inputs:[], labels:["提示词"],
 tip:"写下主体、动作和场景，接到 ImageGen 的「提示词」。展开正向和反向提示词可以补充要求。",
 fields(){return {text:'string'}},
 render(n,f,area){
  return area+'<div class="nodeTools toolRow">'+toolButton('polish','gen','优化','优化提示词')+
    toolButton('translate','translate','翻译','翻译提示词')+toolButton('collect','bookmark','收藏','收藏提示词')+'</div>'+'<div class="row"><span class="hint copyable" role="status"></span><span class="len">'+n.text.length+' 字</span></div>'
 }
})
