// Only keep a tab-scoped working copy. Never persist credentials or replay commands.
const resume=(()=>{
 const key='inkflow:resume:v2'
 let ready=false,delay,cleared=false
 const fields=root=>[...root.querySelectorAll('input[id],textarea[id],select[id]')].filter(e=>!['password','file','hidden'].includes(e.type)&&!/key|token|secret|credential|authorization/i.test(e.id.replace(/^keyword$/i,''))&&!e.readOnly)
 const values=root=>Object.fromEntries(fields(root).map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]))
 function fill(root,saved){
  for(const e of fields(root))if(Object.hasOwn(saved,e.id)){
   if(e.type==='checkbox')e.checked=saved[e.id]
   else if(e.tagName!=='SELECT'||[...e.options].some(o=>o.value===saved[e.id]))e.value=saved[e.id]
   if(e.closest('.briefPlan'))blogDesk.sync(e)
   if(e.closest('.tagField')||['keyword','secondary','prompt','paste'].includes(e.id))updateTags(e)
  }
 }
 const modalTypes={'新建文章':'create','批量导入':'import','人工核验与质检':'x:quality','文章网址与查重':'pub:url','文章配图':'pub:image','结构化数据 · JSON-LD':'pub:schema','编辑写作方案':'manual'}
 function snapshot(){
  if(!ready||cleared||!state)return true
  try{
   const doc=page==='article'?active:null
   const modal=$('modal'),title=modal.open?$('dialogTitle')?.textContent:''
   const block=modal.open&&modal.querySelector('[data-cmd^="x:saveBlocks:"]')
   const dialog=block?'blocks':modalTypes[title]
   const data={scope,page,hash:location.hash,time:Date.now(),batch,filter,query,offset,tab,sourceQuery,sourcePage,chosenSource,promptValue,kind,homeMode,articleLanguage,
    doc:doc?.id,articleView,version:doc?.version,selected:[...selected.keys()],scroll:scrollY,
    dirty,body:dirty&&doc&&$('part0')?readBlog(doc):null,fields:page==='collections'||page==='model'?{}:values($('view')),
    plan:page==='schedule'?schedule.location():null,desk:page==='collections'?collectionDesk.location(true):null,
    planning:page==='planning'?planning.location(true):null,
    expanded:[...document.querySelectorAll('#view details')].map(n=>n.open),focus:document.activeElement?.id,
    settings:currentSettings(),dialog,modalValues:dialog?values(modal):{},modalScroll:modal.scrollTop,
    block:block?{index:block.dataset.cmd.split(':')[2],table:readRows('table'),faq:readRows('faq'),links:readRows('links')}:null}
   sessionStorage.setItem(key,JSON.stringify(data))
   return true
  }catch{toast('恢复缓存空间不足，请保存进度后再刷新');return false}
 }
 function watch(){
  ready=true
  for(const name of ['input','change','click','scroll','toggle'])document.addEventListener(name,e=>{
   if(cleared&&e.type!=='input'&&e.type!=='change')return
   cleared=false;clearTimeout(delay);delay=setTimeout(snapshot,350)
  },true)
  window.addEventListener('pagehide',snapshot)
  window.addEventListener('beforeunload',e=>{if(!snapshot()&&dirty){e.preventDefault();e.returnValue=true}})
 }
 async function restore(){
  let data
  try{data=JSON.parse(sessionStorage.getItem(key))}catch{return false}
  if(!data||performance.getEntriesByType('navigation')[0]?.type!=='reload'||data.hash!==location.hash||!state.projects.some(p=>p.id===data.scope)||Date.now()-data.time>86400000*7)return false
  const doc=data.doc&&state.articles.find(a=>a.id===data.doc&&a.project===data.scope)
  if(data.page==='article'&&!doc)return false
  if(!['home','list','batch','queue','article','model','collections','schedule','planning',...Object.keys(pages)].includes(data.page))return false
  ;({scope,page,batch,filter,query,offset,tab,sourceQuery,sourcePage,chosenSource,promptValue,kind,homeMode,articleLanguage}=data)
  if(doc){active=doc;articleView=doc.version===data.version&&Object.hasOwn(articleSteps,data.articleView)?data.articleView:''}
  if(page==='schedule')await schedule.load(data.plan)
  if(page==='planning')await planning.load(data.planning)
  if(data.desk)await collectionDesk.load(data.desk)
  for(const id of data.selected||[]){
   const d=localItems('articles').find(a=>a.id===id)
   if(d)selected.set(id,d)
  }
  render()
  if(data.desk)collectionDesk.resumeTags(data.desk.entries)
  const same=!doc||doc.version===data.version
  if(same&&page!=='collections'&&page!=='brandReport'&&page!=='planning'){
   if(doc&&data.body&&$('part0'))doc.parts.forEach((_,i)=>$('part'+i).closest('.blogBox').outerHTML=blogBody({...doc,...data.body},i))
   fill($('view'),data.fields)
   dirty=!!data.dirty
   if(dirty&&$('saved')){$('saved').textContent='已恢复未保存修改';$('saved').classList.add('unsaved')}
  }else if(!same&&data.dirty)dialog('稿件已在其他窗口更新',note('已显示最新保存稿。以下是刷新前尚未保存的输入，供复制核对。')+display({...data.fields,...data.body}))
  document.querySelectorAll('#view details').forEach((el,i)=>{if(data.expanded[i]!=null)el.open=data.expanded[i]})
  if(same&&data.dialog){
   if(data.dialog==='blocks'&&doc)moduleEditor(data.block.index,data.block)
   else if(data.dialog==='create')create()
   else if(data.dialog==='import')startImport()
   else if(!dirty&&doc&&[...Object.values(modalTypes)].includes(data.dialog))await command(data.dialog)
   fill($('modal'),data.modalValues)
   $('modal').scrollTop=data.modalScroll
  }else if(same&&data.settings)await settingsDialog(data.settings)
  $(data.focus)?.focus({preventScroll:true})
  scrollTo(0,data.scroll)
  return true
 }
 return {restore,watch,bytes:()=>new Blob([sessionStorage.getItem(key)||'']).size,clear(){cleared=true;sessionStorage.removeItem(key)}}
})()
