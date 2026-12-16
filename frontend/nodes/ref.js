({
 title:"加载图片", icon:"image", color:"#68d9b8", width:290,
 output:"i", inputs:[], labels:["图片"],
 tip:"新载入的静态图等比缩小至长边不超过 2000 像素，转为 WebP。用「图片」输出图像内容，用「比例」只传宽高比。",
 init(n){
  n.describeFields=[]
 },
 validate(n){
  if(n.describeFields!==undefined)validateScopes(n.describeFields,descriptionFields,'反推范围')
 },
 render(n,f){
  return n.src?
    '<div class="reference">'+previewButton(n.src,'放大参考图')+editSummary(n)+studioButtons(n.src,true)+
    f('role','参考用途',referenceRoles)+(isGif(n.src)?'':analysisControls(n))+'</div>':
    '<button class="full empty-upload" data-act="upload">'+icon('upload')+'选择图片或拖入画布</button>'
 }
})
