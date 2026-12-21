let presets=[],styleCategories=[],legacyPresets=[],styleByName=new Map(),styleExamples=Object.create(null),catalogVersion='',catalogBundled,catalogError='',catalogRequest,catalogUpdate='',missingImages=0

// Text for the bundled workflows only. Credits and CC BY 4.0 sources in docs/GUIDE.md.
const templateStyles=[
 {name:'复古旅行海报',text:'大色块概括明暗，暖橙与深青形成冷暖对照，丝网套色和旧纸颗粒。'},
 {name:'贴纸风',text:'围绕主体做连续白色模切边，粗线条、鲜亮平涂与轻微贴纸投影。'},
 {name:'商业产品摄影',text:'大面积柔光箱勾出产品轮廓，反射受控，接触阴影自然，材质与细节清晰。'},
 {name:'瑞士平面',text:'严格网格与非对称布局，留白充分，以黑白和单一强调色梳理层级。'},
 {name:'图标集',text:'将主题拆解成九个相关图标，三乘三均匀排列，统一线宽、比例与圆角。'},
 {name:'电影摄影',text:'电影剧照构图，明确主光与轮廓光，阴影保留层次，浅景深和细微胶片颗粒。'},
 {name:'层叠纸雕',text:'以多层彩色卡纸切出轮廓，每层间留出可见厚度与柔和投影。'},
 {name:'像素 8-bit',text:'严格像素网格，少量离散色阶，清晰阶梯边缘，避免抗锯齿和渐变。'},
 {name:'黏土定格',text:'手捏黏土的圆钝形体，指纹压痕与接缝可见，微缩布景和柔和棚灯。'},
 {name:'水彩插画',text:'透明水彩湿画法，边缘自然洇染，纸白作高光，色层轻薄而通透。'},
 {name:'水墨写意',text:'用大笔湿墨铺出虚实，以枯笔收锋。淡墨层层晕开，保留大片宣纸留白。'},
 {name:'浮世绘',text:'清晰墨线、平面色块和细腻木版渐变，靛蓝与赭红对照，视角大胆裁切。'},
 {name:'绘本插画',text:'柔软水粉配彩铅纹理，温暖低饱和色调，细小叙事细节，构图亲切。'},
]

function indexStyles(){
 // Resolve the cache first so an early starter tab never freezes an older description.
 styleByName=new Map([...templateStyles,...legacyPresets,...presets].map(p=>[p.name,p]))
}

const legacyImage=p=>({...p,image:'styles/'+p.image+'.webp'})

function coverURL(digest,remote){
 return typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest)?
  (remote?'style-covers/':'local-previews/')+digest+'.webp':''
}

function useCatalog(data,missing=0,legacy,previews,bundled){
 presets=data.presets.map(p=>({...legacyImage(p),originalOnly:data.originalOnly===true,
  originalImage:coverURL(previews?.[p.image],data.gallerySchema===1)}))
 styleCategories=data.categories||[...new Set(presets.map(p=>p.kind))]
 if(legacy)legacyPresets=legacy.map(legacyImage)
 indexStyles()
 styleExamples=Object.assign(Object.create(null),data.examples)
 catalogVersion=data.version
 catalogBundled=bundled
 catalogUpdate=catalogError=''
 missingImages=missing
}

function missingStyleCover(gallery){
 return '<span class="style-cover-missing" title="暂无原图">'+(gallery?'暂无原图':icon('image'))+'</span>'
}

function styleThumbnail(p,lazy=false,alt=''){
 if(p.originalOnly&&!p.originalImage)return missingStyleCover(lazy)
 const src=p.originalImage||p.image
 const original=p.originalImage?' class="original-cover"'+(p.originalOnly?' data-original-only':' data-fallback="'+esc(p.image)+'"'):''
 return '<img'+original+' alt="'+esc(alt)+'" '+(lazy?'data-src':'data-loading src')+'="'+esc(src)+'">'
}

function styleButton(n){
 const card=styleByName.get(n.style)
 const hint=presets.length?'浏览 '+presets.length+' 条预设':catalogRequest?'正在加载预设…':card?'内置风格词 · 浏览风格库':'浏览风格库'
 return '<button class="browse-styles" data-act="styles" aria-haspopup="dialog">'+
  (card?.image?styleThumbnail(card):icon('style'))+
  '<span><strong>'+esc(n.style)+'</strong>'+hint+'</span>'+icon('right')+'</button>'
}

function galleryItems(kind,saved,recent){
 const available=presets
 if(kind==='全部')return available
 if(kind!=='收藏'&&kind!=='最近使用')return available.filter(p=>p.kind===kind)
 // A renamed bookmark keeps its saved wording, even after a preset update.
 const byText=new Map([...legacyPresets,...available].map(p=>[p.text,p]))
 const favorites=saved.map(({key,name,text,tags})=>({group:'自定义',...byText.get(text),key,label:name,tags,text}))
 if(kind==='收藏')return favorites
 const byKey=new Map(favorites.map(p=>[p.key,p]))
 return recent.map(id=>byKey.get(id)||styleByName.get(id)).filter(Boolean)
}

function readRecentStyles(){
 const ids=JSON.parse(localStorage.pixFlowRecentStyles||'[]')
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'))throw Error('最近使用的风格记录无效')
 return ids
}

function rememberStyle(p,recent){
 const id=p.name||p.key
 localStorage.pixFlowRecentStyles=JSON.stringify([id,...recent.filter(key=>key!==id)].slice(0,24))
}

function refreshCatalogNodes(){
 let changed=false
 for(const n of g.ns){
  const root=$('#n'+n.id)
  if(!root)continue
  if(n.k==='extract'&&root.querySelector('.recipeHeading'))refreshPreset(root,n)
  if(n.k!=='style')continue
  if(resolvePreset(n)){
   const area=root.querySelector('[data-key="text"]')
   if(area)area.value=n.text
   changed=true
  }
  const button=root.querySelector('.browse-styles')
  if(button)button.outerHTML=styleButton(n)
 }
 if(changed)save()
 renderAbout()
}

async function loadCatalog(){
 try{
  catalogRequest=api('catalog')
  const {catalog,missing,legacy,previews,bundled}=await catalogRequest
  if(catalog)useCatalog(catalog,missing,legacy,previews,bundled)
  else if(legacy){legacyPresets=legacy.map(legacyImage);indexStyles()}
 }catch(err){
  catalogError=err.message
  console.warn('风格预设读取失败',err)
 }finally{
  catalogRequest=null
  if(!styleByName.size)indexStyles()
  refreshCatalogNodes()
 }
}

// Limit requests before they enter WebKit's shared queue for images and the local API.
function galleryThumbnails(grid){
 const waiting=new Set()
 let active=0
 const observer=new IntersectionObserver(entries=>{
  for(const {target:img,isIntersecting} of entries){
   if(isIntersecting&&img.dataset.src&&grid.contains(img))waiting.add(img)
   else waiting.delete(img)
  }
  pump()
 },{root:grid,rootMargin:'110px 0px'})
 function pump(){
  for(const img of waiting){
   if(active>=3)return
   waiting.delete(img)
   observer.unobserve(img)
   active++
   img.onload=img.onerror=()=>{
    img.onload=img.onerror=null
    active--
    pump()
   }
   img.dataset.loading=''
   img.src=img.dataset.src
   delete img.dataset.src
  }
 }
 function clear(){
  observer.disconnect()
  observer.takeRecords()
  waiting.clear()
 }
 return {
  clear,
  observe(){grid.querySelectorAll('img[data-src]').forEach(img=>observer.observe(img))}
 }
}
