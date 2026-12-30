

const $=id=>document.getElementById(id),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const paths={down:'m6 9 6 6 6-6',right:'M4 12h16m-6-6 6 6-6 6',up:'M12 20V4m-7 7 7-7 7 7',cross:'m6 6 12 12M6 18 18 6',moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',settings:'m10 2-.7 2.7-2 .9L4.7 5 2 9l2.2 2v2L2 15l2.7 4 2.6-.6 2 .9L10 22h4l.7-2.7 2-.9 2.6.6 2.7-4-2.2-2v-2L22 9l-2.7-4-2.6.6-2-.9L14 2ZM16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0',file:'M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4',book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',clip:'M20 11 11 20A5.7 5.7 0 0 1 3 12L13 2a4 4 0 0 1 6 6L9 18a2.1 2.1 0 1 1-3-3l9-9',upload:'M4 14v6h16v-6M12 16V3M7 8l5-5 5 5',folder:'M2 5h8l2 3h10v12H2Z',edit:'m4 16 13-13 4 4L8 20l-5 1Zm10-10 4 4M13 21h8',list:'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',clock:'M12 7v5l4 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',menu:'M3 6h18M3 12h18M3 18h18',check:'M4 12l5 5L20 6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',stack:'m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',plus:'M12 4v16M4 12h16',chart:'M4 20v-7m8 7V4m8 16V9',arrow:'M6 18 18 6M6 6h12v12'}


Object.assign(paths,{
 back:'M20 12H4m7-7-7 7 7 7',refresh:'M20 10A8 8 0 1 0 19 16M20 4v6h-6',
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 brand:'m3 3 12 3 6 9-6 6-9-6L3 3Zm0 0 7 7m3 2a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM9 17l8-8',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-6 6-6 14 0 20 6-6 6-14 0-20Z',
 mode:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h5m4 0h9M7 4h4v4H7zM13 10h4v4h-4zM8 16h4v4H8z',
 queue:'M3 5h18M3 12h8M3 19h7m4-10 7 5-7 5z',
 model:'M6 6h12v12H6zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4M18 9h4m-4 6h4M10 10h4v4h-4z',
 more:'M4 12h.1M12 12h.1M20 12h.1M3 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0m8 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0m8 0a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
 eye:'M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 shield:'m12 2 8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
 download:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
 save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-7h10v7',
 filter:'M3 4h18l-7 9v6l-4 2v-8z',
 table:'M3 4h18v16H3zM3 9h18m-18 5h18M10 9v11'
})
const actionIcons={home:'home','x:brands':'brand',list:'book',batch:'stack',queue:'queue',model:'model','x:menu':'more',
 save:'save','x:quality':'shield','x:reader':'eye','x:history':'clock','x:bind':'clip','x:claim':'search','x:blocks':'table',
 'x:feedback':'edit','x:saveQuality':'shield','x:storeBrand':'save','x:saveBlocks':'save','run:plan':'edit','run:approve':'check','run:outline':'list','run:confirm':'check','run:write':'brand','run:accept':'shield','run:export':'download',test:'model'}
