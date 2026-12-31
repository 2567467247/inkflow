// Task controller. The server owns saved versions and all calendar writes.
const planning=(()=>{
 const v=planningView,{b,ic}=v
 const request=(op,data={})=>api('planning',{project:scope,op,...data})
 let tasks,t,s,tabs,importType,picked
 const key=x=>x.trim().toLowerCase().replace(/\s+/g,' ')
 const reset=()=>Object.assign(s,{n:0,q:'',status:'',level:'',intent:''})
 const ptr=()=>({id:t.id,version:t.version})
 const current=()=>t.pages.find(p=>p.id===s.pid)
 const item=id=>t.items.find(i=>i.id===id)
 function enter(task,prev={}){
  t=task
  s={step:t?.step||0,tab:'seo',find:'',week:t?.week||pageRules.monday(pageRules.today()),...prev}
  reset()
  picked=new Set(t?.pages.map(p=>p.url))
  tabs=[]
 }
 async function load(prev={}){
  tasks=await request('tasks')
  const id=prev?.id
  if(id&&tasks.some(a=>a.id===id))enter(await request('open',{id}),prev)
  else enter(null)
 }
 const location=()=>t?{id:t.id,step:s.step,tab:s.tab,week:s.week,pid:s.pid}:{}
 function view(){
  if(!t)return '<div class="kw">'+v.index(tasks)+'</div>'
  const content=[v.setup,v.roots,v.imports,v.mapping,v.board][s.step](t,s)
  if(!s.step)queueMicrotask(siteList)
  return '<div class="kw">'+v.headingBar(t,s)+content+'</div>'
 }
 const draw=()=>{$('view').innerHTML=view()}
 async function save(draft){
  const {catalog,history,samples,gsc,queries,...data}=draft
  t=await request('update',{...ptr(),task:data})
  dirty=false
 }
 async function settings(){
  const brand=$('brandChoice')?val('brandChoice'):t.brand
  const site=val('kwSite')||byId('sources',brand)?.website||t.site||''
  const language=val('kwLang')||t.language||'英语'
  const market=$('kwMarket')?val('kwMarket'):t.market
  const roots=$('kwRoots')?val('kwRoots'):t.roots
  if(t.mode==='site'&&t.items.length&&((t.market??'US')!==market||(t.language||'英语')!==language)){
   if(!await askAction('切换地区将另存为独立的规划，原词表和排期保留。','切换并另存')){draw();throw Error('已保留原规划')}
   enter(await request('new',{mode:'site',name:t.name+' · '+language+' '+(market||'默认')}))
  }
  if(t.market!==market||t.brand!==brand||t.site!==site||t.language!==language||t.roots!==roots)
   await save({...t,brand,site,language,market,roots:$('kwRoots')?roots:t.roots,stale:t.items.length?'mapping':''})
 }
 function siteMatches(){
  const q=val('kwSearchSite').toLowerCase()
  return (t.catalog||[]).filter(p=>(p.url+' '+p.label).toLowerCase().includes(q))
 }
 function siteList(){
  if(!$('kwSiteList'))return
  const list=siteMatches()
  $('kwPicked').textContent='已选 '+picked.size+' / 匹配 '+list.length
  $('kwSiteList').innerHTML=list.slice(0,500).map(p=>'<label class="check"><input type="checkbox" data-url="'+esc(p.url)+'" '+(picked.has(p.url)?'checked':'')+'>'+esc(p.type+' · '+p.url)+'</label>').join('')+(list.length>500?'<small>显示前 500 项，可搜索或全选结果</small>':'')
  document.querySelectorAll('[data-cat]').forEach(el=>{
   const matches=list.filter(p=>p.type===v.pageTypes[+el.dataset.cat])
   el.checked=matches.length>0&&matches.every(p=>picked.has(p.url))
   el.indeterminate=!el.checked&&matches.some(p=>picked.has(p.url))
  })
 }
 function newPage(url,label,type){
  return {id:crypto.randomUUID(),url,label:label||url.split('/').pop()||url,type:type||(/\/products\//.test(url)?'详情页':/\/blogs?\//.test(url)?'Blog':/\/collections\//.test(url)?'集合页':'内容页')}
 }
 function scopePages(){
  const old=new Map(t.pages.map(p=>[p.url,p]))
  const all=new Map((t.catalog||[]).filter(p=>picked.has(p.url)).map(p=>[p.url,old.get(p.url)||p]))
  for(const line of val('kwUrls').split(/\s+/).filter(Boolean)){
   const u=pageRules.canonical(line)
   if(!u)throw Error('请填写完整 HTTPS 网址')
   all.set(u,old.get(u)||newPage(u))
  }
  return [...all.values()]
 }
 async function preview(kind){
  await settings()
  importType=kind
  const g=kind==='gsc',sources=[],text=val(g?'kwGpaste':'kwPaste')
  if(text)sources.push({text,name:'粘贴内容'})
  for(const f of $(g?'kwGfile':'kwFiles').files){
   const data=await new Promise((ok,fail)=>{
    const reader=new FileReader()
    reader.onload=()=>ok(reader.result.split(',')[1])
    reader.onerror=()=>fail(Error('无法读取 '+f.name))
    reader.readAsDataURL(f)
   })
   sources.push({data,name:f.name})
  }
  if(!sources.length)throw Error('请选择文件或粘贴带表头的数据')
  tabs=[]
  for(const source of sources){
   const headers=await request('columns',{source})
   const preferred=headers.findIndex(h=>h.fields.some(f=>(g?['clicks','impressions']:['seo','geo']).includes(f)))
   headers.forEach((h,i)=>tabs.push({...h,source,use:i===Math.max(0,preferred)}))
  }
  if(!tabs.length)throw Error('工作表中没有数据')
  dialog('核对表头',v.columns(tabs))
 }
 async function doImport(){
  const sources=[]
  tabs.forEach((h,k)=>{
   if(!$('kwUse'+k).checked)return
   const columns=Object.fromEntries([...document.querySelectorAll('[data-tab="'+k+'"]')].map(el=>[el.dataset.col,el.value]))
   sources.push({...h.source,sheet:h.sheet,start:h.start,columns})
  })
  if(!sources.length)throw Error('请勾选要导入的工作表')
  t=await request(importType,{...ptr(),sources,period:val('kwPeriod')})
  $('modal').close()
  tabs=[]
  if(importType==='gsc'){
   toast('已导入 '+Object.keys(t.gsc).length+' 页 · '+t.queries.length+' 条查询')
   return
  }
  s.step=3;reset();draw()
 }
 function editTerm(i){
  const pages=t.pages.map(p=>[p.id,p.label+' · '+(p.url||'待建')])
  const problem=i.suggested&&t.pages.find(p=>p.id===i.suggested)
  const info=Object.entries({...i.extra,...Object.fromEntries(Object.keys(v.fields).map(k=>[v.fields[k],i[k]])),全部词根:i.seeds?.join(' / '),来源:i.origins?.join(' / ')||i.origin,原目标:i.original}).filter(([,a])=>a!==undefined&&a!=='')
  dialog('编辑词条',input('kwText',i.kind==='seo'?'关键词':'提示词',i.text)+
   (problem||i.conflict?note('待复核 · '+esc(problem?.label||i.conflict)+'，选择目标页后保存。'):'')+
   (i.why?'<p>'+esc(i.why)+'</p>':'')+
   label('唯一目标页面',selectKey('kwDest',[['','待分配'],...pages],i.page))+
   grid(label('优先级',select('kwPriority',v.levels,i.priority||'P1'))+input('kwPlacement','页面用途',i.placement))+
   (i.kind==='seo'?check('kwMain','设为本页主词',i.main):'')+
   expand('来源与指标',info.map(([k,a])=>'<p>'+esc(k)+' · '+esc(a)+'</p>').join(''))+
   expand('其他页面的内链锚文本',pages.map(([id,name])=>'<label class="check"><input type="checkbox" data-link="'+esc(id)+'" '+(i.links?.includes(id)?'checked':'')+'>'+esc(name)+'</label>').join(''))+
   b('保存修改','termSave:'+i.id,'primary'))
 }
 function editPage(p){
  const seo=p&&t.items.some(i=>i.page===p.id&&i.kind==='seo')
  dialog(p?'编辑页面':'新增页面',input('kwLabel','页面名称',p?.label)+input('kwUrl','目标 URL · 待建可留空',p?.url)+
   grid(label('类型',select('kwType',v.pageTypes,p?.type))+label('优化优先级',select('kwRank',v.levels,p?.priority||'P1')))+
   (seo?Object.entries(v.meta).map(([k,name])=>input('kwMeta'+k,name,p.meta?.[k])).join(''):'')+b('保存页面','pageSave:'+(p?.id||''),'primary'))
 }
 async function change(cmd,id){
  const draft=structuredClone(t)
  const i=draft.items.find(a=>a.id===id)
  const p=draft.pages.find(a=>a.id===s.pid)
  if(cmd==='termSave'){
   const dest=val('kwDest'),before=i.page
   if(i.kind==='seo'&&before&&before!==dest)i.links=[...new Set([before,...[...document.querySelectorAll('[data-link]:checked')].map(a=>a.dataset.link)])]
   else i.links=[...document.querySelectorAll('[data-link]:checked')].map(a=>a.dataset.link)
   Object.assign(i,{text:val('kwText'),page:dest,placement:val('kwPlacement'),priority:val('kwPriority'),manual:true,conflict:'',suggested:''})
   if(before!==dest){i.selected=false;i.main=false}
   if($('kwMain')?.checked){
    if(!dest)throw Error('主词必须指定页面')
    for(const a of draft.items)if(a.page===dest)a.main=false
    Object.assign(i,{selected:true,main:true,priority:'P0'})
    draft.pages.find(a=>a.id===dest).edited=true
   }
   draft.stale='plan'
  }
  if(cmd==='pageSave'){
   const url=pageRules.canonical(val('kwUrl'))||''
   if(!val('kwLabel')||(val('kwUrl')&&!url))throw Error('请核对名称与 HTTPS 网址')
   if(url&&draft.pages.some(a=>a.url===url&&a.id!==id))throw Error('该网址已经存在')
   const a=id?draft.pages.find(a=>a.id===id):newPage(url)
   if(!id)draft.pages.push(a)
   if(a.priority!==val('kwRank'))a.manualPriority=true
   Object.assign(a,{label:val('kwLabel'),url,type:val('kwType'),priority:val('kwRank')})
   if($('kwMetatitle')){
    const m=Object.fromEntries(Object.keys(v.meta).map(k=>[k,val('kwMeta'+k)]))
    if(JSON.stringify(m)!==JSON.stringify(a.meta)){a.manualMeta=true;a.meta=m}
   }
   s.pid=a.id
  }
  if(cmd==='append'){
   const kind=val('kwKind'),pid=val('kwTarget')
   for(const text of val('kwLines').split(/\n/).map(a=>a.trim()).filter(Boolean)){
    if(draft.items.some(a=>a.kind===kind&&key(a.text)===key(text)))throw Error('已有相同词条，请修改归属或添加内链')
    draft.items.push({kind,text,page:pid,id:crypto.randomUUID(),priority:'P1',manual:!!pid,origin:'手动添加'})
   }
  }
  if(cmd==='toggle'){
   i.selected=!i.selected
   i.main=false
   const words=draft.items.filter(a=>a.page===i.page&&a.kind==='seo'&&a.selected)
   if(words.length&&!words.some(a=>a.main))words[0].main=true
   p.edited=true
  }
  if(cmd==='saveWeek'||cmd==='unweek'){
   p.day=cmd==='saveWeek'?val('kwDay'):''
   p.week=cmd==='saveWeek'?s.week:''
   if(p.day&&pageRules.monday(p.day)!==p.week)throw Error('请选择本周内的日期')
   if(p.week&&!draft.items.some(a=>a.page===p.id&&a.selected))throw Error('请先选用关键词或提示词')
   draft.week=s.week
  }
  await save(draft)
  $('modal').close()
  draw()
 }
 async function analyze(stage,local){
  await settings()
  if(stage==='plan'&&t.items.some(i=>!i.page))throw Error('请先匹配或手动分配剩余词条')
  if(!local){
   const brand=byId('sources',t.brand)
   if(!await askAction('将本步所需的'+(brand?'品牌资料、':'')+'页面信息与词表分批发送到 '+state.host+' · '+model+'。','开始分析','确认本次模型使用'))return
  }
  t=await request('analyze',{...ptr(),stage,local,model,consent:!local,epoch:state.epoch,revision:config().revision||0})
  s.step={roots:1,optimize:1,mapping:3,plan:4}[stage]
  if(stage==='plan')s.pid=[...t.pages].sort((a,b)=>a.priority.localeCompare(b.priority))[0]?.id
  reset();draw()
 }
 async function run(cmd,id){
  if(cmd==='new')return dialog('新建规划',input('kwName','任务名称','')+group((id==='table'?'':b('从网站开始','create:site','primary','globe'))+(id==='site'?'':b('从表格开始','create:table',id?'primary':'btn','table'))))
  if(cmd==='create'||cmd==='copy'||cmd==='open'){
   enter(await request(cmd==='create'?'new':cmd,cmd==='create'?{mode:id,name:val('kwName')}:{id}))
   $('modal').close();draw();return
  }
  if(cmd==='brand'){
   const src=id==='edit'?byId('sources',val('brandChoice')):null
   if(id==='edit'&&!src)throw Error('请先选择品牌')
   return dialog(src?'编辑品牌':'新增品牌',brandForm(src))
  }
  if(cmd==='tasks'){await load();draw();return}
  if(cmd==='calendar')return command('schedule')
  if(cmd==='excel'){
   const blob=await request('excel',ptr())
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download=t.name+'.xlsx';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),3000);return
  }
  if(cmd==='step'){await settings();s.step=Math.min(+id,t.step);reset();draw();return}
  if(cmd==='next'){await settings();await save({...t,step:Math.max(2,t.step)});s.step=2;draw();return}
  if(cmd==='all'||cmd==='none'){siteMatches().forEach(p=>cmd==='all'?picked.add(p.url):picked.delete(p.url));siteList();return}
  if(cmd==='discover'||cmd==='read'||cmd==='urls'){
   await settings()
   if(!t.brand)throw Error('请选择品牌资料')
   if(cmd==='read'||cmd==='urls'){
    const pages=scopePages()
    if(!pages.length)throw Error('请选择或粘贴页面网址')
    const ids=new Set(pages.map(p=>p.id))
    const items=t.items.map(i=>i.page&&!ids.has(i.page)?{...i,page:'',manual:false,selected:false,main:false}:i)
    if(t.items.some((i,n)=>items[n]!==i)&&!await askAction('移出范围的词条将返回待分配，确认修改？','更新范围'))return
    await save({...t,pages,items,stale:'mapping',step:cmd==='urls'?Math.max(1,t.step):t.step})
    if(cmd==='urls'){s.step=1;draw();return}
   }
   t=await request(cmd,ptr());picked=new Set(t.pages.map(p=>p.url));s.step=cmd==='read'?1:0;draw();return
  }
  if(cmd==='group'){await navigator.clipboard.writeText(t.rootGroups[+id].terms.join('\n'));return toast('已复制该组')}
  if(['copyRoots','organize','batch','copyBatch','optimize'].includes(cmd)){
   if(!val('kwRoots'))throw Error('请先生成或输入词根')
   await settings()
   if(cmd==='optimize')return analyze('optimize',false)
   const words=t.roots.split('\n'),total=Math.ceil(words.length/5),batch=t.batch||0
   if(cmd==='copyRoots'||cmd==='copyBatch'){
    const chunk=cmd==='copyRoots'?words:words.slice(batch*5,batch*5+5)
    await navigator.clipboard.writeText(chunk.join('\n'))
    toast('已复制 '+chunk.length+' 个词根')
   }
   if(cmd==='batch'||cmd==='copyBatch')await save({...t,batch:Math.max(0,Math.min(total-1,batch+(id==='prev'?-1:1)))})
   draw();return
  }
  if(cmd==='preview')return preview(id)
  if(cmd==='import')return doImport()
  if(cmd==='ai'||cmd==='local')return analyze(id,cmd==='local')
  if(cmd==='add'||cmd==='pageEdit')return editPage(cmd==='add'?null:current())
  if(cmd==='edit')return editTerm(item(id))
  if(cmd==='extra')return dialog('补充词条',label('类型',selectKey('kwKind',[['seo','关键词'],['geo','提示词']],s.tab))+
   label('分配到',selectKey('kwTarget',[['','待分配'],...t.pages.map(p=>[p.id,p.label])],s.pid))+area('kwLines','每行一条','',5)+b('添加','append','primary'))
  if(['termSave','toggle','pageSave','saveWeek','unweek','append'].includes(cmd))return change(cmd,id)
  if(cmd==='weekly'){
   const plans=t.pages.filter(p=>p.week===s.week)
   return dialog('本周清单',plans.map(p=>'<p>'+esc(p.day||s.week)+' · '+esc(p.label)+' · '+(p.scheduled?'已排期':'草案')+'</p>').join('')||'还没有页面加入本周')
  }
  if(cmd==='confirm'){
   const count=t.pages.filter(p=>p.week===s.week&&!p.scheduled).length
   if(!count)throw Error('请先将页面加入本周草案')
   if(!await askAction('将 '+count+' 页写入 '+s.week+' 当周日历，并创建对应手稿。','确认并排期'))return
   t=await request('schedule',{...ptr(),week:s.week})
   await refresh();await schedule.load({day:s.week});navigate('schedule');return
  }
  if(cmd==='page'){s.pid=id;reset()}
  if(cmd==='tab'){s.tab=id;reset()}
  if(cmd==='prev'||cmd==='more'){s.n=Math.max(0,s.n+(cmd==='prev'?-1:1));$('kwResults').innerHTML=v.results(t,s);return}
  draw()
 }
 document.addEventListener('input',e=>{
  if(page!=='planning')return
  const el=e.target
  if(el.id==='kwFind'){s.find=el.value;$('kwTargets').innerHTML=v.targets(t,s)}
  if(el.id==='kwSearchSite')siteList()
  const k={kwSearch:'q',kwLevel:'level',kwIntent:'intent',kwStatus:'status'}[el.id]
  if(k){s[k]=el.value;s.n=0;$('kwResults').innerHTML=v.results(t,s)}
 })
 document.addEventListener('change',e=>{
  if(page!=='planning'||!t)return
  const el=e.target
  if(['brandChoice','kwLang','kwMarket'].includes(el.id)){
   if(el.id==='brandChoice'&&byId('sources',el.value)?.website===byId('sources',t.brand)?.website&&el.value)return
   picked.clear();$('kwSiteList')?.replaceChildren();document.querySelectorAll('.kwTypes,#kwSearchSite,.kwTypes+.actions,.kw .notice').forEach(n=>n.hidden=true)
   if($('kwUrls'))$('kwUrls').value=''
   if(el.id==='brandChoice'&&$('kwSite'))$('kwSite').value=byId('sources',el.value)?.website||''
  }
  if(el.id==='kwWeek'&&el.value){s.week=pageRules.monday(el.value);draw()}
  if(el.dataset.url){el.checked?picked.add(el.dataset.url):picked.delete(el.dataset.url);siteList()}
  if(el.dataset.cat){
   siteMatches().filter(p=>p.type===v.pageTypes[+el.dataset.cat]).forEach(p=>el.checked?picked.add(p.url):picked.delete(p.url))
   siteList()
  }
  if(el.dataset.pickTerm){
   el.checked=!el.checked
   if(!sending){sending=true;change('toggle',el.dataset.pickTerm).catch(error).finally(()=>sending=false)}
  }
 })
 return {load,view,location,async run(cmd,id){
  const el=document.querySelector('.kw')
  el?.setAttribute('aria-busy','true')
  try{await run(cmd,id)}finally{el?.removeAttribute('aria-busy')}
 }}
})()
