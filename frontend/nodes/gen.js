({
 title:"ImageGen", icon:"gen", color:"var(--primary)", width:298,
 output:"i", inputs:["t","t","i","r","t","t"], labels:["图片","提示词","风格","参考图","比例","保留内容","避免内容"],
 tip:"按提示词生成或编辑图片。需要图片内容时连接「参考图」，只想沿用画幅时连接「比例」。",
 fields(){return {
   outputType:['静态图','GIF 动图'],
   gifMethod:['本地合成','Codex 直出'],
   quality:['自动','高','中','低'],
   alpha:['不透明','透明'],
   execution:['自动缓存','始终生成','复用预览','停用'],
   mode:['自动','生成','编辑'],ratio:ratioOptions,custom:'string',batch:Array.from({length:maxPrompts},(_,i)=>String(i+1)),
   frames:Array.from({length:15},(_,i)=>String(i+2)),duration:'string',keep:'string',avoid:'string',
   uiType:['无',...Object.keys(uiPlatforms)],uiPlatform:Object.values(uiPlatforms).flat(),uiDensity:Object.keys(uiDensity),
   uiCopy,uiText:'string',uiRatio:ratioOptions,uiPixels:'string',uiSmart:'boolean',uiExact:'boolean'
  }},
 validate(n){
  if(n.manualRatio!==undefined&&typeof n.manualRatio!=='boolean')throw Error('构图比例选择无效')
  const {type,platform}=uiDesignSelection(n)
  if(type!==undefined&&!['无',...Object.keys(uiPlatforms)].includes(type))throw Error('设计规范无效')
  if(platform!==undefined&&!uiPlatforms[type]?.includes(platform))throw Error('界面平台无效')
  if(n.uiDensity!==undefined&&!Object.keys(uiDensity).includes(n.uiDensity))throw Error('信息密度无效')
  if(n.uiCopy!==undefined&&!uiCopy.includes(copyMode(n)))throw Error('文案模式无效')
  if(n.uiRatio!==undefined&&!ratioOptions.includes(n.uiRatio))throw Error('UI 构图比例无效')
  if(n.uiPixels!==undefined&&typeof n.uiPixels!=='string')throw Error('输出尺寸无效')
  if((n.uiText!==undefined&&typeof n.uiText!=='string')||(n.uiSmart!==undefined&&typeof n.uiSmart!=='boolean'))throw Error('UI 设计参数无效')
  if(n.uiExact!==undefined&&typeof n.uiExact!=='boolean')throw Error('精准文字开关无效')
 },
 build(n,{ui,recreate,originalDesign,draft,draftMode,sources,edits,roles,layoutRoles,selectedRatio,ratioFrom,iteration,batchSources,invalid,inputs,portText,imageInputs,find,batchItem}){
  if(ui&&n.uiSmart&&sources.length>=maxReferences)invalid('智能 UI 规划需要一个参考图位置，请保留最多 '+(maxReferences-1)+' 张参考图')
  const ratio=!ui&&edits.length?'自动':selectedRatio
  if(ratio==='参考图'&&!sources.length)invalid('请选择参考图或切换构图比例')
  const custom=ui?n.uiPixels:n.custom
  if(ratio==='自定义'&&!custom?.trim())invalid(ui?'请填写自定义比例':'请填写自定义尺寸')
  const ratioText=ratio==='自定义'?custom.trim():ratio
  const dimensions=ratioText?.match(/^(\d+)\s*[xX×*：:]\s*(\d+)$/)
  let targetRatio,outputSize,ratioSource
  if(ratioFrom!=null){
   ratioSource=imageInputs(find(ratioFrom),true)[0]
  }else if(ui&&ratio!=='自动'&&ratio!=='参考图'){
   if(!dimensions)invalid('请输入宽高比，如 9:16 或 658×1553')
   targetRatio=dimensions.slice(1).map(Number)
   if(targetRatio.some(v=>v<1||v>12000))invalid('比例两边须为 1–12000 的整数')
  }else if(!ui&&ratio==='自定义'&&n.outputType!=='GIF 动图'&&dimensions&&!/[:：]/.test(ratioText)){
   outputSize=dimensions.slice(1).map(Number)
   const [w,h]=outputSize
   if(!w||!h||Math.max(w,h)>12000||w*h>32000000)invalid('输出宽高须为 1–12000，总计不超过 3200 万像素')
  }
  if(sources.length>maxReferences)invalid('每次最多使用 '+maxReferences+' 张参考图，含共用图和最近生成的图片')
  const terms={positive:new Set(),negative:new Set(),preparations:new Set(),styles:new Map()}
  const subject=portText(n,0,iteration,terms)
  if(!subject&&!edits.length)invalid('请连接非空提示词',inputs(n,0)[0])
  const style=portText(n,1,iteration,terms,'，')
  const keep=[n.keep,portText(n,4,iteration,terms,'，')].filter(Boolean).join('，')
  // Keep words from the avoid port out of the UI's positive instructions.
  const {positive,negative}=terms
  const inclusion=positive.size?'\n正向提示词（画面要求）：'+[...positive].join('、'):''
  const avoid=[n.avoid,portText(n,5,iteration,terms,'，')].filter(Boolean).join('，')
  const source=[edits.length?'编辑图片':n.mode!='自动'?n.mode+'图片':'',
   recreate&&('UI 复刻：保留原图的组件位置、行列、条目数量及可辨原文，不重新排版，不补写。'+
    (originalDesign?'按下文【原图设计规范】优先锁定字号、行高、颜色、字重、间距和图标框。':'')+
    '图标等比置入原框，不拉伸；不添加原图没有的分隔线，原有单行不改为多行。'),
   subject,...roles,...layoutRoles,...edits,style&&'风格：'+style,!ui&&ratio&&ratio!='自动'&&'画面比例或尺寸：'+(ratio=='自定义'?n.custom:ratio=='参考图'?'保持第一张参考图的宽高比':ratio),n.quality!='自动'&&'画质：'+n.quality,keep&&'保持不变：'+keep,avoid&&'避免：'+avoid].filter(Boolean).join('\n')
  const guidance=terms.familySafe?'\n如画面中有人物，请采用得体的日常着装、自然的姿态与互动，避免性暗示。':''
  const exclusion=guidance+(negative.size?'\n反向提示词（画面中请避免）：'+[...negative].join('、'):'')
  const input=ui?{prompt:[uiBrief(n,ui,sources.length>0,subject),...layoutRoles].join('\n')+inclusion+exclusion,uiSource:source+exclusion}:{prompt:source+exclusion}
  if(terms.familySafe)input.contentReview=true
  if(terms.preparations.size)input.preparationIds=[...terms.preparations]
  if(terms.styles.size)input.styleInputs=[...terms.styles]
  const task={id:n.id,alpha:n.alpha=='透明',...input,sources:batchSources}
  if(recreate)task.uiTask={kind:'recreate',spec:draftMode,version:draft?.uiDraft?.version??null}
  else if(ui)task.uiTask={kind:'design',profile:ui.type}
  if(draft?.uiDraft&&draftMode!=='manual')task.uiChecks=[draft.id]
  if(n.uiExact&&(ui||recreate)){
   if(sources.length)invalid('本地精准文字不使用参考图，请断开参考图或关闭精准文字')
   if(task.alpha||task.contentReview)invalid('精准文字需要不透明背景，且不支持额外内容检查')
   task.uiExact=true
   if(recreate){
    if(draftMode!=='original'||!draft?.uiDraft?.flatPlan)invalid('此稿没有可完整绘制的平面排版。请重新反推，或关闭精准文字')
    task.uiPlan={plan:draft.uiDraft.flatPlan,sourceSize:draft.uiDraft.sourceSize}
   }
  }
  if(targetRatio)task.targetRatio=targetRatio
  if(outputSize)task.outputSize=outputSize
  if(ratio==='参考图')task.referenceRatio=true
  if(ui?.preserve)task.uiPreserve=true
  if(ui&&(n.uiSmart||task.uiExact))task.uiLayout={width:ui.width,height:ui.height,sizes:ui.sizes,labels:ui.labels,limit:ui.limit}
  if(n.outputType=='GIF 动图'){
   const count=+n.frames,ms=+n.duration
   if(!Number.isInteger(count)||count<2||count>16)invalid('GIF 帧数应为 2–16')
   if(!Number.isInteger(ms)||ms<20||ms>2000||ms%10)invalid('每帧时长应为 20–2000 毫秒，按 10 毫秒递增')
   task.gif={frame_count:count,frame_duration_ms:ms}
   if(!['本地合成','Codex 直出'].includes(n.gifMethod))invalid('请选择 GIF 合成方式')
   task.localGif=n.gifMethod=='本地合成'
  }else if(n.outputType!=null&&n.outputType!='静态图')invalid('不支持的生成类型')
  if(ratioFrom!=null){
   task.ratioFrom=ratioFrom
   if(find(ratioFrom).k!=='ref')task.ratioSource=batchItem(ratioSource,iteration)
  }
  return task
 },
 render(n,f){
  const gif=n.outputType=='GIF 动图'
   const {hasRef,ui,ratio,ratioFrom,recreate}=generatorSpec(g,n)
   const control=ratioFrom!=null?
    '<span data-ratio-source="'+ratioFrom+'" title="只传宽高比，断开后恢复手动设置">来自图片 #'+ratioFrom+'</span>':
    dropdown('构图比例',ratio,options(ratio,ratioOptions,undefined,hasRef?undefined:'参考图'),'data-key="'+(ui?'uiRatio':'ratio')+'"')
   const fields=this.fields()
   const modes=fields.mode.map((mode,i)=>
    '<label><input type="radio" name="mode'+n.id+'" data-key="mode" value="'+mode+'" '+(n.mode==mode?'checked':'')+'><span>'+icon(['gen','image','edit'][i])+mode+'</span></label>')
   return '<div class="modes" role="group" aria-label="操作">'+modes.join('')+'</div>'+
    f('outputType','生成类型',fields.outputType)+(gif?'':recreate?
     uiDraftMarkup(g,n):uiControls(n,ui,hasRef))+
    (recreate||ui?'<label class="row"><span>精准文字</span><input type="checkbox" data-ui-exact '+(n.uiExact?'checked':'')+'></label>'+
     (n.uiExact?'<p>'+(recreate?'本地绘制平面布局与文字，不调用模型。':'先进行一次布局规划，再本地绘制，不调用生图模型。')+'仅支持不带图的平面 UI，文字为常规／粗体两档。</p>':''):'')+
    (gif?f('gifMethod','合成方式',fields.gifMethod)+f('frames','动画帧数',fields.frames)+
     '<label class="row">帧时长 ms<input class="input" type="number" min="20" max="2000" step="10" data-key="duration" value="'+esc(n.duration)+'"></label>'+
     '<p class="gif-tip"></p>':'')+
    '<div class="row">构图比例'+control+'</div>'+
    (ratio==='自定义'?(ui?f('uiPixels','自定义比例',null,'如 9:16 或 658×1553'):f('custom','目标尺寸',null,'如 1536×1024')):'')+
    (ui?'<p>比例用于指导构图，实际像素由模型决定。</p>':'')+
    f('quality','画质偏好',fields.quality)+f('alpha','背景',fields.alpha)+
    '<div class="row"><span>'+(gif?'动图数量':'生成张数')+'</span><div class="stepper">'+
    '<button data-act="decrease" title="减少一张" '+(n.batch<=1?'disabled':'')+'>'+icon('minus')+'</button>'+
    dropdown(gif?'动图数量':'生成张数',n.batch,options(n.batch,fields.batch),'data-key="batch"')+
    '<button data-act="increase" title="增加一张" '+(n.batch>=8?'disabled':'')+'>'+icon('plus')+'</button></div></div>'+
    '<details '+(n.advanced?'open':'')+'><summary>'+icon('settings')+'高级选项</summary>'+f('execution','执行方式',fields.execution)+f('keep','保留内容',null,'主体、布局等')+f('avoid','避免内容',null,'文字、水印等')+'<p>运行工作流时自动缓存会跳过输入未变的图片。点击下方按钮可重新生成。</p></details>'+
  '<button class="btn generate" data-act="generate" title="运行到此节点并更新预览">'+icon('gen')+(gif?'生成 GIF':'生成图片')+'</button>'
 }
})
