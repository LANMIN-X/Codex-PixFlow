let presets=[],styleByName=new Map(),styleExamples=Object.create(null),catalogVersion='',catalogError='',catalogRequest

function useCatalog(data){
 presets=data.presets.map(p=>({...p,image:'styles/'+p.image+'.webp'}))
 styleByName=new Map(presets.map(p=>[p.name,p]))
 styleExamples=Object.assign(Object.create(null),data.examples)
 catalogVersion=data.version
 catalogError=''
}

function styleButton(n){
 const card=styleByName.get(n.style)
 const hint=presets.length?'浏览 '+presets.length+' 条预设':catalogError?'加载失败，点击重试':'正在加载预设…'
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
 if(panel==='about')renderAbout()
}

function loadCatalog(force=false){
 if(catalogRequest)return catalogRequest
 catalogRequest=(async()=>{
  if(!force){
   try{
    const {catalog,stale}=await api('catalog')
    if(catalog)useCatalog(catalog)
    if(!stale)return
    if(catalog)refreshCatalogNodes()
   }catch(err){console.warn('读取预设缓存失败',err)}
  }
  useCatalog(await api('catalog',{}))
 })().catch(err=>{
  catalogError=err.message
  console.warn('更新风格预设失败',err)
 }).finally(()=>{
  catalogRequest=null
  refreshCatalogNodes()
 })
 return catalogRequest
}
