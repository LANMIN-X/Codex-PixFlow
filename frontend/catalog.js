let presets=[],styleByName=new Map(),styleExamples=Object.create(null),catalogVersion='',catalogError='',catalogRequest,catalogUpdate='',missingImages=0

function useCatalog(data,missing=0){
 presets=data.presets.map(p=>({...p,image:'styles/'+p.image+'.webp'}))
 styleByName=new Map(presets.map(p=>[p.name,p]))
 styleExamples=Object.assign(Object.create(null),data.examples)
 catalogVersion=data.version
 catalogUpdate=catalogError=''
 missingImages=missing
}

function styleButton(n){
 const card=styleByName.get(n.style)
 const hint=presets.length?'浏览 '+presets.length+' 条预设':catalogError?'加载失败，点击重试':catalogRequest?'正在加载预设…':'点击下载风格预设'
 return '<button class="browse-styles" data-act="styles" aria-haspopup="dialog">'+
  (card?'<img alt="" src="'+card.image+'">':icon('style'))+
  '<span><strong>'+esc(n.style)+'</strong>'+hint+'</span>'+icon('right')+'</button>'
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
  const {catalog,missing}=await catalogRequest
  if(catalog)useCatalog(catalog,missing)
 }catch(err){
  catalogError=err.message
  console.warn('风格预设读取失败',err)
 }finally{
  catalogRequest=null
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