const selectIcons={homeLang:'globe',lang:'globe',kind:'file',type:'file',homeMode:'mode',flowMode:'mode',models:'model',batches:'stack',filter:'filter',brandChoice:'brand',provider:'model',thinkingEffort:'chart',thinkingMode:'mode'}
function choiceLabel(id,title){
 return selectIcons[id]?'<span class="choiceLabel">'+icon(selectIcons[id])+title+'</span>':title
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const btn=(label,cmd,style='btn',pic=actionIcons[cmd]||actionIcons[cmd.split(':').slice(0,2).join(':')]||'')=>'<button type="button" class="'+style+'" data-cmd="'+cmd+'">'+(pic?icon(pic):'')+label+'</button>'
function iconButton(name,cmd,pic){
 return '<button type="button" class="icon" aria-label="'+esc(name)+'" title="'+esc(name)+'" data-cmd="'+esc(cmd)+'">'+icon(pic)+'</button>'
}
const choiceHints={
 kind:{购买指南:'帮助选购与决策',教程:'分步骤讲解操作',博客:'围绕一个问题展开',对比文章:'按共同条件比较'},
 homeMode:{标准创作:'确认方案和大纲，一次生成全文',精细控制:'确认方案和大纲，一次生成全文并统稿',高效生产:'确认方案后自动续写',自定义:'自行指定暂停节点'}
}
function optionHint(id,t){
 const hint=choiceHints[id]?.[t]
 return hint?'data-hint="'+esc(hint)+'" ':''
}
const select=(id,options,v)=>'<select id="'+id+'"'+(id==='operation'?' aria-label="批量操作"':'')+'>'+options.map(t=>'<option '+optionHint(id,t)+(t===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>'
// Field-level validation is shared by the editor, dialogs and search.
const requiredFields=/^(brandWebsite|keyword|batchName|length|lang|title|b[0-7]|sourceName|sourceText|problem|rule|case|expected|lookup|brand|site|projectName|rawInput|term|skillName|ruleText)$/
function field(id,title,control){
 title=choiceLabel(id,title)
 if(!requiredFields.test(id))return label(title,control)
 return '<label class="field"><span>'+title+' <span class="required" aria-hidden="true">*</span></span>'+
  control.replace(' id=', ' required aria-describedby="'+id+'-error" id=')+
  '<span class="invalid" id="'+id+'-error" role="alert"></span></label>'
}
function clearIssue(t){
 if(!t)return
 t.removeAttribute('aria-invalid')
 const node=$(t.id+'-error')
 if(node)node.textContent=''
}
function issue(t,message){
 t.setAttribute('aria-invalid','true')
 const node=$(t.id+'-error')
 if(node)node.textContent=message
 t.focus({preventScroll:true})
 t.closest('.field')?.scrollIntoView({block:'center',behavior:'instant'})
}
function validate(ids){
 let first
 for(const id of ids){
  const el=$(id)
  if(!el)continue
  clearIssue(el)
  const name=(el.labels?.[0]?.querySelector(':scope > span:not(.required)')?.textContent||el.labels?.[0]?.textContent||id).replace('*','').trim()
  let message=!el.value.trim()?'请填写'+name:''
  if(id==='length'&&!message){
   const m=el.value.trim().match(/^([1-9]\d{0,5})(?:\s*[-–~至]\s*([1-9]\d{0,5}))?$/)
   if(!m||Number(m[1])>Number(m[2]||m[1]))message='请填写正整数或从小到大的区间，例如 1800–2200'
  }
  if(message){
   el.setAttribute('aria-invalid','true')
   $(id+'-error').textContent=message
   first??=el
  }
 }
 if(first){
  for(let el=first;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true
  if(first.id==='title'&&$('titleChoices')){$('titleChoices').hidden=false;$('switchTitle').setAttribute('aria-expanded','true')}
  issue(first,$(first.id+'-error').textContent)
 }
 return !first
}
function statusPicker(){
 const groupOptions=(name,items)=>'<optgroup label="'+name+'">'+Object.values(items).map(t=>'<option '+(filter===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</optgroup>'
 return '<select id="filter"><option>全部状态</option>'+groupOptions('创作阶段',stages)+groupOptions('队列状态',jobs)+'</select>'
}

const input=(id,title,v='')=>field(id,title,'<input id="'+id+'" value="'+esc(v)+'">')
const area=(id,title,v='',rows=3,attr='')=>field(id,title,'<textarea rows="'+rows+'" id="'+id+'" '+attr+'>'+esc(v)+'</textarea>')
const panel=s=>'<div class="panel stack">'+s+'</div>',note=s=>'<div class="notice">'+s+'</div>'
const group=s=>'<div class="actions">'+s+'</div>'
function heading(en,title,desc,act=''){
 return '<section class="page"><div class="pagePath">'+btn('返回','back','btn','back')+'<small>'+en+'</small></div><div class="group"><h1>'+esc(title)+'</h1>'+act+'</div><p class="lead">'+esc(desc)+'</p></section>'
}
const types=['购买指南','教程','博客','对比文章']
const stages={draft:'待写方案',brief:'待确认方案',approved:'待写大纲',outline:'待确认大纲',writing:'正文编辑',review:'待人工验收',accepted:'已验收'}
const jobs={queued:'排队中',running:'生成中',failed:'失败',unknown:'受理待核对',paused:'已暂停',cancelled:'已取消'}
const ops={bypass:'仅本次跳过方案确认',plan:'生成方案',approve:'确认方案与标题',outline:'生成大纲',confirm:'确认大纲',write:'生成正文并统稿',review:'提交人工验收',accept:'验收终稿',export:'下载读者版',pause:'暂停',cancel:'取消执行',checked:'已核对受理状态'}
const byStage={draft:'plan',brief:'approve',approved:'outline',outline:'confirm',writing:'write',review:'accept',accepted:'export'}
const busy=d=>['queued','running'].includes(d.job)
const lengthLabel=d=>d.length+(/中|^zh/i.test(d.language)?' 字':' 词')
const current=d=>jobs[d.job]||stages[d.stage]
const ref=d=>({id:d.id,version:d.version})
let state, page='home',tab=0,active,theme=localStorage.theme==='dark',timer,selected=new Map(),model='',rows=[],token='',pending,dirty=false,sending=false
let homeMode='标准创作',batch='',filter='',query='',promptValue='',kind=types[0]
function toast(s){clearTimeout(timer);$('toast').textContent=s;timer=setTimeout(()=>$('toast').textContent='',4200)}
function dialog(title,s){
 const parent=currentSettings()
 if(parent&&!s.includes('class="preferences"'))$('modal').dataset.parentSettings=parent
 else delete $('modal').dataset.parentSettings
 $('modal').innerHTML='<div class="group"><h2 id="dialogTitle">'+esc(title)+'</h2>'+iconButton('关闭','close','cross')+'</div><p role="alert" class="accent" id="err"></p><div class="stack">'+s+'</div>'
 $('modal').setAttribute('aria-labelledby','dialogTitle')
 $('modal').showModal();$('modal').scrollTop=0
}
function error(e){if($('modal').open){$('err').textContent=e.message;$('modal').scrollTop=0}else toast(e.message)}
// Keep error handling available even if an optional UI module fails to load.
function userMessage(message){
 if(!message)return ''
 return /JSON|choices|assistant 消息|Chat Completions/i.test(message)
  ? message+' 请检查模型和输出上限，核对用量后再重试。' : message
}
async function api(path,x){
 const post=x!==undefined
 if(document.body.dataset.legacy&&post&&(
   path==='reader'||(path==='manage'&&x.brandProfile)||
   (path==='import'&&(x.brandId||x.sources?.length||x.rows?.some(r=>r.secondary||r.questions||r.brandId)))||
   (path==='edit'&&(x.section!==undefined||x.brandId||x.secondary||x.questions||x.headings?.some(Boolean)))
 ))throw Error('旧服务不支持这项工作流。为避免丢失字段，请重启服务后再试。')
 const r=await fetch('/api/'+path,post?{method:'POST',headers:{'X-Inkflow':'local','Content-Type':'application/json'},body:x instanceof File?x:JSON.stringify(x)}:{})
 if(r.ok&&['export','word'].includes(path))return r.blob()
 const data=await r.json()
 if(!r.ok)throw Error(userMessage(data.error||'操作失败'))
 if(path==='state')for(const d of data.articles)d.error=userMessage(d.error)
 return data
}
async function refresh(){
 state=await api('state')
 scope=project().id
 if(!state.valid.includes(model))model=state.valid[0]||''
}
const navGroups={
 content:['内容管理',[['list','文章库','book'],['collections','页面生产','table'],['x:brands','品牌信息','brand'],['schedule','内容排期','clock'],['batch','批量审阅','stack'],['x:projects','内容资产与查重','folder'],['x:skills','反馈中心','edit']]],
 research:['资料与研究',[['x:sources','知识库','book'],['planning','关键词规划','list'],['x:seo','SEO 诊断','chart'],['x:reports','SEO / GEO 研究','search'],['x:claims','证据台账','shield']]],
 models:['模型与费用',[['model','模型连接','model'],['x:routing','模型调度','mode'],['x:billing','用量与费用','chart'],['access','外发授权','shield']]]
}
function nav(){
 document.documentElement.classList.toggle('dark',theme)
 const current=page==='article'?'list':page==='brandReport'?'x:brands':pages[page]?'x:'+page:page
 const groupButton=k=>{
  const [name,rows]=navGroups[k]
  const active=rows.some(([p])=>p===current)
  return '<div class="navGroup"><button type="button" data-group="'+k+'" aria-expanded="false" aria-label="'+name+'" class="'+(active?'active ':'')+'">'+name+icon('down')+'</button><div class="navFly" hidden>'+rows.map(([p,t,pic])=>btn(t,p,current===p?'active':'',pic)).join('')+'</div></div>'
 }
 $('nav').innerHTML='<button class="brand" data-cmd="home"><svg viewBox="0 0 36 36"><path d="M1 30 12 6h7L8 30Zm10 0L22 6h7L18 30Zm10 0 8-17h6l-8 17Z"/></svg>Inkflow</button><nav aria-label="工作区">'+
 btn('工作台','home',page==='home'?'active':'','')+groupButton('content')+groupButton('research')+btn('生产队列','queue',page==='queue'?'active':'','')+groupButton('models')+'</nav><div class="end">'+iconButton('切换主题','theme',theme?'sun':'moon')+'<span class="divider"></span>'+btn('批量导入','import','primary','upload')+iconButton('设置','settings','settings')+'</div>'+btn('','menu','mobile icon','menu')
 $('nav').querySelector('[data-cmd="settings"]').setAttribute('aria-haspopup','dialog')
 $('nav').querySelector('[data-cmd="menu"]').setAttribute('aria-label','主菜单')
}
function closeNavigation(restore=false){
 const b=document.querySelector('[data-group][aria-expanded=true]')
 if(b){b.setAttribute('aria-expanded','false');b.nextElementSibling.hidden=true;if(restore)b.focus()}
}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-group]')
 const show=trigger?.getAttribute('aria-expanded')==='false'
 closeNavigation()
 if(show){trigger.setAttribute('aria-expanded','true');trigger.nextElementSibling.hidden=false}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeNavigation(true)
 if(e.key==='ArrowDown'&&e.target.matches('[data-group]')){
  e.preventDefault()
  if(e.target.nextElementSibling.hidden)e.target.click()
  e.target.nextElementSibling.firstElementChild.focus()
 }
})
document.addEventListener('focusin',e=>{
 if(!e.target.closest('.navGroup')?.querySelector('[aria-expanded=true]'))closeNavigation()
})
function mobileNavigation(){
 dialog('主菜单',group(btn('工作台','home')+btn('生产队列','queue')+btn('批量导入','import')+btn('设置','settings','btn','settings'))+
  Object.values(navGroups).map(([title,rows])=>'<h3>'+title+'</h3>'+group(rows.map(([p,t,i])=>btn(t,p,'btn',i)).join(''))).join(''))
}
function showAccess(){
 dialog('外发授权','<p>按项目查看资料用途和权限。仅限本地或已撤销的资料不会发送。</p>'+
  (localItems('sources').map(s=>'<p>'+esc(s.name)+' · '+esc(s.use)+' · '+esc(s.permission)+'</p>').join('')||'<p>当前项目尚无资料。</p>')+fbtn('管理知识库','sources'))
}
function render(){
 nav()
 $('view').innerHTML=page==='planning'?planning.view():page==='schedule'?schedule.view():page==='collections'?collectionDesk.view():page==='home'?home():page==='model'?models():page==='article'?editor():pages[page]?featureView():library()
 if(page==='article')publication.hint()
}
function navigate(next,source=''){
 trail.remember(next)
 $('modal').close()
 chosenSource=source
 clearTimeout(timer);$('toast').textContent=''
 offset=0;page=next;selected.clear();dirty=false;batch='';query='';filter='';render();scrollTo(0,0)
}
function row(d,multi=false){
 const head=d.title||d.keyword
 return '<div class="row">'+(multi?'<input type="checkbox" aria-label="勾选 '+esc(head)+'" data-pick="'+d.id+'" '+(selected.has(d.id)?'checked':'')+'>':'<div class="tile">'+icon('file')+'</div>')+
 '<div class="maintext">'+btn(esc(head),'open:'+d.id,'title')+'<p>'+esc([d.batch,d.kind,lengthLabel(d),d.language].join(' · '))+'</p>'+(d.error?'<p class="accent">'+esc(d.error)+'</p>':'')+(multi&&d.stage==='brief'&&d.titles.length?'<div class="actions"><select class="choice" aria-label="选择候选标题" id="pick'+d.id+'"><option value="">选择候选标题</option>'+d.titles.map((v,i)=>'<option '+(v===d.title?'selected':'')+' value="'+esc(v)+'">'+(i===0?'推荐 · ':'')+esc(v)+'</option>').join('')+'</select>'+btn('保存选择','pick:'+d.id,'accent')+'</div>':'')+(multi&&d.stage==='brief'?'<details><summary>'+esc(d.title?'查看已选方案':'需先选择标题')+'</summary>'+state.fields.map(k=>'<p>'+k+'　'+esc(d.brief[k])+'</p>').join('')+'</details>':'')+'</div><span class="status '+(d.error?'accent':d.stage==='accepted'?'ok':'')+'">'+(busy(d)?spinning(jobLabel(d)):current(d))+'</span>'+libraryActions(d)+'</div>'
}
const queueEmpty='<div class="empty"><b>队列暂无任务</b><p>在批量生产中勾选稿件，选择生成阶段并确认发送，即可加入队列。</p>'+btn('前往批量生产','batch','btn')+'</div>'
const empty='<div class="empty">暂无稿件。输入关键词创建第一篇，或批量导入选题。</div>'
function homeActivity(){
 const docs=localItems('articles'),sets=[docs.filter(d=>!busy(d)&&d.stage!=='accepted'),docs.filter(d=>d.job),docs]
 return '<section class="activity"><div class="tabs">'+['待我处理','生产队列','全部文章'].map((t,i)=>btn(t+' <span class="count">'+sets[i].length+'</span>','tab:'+i,i===tab?'current':'')).join('')+btn('查看全部',tab===1?'queue':'list','more')+'</div>'+(sets[tab].slice(0,8).map(d=>row(d)).join('')||(tab===1?queueEmpty:tab===0&&docs.length?'<div class="empty">暂无待处理稿件。</div>':empty))+'</section>'
}
function home(){
 const docs=localItems('articles')
 return '<div class="group herohead"><h1>从一个关键词，开始创作。</h1>'+fbtn(esc(pathName(project())),'projects','project flex','folder')+'</div>'+
 '<div class="cinematic"><div class="compose"><textarea id="prompt" rows="2" placeholder="输入主关键词，开始一篇新文章…" aria-label="主关键词">'+esc(promptValue)+'</textarea><div class="tools">'+languageField('homeLang')+label(choiceLabel('kind','文章类型'),select('kind',types,kind))+label(choiceLabel('homeMode','执行模式'),select('homeMode',state.modes,homeMode))+'<button class="send" data-cmd="create" aria-label="快速创作" title="新建文章">'+icon('up')+'</button></div></div></div>'+
 '<div class="quick">'+btn('新建文章','create','','edit')+fbtn('描述与旧文','other','','file')+btn('批量生产','batch','','stack')+btn('模型连接','model','','model')+(docs.length?btn('最近编辑','open:'+docs.slice().sort((a,b)=>b.updated.localeCompare(a.updated))[0].id,'','clock'):'')+'</div>'+
 '<div class="homeWork">'+homeActivity()+'<aside class="homeNote"><h3>写作前检查</h3><p>开头先回答读者最想知道的问题。写出具体场景和限制，删掉换个产品也能用的套话。</p><div class="homeMetrics">'+
 [[docs.length,'全部稿件','list'],[docs.filter(busy).length,'进行中','queue'],[docs.filter(d=>d.stage==='accepted').length,'已验收','acceptedDocs']].map(([n,t,c])=>btn('<strong>'+n+'</strong><small>'+t+'</small>',c,'metric','')).join('')+'</div></aside></div><h3 class="homeCaption">工作区</h3>'+homeTools()
}
function filtered(){
 return localItems('articles').filter(d=>(page!=='queue'||d.job)&&(batch===''||d.batch===batch)&&(!filter||current(d)===filter)&&[d.title,d.keyword,d.notes,...d.parts].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id))
}
function libraryActions(d){
 if(page!=='list'||busy(d)||d.job==='unknown')return iconButton('打开稿件','open:'+d.id,'right')
 return '<div class="rowActions">'+iconButton('编辑稿件','revise:'+d.id,'edit')+
  (state.trash?iconButton('删除稿件','trash:'+d.id,'trash'):'')+'</div>'
}
function recycleBin(){
 const entries=localItems('trash')
 dialog('回收站',entries.length?entries.map(d=>'<div class="localFile"><div>'+esc(d.title||d.keyword)+
  '<small>'+esc(d.updated.replace('T',' '))+'</small></div>'+iconButton('恢复稿件','untrash:'+d.id,'refresh')+'</div>').join(''):'<p>回收站为空</p>')
}
async function moveArticle(cmd,id,version){
 await api('manage',{op:cmd,id,project:scope,version:Number(version),confirm:true})
 $('modal').close()
 await refresh()
 selected.clear();render()
 toast(cmd==='trash'?'已移至回收站':'已恢复至文章库')
}
function library(){
 const list=filtered(),multi=page!=='list'
 const options=[...new Set(localItems('articles').map(d=>d.batch))]
 return heading(esc(pathName(project())),{list:'文章库',batch:'批量生产',queue:'生产队列'}[page],page==='queue'?'仅显示排队、执行中、暂停和待处理任务。成功后回到文章库。':multi?'勾选稿件，可批量处理。':'搜索标题、关键词或正文。',group((!multi&&state.trash?btn('回收站 · '+localItems('trash').length,'bin','btn','trash'):'')+iconButton('刷新','refresh','refresh')))+
 '<div class="section stack"><div class="filters">'+label(choiceLabel('batches','批次'),select('batches',['所有批次',...options],batch))+label(choiceLabel('filter','状态'),statusPicker())+label('<span class="choiceLabel">'+icon('search')+'搜索</span>','<input type="search" id="query" value="'+esc(query)+'" placeholder="主词、标题、要求或正文">')+'</div>'+
 (multi?'<div class="actions">'+btn('全选匹配项','all')+select('operation',Object.values(ops).filter(v=>v!==ops.bypass),'生成方案')+btn('处理选中项','apply','primary')+'<span id="num">已选 '+selected.size+' 篇</span></div>':'')+'<div id="results">'+results(list)+'</div></div>'
}
function results(list){
 offset=Math.min(offset,Math.floor(Math.max(0,list.length-1)/25)*25)
 return '<div class="group"><p class="muted">匹配 '+list.length+' / '+localItems('articles').length+' 篇</p>'+group((offset?fbtn('上一页','prev'):'')+(offset+25<list.length?fbtn('下一页','next'):''))+'</div>'+(list.slice(offset,offset+25).map(d=>row(d,page!=='list')).join('')||(page==='queue'&&!localItems('articles').some(d=>d.job)?queueEmpty:'<div class="empty">此范围内没有文章</div>'))
}
function create(intro=''){
 pendingImport={}
 token=crypto.randomUUID()
 const actions=btn('保存草稿','saveNew',model?'btn':'primary','save')+(model?btn('保存并生成方案','saveAndPlan','primary'):'')
 dialog('新建文章',intro+grid(languageField()+label('文章类型',select('type',types,kind)))+brandField()+keywordFields({keyword:promptValue})+
  '<div id="dupPreview" class="muted">'+esc(duplicates(promptValue).join(' / '))+'</div>'+
  expand('篇幅与写作要求',input('length','目标篇幅（英文词 / 中文字）','1800–2200')+requirements())+
  expand('批次与执行模式',input('batchName','批次','日常创作')+modeFields({mode:homeMode}))+sourceFields()+group(actions))
}
function startImport(){
 token=crypto.randomUUID();rows=[]
 dialog('批量导入',brandField()+input('batchName','批次名称','选题 '+new Date().toLocaleString('zh-CN',{hour12:false}))+area('paste','每行一个主关键词，或粘贴制表符分隔的表格','',4)+
 uploadField('file','CSV / XLSX · 首张表','accept=".csv,.xlsx"')+'<p class="muted">列序　主关键词、类型、字数、语言、要求。完整表还可带次词、用户问题、目标产品及报告引用。文件与粘贴二选一。</p>'+
 '<div class="fields"><label class="field">缺省类型'+select('type',types)+'</label>'+input('length','缺省字数','1800–2200')+languageField()+'</div>'+modeFields()+sourceFields()+btn('预览并补空','preview','primary')+'<div id="preview"></div>')
}
async function preview(){
 $('preview').replaceChildren();$('err').textContent=''
 const file=$('file').files[0]
 const table=file?(await api('sheet',file)).rows:$('paste').value.split(/\r?\n/).map(l=>l.split('\t'))
 const cols=table[0]?.map(s=>s.trim())||[],keys=['主关键词','类型','字数','语言','要求','次词','用户问题','目标产品','报告引用'],header=cols.includes(keys[0])
 const seen=new Set()
 rows=[]
 let html=''
 table.forEach((r,i)=>{
  if((!i&&header)||!r.some(x=>x.trim()))return
  const values=keys.map((k,j)=>(r[header?cols.indexOf(k):j]||'').trim())
  const [keyword,t,l,lang,requestNotes,,,,reportRef]=values
  const extra=keys.slice(5,8).flatMap((k,j)=>values[j+5]?[k+' · '+values[j+5]]:[])
  const reports=reportRef?localItems('reports').filter(r=>r.id===reportRef||r.query===reportRef):[]
  const reportHint=!reportRef?'':reports.length===1?'采用报告 · '+reports[0].query+' · '+reports[0].date+(reports[0].external?' · 可外发':' · 仅本地'):'报告未匹配或重名 · '+reportRef+'，创建后请重新指定'
  const notes=[requestNotes,values[7]?'目标产品 · '+values[7]:''].filter(Boolean).join('\n')
  const d={keyword,kind:t||$('type').value,length:l||$('length').value.trim(),language:lang||$('lang').value.trim(),secondary:values[5],questions:values[6],notes,line:i+1}
  if(reportRef){d.report=reports.length===1?reports[0].id:'';d.reportRef=reportRef}
  const m=d.length.match(/^([1-9]\d{0,5})(?:\s*[-–~至]\s*([1-9]\d{0,5}))?$/)
  const valid=keyword&&d.language&&m&&Number(m[1])<=Number(m[2]||m[1])
  const dup=seen.has(normalized(keyword)),hits=duplicates(keyword)
  seen.add(normalized(keyword))
  html+='<label class="check"><input type="checkbox" data-line="'+rows.length+'" '+(valid?'checked':'disabled')+'>'+esc([i+1,keyword,d.kind,d.length,d.language,...extra,reportHint,!valid?'缺项或字数错误':[dup?'批内同词':'',...hits].filter(Boolean).join(' / ')].join(' · '))+'</label>'
  rows.push(d)
 })
 if(!rows.length||rows.length>1000)throw Error('请输入 1–1000 行选题')
 $('preview').innerHTML='<div class="lines">'+html+'</div>'+btn('创建勾选稿件','commit','primary')
}
async function commit(single){
 if(!validate(single?['keyword','length','lang','batchName']:['batchName']))return
 const items=single?[{keyword:$('keyword').value,kind:$('type').value,length:$('length').value,language:$('lang').value,secondary:val('secondary'),questions:val('questions'),notes:$('notes').value}]:[...document.querySelectorAll('[data-line]:checked')].map(e=>rows[e.dataset.line])
 const name=$('batchName').value.trim()
 const x=await api('import',{token,batch:name,rows:items,project:scope,...modeValues(),...sourceValues(),...(single?pendingImport:{})})
 $('modal').close();promptValue='';await refresh()
 dirty=false;if(single)openDoc(x.ids[0])
 else{navigate('batch');batch=name;render();toast('已创建 '+x.ids.length+' 篇')}
}
let articleView=''
function openDoc(id){
 articleView=''
 const doc=localItems('articles').find(d=>d.id===id)
 if(!doc)throw Error('请先切换到稿件所属项目')
 trail.remember('article')
 active=doc
 page='article';dirty=false;render();scrollTo(0,0)
}
function editor(){
 const previous=articleSteps[articleView]?.n<articleSteps[active.stage].n
 const d=previous?{...active,stage:articleView}:active
 const waiting=busy(active)||active.job==='unknown'
 const canDownload=d.stage==='accepted'&&!busy(d)&&d.job!=='unknown'
 const buttons=group(iconButton('重新载入','reload','refresh'))
 let s='',act='',save=btn('保存','save')
 if(!previous&&busy(d))act=btn('暂停','run:pause')+btn('取消执行','run:cancel')
 else if(!previous&&d.job==='unknown')act=btn('重新生成','retry','primary','refresh')
 else {
  const connected=model&&['每次确认','允许已授权模型'].includes(boundBrand(d)?.permission)
  act=canDownload?btn('下载读者稿','run:export','primary'):btn(ops[byStage[d.stage]],'run:'+byStage[d.stage],'primary')
  if(d.stage==='draft'){
   s=grid(languageField('lang',d.language)+brandField(d,false))+keywordFields(d)+requirements(d)
   act+=save+btn('手动写方案','manual')
  }else if(d.stage==='brief'){
   s=blogDesk.brief(d)+(d.parts.length?note('保留原大纲、正文和锁定状态。重新确认后返回正文复核。')+expand('查看原稿',display(d.parts.join('\n'))):'')
   act=save+(connected&&!d.parts.length?btn('仅确认方案','run:approve','muted')+btn('确认并生成大纲','advance:outline','primary','check'):act)
  }else if(['approved','outline'].includes(d.stage)){
   s=(d.meta.title?expand('搜索标题与摘要',contentView({title:d.meta.title,summary:d.meta.summary})+fbtn('修改','quality')):'')+area('outline','中文大纲 · 每行一个章节',d.outline.join('\n'),8)
   if(connected&&d.stage==='outline')act=btn('仅确认大纲','run:confirm','muted')+btn('确认并生成全文','advance:write','primary','check')
   act+=save+btn('修改方案','manual','btn','edit')
  }else {
   s=(state.trash?input('headline','文章标题 · 修改后重新确认方案',d.title):'')+bodyNavigator(d)+d.parts.map((p,i)=>'<section class="part stack" id="section'+i+'"><div class="group">'+sectionPlan(d,i)+'<label class="check"><input type="checkbox" id="lock'+i+'" '+(d.locks[i]?'checked':'')+'>锁定本节</label></div>'+
    field('heading'+i,'文章小标题','<input id="heading'+i+'" value="'+esc(d.headings?.[i]||'')+'" '+(d.locks[i]?'readonly':'')+'>')+
    blogBody(d,i)+group(fbtn('核对此节','claim::'+(i+1),'muted'))+'</section>').join('')
   s=publication.panel(d)+'<div class="stack manuscript">'+s+'</div>'
   const reviewNote=d.review?'<details class="revision reviewNote"><summary>'+icon('book')+' 统稿建议 · '+[...d.review].length+' 字符</summary><div class="prose">'+esc(d.review)+'</div></details>':''
   if(d.stage==='writing'){
    s=reviewNote+s
    const full=d.parts.every(p=>p.trim())
    act=save+btn(full?'重新统稿':'生成全文并统稿','run:write',full?'btn':'primary')+btn('提交验收','run:review',full?'primary':'btn','shield')
   }else{
    const issues=d.quality.issues
    s='<section class="proof stack">'+(issues.length?note(esc(issues[0])):'')+
     group(fbtn('质检清单','quality')+(canDownload?fbtn('内部记录','internal','btn','file'):''))+'</section>'+
     reviewNote+'<details open class="revision"><summary>查看或修改正文</summary>'+s+'</details>'
    act+=save
   }
  }
 }
 if(previous){
  if(waiting)s='<div inert>'+s+'</div>'
  act=(waiting?'':save)+btn('返回'+articleSteps[active.stage].name,'step:'+active.stage,'primary')
 }
 const stage=articleSteps[d.stage]
 const showState=busy(d)?generationProgress(jobLabel(d)):d.job?'<strong class="accent">'+esc(current(d))+'</strong>':''
 return heading('Article · '+(stage.n)+' / 7',d.title||d.keyword,'',buttons)+workflow(d)+
  '<div class="work">'+panel('<div class="group"><h2>'+(d.stage==='brief'?'确认内容方案':stage.name)+'</h2>'+
  (d.parts.length&&d.parts.every(p=>p.trim())?btn('查看质量得分','showScore','accent scoreLink','chart'):'')+'</div>'+
  (showState||'<p class="stepHint">'+stage.hint+'</p>')+(d.error?note(esc(d.error)+(d.job==='failed'&&d.stage==='writing'&&d.parts.length&&d.parts.every(p=>p.trim())?'<p>已有章节已保留。重试只发送统稿请求。若因长度截断，请先核对「用量与限额」中的单次输出上限。</p>':'')):'')+s+
  '<div class="actions articleDock">'+act+'</div>')+blogDesk.sidebar(d)+'</div>'
}
function bodyNavigator(d){
 if(!d.parts.length)return ''
 const done=d.parts.filter(p=>p.trim()).length
 return '<div class="partNav"><label class="field"><span id="written">已写 '+done+' / '+d.parts.length+' 节</span>'+
  '<progress aria-label="已写章节" max="'+d.parts.length+'" value="'+done+'"></progress></label>'+
  selectKey('jumpPart',[['','跳至章节'],...d.outline.map((v,i)=>[i,(i+1)+' · '+v])],'','跳至章节')+'</div>'
}
function briefForm(d){
 return input('title','文章标题',d.title)+grid(state.fields.map((k,i)=>area('b'+i,k,d.brief[k],2)).join(''))+'<p class="muted">未采用的资料填“未使用”。</p>'
}
async function save(){
 if($('title')&&!validate(['title',...state.fields.map((_,i)=>'b'+i)]))return false
 let x={...ref(active),revisit:!!articleView}
 if($('title'))Object.assign(x,{title:$('title').value,brief:Object.fromEntries(state.fields.map((k,i)=>[k,$('b'+i).value]))})
 else if($('outline'))x.outline=$('outline').value.split('\n').map(s=>s.trim()).filter(Boolean)
 else if($('part0')){
  if($('headline'))x.headline=val('headline')
  Object.assign(x,readBlog(active))
  x.locks=active.parts.map((_,i)=>$('lock'+i).checked)
  x.headings=active.parts.map((_,i)=>val('heading'+i))
 }else{
  if(!validate(['keyword','lang']))return false
  Object.assign(x,{notes:val('notes'),keyword:val('keyword'),secondary:val('secondary'),questions:val('questions'),language:val('lang'),brandId:val('brandChoice')})
 }
 let d
 try{d=await api('edit',x)}catch(e){
  if(!e.message.includes('版本冲突'))throw e
  const current=(await api('history',ref(active)))[0].doc
  const comparison=note('版本冲突。保留本次输入，请复制需要的调整，再重新载入。')+
   Object.keys(x).filter(k=>!['version','id'].includes(k)).map(k=>expand(k+' · 当前输入和最新保存 v'+current.version,display(x[k])+display(current[k]))).join('')
  if($('modal').open){
   $('conflict')?.remove()
   $('err').insertAdjacentHTML('beforebegin','<div id="conflict">'+comparison+'</div>')
  }else dialog('比较两个版本',comparison)
  return false
 }
 const keep=d.stage===active.stage,top=scrollY,expanded=document.querySelector('.revision')?.open
 dirty=false;await refresh();openDoc(d.id)
 if(keep){
  if(expanded&&document.querySelector('.revision'))document.querySelector('.revision').open=true
  scrollTo(0,top)
 }
 toast('已保存')
 return true
}
function request(op,docs,confirmStage=false,retryUnknown=false){
 if(dirty)throw Error('请先保存当前编辑')
 if(!docs.length)throw Error('请先选择文章')
 const eligible=docs.filter(d=>{
  if(['pause','cancel'].includes(op))return busy(d)
  if(op==='checked')return d.job==='unknown'
  if(retryUnknown)return d.job==='unknown'&&op===d.op&&op===byStage[d.stage]
  if(busy(d)||d.job==='unknown')return false
  if(confirmStage)return op==='outline'?d.stage==='brief'&&d.title&&!d.parts.length:op==='write'&&d.stage==='outline'
  if(op==='bypass')return d.stage==='brief'&&d.title
  if(op==='review')return d.stage==='writing'
  return byStage[d.stage]===op&&(op!=='approve'||d.title)
 })
 if(!eligible.length)throw Error('没有符合此操作的稿件，请检查阶段、标题和受理状态')
 const remote=['plan','outline','write'].includes(op)
 if(remote&&eligible.some(d=>!boundBrand(d)))throw Error('请先为每篇文章选择品牌资料')
 if(remote&&eligible.some(d=>!['每次确认','允许已授权模型'].includes(boundBrand(d).permission)))throw Error('品牌未授权，请在品牌信息中修改权限')
 if(remote&&eligible.length>1&&eligible.some(d=>d.sources.some(k=>byId('sources',k)?.permission==='每次确认')))throw Error('资料需逐篇授权，请一次选择一篇')
 if(remote&&!state.providers)throw Error('请保存稿件并重新启动本机服务，以核对模型接收方')
 if(remote&&!model)throw Error('请先前往模型连接，测试并选用模型')
 pending={items:eligible.map(ref),op,confirmStage,retryUnknown,epoch:state.epoch,model,consent:remote}
 let msg=eligible.length===docs.length?'':'<p>可处理 '+eligible.length+' 篇，已跳过 '+(docs.length-eligible.length)+' 篇。</p>'
 if(retryUnknown)msg+=note('上次请求可能已受理并计费。请先核对用量，确认后将重新发送本步骤。')
 if(remote)msg+=remoteInfo(eligible)
 if(op==='write'&&eligible.some(d=>confirmStage||d.parts.some(p=>!p.trim())))msg+='<p>一次写完全部空节并统稿，保留已有正文。请确认单次输出上限足够。</p>'
 if(op==='bypass')msg+=note('仅跳过本次方案确认，仍需核对事实和终稿。') 
 if(op==='checked')msg+=note('请先核对上一次请求的受理状态，避免重复提交。')
 if(op==='accept')msg+=note('请确认正文、事实和链接均已核对。')
 msg+='<div class="lines">'+eligible.map(d=>{
   let view={keyword:d.keyword,secondary:d.secondary,questions:d.questions,kind:d.kind,length:d.length,language:d.language,notes:d.notes}
   if(op!=='plan')Object.assign(view,{title:d.title,brief:d.brief})
   if(['write','accept','confirm','export'].includes(op))Object.assign(view,{outline:d.outline,headings:d.headings,parts:d.parts,blocks:d.blocks})
   return expand((d.title||d.keyword)+' · 查看内容',contentView(view))
 }).join('')+'</div>'+group(btn(remote?'授权发送并执行':ops[op].startsWith('确认')?ops[op]:'确认'+ops[op],'execute','primary')+btn('返回','close'))
 dialog(confirmStage?'确认并'+ops[op]:ops[op],msg)
}
async function execute(){
 const x=pending
 x.bypass=x.op==='bypass';x.override=val('onceModel')
 if(x.op==='export'){
  const blob=await api('export',x),link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download='Inkflow-读者稿.zip';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  $('modal').close();return
 }
 const go=document.querySelector('[data-cmd="execute"]')
 const original=go.innerHTML
 go.innerHTML=spinning('正在提交');go.disabled=true
 let res
 try{res=await api('action',x)}finally{go.innerHTML=original;go.disabled=false}
 $('modal').close()
 await refresh();selected.clear()
 if(page==='article')openDoc(active.id);else render()
 const bad=res.results.filter(r=>!r.ok)
 if(bad.length)dialog('处理结果','<p>成功 '+(res.results.length-bad.length)+' 篇</p>'+bad.map(r=>note(esc(state.articles.find(d=>d.id===r.id)?.keyword+' · '+userMessage(r.error)))).join(''))
 else if(!['plan','outline','write'].includes(x.op))toast('已完成 · '+res.results.length+' 篇')
}
async function command(c){
 if(c.startsWith('br:'))return brandReport.run(...c.split(':').slice(1))
 if(page==='brandReport'&&!['close','theme','recognize'].includes(c))await brandReport.flush()
 if(c.startsWith('pub:'))return publication.run(c.split(':')[1])
 if(c.startsWith('storage:'))return localArchive.run(...c.split(':').slice(1))
 if(c.startsWith('x:'))return featureCommand(c)
 const [cmd,id]=c.split(':')
 if(cmd==='theme'){
  theme=!theme;localStorage.theme=theme?'dark':'light';nav()
  $('nav').querySelector('[data-cmd="theme"]').focus({preventScroll:true});return
 }
 if(cmd==='recognize')return recognizeSite()
 if(cmd==='close')return closePanel()
 if(cmd==='menu')return mobileNavigation()
 if(cmd==='settings')return settingsDialog(id)
 if(dirty&&currentSettings()&&['collections','model'].includes(cmd))throw Error('请先保存当前编辑')
 if(cmd==='filePage')return renderLocalFiles(Number(id))
 if(cmd==='fileText')return saveSourceText(id)
 if(cmd==='access')return showAccess()
 if(cmd==='plan')return schedule.run(...c.split(':').slice(1))
 if(cmd==='kw')return planning.run(...c.split(':').slice(1))
 if(cmd==='planning'){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  if(typeof planning==='undefined')throw Error('请重启工作台以加载关键词规划')
  await planning.load()
  return navigate('planning')
 }
 if(cmd==='acceptedDocs'){await refresh();navigate('list');filter=stages.accepted;render();return}
 if(cmd==='schedule'){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  await refresh();await schedule.load()
  return navigate('schedule')
 }
 if(cmd==='collections'){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  await collectionDesk.load()
  return navigate('collections')
 }
 if(['article','list','batch','home','queue','model','back','reload','import'].includes(cmd)){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  await refresh()
  if(cmd==='reload')return openDoc(active.id)
  if(cmd==='back')return trail.back()
  if(cmd==='import')return startImport()
  return navigate(cmd)
 }
 switch(cmd){
 case 'seoNext':case 'seoPrev':
  offset=Math.max(0,offset+(cmd==='seoNext'?12:-12));render();scrollTo(0,0);break
 case 'refresh':await refresh();selected.clear();render();break
 case 'tab':
  tab=+id
  $('view').querySelector('.activity').outerHTML=homeActivity()
  $('view').querySelector('.tabs .current').focus({preventScroll:true})
  break
 case 'create':create();break
 case 'preview':await preview();break
 case 'commit':await commit(false);break
 case 'saveNew':await commit(true);break
 case 'saveAndPlan':
  if(!['每次确认','允许已授权模型'].includes(byId('sources',val('brandChoice'))?.permission)){
   $('brandChoice').focus();throw Error('请先选择允许发送给模型的品牌资料')
  }
  await commit(true)
  if(!$('modal').open)request('plan',[active])
  break
 case 'revise':{
  openDoc(id)
  const revision=document.querySelector('.revision')
  if(revision)revision.open=true
  const field=$('headline')||$('title')||$('outline')||$('keyword')
  field?.focus({preventScroll:true})
  if(field)field.scrollIntoView({block:'center'})
  break}
 case 'bin':recycleBin();break
 case 'trash':{
  const d=byId('articles',id)
  dialog('移至回收站？','<h3>'+esc(d.title||d.keyword)+'</h3><p>保留历史版本，可在文章库恢复。</p>'+
   group(btn('取消','close')+btn('移至回收站','moveTrash:'+id+':'+d.version,'primary','trash')))
  break}
 case 'moveTrash':await moveArticle('trash',id,c.split(':')[2]);break
 case 'untrash':await moveArticle('untrash',id,byId('trash',id).version);break
 case 'open':openDoc(id);break
 case 'manual':if(dirty&&!(await save()))return;dialog('编辑写作方案',briefForm(active)+btn('保存方案','saveManual','primary'));break
 case 'saveManual':if(await save())$('modal').close();break
 
 case 'step':{
  if(!Object.hasOwn(articleSteps,id)||dirty&&!(await save()))return
  if(articleSteps[id].n>articleSteps[active.stage].n)return toast('修改已保存，请从当前步骤继续')
  articleView=id===active.stage?'':id
  render();document.querySelector('.flow').scrollIntoView({block:'start'});break
 }
 case 'retry':request(active.op||byStage[active.stage],[active],false,true);break
 case 'showScore':$('blogScore').focus({preventScroll:true});$('blogScore').scrollIntoView({block:'center'});break
 case 'save':await save();break
 case 'pick':{
  const d=localItems('articles').find(d=>d.id===id),title=$('pick'+id).value
  if(!title)throw Error('请选择一个候选标题')
  await api('edit',{...ref(d),title,brief:d.brief})
  selected.delete(id);await refresh()
  const choices=[...document.querySelectorAll('.choice')].map(el=>[el.id,el.value])
  $('results').innerHTML=results(filtered())
  for(const [key,v] of choices)if($(key))$(key).value=v
  $('num').textContent='已选 '+selected.size+' 篇'
  toast('标题已保存，请重新勾选后确认');break}
 case 'all':{
   const docs=filtered(),all=docs.every(d=>selected.has(d.id))
   selected.clear();if(!all)docs.forEach(d=>selected.set(d.id,d))
   $('results').innerHTML=results(docs);$('num').textContent='已选 '+selected.size+' 篇';break}
 case 'apply':request(Object.keys(ops).find(k=>ops[k]===$('operation').value),[...selected.values()]);break
 case 'advance':if((dirty||!active.title)&&!(await save()))return;request(id,[active],true);break
 case 'run':if(dirty||(id==='approve'&&!active.title)){if(!(await save()))return;if(byStage[active.stage]!==id&&!(id==='review'&&active.stage==='writing')){toast('已保存，请按当前步骤继续');return}}request(id,[active]);break
 case 'execute':await execute();break
 case 'connect':case 'connectEnv':case 'disconnect':await changeConnection(cmd);break
 case 'test':{
   const m=$('models').value
   const output=$('testResult')
   output.innerHTML=spinning('正在验证 '+m)
   $('models').disabled=true
   try{
    const result=await api('test',{project:scope,model:m,epoch:state.epoch,consent:true})
    model=m;await refresh();render()
    const reported=result.diagnostic?.reportedModel
    $('testResult').innerHTML='<strong class="ok">连接测试通过，已选用 '+esc(m)+'</strong>'+
      (reported?'<p>服务返回的模型标识 · '+esc(reported)+'</p>':'')
   }catch(e){
    output.innerHTML=note(esc(m+' · '+e.message))
    output.scrollIntoView({block:'nearest'})
   }finally{if($('models'))$('models').disabled=false}
   break}
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-cmd]')
 if(!b||sending)return
 if($('modal').open&&$('err'))$('err').textContent=''
 sending=true
 try{if(b.dataset.cmd==='x:dropRow'){b.closest('.moduleRow').remove();return}await command(b.dataset.cmd)}catch(e){error(e)}finally{sending=false}
})
document.addEventListener('input',e=>{
 const t=e.target
 if(t.id==='jumpPart')return
 if(t.matches('.blogBox .editable')&&$('written')){
  const fields=[...document.querySelectorAll('.part .blogBox .editable')]
  const done=fields.filter(field=>field.innerText.trim()).length
  $('written').textContent='已写 '+done+' / '+fields.length+' 节'
  $('written').nextElementSibling.value=done
  if(active.stage==='writing'&&!articleView){
   const full=done===fields.length
   document.querySelector('.articleDock [data-cmd="run:review"]').className=full?'primary':'btn'
   const write=document.querySelector('.articleDock [data-cmd="run:write"]')
   write.className=full?'btn':'primary'
   write.textContent=full?'重新统稿':'生成全文并统稿'
  }
 }
 if(t.name==='candidate'){
  $('title').value=active.titles[+t.value]
  $('title').dispatchEvent(new Event('input',{bubbles:true}))
  return
 }

 if(t.id==='prompt')promptValue=t.value
 if(t.id==='keyword'&&$('suggested'))$('suggested').innerHTML=recommend(t.value)
 if(t.id==='keyword'&&$('dupPreview'))$('dupPreview').textContent=duplicates(t.value).join(' / ')
 if(t.id==='kind')kind=t.value
 if(t.id==='query'){offset=0;query=t.value;selected.clear();$('results').innerHTML=results(filtered());if($('num'))$('num').textContent='已选 0 篇'}
 if(t.closest('#modal')&&$('preview')&&!t.hasAttribute('data-line')){
   $('preview').innerHTML=''
   if(t.id==='file')$('paste').value=''
   if(t.id==='paste'){$('file').value='';updateFileName($('file'))}
 }
 if(page==='article'&&!$('modal').open&&t.closest('main')){dirty=true;$('saved').textContent='未保存';$('saved').classList.add('unsaved')}
})
document.addEventListener('change',e=>{
 let t=e.target
 if(t.id==='jumpPart'&&t.value!==''){
   const target=$('part'+t.value)
   target.focus({preventScroll:true});target.scrollIntoView({block:'center'});t.value=''
 }
 if(t.dataset.pick){
   if(t.checked)selected.set(t.dataset.pick,state.articles.find(d=>d.id===t.dataset.pick));else selected.delete(t.dataset.pick)
   $('num').textContent='已选 '+selected.size+' 篇'
 }
 if(['batches','filter'].includes(t.id)){
  offset=0;batch=$('batches').selectedIndex?$('batches').value:''
  filter=$('filter').selectedIndex?$('filter').value:''
  selected.clear();render()
 }
})
$('modal').addEventListener('close',()=>{if(!$('modal').open)$('modal').replaceChildren()})
document.addEventListener('change',e=>{
 if(e.target.id==='provider')updateReceiver()
 if(e.target.id==='homeMode')homeMode=e.target.value
})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.getAttribute('aria-invalid'))clearIssue(el)
 if(el.id==='lookup')$('hits').textContent=''
 if(el.id==='key')$('connectionIssue').textContent=''
 if(el.closest('#modal')&&$('err'))$('err').textContent=''
})



