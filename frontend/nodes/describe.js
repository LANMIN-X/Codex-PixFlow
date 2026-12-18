({
 title:"反推提示词", icon:"text", color:"#80c8ff", width:314,
 output:"t", inputs:["i"], labels:["提示词","图片"],
 tip:"从连接的图片反推文字。点击「反推提示词」后可编辑结果，下游只会收到文字。",
 fields(){return {
   text:'string',describeField:descriptionOutputs,describeRole:referenceRoles,useGlobalModel:'boolean',model:'string',effort:'string'
  }},
 init(n){
  n.describeField='全部'
  n.describeRole=null
  n.fromImage=false
 },
 validate(n){
  if(n.describeRole!=null&&!referenceRoles.includes(n.describeRole))throw Error('反推用途无效')
  if(n.fromImage!==undefined&&typeof n.fromImage!=='boolean')throw Error('反推来源无效')
  if(n.describeField!==undefined&&!descriptionOutputs.includes(n.describeField))throw Error('反推范围无效')
 },
 render(n,f,area){
  return '<div class="recipeNode">'+analysisControls(n)+area+'</div>'
 }
})
