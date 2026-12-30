// Additional workspaces share the app's command dispatcher and version checks.
let scope=localStorage.project||'default',offset=0,sourceQuery='',sourcePage=0,chosenSource='',pendingImport={},inspected=[],skillDraft='',historyRows=[]
const pages={seo:'SEO 诊断',brands:'品牌信息',brandReport:'品牌定位报告',projects:'项目与资产',sources:'知识库',reports:'SEO / GEO 研究',claims:'证据台账',billing:'用量与限额',routing:'模型调度',skills:'技能与反馈'}
const fbtn=(title,cmd,style='btn',svg=undefined)=>btn(title,'x:'+cmd,style,svg)
const localItems=k=>state[k].filter(x=>x.project===scope)
const project=()=>state.projects.find(p=>p.id===scope)||state.projects.find(p=>p.id==='default')
const pathName=p=>[p.brand,p.site,p.name].join(' / ')
const config=()=>state.settings.find(x=>x.id===scope)||{}
const byId=(key,id)=>state[key].find(v=>v.id===id)
const label=(title,html)=>'<label class="field">'+title+html+'</label>'
const check=(id,t,on)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'>'+esc(t)+'</label>'
const val=id=>$(id)?.value.trim()||''
const checked=id=>!!$(id)?.checked
const display=v=>contentView(v)
const expand=(t,s)=>'<details><summary>'+esc(t)+'</summary>'+s+'</details>'
const grid=s=>'<div class="fields">'+s+'</div>'
const block=s=>'<div class="stack section">'+s+'</div>'
const selectKey=(id,opts,v,name='')=>'<select '+(name?'aria-label="'+esc(name)+'" ':'')+'id="'+id+'">'+opts.map(([k,t])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>'
const featureHead=(en,title,act='')=>heading(en,title,pathName(project()),act)
const modesList=['plan','outline','write','review'],roleLabels=['P04 方案','P08 大纲','P09 正文','P11 统稿']
const pickModel=(id,v)=>selectKey(id,[['','跟随上级'],...state.valid.map(k=>[k,k])],v)
const routesUI=(id,values={})=>grid(modesList.map((k,i)=>label(roleLabels[i],pickModel(id+k,values[k]))).join(''))
const routesValue=id=>Object.fromEntries(modesList.map(k=>[k,val(id+k)]))
// Settings are an overlay. Inspecting local files must not reset the open draft.
function preference(cmd,pic,name,description){
 return btn('<span><strong>'+esc(name)+'</strong><small>'+esc(description)+'</small></span>'+icon('right'),cmd,'preference',pic)
}
async function settingsDialog(section='models'){
 const sections={models:'模型使用',files:'本地文件',workspace:'工作区'}
 const tabs='<div class="preferences" role="group" aria-label="设置分类">'+Object.entries(sections).map(([id,t])=>
  '<button aria-pressed="'+(section===id)+'" data-cmd="settings:'+id+'">'+t+'</button>').join('')+'</div>'
 const c=config()
 let body
 if(section==='files'){
  body='<div class="inventory">'+[['文章',localItems('articles').length],['资料版本',localItems('sources').length],['恢复点',localItems('backups').length],['集合页','…']].map(([t,n])=>
   '<div><small>'+t+'</small><b'+(t==='集合页'?' id="storedPages"':'')+'>'+n+'</b></div>').join('')+'</div>'+
   group(fbtn('导入文件','files','btn','upload')+fbtn('恢复点','backups','btn','clock')+btn('集合页','collections','btn','table'))+
   '<label class="field">资料版本<input type="search" id="localQuery" placeholder="搜索名称或用途"></label><div id="localFiles"></div>'+
   '<section id="archiveManager" class="stack">正在读取存档…</section>'
 }else if(section==='workspace'){
  body=preference('x:projects','folder','项目与资产',project().name)+preference('x:brands','brand','品牌信息','维护品牌资料与授权')+
   preference('x:skills','edit','技能与版本','查看写作规则和反馈')+preference('x:sources','book','知识库','管理资料与引用')
 }else{
  body=preference('model','model','模型接入',model|| (state.models.length?'已识别，待测试':'未连接'))+
   preference('x:routing','mode','调度与思考模式',(c.preset||'均衡')+' · 并发 '+(c.concurrency||2))+
   preference('x:billing','chart','用量与限额',quotaSummary(c))+
   preference('access','shield','外发授权','查看当前项目资料权限')+
   expand('模型使用细则','<ol class="rules"><li>先核对接收方，再输入密钥。</li><li>按单次、文章、项目、组合、当前模型的顺序选用。排队任务沿用提交时的设置。</li><li>仅在明确限流时尝试一次同服务的备用模型。受理未知时先查账单。</li><li>写作前核对品牌和报告权限。已有正文、写作要求也可能随请求发送。</li></ol>')
 }
 dialog('设置',tabs+'<p class="muted">'+esc(pathName(project()))+'</p>'+ (dirty?note('当前编辑尚未保存，请先保存再切换工作区。'):'')+
  '<div class="preferencesBody stack">'+body+'</div>')
 $('modal').querySelector('[aria-pressed=true]').focus({preventScroll:true})
 if(section==='files'){
  renderLocalFiles(0)
  const output=$('storedPages')
  try{output.textContent=await collectionDesk.count(scope);await localArchive.show()}
  catch{output.textContent='不可用'}
 }
}
function renderLocalFiles(index){
 const query=normalized(val('localQuery'))
 const matches=localItems('sources').filter(s=>normalized(s.name+' '+s.use).includes(query))
 const size=6
 const rows=matches.slice(index*size,(index+1)*size).map(s=>'<div class="localFile"><div>'+
  fbtn(esc(s.name)+' · v'+s.version,'inspect:'+s.id,'title')+
  '<small>'+esc(s.use+' · '+s.permission)+'</small></div>'+iconButton('下载此版纯文本','fileText:'+s.id,'download')+'</div>').join('')
 $('localFiles').innerHTML=rows?rows+'<div class="group"><small>'+matches.length+' 个版本</small>'+
  group((index?btn('上一页','filePage:'+(index-1)):'')+((index+1)*size<matches.length?btn('下一页','filePage:'+(index+1)):''))
  +'</div>':'<p class="muted">'+(query?'未找到匹配资料。':'暂无资料，可导入文件或文件夹。')+'</p>'
}
function saveSourceText(id){
 const source=localItems('sources').find(s=>s.id===id)
 if(!source)throw Error('找不到此资料版本')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([source.text],{type:'text/plain;charset=utf-8'}))
 link.download=source.name.replace(/[\\/:*?"<>|]/g,'_').slice(0,100)+'-v'+source.version+'.txt'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
document.addEventListener('input',e=>{
 if(e.target.id==='localQuery')renderLocalFiles(0)
})
function menu(){
 dialog('工作区', '<p>'+esc(pathName(project()))+'</p>'+group(Object.entries(pages).map(([k,t])=>fbtn(t,k)).join('')+btn('模型连接','model')))
}
const diagnosable=()=>localItems('articles').filter(d=>d.parts.some(p=>p.trim()))
function homeTools(){
 const cards=[['sources','x:sources','知识库',localItems('sources').length+' 个资料版本'],
  ['seo','x:seo','SEO 诊断',diagnosable().length+' 篇可检查'],
  ['collections','collections','页面生产','日常自确认或按周排期'],
  ['schedule','schedule','内容排期','日历与甘特图'],
  ['projects','x:projects','内容资产与查重','管理站点与已收录页面'],
  ['skills','x:skills','反馈中心','复盘写作规则与修订记录']]
 return '<section class="homeTools" aria-label="内容工具">'+cards.map(([image,cmd,title,caption])=>
  btn(icon(({sources:'book',seo:'chart',collections:'table',schedule:'clock',projects:'folder',skills:'edit'})[image])+'<span><strong>'+title+'</strong><small'+(image==='seo'?' id="seoCount"':'')+'>'+caption+'</small></span>'+icon('right'),cmd,'homeTool','')).join('')+'</section>'
}
function diagnosticsView(){
 const articles=diagnosable().sort((a,b)=>b.updated.localeCompare(a.updated))
 offset=Math.min(offset,Math.floor(Math.max(0,articles.length-1)/12)*12)
 const head=heading('On-page SEO','SEO 诊断','仅检查当前项目已保存的正文。规则建议需人工判断。')
 const controls=group((offset?btn('上一页','seoPrev'):'')+(offset+12<articles.length?btn('下一页','seoNext'):''))
 return head+'<section class="diagnostics stack"><div class="group"><h2>本地稿件 · '+articles.length+'</h2>'+controls+'</div>'+
  (articles.slice(offset,offset+12).map(d=>{
   const {flags,duplicates}=checkFindings(d)
   const items=[...d.quality.issues,...flags]
   if(!d.quality.keywords)items.push('正文未匹配主关键词')
   if(duplicates.length)items.push('复核相同规格 · '+duplicates.join('、'))
   return '<article class="diagnostic"><div class="group"><h3>'+esc(d.title||d.keyword)+'</h3>'+
    iconButton('打开稿件','open:'+d.id,'right')+'</div>'+seoSummary(d,true)+
    (items.length?expand('查看提示 · '+items.length,'<ul>'+items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'):
      '<p class="ok">未发现规则提示</p>')+'</article>'
  }).join('')||'<div class="empty"><p>保存第一节正文后，即可检查稿件。</p>'+btn('打开文章库','list')+'</div>')+'</section>'
}
function featureView(){
 if(page==='brandReport')return brandReport.view()
 return ({seo:diagnosticsView,brands:brandsView,projects:projectsView,sources:sourcesView,reports:reportsView,claims:claimsView,billing:billingView,routing:routingView,skills:skillsView})[page]()
}
async function manage(op,data={},stay=false){
 const r=await api('manage',{...data,op,project:scope})
 await refresh()
 if(stay)return r
 $('modal').close()
 if(page==='article')openDoc(active.id)
 else render()
 toast('已保存到本机')
 return r
}
function resetScope(id){
 scope=id;localStorage.project=id;selected.clear();pendingImport={};active=null;rows=[];inspected=[];skillDraft='';promptValue='';sourcePage=offset=0;sourceQuery='';chosenSource='';$('modal').close();navigate('home')
}
function modeFields(d={}){
 return label('执行模式',select('flowMode',state.modes,d.mode||state.modes[0]))+
 '<div id="customStops" '+(d.mode==='自定义'?'':'hidden')+'>'+check('stopOutline','确认大纲后再继续',d.stops?.includes('outline'))+'</div>'+
 '<small>所有模式一次写完全文并统稿。标准与精细模式先确认大纲，高效模式自动续写。</small>'
}
const modeValues=()=>({mode:val('flowMode'),stops:val('flowMode')==='自定义'?[checked('stopOutline')?'outline':''].filter(Boolean):[]})
const normalized=x=>x.trim().toLowerCase().replace(/\s+/g,' ')
function siteInventory(){
 const siteIds=new Set(state.projects.filter(p=>p.brand===project().brand&&p.site===project().site).map(p=>p.id))
 return [...state.assets,...state.articles].filter(o=>siteIds.has(o.project))
}
function duplicates(word,items=siteInventory()){
 const matches=new Map(),term=normalized(word)
 if(!term)return []
 for(const o of items){
  const reasons=[]
  if(normalized(o.keyword)===term)reasons.push('同主词')
  if(normalized(o.title).includes(term))reasons.push('标题命中')
  if(!reasons.length)continue
  const name=o.url||'历史稿 · '+(o.title||o.keyword)+' · '+o.id.slice(0,6)
  matches.set(name,[...new Set([...(matches.get(name)||[]),...reasons])])
 }
 return [...matches].map(([k,v])=>k+'（'+v.join('、')+'）')
}
function projectRows(q){
 return state.projects.filter(p=>normalized(pathName(p)).includes(normalized(q))).map(p=>'<div class="group"><b>'+esc(pathName(p))+'</b>'+fbtn(p.id===scope?'当前项目':'切换','switch:'+p.id)+'</div>').join('')||'<p>无匹配项目</p>'
}
function projectsView(){
 return featureHead('Projects & inventory',pages.projects,group(fbtn('备份与恢复','backups')+fbtn('新增项目','newProject','primary','plus')))+
 '<div class="cols">'+panel('<h2>工作区</h2>'+input('projectFilter','按品牌、站点或项目筛选')+'<div id="projectRows" class="stack">'+projectRows('')+'</div>')+
 panel('<h2>站内查重</h2>'+input('lookup','主关键词')+fbtn('检查已有内容','lookup')+'<div id="hits" role="status"></div><p>仅本地匹配。'+(siteInventory().some(o=>o.url)?'覆盖已录入页面和本站历史稿。':'本站未录入页面，无法覆盖线上内容。')+'</p>')+'</div>'+
 block(group('<h2>内容资产</h2>'+fbtn('导入页面','asset'))+localItems('assets').map(a=>'<div class="row"><div class="maintext"><b>'+esc(a.title)+'</b><p>'+esc(a.url)+'</p></div>'+esc(a.kind+' · '+a.keyword)+'</div>').join(''))
}
function sourceChoices(d={}){
 const sel=d.sources||[],seen=new Set()
 return localItems('sources').filter(s=>{
   const first=!seen.has(s.name);seen.add(s.name)
   return !s.brandProfile&&s.use!=='排除使用'&&(first||sel.includes(s.id))
 }).map(s=>check('s'+s.id,s.name+' · v'+s.version+' / '+s.use+' / '+s.permission,
   d.id?sel.includes(s.id):s.use==='默认使用')+expand('查看摘录',display(s.text))).join('')||'<p>当前项目没有可选资料。</p>'
}
function recommend(keyword){
 const terms=normalized(keyword).split(/[，、,\s]+/).filter(Boolean)
 const seen=new Set(),hits=[]
 for(const s of localItems('sources')){
  if(seen.has(s.name))continue
  seen.add(s.name)
  if(s.use!=='智能检索')continue
  const rows=s.text.split('\n').filter(row=>terms.some(k=>normalized(row).includes(k)))
  if(rows.length||terms.some(k=>normalized(s.name).includes(k)))
   hits.push(expand(s.name+' · v'+s.version+' / '+s.permission,display(rows.slice(0,3).join('\n')||'仅名称命中，需核对内容')))
 }
 return hits.length?note('本项目相关资料 · 仅推荐，勾选后使用')+hits.join(''):''
}
function sourceFields(d={}){
 return expand('其他参考资料与报告（可选）','<div class="stack"><div id="suggested">'+recommend(promptValue)+'</div>'+sourceChoices(d)+label('复用报告',selectKey('reportId',[['','不采用报告'],...localItems('reports').map(r=>[r.id,r.query+' · '+r.date+(r.external?' · 可外发':' · 仅本地')])],d.report))+'</div>')
}
const sourceValues=()=>({sources:[...localItems('sources').filter(s=>!s.brandProfile&&checked('s'+s.id)).map(s=>s.id),...val('brandChoice')?[val('brandChoice')]:[]],exclude:localItems('sources').filter(s=>s.brandProfile?s.id!==val('brandChoice'):!checked('s'+s.id)).map(s=>s.id),report:val('reportId')})
function sourceRows(){
 const all=localItems('sources'),rows=all.filter(s=>normalized(s.name+' '+s.use+' '+s.text).includes(normalized(sourceQuery)))
 return '<div class="group"><p>匹配 '+rows.length+' / '+all.length+' 个版本</p>'+group((sourcePage?fbtn('上一页','prevSource'):'')+((sourcePage+1)*12<rows.length?fbtn('下一页','nextSource'):''))+'</div>'+
 (!rows.length?'<div class="empty">'+(sourceQuery?'试试其他关键词。':'导入文件或手工摘录，建立第一份资料。')+'</div>':'')+
 rows.slice(sourcePage*12,sourcePage*12+12).map(s=>'<div class="row"><div class="maintext">'+fbtn(esc(s.name)+' · v'+s.version,'inspect:'+s.id,'title')+'<p>'+esc(s.updated.replace('T',' ')+' · '+s.use+' · '+s.permission)+'</p></div>'+fbtn('引用反查','reverse:'+s.id)+'</div>').join('')
}
function sourcesView(){
 return featureHead('Source library',pages.sources,group(fbtn('手工摘录','manualSource')+fbtn('文件与文件夹','files','primary','folder')))+
 block('<label class="field">搜索资料<input type="search" id="sourceQuery" placeholder="名称、用途或正文" value="'+esc(sourceQuery)+'"></label><div id="sourceRows">'+sourceRows()+'</div>')
}
function uploadField(id,title,attrs='',hint='选择文件'){
 return '<label class="uploadField"><span class="uploadTitle">'+title+'</span><span class="filePick">'+icon('upload')+
  '<span class="fileName" aria-live="polite">'+hint+'</span><input type="file" id="'+id+'" '+attrs+' data-empty="'+hint+'"></span></label>'
}
function updateFileName(input){
 const host=input.closest('.filePick')
 if(!host)return
 const files=input.files
 const label=files.length>1?'已选 '+files.length+' 个文件':files[0]?.name||input.dataset.empty
 host.querySelector('.fileName').textContent=label
 host.classList.toggle('hasFile',!!files.length)
}
document.addEventListener('change',e=>{if(e.target.type==='file')updateFileName(e.target)})
const filesUI=()=>uploadField('files','单个或多个文件','multiple')+uploadField('folder','文件夹','webkitdirectory multiple','选择文件夹')
const importPolicy=()=>grid(label('资料用途',select('use',state.uses))+label('外发范围',select('perm',state.permissions)))
async function parseFiles(skill){
 const files=[...$('files').files,...$('folder').files]
 if(!files.length)throw Error('请先选择文件')
 inspected=[]
 const output=[]
 for(const f of files){
  const name=f.webkitRelativePath||f.name
  if(skill&&!/\.(md|txt|json)$/i.test(name))continue
  try{
   if(f.size>8000000||!f.size)throw Error('空文件、未同步或超过 8 MB')
   const response=await fetch('/api/extract',{method:'POST',headers:{'X-Name':encodeURIComponent(name),'X-Inkflow':'local'},body:f})
   const data=await response.json()
   if(data.error)throw Error(data.error)
   const old=localItems('sources').find(s=>s.name===name)
   const moved=!old&&!skill&&localItems('sources').find(s=>s.text===data.text&&s.name!==name)
   const unchanged=old&&old.text===data.text
   output.push((skill?'':check('take'+inspected.length,name+' · '+(unchanged?'无变化':old?'内容变化':moved?'可能移动或复制自 '+moved.name:'新增'),!unchanged))+expand('查看 '+name, (old?display(old.text):'')+display(data.text)))
   inspected.push({name,text:data.text,base:old?.id||''})
  }catch(e){output.push(note(esc(name+' · '+e.message)))}
 }
 if(skill){
  skillDraft=inspected.map(i=>'## '+i.name+'\n'+i.text).join('\n')
  $('ruleText').value=skillDraft
 }else if($('folder').files.length){
  const prefix=$('folder').files[0].webkitRelativePath.split('/')[0]+'/'
  const missing=[...new Set(localItems('sources').filter(s=>s.name.startsWith(prefix)&&!inspected.some(i=>i.name===s.name)).map(s=>s.name))]
  if(missing.length)output.push(note('本次未读到，保留原版 · '+esc(missing.join('、'))))
 }
 $('fileResult').innerHTML='<div class="lines">'+output.join('')+'</div>'+(skill?'':fbtn('确认所选版本','commitFiles','primary'))
}
function reportView(r,collect=false){
 const pages=r.pages.map((p,i)=>expand(p.title||p.url,
   '<p>'+esc([p.type||'未分类',(p.characters??'未知')+' 字符','主词 '+(p.mentions??'未知')+' 次'].join(' · '))+'</p>'+display(p.url)+
   display(p.headings.join('\n'))+display(p.excerpt)+(collect?fbtn('将摘录存入知识库','collect:'+r.id+':'+i):''))).join('')
 return '<p>'+esc([r.mode,r.market,r.language,r.date].filter(Boolean).join(' · '))+'</p>'+
  '<p>AI 回答样本 · '+esc(r.observed)+'　检索 '+r.calls+' 次，'+r.spent+' 分</p>'+
  (r.errors.length?note(esc(r.errors.join(' / '))):'')+(r.text?display(r.text):'')+pages+
  (r.questions?.length?expand('用户问题与出处',r.questions.map(q=>display([q.question,...q.urls].join('\n'))).join('')):'')+
  (r.gaps?.length?expand('待调查的内容缺口',note('以下原问仅出现于部分样本，需核对同义表达和回答质量，再补充一手证据。')+display(r.gaps.join('\n'))):'')+
  expand('范围及引用编号',display({编号:r.id,允许外发:r.external,采集范围:r.range}))
}
function reportsView(){
 const modes=['本地','指定来源','标准研究','深度研究','导入报告','混合研究']
 return featureHead('Research',pages.reports)+
 '<div class="cols">'+panel('<h2>新研究</h2>'+grid(label('模式',select('researchMode',modes))+input('term','查询词')+input('market','市场','中国')+input('language','语言','zh-CN'))+
 area('material','本地资料或导入报告')+input('date','原报告日期（导入必填）')+
 area('urls','指定公开 HTTPS 来源，每行一条','',2)+grid(input('allow','仅允许域名，逗号分隔')+input('deny','排除域名')+input('limit','最多网页数（0–20）','5')+input('cap','搜索费用上限（分）','0'))+
 note('搜索服务 · '+esc(state.search||'未配置')+'，每次 '+esc(state.searchCost)+' 分。仅外发查询、语言和市场。指定网页按原地址读取。')+
 check('internet','本次授权联网并使用上述预算')+check('shareReport','允许在选用后随写作请求外发报告')+fbtn('生成研究记录','research','primary'))+
 panel('<h2>可复用报告</h2>'+localItems('reports').map(r=>expand(r.query+' · '+r.date,reportView(r,true))).join('')+'<p>创建或编辑文章时可按原研究日期选用。没有真实回答样本时标记为未观测。</p>')+'</div>'
}
function claimsView(){
 const matches=localItems('articles').filter(d=>d.claims.some(c=>!chosenSource||c.sources.includes(chosenSource)))
 return featureHead('Claim ledger',pages.claims,chosenSource?fbtn('返回知识库','clearSource'):'')+
 block(label('筛选核验状态',select('evidenceStatus',['全部','待核实','部分核实','已核实','冲突']))+'<p id="evidenceCount">'+matches.length+' 篇相关稿件 · '+esc(byId('sources',chosenSource)?.name||'全部来源')+'</p>'+matches.map(d=>panel('<h3>'+esc(d.title||d.keyword)+'</h3>'+d.claims.filter(c=>!chosenSource||c.sources.includes(chosenSource)).map(c=>'<div data-evidence="'+esc(c.status)+'">'+fbtn(esc(c.place+' · '+c.claim+' / '+c.status),'locate:'+d.id+':'+c.place,'accent')+display(c.sources.map(k=>byId('sources',k)?.name+' · v'+byId('sources',k)?.version+'　'+c.quotes[k]).join('\n'))+'</div>').join(''))).join(''))
}
function claimDialog(id,loc){
 const c=active.claims.find(c=>c.id===id)||{}
 const place=c.place||loc||'标题'
 dialog('核对说法',label('位置',select('place',['标题',...active.parts.map((_,i)=>String(i+1))],place))+
 (place!=='标题'?expand('查看本节与模块',contentView([active.headings?.[+place-1],active.parts[+place-1],active.blocks?.[+place-1]])):'')+
 area('claim','原文中的准确片段',c.claim||(place==='标题'?active.title:active.parts[+place-1]),2)+
 grid(label('状态',select('claimStatus',['待核实','部分核实','已核实','冲突'],c.status))+label('风险',select('risk',['普通','高风险'],c.risk)))+
 '<p>从已绑定版本中复制原文。每份资料填写一段摘录，留空表示不引用。</p>'+
 active.sources.map(k=>{const s=byId('sources',k);return expand(s.name+' · v'+s.version,display(s.text))+area('q'+k,'支持片段',c.quotes?.[k],2)}).join('')+
 fbtn('记录核验','saveClaim:'+(id||''),'primary'))
}
const limitNames={single:'单次',article:'单篇',batch:'批次',project:'项目累计',day:'项目每日',month:'项目每月'}
const priceNames={in:'输入 / 千 Token',out:'输出 / 千 Token',cache:'缓存 / 千 Token',fee:'每次固定费用'}
const yuan=v=>v==null?'待核':'¥'+Number((v/1e6).toFixed(6))
function priceForm(k){
 const prices=config().prices?.[k]||{}
 return grid(Object.entries(priceNames).map(([key,t])=>input('price'+key,t,prices[key]==null?'':prices[key]/1e6)).join(''))
}
const thinkingNames={default:'跟随服务商',disabled:'已关闭',enabled:'已开启',minimal:'最低',low:'低',medium:'中',high:'高',xhigh:'特高',max:'最高'}
const outputValue=c=>c.output===undefined?(state.unlimitedWriting?null:4096):c.output
const noBudget=c=>Object.values(c.limits||{}).every(v=>v==null)
function quotaSummary(c){
 const size=outputValue(c)
 return noBudget(c)&&size===null?'本机不限次数、费用与输出长度':
  '次数不限 · '+(noBudget(c)?'费用不限':'已设预算')+' · '+(size===null?'输出由服务商决定':'每次最多 '+size+' Token')
}
function thinkingValue(c,m){
 if(Object.hasOwn(c.thinkingByModel||{},m))return c.thinkingByModel[m]
 return state.legacyThinkingModels?.includes(m)?c.thinking||'default':'default'
}
const thinkingTargets=()=>Object.keys(state.thinkingProfiles||{})
function thinkingPanel(target){
 const c=config(),m=target||model||state.preferredModel||thinkingTargets()[0]||''
 let hint=''
 if(!state.thinkingProfiles)hint='当前后台为旧版，请在任务结束后重启工作台，重新连接模型。'
 else if(!thinkingTargets().length)hint='识别模型后，可逐个设置思考模式和强度。'
 else if(c.provider&&c.provider!==state.host)hint='请先在用量与限额中切换到当前服务商。'
 const summary=hint?'<p>'+hint+'</p>':'<div class="thinking-summary"><span>'+icon('model')+' '+esc(m)+'</span><b>思考 · '+thinkingNames[thinkingValue(c,m)]+'</b></div>'
 return '<section class="panel thinking-settings" id="thinkingPanel" data-target="'+esc(m)+'"><div class="group"><h2>模型写作设置</h2>'+
  (hint?'':fbtn('调整思考模式','openThinking','btn','mode'))+'</div>'+summary+
  (!hint&&!state.models.length?'<p>使用上次识别的模型目录，仅可调整设置。写作前请重新连接并测试模型。</p>':'')+
  '<p>'+esc(pathName(project()))+' · '+quotaSummary(c)+'</p></section>'
}
function showThinkingTarget(m){
 if($('thinkingPanel'))$('thinkingPanel').outerHTML=thinkingPanel(m)
}
function thinkingDialog(){
 const m=$('thinkingPanel')?.dataset.target||model||state.preferredModel||thinkingTargets()[0]
 dialog('模型写作设置',
  (thinkingTargets().length>10?'<div class="modelSearch">'+icon('search')+'<input id="targetQuery" type="search" aria-label="查找设置对象" placeholder="搜索模型名称"><small id="targetCount" role="status"></small></div>':'')+
  label(choiceLabel('models','设置对象'),selectKey('thinkingTarget',thinkingTargets().map(k=>[k,k]),m))+
  '<small>按项目和模型独立保存。更改设置对象不会切换写作模型。</small>'+
  '<div id="thinkingFields" class="stack"></div>'+
  '<h3>项目用量</h3><p>'+quotaSummary(config())+'</p>'+
  (noBudget(config())&&outputValue(config())===null?'':check('removeCaps','取消本项目所有模型的六项费用上限和单次写作输出上限',false))+
  note('仅影响新提交的写作任务。连接测试独立运行。思考可能增加用时和费用。')+
  group(fbtn('保存写作设置','saveThinking','primary','save')+btn('取消','close')))
 renderThinkingFields()
}
function filterThinkingTargets(){
 const box=$('thinkingTarget'),query=val('targetQuery').toLowerCase().split(/\s+/)
 const matches=thinkingTargets().filter(m=>query.every(t=>m.toLowerCase().includes(t)))
 const prior=box.value
 for(const option of box.options)option.hidden=!matches.includes(option.value)
 $('targetCount').textContent=matches.length?'匹配 '+matches.length+' 个':'无匹配'
 const empty=!matches.length
 box.disabled=empty
 $('thinkingFields').hidden=empty
 document.querySelector('[data-cmd="x:saveThinking"]').disabled=empty
 if(!empty&&!matches.includes(prior)){
  box.value=matches[0]
  renderThinkingFields()
 }
}
function renderThinkingFields(){
 const m=val('thinkingTarget'),p=state.thinkingProfiles[m],effort=thinkingValue(config(),m)
 const mode=['default','disabled'].includes(effort)?effort:'enabled'
 const modes=[['default','跟随服务商'],['enabled','开启']]
 if(p.canDisable)modes.push(['disabled','关闭'])
 const levels=p.levels.length?p.levels.map(k=>[k,thinkingNames[k]+' · '+k]):[['enabled','模型自动决定']]
 $('thinkingFields').innerHTML=grid(label(choiceLabel('thinkingMode','思考模式'),selectKey('thinkingMode',modes,mode))+
  label(choiceLabel('thinkingEffort','思考强度'),selectKey('thinkingEffort',levels,mode==='enabled'?effort:'high')))+
  '<div id="thinkingTip" role="status"></div>'
 updateThinkingHint()
}
function updateThinkingHint(){
 const p=state.thinkingProfiles[val('thinkingTarget')],mode=val('thinkingMode')
 $('thinkingEffort').disabled=mode!=='enabled'||p.levels.length<=1
 const tips=[]
 if(!p.canDisable)tips.push('该模型始终开启思考，服务商不提供关闭选项。')
 if(!p.levels.length)tips.push('该模型不提供独立的强度档位。')
 if(mode==='default')tips.push('不发送思考参数，沿用服务商的默认策略。')
 else if(mode==='disabled')tips.push('请求关闭思考。')
 else if(p.levels.length)tips.push('写作时请求使用「'+thinkingNames[val('thinkingEffort')]+'」强度。')
 if(p.uncertain)tips.push('此模型的能力尚未确认。兼容参数可能被忽略或拒绝，遇到错误可改为「跟随服务商」。')
 $('thinkingTip').textContent=tips.join('')
}
function billingView(){
 const c=config(),list=localItems('bills')
 const total=status=>list.filter(b=>status.includes(b.status)).reduce((v,b)=>v+(b.cost||0),0)
 const metrics=[['已结及按用量估算',yuan(total(['paid','estimated']))],['执行与待核预留',yuan(total(['pending','unknown']))],['待核请求',list.filter(b=>b.status==='unknown').length+' 笔']]
 if(c.provider&&c.provider!==state.host&&!state.models.length)return featureHead('Usage & limits',pages.billing)+block(note(esc(c.provider)+' · '+quotaSummary(c)+'。连接原服务后可修改预算与价表。')+btn('前往模型连接','model','primary'))
 if(c.provider&&c.provider!==state.host)return featureHead('Usage & limits',pages.billing)+block(
  note('项目原接收方为 '+esc(c.provider)+'，当前接收方为 '+esc(state.host)+'。切换后保留预算、历史账目和原服务配置。请重新核对目标服务的价表与分工。')+
  fbtn('确认切换至当前服务','changeProvider','primary'))
 return featureHead('Usage & limits',pages.billing,fbtn('保存限额','saveBudget','primary'))+
 '<div class="grid">'+metrics.map(([t,v])=>panel('<p>'+t+'</p><div class="big">'+v+'</div>')).join('')+'</div>'+
 '<div class="cols">'+panel('<h2>预算上限 · 人民币</h2><p>留空为不限，0 只允许已知零费用。设限后，未知价格或范围内的未知账目会阻断请求。</p>'+
 grid(Object.entries(limitNames).map(([k,t])=>input('cap'+k,t,c.limits?.[k]==null?'':c.limits[k]/1e6)).join('')+input('concurrency','并发 1–8',c.concurrency||2)+input('output','单次输出 Token · 默认不限，预算预留时填写',outputValue(c)??''))+
 (state.thinkingLevels?group(fbtn('清空费用和输出上限','clearCaps')+'<small>保存限额后生效</small>')+'<p>调用次数不限。设置预算时须同时指定输出上限，以便预留费用。并发只影响同时处理的任务数。</p>':''))+
 panel('<h2>模型价表</h2>'+label('选择模型',selectKey('priced',[['','不修改价表'],...state.models.map(m=>[m,m])]))+'<div id="priceFields">'+priceForm('')+'</div>'+note('预留按输入字节加余量、最大输出与固定费用保守估算。实际账单请逐笔核对，未知受理持续占用预留。'))+'</div>'+
 block('<h2>请求明细</h2>'+list.map(b=>'<div class="row"><div class="maintext"><b>'+esc(b.model+' · '+b.step)+'</b><p>'+esc(b.date+' · '+b.batch+' · '+b.host)+'</p>'+expand('用量和预留依据',display(b))+'</div><span>'+({paid:'账单实付',estimated:'用量折算',unknown:'待核',pending:'预留',rejected:'拒绝'})[b.status]+' · '+yuan(b.cost)+'</span>'+(b.status!=='pending'?fbtn('核账','settle:'+b.id):'')+'</div>').join(''))
}
function providerChoice(){
 return state.providers.find(p=>p.id===val('provider'))
}
function updateReceiver(){
 const p=providerChoice()
 const env=p?.id==='tokenhub'&&state.tokenhubAvailable
 $('key').value=''
 $('key').disabled=!p
 $('receiver').textContent=p?'仅发送到 '+p.host:'请先选择密钥所属服务商，核对接收方后再输入。'
 $('connectionIssue').textContent=''
 $('envConnect').hidden=!env
 $('connectKey').disabled=!p
}
function models(){
 if(!state.providers)return heading('OpenAI compatible','模型连接','本机服务需要重新启动')+
  block(note('请先保存正在编辑的稿件。在原启动窗口按 Ctrl+C，重新打开「启动工作台.cmd」，再刷新本页。当前版本无法选择密钥接收方，已暂停新连接。'))
 const bound=state.providers.find(o=>o.host===config().provider)
 const id=state.models.length?state.provider:location.hash==='#tokenhub'?'tokenhub':bound?.id||(thinkingTargets().length?state.provider:state.provider==='preset'?'preset':state.tokenhubAvailable?'tokenhub':'')
 const chosen=model||state.preferredModel||state.models[0]||''
 const p=state.providers.find(o=>o.id===id)
 const connected=state.models.length>0
 const mismatch=config().provider&&config().provider!==state.host
 return heading('OpenAI compatible','模型连接',connected?'当前连接 · '+state.host:'未连接 · 识别模型只读取目录，不发送文章。')+
 '<div class="cols">'+panel('<h2>服务与密钥</h2>'+
 label(choiceLabel('provider','密钥所属服务商'),selectKey('provider',[['','请选择服务商'],...state.providers.map(v=>[v.id,v.name])],id))+
 '<p class="receiver" id="receiver" role="status">'+esc(p?'仅发送到 '+p.host:'请先选择密钥所属服务商，核对接收方后再输入。')+'</p>'+
 '<p>WorkBuddy 中的腾讯云 API Key 请选择对应地域的 TokenHub。不同平台的密钥不能混用。密钥仅保留在本次服务进程。</p>'+
 '<label class="field">API Key<input type="password" id="key" autocomplete="off" spellcheck="false" placeholder="输入所选服务的 API Key" '+(!p?'disabled':'')+'></label>'+
 '<div id="connectionIssue" class="invalid" role="alert"></div>'+
 group('<button class="primary" data-cmd="connect" id="connectKey" '+(!p?'disabled':'')+'>识别模型</button>'+
 '<button class="btn" data-cmd="connectEnv" id="envConnect" '+(id==='tokenhub'&&state.tokenhubAvailable?'':'hidden')+'>使用环境密钥识别</button>'+(connected?btn('断开并清除','disconnect'):'')))+
 panel('<h2>可见模型 · '+state.models.length+'</h2>'+(connected?
 '<p>以下模型来自 '+esc(state.host)+'。更换服务商并成功识别后更新。</p>'+
 (mismatch?note('当前项目的价表与模型分工绑定至 '+esc(config().provider)+'，请到用量与限额核对并切换。')+fbtn('核对用量与限额','billing'):'')+
 modelChooser(chosen)+
   (state.preferredModel?'<p>腾讯云原厂直供 · '+fbtn('选择 DeepSeek Flash','flash','accent')+'</p>':'')+
   (state.probeLimit?group(btn('测试并选用','test','primary'))+note('仅发送连接测试样例，最多输出 '+Math.min(config().output||4096,state.probeLimit)+' Token。连接测试不套用写作思考设置。'):
    note('本机仍在运行旧版 64 Token 测试。请保存稿件并重启工作台，重新识别模型后再试。'))+
   '<div id="testResult" role="status" aria-live="polite"></div>'+'<p>当前使用　'+esc(model||'未验证')+'</p>':
 '<p>识别成功后在此选择模型。文本测试通过后才可用于写作。</p>'))+'</div>'+thinkingPanel(chosen)
}
async function changeConnection(cmd){
 if(!state.providers)throw Error('请先重新启动本机服务，核对接收方后再连接')
 const p=providerChoice()
 if(cmd==='disconnect'){
  await api('connect',{key:'',provider:state.provider})
 }else{
  const key=val('key'),useEnvironment=cmd==='connectEnv'
  if(!p||(!key&&!useEnvironment)){
   $('connectionIssue').textContent=p?'请输入 API Key':'请选择密钥所属服务商'
   $(p?'key':'provider').focus()
   return
  }
  $('key').value=''
  $('provider').disabled=true
  $('connectionIssue').textContent=''
  $('receiver').textContent='正在读取 '+p.host+' 的模型目录…'
  try{
   await api('connect',{key:useEnvironment?'':key,provider:p.id,receiver:p.host,useEnvironment})
  }catch(e){
   $('receiver').textContent='仅发送到 '+p.host
   $('connectionIssue').textContent=e.message+(state.models.length?' 当前连接未变。':'')
   return
  }finally{$('provider').disabled=false}
 }
 await refresh();render()
}

function routingView(){
 const c=config()
 return featureHead('Model routing',pages.routing,fbtn('保存分工','saveRoute','primary'))+thinkingPanel()+
 '<div class="cols">'+panel('<h2>模型组合</h2>'+label('默认组合',select('preset',state.presets,c.preset||'均衡'))+'<div id="presetRoles">'+routesUI('role',c.presets?.[c.preset])+'</div>'+note('先在模型连接页逐个测试。未配置的步骤沿用当前模型，组合可分别保存。'))+
 panel('<h2>项目覆盖</h2>'+routesUI('projectRole',c.routes)+label('备用模型 · 仅限明确限流',selectKey('backup',[['','关闭自动切换'],...state.valid.map(m=>[m,m])],c.backup))+
 '<p>单次 → 文章 → 项目 → 组合 → 当前模型。备用只限同一接收方且已验证文本能力的模型，最多一次。受理未知不转发。</p>')+'</div>'
}
function skillsView(){
 const current=byId('skills',project().skill)
 return featureHead('Skills & feedback',pages.skills,group(fbtn('新增反馈','feedback')+fbtn('导入技能','skill','primary')))+
 '<div class="cols">'+panel('<h2>规则与模板</h2>'+note('当前版本 · '+esc(current?.name||'内置写作要求')+'。变更仅对本项目后续新稿生效。')+
 localItems('skills').map(k=>expand(k.name+' · '+k.updated+' · '+(k.passed?k.approved?'已批准':'待批准':'回归失败'),display(k.delta)+display(k.output)+(k.passed&&k.id!==current?.id?fbtn(k.approved?'回退到此版':'批准并启用','activate:'+k.id):''))).join('')+
 (current?fbtn('恢复内置要求','activate:'):'') )+
 panel('<h2>待改进反馈</h2><p>记录重复问题、修订规则和可验证的样例。修订差异需人工审查。</p>'+localItems('feedback').map(f=>expand(f.problem,display(f)+fbtn('用此反馈建立回归','skill:'+f.id))).join(''))+'</div>'
}
function remoteInfo(docs){
 const c=config()
 pending.revision=c.revision||0
 pending.materials={}
 pending.once=true
 let message=(docs.some(d=>d.mode==='高效生产'||(d.mode==='自定义'&&!d.stops.includes('outline')))&&pending.op==='outline'?'<p>大纲生成后将继续写正文。</p>':'')
 if(state.valid.length>1)message+=expand('高级选项',label('仅本次改用',pickModel('onceModel')))
 for(const d of docs){
  const materials=d.sources.map(k=>byId('sources',k)).filter(s=>s&&!['仅供核验','排除使用'].includes(s.use)&&['每次确认','允许已授权模型'].includes(s.permission))
  if(d.skill)materials.push(byId('skills',d.skill))
  const r=byId('reports',d.report)
  if(r?.external)materials.push(r)
  pending.materials[d.id]=materials.map(s=>s.id)
  message+=expand(boundBrand(d).name+' · 查看发送资料',contentView({old:d.original,structure:d.structure,materials:materials.map(s=>({name:s.name||s.query,text:s.text,页面:s.pages}))}))
 }
 return message
}
function internalReport(d){
 return {
  需求:{主词:d.keyword,相关词:d.secondary,读者问题:d.questions,品牌:boundBrand(d)?.name,类型:d.kind,篇幅:d.length,语言:d.language,备注:d.notes,项目:pathName(project()),批次:d.batch},
  标题与Meta:{标题:d.title,策略:d.brief,Meta标题:d.meta.title,摘要:d.meta.summary},
  文章网址:d.url||'尚未核对',网址检查时间:d.urlChecked||'',配图替代文字:d.picture?.alt||'',
  目录:d.outline.length?d.outline:'尚无大纲',正文:d.parts,小标题:d.headings,模块:d.blocks,链接:d.quality.links,
  媒体:d.meta.media||'未登记',SEO:{状态:d.checks['SEO 结构']||'未测',字符:d.quality.count,主词次数:d.quality.keywords},
  'CORE-EEAT':d.checks['CORE-EEAT']||'未测',
  证据:d.claims.map(c=>({说法:c.claim,位置:c.place,状态:c.status,风险:c.risk,来源:c.sources.map(k=>{const s=byId('sources',k);return {名称:s.name,版本:s.version,摘录:c.quotes[k]}})})),
  准备状态:{阶段:current(d),方案确认:d.approval,检查:d.checks,问题:d.quality.issues,本机验收通过:d.quality.ready}
 }
}
function restorePanel(){
 return historyRows.map((h,i)=>expand('v'+h.version+' · '+h.event+' · '+h.doc.updated,display({title:h.doc.title,brief:h.doc.brief,parts:h.doc.parts,approval:h.doc.approval})+fbtn('恢复为新修订','restore:'+i))).join('')
}
function focusPart(loc){
 const target=loc==='标题'?document.querySelector('h1'):$('part'+(+loc-1))
 if(target){if(target.closest('.revision'))target.closest('.revision').open=true;target.scrollIntoView({block:'center'});target.focus();target.classList.add('tracked');setTimeout(()=>target.classList.remove('tracked'),2500)}
}
function inputSource(mode='自然语言',raw=''){
 dialog('描述与旧文',label('来源',select('inputMode',['自然语言','旧文'],mode))+area('rawInput','描述写作需求或粘贴原文',raw,7)+fbtn('解析并核对','parse','primary'))
}
function moreCreation(source){
 let k=source?.keyword||'',old='',desc=''
 if(!source){
   const value=val('rawInput')
   if(!value)throw Error('请先输入内容')
   if(val('inputMode')==='旧文'){
    old=value
    const [first,...rest]=value.split(/\r?\n/)
    const title=first.match(/^(?:#{1,6}\s+|标题[：:]\s*)(.+)$/)?.[1]
    if(title&&title.length<=48)k=title
    else if(rest.some(s=>s.trim())&&first.length<=24&&!/[，。！？；.!?]/.test(first))k=first.trim()
   }else{
    desc=value
    k=value.match(/[《「“](.+?)[》」”]/)?.[1]||value.match(/(?:关键词|关于|主题)[：:\s]*([^，。；\n]+)/)?.[1]||value.slice(0,40)
   }
 }
 const reason=source?'沿用原任务的需求与结构，保存为独立草稿。':old?
  (k?'根据旧文首行标题建议主关键词，请核对。':'未找到清晰的独立标题，请填写主关键词。')+'原文将单独保留为只读参考，不会自动写入要求。':
  '根据描述提取主题、语言和篇幅。未识别的字段使用默认值，请核对。'
 create(note(reason+'新稿不继承审批。')+(source?'':fbtn('返回修改原输入','reparse','accent')+expand('查看原输入',display(old||desc))))
 pendingImport=source?{copy:ref(source)}:{original:old,description:desc}
 $('keyword').value=k
 $('keyword').dispatchEvent(new Event('input',{bubbles:true}))
 if(source&&!types.includes(source.kind))$('type').add(new Option(source.kind))
 $('type').value=source?.kind||types.find(t=>desc.includes(t))||types[0]
 if(!$('type').value)$('type').value=types[0]
 const lang=source?.language||desc.match(/英语|英文|中文|德语|日语|法语/)?.[0]||articleLanguage
 if(![...$('lang').options].some(o=>o.value===lang))$('lang').add(new Option(lang,lang))
 $('lang').value=lang
 if(source){$('secondary').value=source.secondary||'';$('questions').value=source.questions||''}
 $('length').value=source?.length||desc.match(/\d+(?:[-–至]\d+)?(?=\s*字)/)?.[0]||'1800–2200'
 $('notes').value=source?.notes||desc
 $('modal').scrollTop=0
}
async function featureCommand(command){
 const [,what,id,loc]=command.split(':')
 const phrase=what==='blocks'&&loc==='links'&&$('part'+id)?.contains(getSelection().anchorNode)?getSelection().toString().trim():''
 if(page==='collections'&&['newBrand','storeBrand'].includes(what)){
  if(what==='newBrand')return dialog(id?'补充品牌资料':'新建品牌',brandForm(byId('sources',id)))
  return storeBrand(id)
 }
 if(page==='collections'&&dirty)throw Error('请先保存页面，或撤销当前编辑')
 if(page==='planning'&&dirty)throw Error('请先保存或撤销当前规划修改')
 if(dirty&&currentSettings())throw Error('请先保存当前编辑')
 if(dirty&&['reader','blocks','quality','bind','brands','claim'].includes(what)&&!(await save()))return
 if(dirty&&!['focus'].includes(what))throw Error('请先保存当前编辑')
 if(pages[what]){
   await refresh();navigate(what);return
 }
 const fields={saveSource:['sourceName','sourceText'],saveFeedback:['problem','rule','case','expected'],makeProject:['brand','site','projectName'],parse:['rawInput'],research:['term'],collectSave:['sourceName'],skillSave:['skillName','ruleText']}
 if(fields[what]&&!validate(fields[what]))return
 const doc=()=>({...ref(active)})
 switch(what){
 case 'newBrand':dialog(id?'编辑品牌':'新建品牌',brandForm(byId('sources',id)));break
 case 'storeBrand':await storeBrand(id);break
 case 'blocks':moduleEditor(id,null,loc,phrase);break
 case 'addRow':{
  const n=$(id+'Rows').querySelector('.moduleRow')?.querySelectorAll('textarea').length||2
  $(id+'Rows').insertAdjacentHTML('beforeend',moduleRow(id,Array(n).fill('')));break}
 case 'addColumn':
  for(const r of $('tableRows').children){
   const n=r.querySelectorAll('textarea').length
   if(n>=10)throw Error('最多 10 列')
   r.lastElementChild.insertAdjacentHTML('beforebegin','<textarea aria-label="第 '+(n+1)+' 列" placeholder="第 '+(n+1)+' 列"></textarea>')
  }
  break
 case 'saveBlocks':{
  const table=readRows('table')
  if(table.length)for(let i=table[0].length-1;i>=0;i--)if(table.every(row=>!row[i]))table.forEach(row=>row.splice(i,1))
  await api('edit',{...doc(),section:+id,table,bullets:val('bulletItems').split(/\n/).map(s=>s.trim()).filter(Boolean),faq:readRows('faq'),links:readRows('links')})
  $('modal').close();await refresh();openDoc(active.id);$('section'+id).scrollIntoView({block:'center'});toast('已保存文章模块');break}

 case 'flash':if($('modelQuery')){$('modelQuery').value='';updateTags($('modelQuery'));filterModels('')} $('models').value=state.preferredModel;showThinkingTarget(state.preferredModel);$('testResult').textContent='已选择 '+state.preferredModel+'，请测试后使用。';break
 case 'menu':menu();break
 case 'backups':dialog('本机项目恢复点',note('从历史修订创建独立副本。保留当前稿件，不恢复审批、权限、模型或引用。完整离线备份仍请停服复制数据库。')+fbtn('建立恢复点','backup','primary')+localItems('backups').map(b=>expand(b.updated+' · '+b.docs.length+' 篇',display(b.docs.map(d=>d.title+' v'+d.version).join('\n'))+fbtn('恢复为副本','recover:'+b.id))).join(''));break
 case 'backup':await manage('backup');break
 case 'recover':if(await askAction('仅创建新副本，不覆盖当前版本。确定继续？','创建副本','恢复备份'))await manage('recover',{backup:id,confirm:true});break
 case 'newProject':dialog('新增项目',input('brand','品牌')+input('site','站点')+input('projectName','项目名称')+fbtn('创建并切换','makeProject','primary'));break
 case 'makeProject':resetScope((await manage('project',{brand:val('brand'),site:val('site'),name:val('projectName')},true)).id);break
 case 'switch':resetScope(id);break
 case 'asset':dialog('录入站内资产',area('assets','每行一条，用制表符分隔 URL、标题、主关键词、类型','',7)+fbtn('确认导入','saveAssets','primary'));break
 case 'saveAssets':await manage('asset',{rows:val('assets').split('\n').map(line=>{const [url,title,keyword,kind]=line.split('\t');return {url,title,keyword,kind}})});break
 case 'lookup':{
  $('hits').textContent=''
  if(!validate(['lookup']))break
  const items=siteInventory(),hits=duplicates(val('lookup'),items)
  const urls=new Set(items.filter(a=>a.url).map(a=>a.url)).size
  $('hits').innerHTML=items.length?display('已检查本站 '+urls+' 个已录入页面、'+items.filter(a=>!a.url).length+' 篇历史稿。\n'+
    (hits.join('\n')||'在以上范围内未命中。')):note('无法检查，本站尚无页面资产或历史稿件。请先导入页面。')
  break}
 case 'collect':{
  const r=byId('reports',id),p=r.pages[+loc]
  dialog('核对网页摘录',input('sourceName','网页地址',p.url)+display('采集时间 · '+r.date)+display(p.excerpt)+importPolicy()+fbtn('确认入库','collectSave:'+id+':'+loc,'primary'))
  break}
 case 'collectSave':{
  const r=byId('reports',id),p=r.pages[+loc],name=val('sourceName'),prior=localItems('sources').find(s=>s.name===name)
  if(prior&&!await askAction('同名网页将保存为新版本，原记录保持不变。','保存版本','更新网页资料'))return
  await manage('source',{name,text:[p.url,r.date,p.excerpt].join('\n'),use:val('use'),permission:val('perm'),base:prior?.id||'',confirm:true})
  break}
 case 'manualSource':dialog('手工摘录',input('sourceName','名称及位置')+area('sourceText','原文','',6)+importPolicy()+fbtn('确认入库','saveSource','primary'));break
 case 'saveSource':{
  const name=val('sourceName'),prior=localItems('sources').find(s=>s.name===name)
  if(prior&&!await askAction('将为同名资料建立新版本。旧版保持不变。','保存版本','更新资料'))return
  await manage('source',{name,text:val('sourceText'),use:val('use'),permission:val('perm'),base:prior?.id||'',confirm:true});break}
 case 'files':dialog('文件与文件夹',filesUI()+importPolicy()+fbtn('读取并比较','readFiles')+'<div id="fileResult"></div>');break
 case 'readFiles':await parseFiles(false);break
 case 'commitFiles':{
  const list=inspected.filter((s,i)=>checked('take'+i))
  if(!list.length)throw Error('请先选择要导入的资料')
  for(const s of list)await manage('source',{...s,use:val('use'),permission:val('perm'),confirm:true},true)
  $('modal').close();render();break}
 case 'inspect':{
  const s=byId('sources',id)
  dialog('资料版本 '+s.version,display(s.name)+display(s.text)+label('全部同名版本的外发权限',select('perm',state.permissions,s.permission))+fbtn('应用权限','permission:'+id,'primary'));break}
 case 'permission':await manage('permission',{source:id,permission:val('perm')});break
 case 'prevSource':sourcePage=Math.max(0,sourcePage-1);$('sourceRows').innerHTML=sourceRows();break
 case 'nextSource':if((sourcePage+1)*12<localItems('sources').filter(s=>normalized(s.name+' '+s.use+' '+s.text).includes(normalized(sourceQuery))).length)sourcePage++;$('sourceRows').innerHTML=sourceRows();break
 case 'reverse':navigate('claims',id);break
 case 'clearSource':return trail.back()
 case 'research':await manage('research',{mode:val('researchMode'),query:val('term'),date:val('date'),market:val('market'),language:val('language'),text:val('material'),urls:val('urls').split('\n').filter(Boolean),allow:val('allow'),deny:val('deny'),limit:val('limit'),budget:val('cap'),consent:checked('internet'),external:checked('shareReport')});break
 case 'bind':dialog('本篇资料与报告',brandField(active,true)+recommend(active.keyword)+sourceChoices(active)+label('报告',selectKey('reportId',[['','无'],...localItems('reports').map(r=>[r.id,r.query+' · '+r.date])],active.report))+fbtn('应用并重置检查','saveBind','primary'));break
 case 'saveBind':await manage('bind',{...doc(),...sourceValues()});break
 case 'claim':claimDialog(id,loc);break
 case 'saveClaim':{
  const sources=active.sources.filter(k=>val('q'+k))
  await manage('claim',{...doc(),cid:id,place:val('place'),claim:val('claim'),status:val('claimStatus'),risk:val('risk'),sources,quotes:Object.fromEntries(sources.map(k=>[k,val('q'+k)]))});break}
 case 'focus':focusPart(id);break
 case 'locate':openDoc(id);focusPart(loc);break
 case 'reader':{
  const r=await api('reader',doc())
  const issues=active.quality.issues
  dialog('读者版预览',(issues.length?note(esc(issues.join(' · '))):'')+
   expand('交稿前检查',articleChecks(active)+fbtn('打开质检清单','quality'))+'<iframe sandbox title="读者稿" class="readerFrame"></iframe>')
  $('modal').querySelector('iframe').srcdoc=r.html
  break}
 case 'internal':dialog('内部核验记录',display(internalReport(active))+fbtn('下载内部记录','download'));break
 case 'download':{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([$('modal').querySelector('.readable').innerText],{type:'text/plain;charset=utf-8'}))
  link.download=active.id+'-内部记录.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);break}
 case 'quality':dialog('人工核验与质检',articleChecks(active)+seoSummary(active)+display(active.quality.links)+input('metaTitle','搜索标题',active.meta.title)+'<small id="mtLen"></small>'+area('summary','搜索摘要',active.meta.summary)+'<small id="mdLen"></small>'+area('media','媒体位置、替代文字及检查依据',active.meta.media)+state.checklist.map((t,i)=>label(t,select('check'+i,['未测','通过','失败','不适用'],active.checks[t]))).join('')+fbtn('保存核验结果','saveQuality','primary'));metaHints();break
 case 'saveQuality':await manage('quality',{...doc(),meta:{title:val('metaTitle'),summary:val('summary'),media:val('media')},checks:Object.fromEntries(state.checklist.map((t,i)=>[t,val('check'+i)]))});break
 case 'history':historyRows=await api('history',doc());dialog('版本历史',note('恢复只创建新修订，旧授权和审批不延用。')+restorePanel());break
 case 'restore':if(await askAction('创建新修订并重新审批？','恢复','恢复修订'))await manage('restore',{...doc(),from:historyRows[id].version});break
 case 'copy':moreCreation(active);break
 case 'other':inputSource();break
 case 'reparse':inputSource(pendingImport.original?'旧文':'自然语言',pendingImport.original||pendingImport.description);break
 case 'parse':moreCreation();break
 case 'options':dialog('模式与模型',modeFields(active)+input('priority','优先级 · 数字越大越优先',active.priority)+routesUI('articleRole',active.routes)+fbtn('保存设置','saveOptions','primary'));break
 case 'saveOptions':await manage('options',{...doc(),...modeValues(),priority:val('priority'),routes:routesValue('articleRole')});break
 case 'bypass':request('bypass',[active]);break
 case 'settle':dialog('核对账单',input('actual','实际支付金额（元）')+fbtn('以实付替换预估','paid:'+id,'primary'));break
 case 'paid':await manage('settle',{request:id,amount:val('actual')});break
 case 'changeProvider':await manage('provider',{receiver:state.host,revision:config().revision});break
 case 'clearCaps':
  for(const k of Object.keys(limitNames))$('cap'+k).value=''
  $('output').value=''
  toast('已清空，请点击「保存限额」应用')
  break
 case 'openThinking':thinkingDialog();break
 case 'saveThinking':{
  const c=config()
  const thinking=val('thinkingMode')==='enabled'?val('thinkingEffort'):val('thinkingMode')
  const target=val('thinkingTarget')
  if($('thinkingTarget').disabled)throw Error('请选择要设置的模型')
  await manage('generation',{model:target,epoch:state.epoch,revision:c.revision||0,receiver:c.provider||state.host,thinking,unlimited:checked('removeCaps')},true)
  $('modal').close()
  showThinkingTarget(target)
  toast(target+' · 已保存思考设置 · '+thinkingNames[thinking])
  break}
 case 'saveBudget':case 'saveRoute':{
  const c=config(),budget=what==='saveBudget'
  const preset=budget?c.preset||'均衡':val('preset')
  await manage('settings',{revision:c.revision||0,preset,backup:budget?c.backup||'':val('backup'),roles:budget?c.presets?.[preset]||{}:routesValue('role'),routes:budget?c.routes||{}:routesValue('projectRole'),
   concurrency:budget?val('concurrency'):c.concurrency||2,output:budget?val('output'):outputValue(c),
   priced:budget?val('priced'):'',price:Object.fromEntries(Object.keys(priceNames).map(k=>[k,val('price'+k)])),
   limits:Object.fromEntries(Object.keys(limitNames).map(k=>[k,budget?val('cap'+k):c.limits?.[k]==null?'':c.limits[k]/1e6]))});break}
 case 'feedback':dialog('反馈与回归样例',input('problem','重复问题')+area('rule','最小修订规则')+input('case','回归输入',page==='article'?active.keyword:'')+input('expected','预期输出必须包含')+fbtn('保存反馈','saveFeedback','primary'));break
 case 'saveFeedback':await manage('feedback',{problem:val('problem'),rule:val('rule'),case:val('case'),expected:val('expected')});break
 case 'skill':{
  const f=byId('feedback',id)
  dialog('导入规则与模板',input('skillName','名称和声明版本')+filesUI()+fbtn('合并预览文本文件','skillRead')+'<div id="fileResult"></div>'+area('ruleText','写作规则快照（仅导入 MD、TXT、JSON，使用时随请求发送）',(byId('skills',project().skill)?.text||'')+(f?'\n'+f.rule:''),6)+(f?display(f)+area('output','该输入的实际试写结果')+check('verified','我已人工复核样例输出'):'')+fbtn('比较并保存候选','skillSave:'+(id||''),'primary'));break}
 case 'skillRead':await parseFiles(true);break
 case 'skillSave':await manage('skill',{base:project().skill||'',feedback:id,name:val('skillName'),text:val('ruleText'),verified:checked('verified'),output:val('output')});break
 case 'activate':if(await askAction('仅改变当前项目后续新稿的规则。确定启用？','启用','启用规则'))await manage('activate',{skill:id,base:project().skill||'',approve:true});break
 case 'next':offset+=25;$('results').innerHTML=results(filtered());break
 case 'prev':offset=Math.max(0,offset-25);$('results').innerHTML=results(filtered());break
 }
}
document.addEventListener('change',e=>{
 const t=e.target
 if(t.id==='thinkingTarget')renderThinkingFields()
 if(t.id==='models')showThinkingTarget(t.value)
 if(t.id==='thinkingMode'||t.id==='thinkingEffort')updateThinkingHint()
 if(t.id==='evidenceStatus'){
  let count=0
  for(const panel of document.querySelectorAll('#view .panel')){
   const claims=[...panel.querySelectorAll('[data-evidence]')]
   claims.forEach(row=>row.hidden=t.value!=='全部'&&row.dataset.evidence!==t.value)
   panel.hidden=!claims.some(row=>!row.hidden)
   if(!panel.hidden)count++
  }
  $('evidenceCount').textContent=count+' 篇相关稿件 · '+(byId('sources',chosenSource)?.name||'全部来源')
 }
 if(t.id==='flowMode')$('customStops').hidden=t.value!=='自定义'
 if(t.id==='models'&&$('testResult'))$('testResult').textContent=''
 if(t.id==='priced')$('priceFields').innerHTML=priceForm(t.value)
 if(t.id==='preset')$('presetRoles').innerHTML=routesUI('role',config().presets?.[t.value])
})
document.addEventListener('input',e=>{
 if(e.target.id==='projectFilter')$('projectRows').innerHTML=projectRows(e.target.value)
 if(e.target.id==='sourceQuery'){sourcePage=0;sourceQuery=e.target.value;$('sourceRows').innerHTML=sourceRows()}
})
// Author-facing labels are separate from the article's publication language.
let articleLanguage='英语'
const languages=['英语','简体中文','繁體中文','日语','德语','法语','西班牙语','葡萄牙语','意大利语','韩语']
function languageField(id='lang',v=articleLanguage){
 return field(id,'文章语言',select(id,[...new Set([...languages,v])],v))
}
const articleSteps={
 draft:{n:1,name:'填写需求',hint:'手写方案，或绑定品牌后生成。'},
 brief:{n:2,name:'确认方案',hint:'只需核对方向和关键约束，其余设置已预填。'},
 approved:{n:3,name:'生成大纲',hint:'生成章节，或每行手写一节后保存。'},
 outline:{n:4,name:'确认大纲',hint:'每行一节，按正文顺序排列。'},
 writing:{n:5,name:'撰写正文',hint:'一次生成全文并统稿，已有正文会保留。'},
 review:{n:6,name:'检查文章',hint:'核对事实、链接和读者预览。'},
 accepted:{n:7,name:'下载文章',hint:'读者稿为 HTML 压缩包，内部核验记录单独保存。'}
}
function workflow(d){
 const current=articleSteps[d.stage].n,latest=articleSteps[active.stage].n
 return '<ol class="flow" aria-label="创作进度">'+Object.entries(articleSteps).map(([key,{n,name}])=>
  '<li '+(n===current?'aria-current="step"':n<latest?'class="done"':'')+'><button type="button" data-cmd="step:'+key+'" '+(n>latest?'disabled':'')+'><span>'+
  (n<latest&&n!==current?icon('check'):n)+'</span><b>'+name+'</b></button></li>').join('')+'</ol>'
}
const generationProgress=t=>'<div class="generationProgress" role="status">'+esc(t)+'<progress aria-label="'+esc(t)+'"></progress></div>'
const spinning=t=>'<span class="progressNote" role="status"><i aria-hidden="true"></i>'+esc(t)+'</span>'
function jobLabel(d){
 const done=d.parts.filter(p=>p.trim()).length
 return d.job==='queued'?'正在排队':d.op==='plan'?'正在生成方案':d.op==='outline'?'正在生成大纲':done===d.parts.length?'正在统稿':'正在生成全文并统稿 · '+d.parts.length+' 节'
}
document.addEventListener('change',e=>{if(e.target.id==='homeLang')articleLanguage=e.target.value})
function keywordFields(d={}){
 return input('keyword','主关键词',d.keyword??promptValue)+expand('相关关键词与读者问题',input('secondary','相关关键词（可选）',d.secondary)+area('questions','读者常问的问题（可选）',d.questions,2,'placeholder="每行一个问题，用于规划 FAQ"'))
}
function requirements(d={}){
 return area('notes','本篇写作要求（可选）',d.notes,3,'placeholder="例如：写给初次购买者，重点比较使用成本"')+'<small>生成时会先回答具体问题，写清依据与限制，删除套话、机械排比和重复总结。</small>'
}
function contentView(v){
 if(v==null||v==='')return ''
 if(typeof v!=='object')return '<div class="prose">'+citationUI.render(esc(v))+'</div>'
 if(Array.isArray(v))return v.map(contentView).join('')
 const names={blocks:'文章模块',headings:'公开小标题',claim:'说法',status:'核验状态',risk:'风险',place:'位置',keyword:'主关键词',kind:'文章类型',length:'篇幅',language:'文章语言',notes:'本篇要求',secondary:'相关词',questions:'读者问题',brief:'写作方案',title:'标题',outline:'中文大纲',parts:'正文',summary:'搜索摘要',text:'内容',name:'资料',old:'原文',structure:'参考结构',materials:'使用资料',model:'模型',source:'来源',plan:'方案',write:'正文',review:'审校',heading:'小标题',table:'表格',bullets:'无序列表',faq:'常见问题',links:'链接'}
 return '<dl class="readable">'+Object.entries(v).map(([k,x])=>{const value=contentView(x);return value?'<dt>'+esc(names[k]||k)+'</dt><dd>'+value+'</dd>':''}).join('')+'</dl>'
}
function positionLabel(title,keyword){
 const pos=title.toLowerCase().indexOf(keyword.toLowerCase())
 return pos<0?'未完整匹配主词':'主词在第 '+([...title.slice(0,pos)].length+1)+' 位'
}

const titleHint=(v,k)=>v?[...v].length+' 字符 · '+positionLabel(v,k):'选择候选标题，或自行填写。'
function metaHints(){
 for(const [id,out,lo,hi] of [['metaTitle','mtLen',25,60],['summary','mdLen',60,155]]){
  const n=[...val(id)].length
  $(out).textContent=n+' 字符 · 建议 '+lo+'–'+hi
  $(out).className=n>=lo&&n<=hi?'ok':'muted'
 }
}
document.addEventListener('input',e=>{
 if(['metaTitle','summary'].includes(e.target.id))metaHints()
})
function matchingSpecs(table){
 if(!table||table.length<2)return []
 const same=values=>values.length>=2&&new Set(values.map(v=>v.trim().toLowerCase())).size===1
 const [head,...body]=table,result=[]
 for(const [key,...values] of body)if(same(values))result.push(key+' '+values[0])
 for(let j=1;j<head.length;j++)if(same(body.map(row=>row[j])))result.push(head[j]+' '+body[0][j])
 return result
}
function sectionPlan(d,i){
 const plan=d.outline[i],heading=d.headings?.[i]
 if(plan.length<=65&&!heading)return '<h3>'+esc(plan)+'</h3>'
 return '<details class="sectionPlan"><summary>'+icon('list')+' 第 '+(i+1)+' 节 · 查看大纲与依据</summary><p>'+esc(plan)+'</p></details>'
}
function checkFindings(d){
 const q=d.quality,english=/英语|英文|^en\b|english/i.test(d.language)
 const clean=s=>s.replace(/\[C\d+\]/g,'').trim()
 const body=clean(d.parts.join('\n\n'))
 const first=body.split(/\n\s*\n/)[0].trim().split(/\s+/).filter(Boolean)
 const [min,max=min]=d.length.split(/[-–~至]/).map(Number)
 const flags=[]
 const units=q.units??body.split(/\s+/).filter(Boolean).length
 if(units<min||units>max)flags.push('正文目标 '+d.length+'，当前 '+units)
 if(english){
  if(first.length<40||first.length>80)flags.push('首段 '+first.length+' 词，建议 40–80 词')
  if(!body.split(/\s+/).slice(0,100).join(' ').toLowerCase().includes(d.keyword.toLowerCase()))flags.push('前 100 词未完整匹配主词，请检查自然变体')
  if(/\b(in today.s fast.paced world|let.s dive in|game.changer|guaranteed|we tested|click here|in conclusion)\b/i.test(body))flags.push('检查套话、保证或亲测表述')
 }
 const duplicates=[]
 for(const block of Object.values(d.blocks||{})){
  duplicates.push(...matchingSpecs(block.table))
 }
 if(duplicates.some(x=>/width|宽度/i.test(x))&&/(?:gate|doorway|opening)[^\n.!?]{0,80}\b(?:choose|pick|prefer|favor)\b|(?:窄门|门宽|窄口)[^。]{0,30}(?:选|推荐)/i.test(body))
  flags.push('文中可能按通道宽度推荐了某一款。请核对门宽和停车长度是否混用。')
 if(!d.meta.title||!d.meta.summary)flags.push('请补充搜索标题与摘要')
 return {flags,duplicates,first,english}
}
function articleChecks(d){
 const {flags,duplicates,first,english}=checkFindings(d)
 const done=state.checklist.filter(k=>['通过','不适用'].includes(d.checks[k])).length
 return '<section class="preflight"><div class="group"><strong>'+icon('shield')+' 交稿前检查</strong><span>人工核验 '+done+' / '+state.checklist.length+'</span></div>'+
 '<progress aria-label="人工核验" max="'+state.checklist.length+'" value="'+done+'"></progress><p>目标 '+esc(d.length)+(english?' 词 · 首段 '+first.length+' 词':'')+' · 已核实 '+d.claims.filter(c=>c.status==='已核实').length+' 条</p>'+
 (duplicates.length?'<p>'+icon('table')+' 相同规格 · '+esc(duplicates.join('、'))+'。请核对推荐理由，不能据此判断某款更优。</p>':'')+
 flags.map(f=>'<p class="advice">'+esc(f)+'</p>').join('')+
 '<small>字数与用词仅供参考，事实、来源和适用范围需逐项核实。</small></section>'
}
function seoSummary(d,compact=false){
 const blocks=Object.values(d.blocks||{}),q=d.quality
 const word=/中|^zh/i.test(d.language)?'字':'词'
 const terms=(d.secondary||'').split(/[，,、；;\n]/).map(t=>t.trim()).filter(Boolean)
 const body=d.parts.join(' ').toLowerCase()
 const missing=terms.filter(t=>!body.includes(t.toLowerCase()))
 return '<div class="seoSummary"><p>正文 '+q.units+' '+word+' · 主词 '+q.keywords+' 次</p><p>表格 '+blocks.filter(x=>x.table?.length).length+' · 问答 '+blocks.reduce((n,x)=>n+(x.faq?.length||0),0)+' · 链接 '+q.links.length+'</p>'+
 (missing.length&&body.trim()?'<p>正文未提及 · '+esc(missing.join('、'))+'</p>':'')+
 (compact?'':'<small>字数与主词仅统计正文段落。</small>')+'</div>'
}


function modelChooser(chosen){
 const search=state.models.length>10?'<div class="modelSearch">'+icon('search')+'<input type="search" id="modelQuery" aria-label="筛选模型" placeholder="按名称筛选模型，例如 flash"><small role="status" id="modelCount">'+state.models.length+' 个</small></div>':''
 return search+label(choiceLabel('models','当前连接的模型'),select('models',state.models,chosen))
}
function filterModels(query){
 const terms=query.toLowerCase().trim().split(/\s+/)
 const box=$('models')
 let found=0
 for(const opt of box.options){
  const match=terms.every(t=>opt.value.toLowerCase().includes(t))
  opt.hidden=!match
  if(match)found++
 }
 $('modelCount').textContent=found?found+' 个匹配':'无匹配'
 const hidden=box.selectedOptions[0]?.hidden
 $('modelCount').textContent+=hidden?' · 请重新选择':''
 const test=document.querySelector('[data-cmd="test"]')
 if(test)test.disabled=!found||hidden
 box.disabled=!found
}
document.addEventListener('input',e=>{
 if(e.target.id==='modelQuery')filterModels(e.target.value)
 if(e.target.id==='targetQuery')filterThinkingTargets()
})
document.addEventListener('change',e=>{
 if(e.target.id==='models'&&$('modelQuery'))filterModels($('modelQuery').value)
})

// Keep the authored string in the real control. Tags are a projection, never a second form value.
function keywordPieces(el){
 const raw=el.value
 if(el.id==='paste'){
  const lines=raw.split(/\r?\n/),column=lines[0].split('\t').map(x=>x.trim()).indexOf('主关键词')
  return lines.map((line,index)=>({index,text:line.split('\t')[Math.max(0,column)]?.trim()||'待补关键词'}))
   .filter(({index})=>(index||column<0)&&lines[index].trim())
 }
 if(el.id==='secondary')return Array.from(raw.matchAll(/[^,，、;；\n]+/g),m=>({index:m.index,text:m[0].trim()})).filter(x=>x.text)
 return raw.trim()?[{text:raw.trim(),index:0}]:[]
}
function updateTags(el){
 const host=el.closest('.tagHost')
 if(!host)return
 const strip=host.querySelector('.tagStrip')
 const items=keywordPieces(el)
 strip.replaceChildren()
 host.classList.toggle('tagged',items.length>0)
 if(!items.length)return
 const editAt=item=>{
  el.focus()
  const at=el.id==='paste'?el.value.split('\n').slice(0,item.index).reduce((n,l)=>n+l.length+1,0):item.index
  const pos=el.value.indexOf(item.text,at)
  if(pos>=0)el.setSelectionRange(pos,pos+item.text.length)
 }
 for(const item of items){
  const tag=document.createElement('span')
  tag.className='keywordTag'
  const edit=document.createElement('button'),remove=document.createElement('button')
  edit.type=remove.type='button'
  edit.textContent=item.text
  edit.title='编辑 '+item.text
  edit.onclick=e=>{e.preventDefault();editAt(item)}
  remove.className='removeTag'
  remove.innerHTML=icon('cross')
  remove.setAttribute('aria-label','删除 '+item.text)
  remove.onclick=e=>{
   e.preventDefault()
   if(el.id==='paste')el.value=el.value.split('\n').filter((_,i)=>i!==item.index).join('\n')
   else el.value=items.filter(x=>x!==item).map(x=>x.text).join(', ')
   el.dispatchEvent(new Event('input',{bubbles:true}))
   const remaining=strip.querySelectorAll('.removeTag')
   ;(remaining[Math.min(items.indexOf(item),remaining.length-1)]||el).focus()
  }
  tag.append(edit,remove)
  strip.append(tag)
 }
 if(['secondary','paste'].includes(el.id)){
  const more=document.createElement('button')
  more.type='button'
  more.className='addTag'
  more.innerHTML=icon('plus')+'添加'
  more.onclick=e=>{
   e.preventDefault()
   el.focus()
   const sep=el.id==='paste'?'\n':', '
   if(!el.value.endsWith(sep)){
    el.value+=sep
    el.dispatchEvent(new Event('input',{bubbles:true}))
   }
   el.setSelectionRange(el.value.length,el.value.length)
  }
  strip.append(more)
 }
}
function enableTags(root){
 if(!(root instanceof Element))return
 const selector='#prompt,#keyword,#secondary,#lookup,#term,#paste,#query,#sourceQuery,#projectFilter,#modelQuery,#targetQuery'
 for(const el of root.matches(selector)?[root]:root.querySelectorAll(selector)){
  if(el.closest('.tagHost'))continue
  const host=document.createElement('span'),strip=document.createElement('span')
  host.className='tagHost'
  strip.className='tagStrip'
  el.before(host)
  host.append(el,strip)
  el.addEventListener('blur',()=>updateTags(el))
  if(el.id==='secondary')el.addEventListener('paste',e=>{
   const pasted=e.clipboardData?.getData('text/plain')||''
   if(!/[\r\n]/.test(pasted))return
   e.preventDefault()
   el.setRangeText(pasted.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).join(', '),el.selectionStart,el.selectionEnd,'end')
   el.dispatchEvent(new Event('input',{bubbles:true}))
  })
  el.addEventListener('input',()=>{if(document.activeElement!==el)updateTags(el)})
  el.addEventListener('keydown',e=>{
   if(e.isComposing||e.keyCode===229)return
   if(e.key==='Enter'&&el.id!=='paste'&&!e.shiftKey&&el.value.trim()){
    e.preventDefault()
    el.blur()
    strip.querySelector('button')?.focus()
   }
  })
  updateTags(el)
 }
}
new MutationObserver(changes=>{
 for(const c of changes)for(const node of c.addedNodes)enableTags(node)
}).observe(document.body,{subtree:true,childList:true})
document.addEventListener('change',e=>{
 if(e.target.id==='file'&&$('paste'))updateTags($('paste'))
})

// Weekly site pages. All drafts stay in the project-scoped browser database.
