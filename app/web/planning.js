// The source library, the working selection and the saved week are independent.
const planning=(()=>{
 let library,board,week,targets,work,tab,term,find,gap,offset,period,scheduled
 const size=12
 const request=(op,data={})=>api('planning',{project:scope,op,...data})
 const button=(name,cmd,style='btn',pic='')=>btn(name,'kw:'+cmd,style,pic)
 const count=n=>n.toLocaleString('en-US')
 const shift=(m,n)=>new Date(Date.parse(m)+n*86400000).toISOString().slice(0,10)
 const saved=()=>board.weeks?.[week]||[]
 const history=()=>library.samples||[]
 const booked=url=>scheduled.find(p=>p.week===week&&p.url===url)
 const target=()=>targets.find(p=>p.url===work?.url)
 const textKey=v=>v.text.trim().toLowerCase()
 const num=v=>Number(String(v??'').replaceAll(',',''))||0
 const rank=v=>({P0:0,P1:1,'P0-adjacent':2,Later:4}[v.priority]??3)
 const score=v=>v.mention==='未出现'?(v.rivals?2:1):0
 const volume=(a,b)=>num(b.volume)-num(a.volume)
 const sortedWords=(a,b)=>Number(!!a.mismatch)-Number(!!b.mismatch)||rank(a)-rank(b)||volume(a,b)
 const sortedPrompts=(a,b)=>score(b)-score(a)||rank(a)-rank(b)||volume(a,b)
 const periods=()=>[...new Set(history().map(s=>s.period))]
 function reference(v){
  const fmt=(key,value)=>value?key+' '+value:''
  return [v.origin,v.pack,v.cluster,v.tier,v.topic,v.intent,fmt('原优先级',v.priority),v.placement,
   fmt(v.origin?.startsWith('Week')&&v.mention?'主题量':'Volume',v.volume),fmt('KD',v.kd),fmt('排名',v.rank),
   fmt('现网',v.current),v.mismatch?'承接页错位':'',fmt('PD',v.pd),fmt('可见度',v.visibility),
   v.mention,fmt('竞对',v.rivals),v.llm,v.source].filter(Boolean).join(' · ')
 }
 const selected=v=>({text:v.text,ref:reference(v)})
 function propose(p,mappingOnly=false){
  const sample=mappingOnly?null:p.period?p:history().filter(s=>s.url===p.url).at(-1)
  if(sample?.words.length){
   const words=[...sample.words].sort((a,b)=>rank(a)-rank(b))
   return {url:p.url,label:p.label,source:'Week '+sample.period+' · 历史清单',words:words.map(selected),prompts:sample.prompts.map(selected)}
  }
  const topics=new Set(),prompts=[]
  for(const v of p.prompts){
   const topic=v.topic||v.text
   if(topics.has(topic))continue
   topics.add(topic);prompts.push(selected(v))
   if(prompts.length===5)break
  }
  return {url:p.url,label:p.label,source:p.words.length||p.prompts.length?'Mapping · 规则建议':'手动规划',
   words:p.words.slice(0,4).map(selected),prompts}
 }
 function prepare(){
  targets=[...(library.pages||[])]
  for(const p of targets){p.words.sort(sortedWords);p.prompts.sort(sortedPrompts)}
  for(const p of Object.values(board.weeks||{}).flat())include(p)
  for(const p of scheduled)if(p.week===week)include(p)
  period=periods()[0]
 }
 function include(p){
  if(!targets.some(t=>t.url===p.url))targets.push({url:p.url,label:p.label,words:[],prompts:[]})
 }
 function choose(p){
  const row=booked(p?.url)||saved().find(s=>s.url===p?.url)
  work=row?structuredClone(row):p?propose(p):null
  tab='words';gap=false;term='';offset=0;dirty=false
 }
 async function load(prev={}){
  const [result,docs,plans]=await Promise.all([request('load'),localArchive.collect(),api('pages',{op:'plans',project:scope})])
  scheduled=docs.filter(p=>!p.daily&&p.week).map(p=>({
   week:p.week,url:pageRules.canonical(p.url),label:p.label||p.term||p.url,
   source:'页面手稿',words:pageTags.get(p,'words'),prompts:pageTags.get(p,'prompts'),
   start:plans.find(r=>r.kind==='Pages'&&r.target===p.id)?.start||p.week
  }))
  library=result.library;board=result.board
  week=prev?.week||Object.keys(board.weeks||{}).sort()[0]||pageRules.monday(pageRules.today())
  prepare()
  find=''
  choose(targets.find(p=>p.url===prev?.url)||saved()[0]||targets[0])
  if(prev?.work&&prev.version===board.version&&prev.catalog===library.version){
   work=prev.work;include(work);dirty=true
  }
  if(prev?.tab){
   ;({tab,term,gap,find,offset,period}=prev)
  }
 }
 function location(working=false){
  return {week,url:work?.url,tab,term,gap,find,offset,period,version:board.version,catalog:library.version,work:working&&dirty?work:null}
 }
 const leave=()=>!dirty||askAction('此页有未保存的选词。放弃修改并继续？','放弃修改')
 function search(id,placeholder,value){
  return '<input type="search" id="'+id+'" aria-label="'+placeholder+'" placeholder="'+placeholder+'" value="'+esc(value)+'">'
 }
 function targetList(){
  return targets.map((p,i)=>{
   if(![p.url,p.label].join(' ').toLowerCase().includes(find))return ''
   const sample=history().filter(s=>s.url===p.url).at(-1)
   const inWeek=saved().some(s=>s.url===p.url)
   return button('<strong>'+esc(p.label)+'</strong><small>'+count(p.words.length)+' SEO · '+count(p.prompts.length)+' GEO'+(sample?' · W'+sample.period:'')+'</small>'+
    (booked(p.url)?'<em>已排</em>':inWeek?'<em>已选</em>':''),'page:'+i,'kwTarget'+(p.url===work?.url?' on':''))
  }).join('')||'<p class="empty">没有匹配的页面</p>'
 }
 function candidates(){
  const seo=tab==='words'
  const items=target()[tab]
  const matches=items.map((v,i)=>({v,i})).filter(({v})=>
   (!gap||(seo?v.mismatch:v.mention==='未出现'))&&(!term||(v.text+' '+reference(v)).toLowerCase().includes(term.toLowerCase())))
  offset=Math.min(offset,Math.floor(Math.max(0,matches.length-1)/size)*size)
  const rows=matches.slice(offset,offset+size).map(({v,i})=>{
   const idx=work[tab].findIndex(t=>textKey(t)===textKey(v))
   const notes=[v.priority,v.placement,v.intent,seo?v.mismatch?'现网错位':'':v.mention,seo?'':v.llm].filter(Boolean).join(' · ')
   return '<div class="kwRow"><div><details><summary>'+esc(v.text)+'</summary><small>'+esc(reference(v))+'</small></details>'+
    '<small class="'+(v.mismatch||score(v)?'accent':'')+'">'+esc(notes)+'</small></div>'+
    '<span>'+esc(v.volume&&Number.isFinite(Number(v.volume.replaceAll(',','')))?count(num(v.volume)):'—')+'</span><span>'+esc(seo?v.kd||'—':v.visibility||'—')+'</span>'+
    (seo?'<span>'+esc(v.rank||'—')+'</span>':'')+
    (booked(work.url)?(idx<0?'':icon('check')):iconButton((idx<0?'加入 ':'移除 ')+v.text,'kw:pick:'+i,idx<0?'plus':'check'))+'</div>'
  }).join('')
  return '<div class="kwRows '+(seo?'':'geo')+'"><div class="kwRow kwLabels"><span>'+(seo?'关键词':'提示词')+' · '+count(matches.length)+'</span><span>量级</span><span>'+(seo?'KD':'可见度')+'</span>'+(seo?'<span>排名</span>':'')+'<span>选用</span></div>'+
   (rows||'<p class="empty">暂无匹配项，可手动补充</p>')+'</div>'+
   (matches.length>size?'<div class="group kwPager">'+(offset?button('上一页','prev','muted','back'):'<i></i>')+'<small>'+String(offset/size+1)+' / '+Math.ceil(matches.length/size)+'</small>'+
   (offset+size<matches.length?button('下一页','next','muted','right'):'<i></i>')+'</div>':'')
 }
 function pool(){
  const seo=tab==='words',p=target()
  return '<div class="kwHeading"><h3>'+esc(work.label)+'</h3><small>'+esc(work.url)+'</small></div>'+
   '<div class="kwTabs">'+button('SEO 关键词 · '+count(p.words.length),'tab:words',seo?'on':'')+button('GEO 提示词 · '+count(p.prompts.length),'tab:prompts',seo?'':'on')+'</div>'+
   '<div class="kwFilters">'+search('kwTerm','搜索词句、主题、来源',term)+button(seo?'现网错位':'品牌未出现','gap',gap?'on':'','filter')+'</div>'+
   '<div id="kwResults">'+candidates()+'</div>'
 }
 function picks(k){
  const seo=k==='words'
  return '<div class="kwSub"><strong>'+(seo?'关键词':'提示词')+' · '+work[k].length+'</strong>'+button(seo?'补词':'补问题','custom:'+k,'muted','plus')+'</div>'+
   (work[k].map((v,i)=>'<div class="kwPick">'+(seo?(i?'<button title="设为 P0 主词" aria-label="设为主词 '+esc(v.text)+'" data-cmd="kw:main:'+i+'">P1</button>':'<b>P0</b>'):'')+
    '<details><summary>'+esc(v.text)+'</summary><small>'+esc(v.ref)+'</small></details>'+iconButton('移除 '+v.text,'kw:remove:'+k+':'+i,'cross')+'</div>').join('')||
    '<small>'+(seo?'请至少选择一个主词':'可补充真实购买问题')+'</small>')
 }
 function selection(){
  const exists=saved().some(r=>r.url===work.url),scheduledPage=booked(work.url)
  if(scheduledPage){
   const list=k=>'<div class="kwSub"><strong>'+(k==='words'?'关键词':'提示词')+' · '+work[k].length+'</strong></div>'+
    work[k].map(v=>'<div class="kwPick">'+(v.priority?'<small>'+esc(v.priority)+'</small>':'')+esc(v.text)+'</div>').join('')
   return '<div class="kwHeading"><h3>已排期 · '+esc(scheduledPage.start)+'</h3><small>以下为手稿当前选词，请从排期打开修改。</small></div>'+
    '<div class="kwPicks">'+list('words')+list('prompts')+'</div><div class="kwSave">'+button('查看日历','calendar:'+scheduled.indexOf(scheduledPage),'btn','clock')+'</div>'
  }
  const canCompare=target().words.length&&history().some(p=>p.url===work.url)
  const mapping=canCompare&&!work.source.startsWith('Mapping')
  return '<div class="kwHeading"><div class="group"><h3>本页清单</h3>'+
   button(canCompare?(mapping?'按 Mapping 推荐':'恢复周表'):'重置建议',mapping?'recommend':'reset','muted','refresh')+'</div><small>'+esc(work.source)+(dirty?' · 未保存':exists?' · 已保存':' · 待复核')+'</small></div>'+
   '<div class="kwPicks">'+picks('words')+'<small>点击 P1 设为主词，展开词句查看依据。</small>'+picks('prompts')+'</div>'+
   '<div class="kwSave">'+button(exists?'保存修改':'加入本周草案','save','primary',exists?'save':'plus')+'</div>'
 }
 function weekly(){
  const rows=saved(),weeks=Object.keys(board.weeks||{}).sort()
  const options=periods().map(n=>[String(n),'Week '+n])
  const placed=scheduled.map((p,i)=>p.week===week?button(esc(p.label),'calendar:'+i,'muted','clock'):'').join('')
  return '<section class="kwWeek"><div class="group"><div class="actions"><h3>周草案</h3>'+
   '<input aria-label="选择排期周" type="date" id="kwWeek" value="'+week+'"><small>至 '+shift(week,6)+' · '+rows.length+' 页</small>'+
   (weeks.some(w=>w!==week)?selectKey('kwWeeks',[['','其他草案'],...weeks.filter(w=>w!==week).map(w=>[w,w])],'','其他周草案'):'')+'</div>'+
   group((options.length?selectKey('kwPeriod',options,String(period),'历史清单')+button('带入清单','sample'):'')+
    (rows.length?button('确认并排期','confirm','primary','clock'):''))+'</div>'+
   (rows.length?'<div class="kwDrafts">'+rows.map((r,i)=>'<div>'+button('<strong>'+esc(r.label)+'</strong><small>P0 · '+esc(r.words[0].text)+'　'+r.words.length+' 词 / '+r.prompts.length+' 问</small>','edit:'+i,'kwDraft')+iconButton('从本周移除 '+r.label,'kw:drop:'+i,'cross')+'</div>').join('')+'</div>':
    '<p class="muted">按目标页选词，或带入历史周清单。建议每周 2 页，确认后进入内容排期。</p>')+
   (placed?'<div class="actions kwPlaced"><small>本周已排</small>'+placed+'</div>':'')+'</section>'
 }
 function view(){
  const total=k=>count((library.pages||[]).reduce((n,p)=>n+p[k].length,0))
  const actions=group((work&&!library.names?button('读取本机 FMS 三表','local','btn','stack'):'')+button('新增目标页','new','btn','plus')+button('导入词库','import','btn','upload'))
  const info=library.names?'<div class="kwInfo"><details><summary>'+total('words')+' 个关键词　·　'+total('prompts')+' 条提示词　·　'+history().length+' 份历史选页'+(library.skipped?'　·　跳过 '+library.skipped+' 行':'')+'</summary>'+
   '<small>'+esc(library.names.join(' / '))+'<br>按目标页汇总。无历史清单时，优先选现网承接一致、优先级高、搜索量大的词，提示词优先补足品牌缺口并覆盖不同主题。请复核语义、页面落点和事实依据。'+
   (library.skipped?'<br>重复或无效行示例　'+esc(library.examples.join('、')):'')+'</small></details></div>':''
  return '<div class="kw">'+featureHead('Keyword planning','关键词规划',actions)+info+weekly()+
   (work?'<div class="kwLayout"><aside class="kwBox"><div class="kwHeading"><h3>目标页面 · '+targets.length+'</h3>'+search('kwFind','搜索页面或网址',find)+'</div><div id="kwTargets">'+targetList()+'</div></aside>'+
    '<section class="kwBox" id="kwPool">'+pool()+'</section><aside class="kwBox" id="kwSelection">'+selection()+'</aside></div>':
    '<section class="kwEmpty panel">'+icon('list')+'<h2>从一个目标页面开始</h2><p>把 SEO 关键词和 GEO 提示词按目标网址放在一起，挑出本周要优化的页面。</p>'+
    group(button('读取本机 FMS 三表','local','primary','stack')+button('选择 Excel 文件','import','btn','upload'))+'<small>仅在本机处理。导入词库不会创建排期。</small></section>')+'</div>'
 }
 function draw(){
  const pos=['kwTargets','kwResults'].map(id=>$(id)?.scrollTop||0)
  const left=$('kwTargets')?.scrollLeft||0
  $('view').innerHTML=view()
  ;['kwTargets','kwResults'].forEach((id,i)=>{if($(id))$(id).scrollTop=pos[i]})
  if($('kwTargets'))$('kwTargets').scrollLeft=left
 }
 function showPicks(){
  dirty=true
  const y=document.querySelector('.kwPicks').scrollTop
  $('kwSelection').innerHTML=selection()
  document.querySelector('.kwPicks').scrollTop=y
  $('kwResults').innerHTML=candidates()
 }
 function fileData(f){
  return new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve({name:f.name,data:reader.result.split(',')[1]})
   reader.onerror=()=>reject(Error('文件读取失败'))
   reader.readAsDataURL(f)
  })
 }
 function importBox(){
  dialog('导入词库','<p>一起选择 SEO、GEO Mapping 和可选周清单。读取首张总表或 Week 分表，按 Target URL 合并。</p>'+
   label('Excel 文件 · 最多 3 份','<input id="kwFiles" type="file" multiple accept=".xlsx">')+
   label('站点 · 目标网址为相对路径时必填','<input id="kwSite" type="url" placeholder="https://www.example.com" value="'+esc(pageRules.url(project().site)?new URL(project().site).origin:'')+'">')+
   '<small>表头需包含 Target URL 和 Keyword 或 Prompt。相同目标页、同类同文的条目保留首条。导入会替换当前项目词库，保留已保存的周草案和手稿。</small>'+
   group(button('导入所选文件','upload','primary','upload')+button('读取本机 FMS 三表','local'))+'<p id="kwStatus" role="status"></p>')
 }
 async function ingest(local){
  const data={local,version:library.version||0}
  if(!local){
   const files=[...$('kwFiles').files]
   if(!files.length||files.length>3||files.some(f=>!/\.xlsx$/i.test(f.name)))throw Error('请选择 1 至 3 份 .xlsx 文件')
   if(files.reduce((n,f)=>n+f.size,0)>5900000)throw Error('请将工作簿总大小控制在 5.9 MB 以内')
   data.files=await Promise.all(files.map(fileData));data.site=val('kwSite')
   if(data.site&&!pageRules.url(data.site))throw Error('请填写完整的 HTTPS 站点')
  }
  if(library.names&&!await askAction('替换当前项目词库？已保存的周草案和排期将保留。','替换词库'))return
  if($('kwStatus'))$('kwStatus').textContent='正在读取并合并目标页…'
  else toast('正在读取本机三表…')
  try{library=await request('import',data)}finally{if($('kwStatus'))$('kwStatus').textContent=''}
  prepare();find='';choose(targets[0]);$('modal').close();draw()
  toast('已导入 '+library.pages.length+' 个目标页'+(library.skipped?'，跳过 '+library.skipped+' 行':''))
 }
 async function saveWeek(rows){
  board=await request('save',{version:board.version||0,week,rows})
 }
 async function run(action,v,i){
  if(action==='calendar'){
   if(!await leave())return
   await refresh();await schedule.load({day:scheduled[+v].start,kind:'Pages'})
   return navigate('schedule')
  }
  if(['pick','remove','main','custom','reset','recommend'].includes(action)&&booked(work.url)){
   throw Error('本周已排期，请从日历打开手稿修改，或切换到其他周')
  }
  if(action==='import'){if(await leave())importBox();return}
  if(action==='local'||action==='upload'){
   if(!$('modal').open&&!await leave())return
   return ingest(action==='local')
  }
  if(action==='new'){
   if(await leave())dialog('新增目标页',label('页面名称','<input id="kwName">')+label('目标网址','<input id="kwUrl" type="url" placeholder="https://">')+button('开始选词','create','primary'))
   return
  }
  if(action==='create'){
   const url=pageRules.canonical(val('kwUrl')),name=val('kwName')
   if(!url||!name)throw Error('请填写名称和 HTTPS 目标网址')
   include({url,label:name});find='';choose(targets.find(p=>p.url===url));$('modal').close()
  }
  if(action==='page'||action==='edit'){
   if(!await leave())return
   choose(action==='page'?targets[+v]:saved()[+v])
  }
  if(action==='week'){
   if(!v||!/^\d{4}-\d\d-\d\d$/.test(v)||v.slice(0,4)>'9998'||!await leave()){$('kwWeek').value=week;return}
   week=pageRules.monday(v)
   for(const p of scheduled)if(p.week===week)include(p)
   choose(saved()[0]||target()||targets[0])
  }
  if(action==='tab'){tab=v;term='';offset=0;gap=false}
  if(action==='gap'){gap=!gap;offset=0}
  if(action==='prev'||action==='next'){
   offset+=action==='next'?size:-size
   $('kwResults').innerHTML=candidates();$('kwResults').scrollTop=0;return
  }
  if(action==='pick'){
   const row=target()[tab][+v],idx=work[tab].findIndex(t=>textKey(t)===textKey(row))
   if(idx<0)work[tab].push(selected(row))
   else work[tab].splice(idx,1)
   return showPicks()
  }
  if(action==='remove'){work[v].splice(+i,1);return showPicks()}
  if(action==='main'){work.words.unshift(...work.words.splice(+v,1));return showPicks()}
  if(action==='custom'){
   dialog(v==='words'?'补充关键词':'补充探索问题',label('每行一项，自动去重','<textarea id="kwLines" rows="6"></textarea>')+button('加入本页','append:'+v,'primary','plus'))
   return
  }
  if(action==='append'){
   const lines=pageRules.lines(val('kwLines'))
   if(!lines.length)throw Error('请先输入内容')
   for(const text of lines)if(!work[v].some(t=>textKey(t)===text.toLowerCase()))work[v].push({text,ref:v==='words'?'手动补词':'探索集 · 手动补充，待核实'})
   $('modal').close();showPicks()
   const list=document.querySelector('.kwPicks');list.scrollTop=list.scrollHeight
   return
  }
  if(action==='reset'||action==='recommend'){
   if(!await leave())return
   work=propose(target(),action==='recommend');return showPicks()
  }
  if(action==='save'){
   if(!work.words.length)throw Error('请先选择 P0 主词')
   const rows=saved().slice(),idx=rows.findIndex(r=>r.url===work.url)
   if(idx<0)rows.push(work);else rows[idx]=work
   await saveWeek(rows);dirty=false;toast('已保存到 '+week+' 周草案')
  }
  if(action==='sample'){
   if(!await leave())return
   const rows=saved().slice()
   const add=history().filter(p=>p.period===period&&!booked(p.url)&&!rows.some(r=>r.url===p.url)).map(p=>propose(p))
   if(!add.length)throw Error('该周页面已在草案或排期中')
   await saveWeek(rows.concat(add));find='';choose(add[0]);toast('已带入 '+add.length+' 页，请逐页核对')
  }
  if(action==='drop'){
   const removing=saved()[+v]
   if(!await askAction('从本周草案移除 '+removing.label+'？'+(dirty&&removing.url===work.url?'本页未保存的修改也会丢弃。':''),'移除'))return
   await saveWeek(saved().filter((_,j)=>j!==+v))
   if(removing.url===work.url)choose(target())
  }
  if(action==='confirm'){
   if(dirty)throw Error('请先保存当前页面的选词修改')
   if(!await askAction(week+' 至 '+shift(week,6)+'，将 '+saved().length+' 页写入内容排期，并创建页面手稿。不会发布到网站。','确认并排期','确认本周清单'))return
   const existing=await localArchive.collect()
   if(existing.some(p=>!p.daily&&p.week===week&&saved().some(r=>pageRules.canonical(p.url)===r.url)))throw Error('本周已有相同网址，请先移除重复页。草案已保留')
   board=await request('confirm',{week,version:board.version})
   draw();await refresh();await schedule.load({day:week})
   navigate('schedule');toast('已排期，点击当天任务可打开页面手稿')
   return
  }
  draw()
  if(['page','edit','create','sample'].includes(action)){
   if($('kwResults'))$('kwResults').scrollTop=0
   if(innerWidth<900)$('kwPool')?.scrollIntoView({block:'start'})
  }
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='kwFind'){find=e.target.value.toLowerCase();$('kwTargets').innerHTML=targetList()}
  if(e.target.id==='kwTerm'){term=e.target.value;offset=0;$('kwResults').innerHTML=candidates();$('kwResults').scrollTop=0}
 })
 document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='kwPeriod')period=Number(el.value)
  if(['kwWeek','kwWeeks'].includes(el.id)&&!sending)run('week',el.value).catch(error)
 })
 return {load,view,run,location}
})()
