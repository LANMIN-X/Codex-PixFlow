({
 title:"反推提示词", icon:"text", color:"#80c8ff", width:314,
 output:"t", inputs:["i"], labels:["提示词","图片"],
 tip:"从图片反推可编辑的提示词。UI 复刻保留组件位置、行列和可辨原文；下游只会收到文字。",
 fields(){return {
   text:'string',describeMode:describeModes,describeUiType:describeUiTypes,describeField:descriptionOutputs,describeRole:referenceRoles,useGlobalModel:'boolean',model:'string',effort:'string'
  }},
 init(n){
  n.describeMode=describeModes[0]
  n.describeUiType=describeUiTypes[0]
  n.describeField='全部'
  n.describeRole=null
  n.fromImage=false
 },
 validate(n){
  if(n.describeMode!==undefined&&!describeModes.includes(n.describeMode))throw Error('反推模式无效')
  if(n.describeUiType!==undefined&&!describeUiTypes.includes(n.describeUiType))throw Error('UI 类型无效')
  if(n.describeRole!=null&&!referenceRoles.includes(n.describeRole))throw Error('反推用途无效')
  if(n.fromImage!==undefined&&typeof n.fromImage!=='boolean')throw Error('反推来源无效')
  if(n.describeField!==undefined&&!descriptionOutputs.includes(n.describeField))throw Error('反推范围无效')
  if(n.uiDraft!==undefined){
   const d=n.uiDraft
   if(d?.version!==2||!(/^[A-Za-z0-9+/]{43}=$/).test(d.sourceKey)||typeof d.hasDesign!=='boolean'||
    !(d.sourceSize===null||Array.isArray(d.sourceSize)&&d.sourceSize.length===2&&d.sourceSize.every(v=>Number.isInteger(v)&&v>0))||
    !Number.isSafeInteger(d.updatedAt)||d.uiType!==undefined&&!describeUiTypes.includes(d.uiType))throw Error('UI 复刻的规范记录无效')
  }
 },
 render(n,f,area){
  const recreate=n.describeMode==='UI 复刻'
  return '<div class="recipeNode">'+f('describeMode','反推模式',describeModes)+
   (recreate?f('describeUiType','UI 类型',describeUiTypes)+
    (uiDraftTypeChanged(n)?'<p role="status" data-ui-type-warning>类型已更改，重新反推才会更新旧稿。</p>':
    '<p>以原图为准，只输出提示词。</p>'):
    f('describeField','反推范围',descriptionOutputs))+analysisControls(n)+area+'</div>'
 }
})
