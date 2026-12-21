({
 title:"加载图片", icon:"image", color:"#68d9b8", width:290,
 output:"i", inputs:[], labels:["图片"],
 tip:"新载入的静态图按设置限制长边，保持原比例，自动转为无损 WebP。用「图片」输出图像内容，用「比例」只传宽高比。",
 fields(){return {
   src:'image',role:referenceRoles,describeFields:{multiple:descriptionFields},useGlobalModel:'boolean',model:'string',effort:'string'
  }},
 init(n){
  n.describeFields=[]
 },
 validate(n){
  if(n.describeFields!==undefined)validateScopes(n.describeFields,descriptionFields,'反推范围')
 },
 render(n,f){
  const {role,shortcut}=refAnalysisControls(g,n)
  return n.src?
    '<div class="reference">'+previewButton(n.src,'放大参考图')+editSummary(n)+studioButtons(n.src,true)+
    (role?f('role','参考用途',referenceRoles):'')+(shortcut&&!isGif(n.src)?analysisControls(n):'')+'</div>':
    '<button class="full empty-upload" data-act="upload">'+icon('upload')+'选择图片或拖入画布</button>'
 }
})