if(['#tokenhub','#model'].includes(location.hash))page='model'
async function startWorkbench(){
 inkBoot.stage('正在读取本机稿件与项目…')
 await refresh()
 inkBoot.stage('正在恢复工作区…')
 if(typeof trail==='undefined'||typeof brandForm!=='function')throw Error('请重启工作台，打开 http://127.0.0.1:8766/ 后刷新。')
 if(typeof workflow!=='function')throw Error('工作流组件加载失败，请重启工作台并刷新。')
 if(!state.workflowVersion){
  // Older processes read the new static files but do not implement the reader API.
  const response=await fetch('/api/reader',{method:'POST',headers:{'Content-Type':'application/json','X-Inkflow':'local'},body:'{}'})
  if(response.status===404){
   const banner=document.createElement('div')
   banner.className='wrap notice'
   banner.setAttribute('role','alert')
   banner.textContent='服务版本较旧，品牌绑定、文章模块与读者预览不可用。请等待任务结束，关闭旧服务并重新运行「启动工作台.cmd」，再刷新页面并重新连接模型。'
   $('view').before(banner)
   document.body.dataset.legacy='true'
  }
 }
 try{if(await resume.restore())return}catch(e){console.warn('恢复失败',e.message);page='home';dirty=false}
 if(location.hash==='#schedule')return command('schedule')
 if(location.hash==='#planning')return command('planning')
 if(location.hash==='#collections')return command('collections')
 const brandLink=location.hash.match(/^#brand-report\/([0-9a-f]{32})$/)
 if(brandLink){
  const profile=byId('sources',brandLink[1])
  const head=profile?.brandProfile&&brandHeads().find(s=>s.name===profile.name)
  return head?.report?navigate('brandReport',head.id):navigate('brands')
 }
 const link=location.hash.match(/^#article\/([0-9a-f]{32})$/)
 if(link){
  const article=state.articles.find(d=>d.id===link[1])
  if(article){
   scope=article.project
   openDoc(article.id)
   return
  }
  toast('本机找不到该稿件，已返回工作台')
 }
 render()
}
startWorkbench().then(()=>{resume.watch();inkBoot.finish()}).catch(e=>{
 inkBoot.fail(e instanceof TypeError?'请检查本机工作台服务是否正在运行，再重新加载。':e.message)
})
setInterval(async()=>{
 if(!state||sending||dirty||$('modal').open||!state.articles.some(busy)||['model','collections','planning','schedule'].includes(page)||pages[page])return
 if(page==='article'&&!busy(active))return
 if(document.querySelector('.navGroup [aria-expanded=true]'))return
 if(page!=='article'&&page!=='home'&&(document.activeElement?.closest('#results')||document.querySelector('details[open]')))return
 const previous=state,oldPage=page
 try{
  const value=await api('state')
  if(state!==previous||sending||dirty||$('modal').open||page!==oldPage)return
  if(document.querySelector('.navGroup [aria-expanded=true]')||document.activeElement?.closest('#results'))return
  state=value
  if(page==='article'){
   const latest=state.articles.find(d=>d.id===active.id)
   if(!latest)return
   if(latest.version===active.version&&latest.job===active.job&&latest.op===active.op)return
   active=latest;if(articleView===active.stage)articleView='';render()
  }
  else if(page==='home'){
   const focus=document.activeElement?.closest('.activity [data-cmd]')?.dataset.cmd
   $('view').querySelector('.activity').outerHTML=homeActivity()
   if(focus)$('view').querySelector('.activity [data-cmd="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true})
   const docs=localItems('articles')
   document.querySelectorAll('.homeMetrics strong').forEach((node,i)=>node.textContent=[docs.length,docs.filter(busy).length,docs.filter(d=>d.stage==='accepted').length][i])
   const total=$('seoCount')
   if(total)total.textContent=diagnosable().length+' 篇可检查'
  }
  else {
   const choices=[...document.querySelectorAll('.choice')].map(el=>[el.id,el.value])
   $('results').innerHTML=results(filtered())
   for(const [id,v] of choices)if($(id))$(id).value=v
  }
 }catch(e){error(e)}
},1800)

