const collectionDesk=(()=>{
 const {steps,modules,baseline,lines,rows,count,today,monday,status,ensure,url,canonical,weeklyPages,editorial,selling,catalog,guideOn,products,draft,validate,allowed,event,assemble,snapshot}=pageRules
 let db,list=[],d,step=0,week='',pending=false
 const dailyKey=()=> 'inkflow:daily:'+scope
 function blank(){
  const daily=localStorage.getItem(dailyKey())==='1'
  return {id:crypto.randomUUID(),project:scope,daily,week:daily?'':week,pageType:'集合页',priority:'P1',version:0,history:[],checks:[],gsc:'未提交',old:{},reviewDate:today()}
 }
 function database(){
  if(db)return Promise.resolve(db)
  return new Promise((ok,fail)=>{
   const open=indexedDB.open('InkflowCollections',1)
   open.onupgradeneeded=()=>open.result.createObjectStore('pages',{keyPath:'id'}).createIndex('project','project')
   open.onsuccess=()=>{db=open.result;ok(db)}
   open.onerror=()=>fail(Error('无法打开本机集合页库，请检查浏览器站点存储权限'))
  })
 }
 function deskLocation(working=false){
  const entries=working&&step===1?['words','prompts'].map(k=>{const el=$('add-'+k);return el&&{k,text:el.value,edit:el.dataset.edit,priority:el.closest('.tagEntry').querySelector('select').value}}).filter(Boolean):[]
  return {layout:4,entries,week,id:d.id,step,weekly,period,choice,working:working&&dirty?d:null}
 }
 async function load(previous){
  weekly=null;onlyBrand=false
  week=monday(today())
  list=await localArchive.collect()
  dirty=false
  if(previous){
   ;({week,weekly,period,choice}=previous)
   const saved=list.find(x=>x.id===previous.id)
   const work=previous.working
   if(work&&work.project===scope&&work.id===previous.id&&work.version===(saved?.version||0)&&!work.approved===!saved?.approved){
    d=work;dirty=true
   }else{
    if(work)toast('本地版本已变化，已打开最新稿')
    d=saved?structuredClone(saved):blank()
   }
   step=(saved||dirty)?(previous.layout===4?Math.min(3,previous.step):[0,2,3,3,3,3][previous.step]||0):0
  }else{step=0;d=blank()}
 }
 async function commit(next){
  ensure(next.project===scope&&url(next.url)&&(next.daily||next.week),'请填写周次和完整的 HTTPS 页面地址')
  const saved=structuredClone({...next,week:next.daily?'':monday(next.week),version:next.version+1})
  d=await localArchive.store(saved,list.find(r=>r.id===next.id))
  week=d.week||week||monday(today());list=[d,...list.filter(r=>r.id!==d.id)];dirty=false
 }
 let weekly=null,period='',choice=0
 function weeklyPanel(){
  if(!weekly)return ''
  const x=weekly.pages[choice]
  const options=weekly.pages.flatMap((p,i)=>p.period===period?[[String(i),p.label||p.term||p.url]]:[])
  return '<section class="cpWeekly stack"><div class="group"><strong>'+esc(weekly.name)+'</strong><small>'+weekly.pages.length+' 个目标页</small></div>'+
   grid(label('来源周次',select('cpPeriod',[...new Set(weekly.pages.map(p=>p.period))],period))+label('目标页面',selectKey('cpTarget',options,String(choice))))+
   '<p>'+esc(x.url)+'</p><div class="cpTerms"><strong>'+esc(x.term||'待补关键词')+'</strong>'+x.secondary.split(', ').filter(Boolean).map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'+
   expand('来源明细 · '+lines(x.prompt).length+' 条提示词','<pre>'+esc(x.references)+'</pre>')+
   (weekly.skipped.length?expand('已跳过无效网址 · '+weekly.skipped.length,esc(weekly.skipped.join('、'))):'')+
   group((d.daily?'':label('排期周', '<input type="date" id="cpSchedule" value="'+esc(weekly.schedule)+'">'))+button('采用此页','applyWeekly','primary','check')+button('关闭清单','dismissWeekly'))+'</section>'
 }

 const button=(title,action,style='btn',pic='')=>'<button type="button" data-desk="'+action+'" class="'+style+'">'+(pic?icon(pic):'')+esc(title)+'</button>'
 function fieldFor(k,t,n=0,hint='',type='text'){
  if(step===2)return richCopy.editor(d,k,t)
  const value=k.startsWith('old.')?d.old[k.slice(4)]:d[k]
  const attr=' data-key="'+k+'" placeholder="'+esc(hint)+'"'
  return '<label class="field"><span>'+esc(t)+'</span>'+(n?'<textarea rows="'+n+'"'+attr+'>'+esc(value)+'</textarea>':'<input type="'+type+'"'+attr+' value="'+esc(value)+'">')+'</label>'
 }
 const tick=(k,t)=>'<label class="check"><input type="checkbox" data-key="'+k+'" '+(d[k]?'checked':'')+'>'+esc(t)+'</label>'
 const options=(k,title,values)=>label(title,'<select data-key="'+k+'">'+values.map(t=>'<option '+(d[k]===t?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select>')
 const section=(title,body,hint='')=>'<section class="cpBlock"><h3>'+esc(title)+'</h3>'+(hint?'<p>'+esc(hint)+'</p>':'')+body+'</section>'
 const code=(t,v)=>'<label class="field">'+esc(t)+'<textarea class="cpCode" readonly rows="5">'+esc(typeof v==='string'?v:JSON.stringify(v,null,2))+'</textarea></label>'
 const fetchButton=(name,id)=>state.collectionReads?button(name,id):''
 let onlyBrand=false
 function bindBrand(id){
  if(d.approved)return
  const b=pageProfile({brandId:id})
  const before=d.brand
  d.brandId=b?.id||''
  d.brand=b?.name||''
  if(d.title&&before&&d.title.endsWith(' | '+before))d.title=d.title.slice(0,-before.length-3)+(d.brand?' | '+d.brand:'')
  if(!d.url&&b)d.url=b.website+'/'
  else if(d.url===d.suggestedSite)d.url=b?b.website+'/':''
  d.suggestedSite=b?b.website+'/':''
  if(d.title)d.inputsChanged=true
  resetReview()
  const pristine=!d.version&&(!dirty||onlyBrand)
  const {entries}=deskLocation(true)
  show(step);resumeTags(entries);changed();onlyBrand=pristine
 }
 document.addEventListener('change',e=>{
  if(e.target.id==='pageBrand')bindBrand(e.target.value)
 })
 const fold=(t,b,open=false,id='')=>'<details class="cpFold" '+(id?'id="'+id+'" ':'')+(open?'open':'')+'><summary>'+t+'</summary><div class="stack">'+b+'</div></details>'
const snapshotStale=x=>!!(x.readUrl&&url(x.url)&&canonical(x.readUrl)!==canonical(x.url))
 function tree(text,h1){
  const list=lines(text).map(v=>v.match(/^H([1-6])(?:\s*[:·.-])?\s*(.*)$/i)).filter(Boolean)
  if(h1&&!list.some(m=>m[1]==='1'))list.unshift(['','1',h1])
  let first=true
  return '<div class="cpTree">'+(list.map(([,depth,v])=>{
   if(depth==='1'&&first&&h1){v=h1;first=false}
   return '<div class="level'+depth+'"><b>H'+depth+'</b><span>'+esc(v)+'</span></div>'
  }).join('')||'<small>尚未识别到标题层级</small>')+'</div>'
 }
 function oldFaq(){
  return '<div id="oldCards" class="stack">'+rows(d.old.faq).map(([q,...a],i)=>'<div class="oldCard" data-faq="'+i+'"><div class="group"><b>FAQ '+(i+1)+'</b>'+button('移除','removeFaq'+i)+'</div>'+
   label('问题','<input data-part="q" value="'+esc(q)+'">')+label('答案','<textarea data-part="a" rows="2">'+esc(a.join(' | '))+'</textarea>')+'</div>').join('')+'</div>'
 }
 function brief(){
  const raw=fieldFor('raw','网页源码或网址',3,'粘贴 HTML 或 HTTPS 网址')+group(button('识别原文','capture'))
  const preview=grid(fieldFor('old.title','原搜索标题')+fieldFor('old.h1','原 H1'))+fieldFor('old.meta','原搜索摘要',2)+fieldFor('old.intro','原简要描述',3)+
   '<h3>原页面正文结构</h3><div id="cpOutline">'+tree(d.structure,d.old.h1)+'</div>'+
   expand('调整标题层级与原文',fieldFor('structure','标题层级 · 每行以 H1 至 H6 开头',4)+fieldFor('old.description','原描述 HTML',3)+fieldFor('old.post','原正文 HTML',3))+
   '<div class="group"><h3>原有问答</h3>'+button('添加问答','addFaq','btn','plus')+'</div>'+oldFaq()+
   fieldFor('placement','正文插入位置')+group(tick('allowH1','允许新建或修改 H1')+tick('freeze','冻结正文 · 仅改搜索信息与获准 H1'))
  return '<div class="cpStart"><p>粘贴网址或导入周清单，自动匹配页面类型和品牌。</p><div class="cpAddress">'+fieldFor('url','目标网址',0,'https://www.fmshobby.com/collections/…')+options('pageType','页面类型',['集合页','详情页','内容页'])+'</div>'+
   group(fetchButton('读取原页','read')+button('预览','preview','btn','eye')+'<span id="readState" role="status">'+(d.readUrl&&d.readUrl===d.url?'读取完成':'')+'</span>')+
   (snapshotStale(d)?'<p class="invalid" role="alert">目标网址已修改，原页快照仍来自 '+esc(d.readUrl)+'。请点「读取原页」重新识别。</p>':'')+
   (state.collectionReads?expand('粘贴源码或网址识别',raw):raw)+'</div>'+
   fold('预览原页与修改权限',preview,!!(d.old.h1||d.readUrl),'cpPreview')+
   pageBrandPanel(d)+group(button('下一步 · 品牌资料','step1','primary','right'))
 }
 function brand(){
  const origin=d.references?expand('来源 · '+esc(d.period||'清单'),'<pre>'+esc(d.references)+'</pre>'):''
  const materials=d.pageType==='内容页'?fieldFor('material','内容素材 · 每行一个板块',5,'小标题 | 已核实的段落')+fieldFor('related','相关页面 · 可选',2,'锚文本 | 同站 HTTPS 网址'):
   (editorial(d)?'':fieldFor('skus','商品资料 · 选填，每行一款',4,'名称 | 配置或用途 | 同站网址（可选）\n停售 | 名称'))
  const sample=weeklyGuide.is118(d)&&!editorial(d)?section('W4 · Quick Picks 样表','<div class="tableScroll">'+richCopy.table(weeklyGuide.finish({...d,guideProfile:weeklyGuide.profile(d),skus:weeklyGuide.sampleSkus(d),skipLinks:false}))+'</div>'+button('使用 7 款参考型号','sample'),'按历史配置对比，不代表实时库存。'):''
  return pageBrandPanel(d,true)+section('关键词与提示词',pageTags.view(d,'words')+pageTags.view(d,'prompts')+origin,'回车添加，点击标签编辑。优先级选填。'+(model?'导入文件时会发送提取的文字进行识别。':''))+
   grid((d.daily?'':fieldFor('week','排期周',0,'','date'))+options('priority','页面优先级',['P0','P1','P2','P3']))+
   (pageProfile(d)?.banned||pageProfile(d)?.evidence?group(button('导入品牌禁用词与证据','brandFacts','btn','plus')+'<small>合并到禁用名称和来源与摘录，保留已填内容。</small>'):'')+
   fieldFor('banned','禁用名称 · 每行一个',2)+
   sample+fold('补充资料与来源',materials+(!editorial(d)?'<small>规格可按 Best for: Indoor trails; Licensed brand: Toyota; Series: FCX18 填写。缺少在售链接时，可在来源与摘录粘贴带 Model 或型号列的参数表，供草稿比较。</small>'+fieldFor('related','其他站内链接 · 锚文本 | 同站网址',2):'')+fieldFor('facts','来源与摘录 · 可用「问题 | 直接回答」补充事实',3),d.pageType==='内容页'||!d.skus||!!sample)+
   group(model&&pageProfile(d)&&pageProfile(d).permission!=='仅限本地'?button('进入内容生成','modelDraft','primary','right')+button('使用本地草稿','generate'):button('进入内容生成','generate','primary','right'))+
   '<small>'+(model?'选择「进入内容生成」将使用授权品牌与页面资料。':'使用本地草稿，连接文字模型后可自动评估优先级。')+'</small>'
 }
 function meter(){
  return '标题 '+count(d.title)+'/60　·　摘要 '+count(d.meta)+'/160　·　问答 '+(d.skipFaq?0:lines(d.faq).length)
 }
 const moduleToggle=(key,title)=>'<label class="check"><input type="checkbox" data-module="'+key+'" '+(!d[key]?'checked':'')+'>'+title+'</label>'
 function block(name,pos,index,html,ready=true){
  return '<section class="cpBlock cpRegion"><div class="regionHead"><span class="position"><i class="pos'+index+'"><i></i><i></i><i></i><i></i></i>'+pos+'</span><h3>'+name+'</h3><button type="button" data-copy-region>复制板块</button><small class="'+(ready&&ready!=='reference'?'ok':'accent')+'">'+(ready==='reference'?'通用稿 · 待核实':ready?'已生成':'待补充')+'</small></div>'+html+'</section>'
 }
 function relations(text){
  return '<div class="cpRelations">'+lines(text).map(row=>'<div>'+row.split(/\s*(?:\||→)\s*/).map((t,i)=>i?'<span>'+esc(t)+'</span>':'<b>'+esc(t)+'</b>').join('')+'</div>').join('')+'</div>'
 }
 function linkMap(x){
  const short=s=>url(s)?new URL(s).pathname:s
  const cell=s=>url(s,x.url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(s)+'" title="'+esc(s)+'">'+esc(short(s))+'</a>':esc(s)
  const byTarget=new Map(rows(x.links).filter(([a,h])=>a&&url(h,x.url)).map(([a,h])=>[h,a]))
  for(const k of ['intro','quick','reason','guideBody','points','conclusion','descriptionCopy','sections','faq','comparison']){
   if(!x.markup?.[k]||k==='faq'&&x.skipFaq)continue
   const doc=document.createElement('template')
   doc.innerHTML=x.markup[k].flat().join('')
   for(const a of doc.content.querySelectorAll('a[href]')){
    const href=a.getAttribute('href')
    if(url(href,x.url)&&x[k]?.includes(a.textContent))byTarget.set(href,a.textContent)
   }
  }
  if(catalog(x))for(const [,name,,href] of products(x))if(href)byTarget.set(href,name)
  const out=[...byTarget].map(([h,a])=>[x.url,a,h])
  const back=rows(x.inbound).map(([s,,a,h])=>[s,a,h||x.url])
  const both=x.skipLinks?[]:[...out,...back]
  return '<div class="linkMap"><small>源页面</small><small>锚点关键词</small><small>目标页面</small>'+
   both.map(([s,a,h])=>'<span>'+cell(s)+'</span><b>'+esc(a)+'</b><span>'+cell(h)+'</span>').join('')+'</div>'
 }
 function exportsBar(){
  return group(button('导出 Word','word','btn','download')+button('导出 HTML','html','btn','download'))
 }
 function content(){
  if(!d.approved){
   const previous=d.reason
   weeklyGuide.cleanNotes(d)
   if(previous&&!d.reason)d.reason='Compare the options below by the conditions you expect most often.'
   pageRules.splitHeadings(d)
  }
  const pdp=pageWorkflow.type(d),plp=!editorial(d),has=selling(d)
  if(!d.approved&&plp&&!has&&!d.historySample&&(!d.comparison||/Parameter\s*\|\s*What to check/i.test(d.comparison)||rows(d.comparison).slice(1).every(r=>r.every(v=>!v||v==='—')))){
   d.guideProfile??=weeklyGuide.profile(d,list)
   d.comparison=weeklyGuide.checklist(d)
  }
  const settings=group((plp?moduleToggle('skipCatalog','商品对比')+moduleToggle('skipGuide','要点说明'):'')+moduleToggle('skipFaq','常见问题')+moduleToggle('skipLinks','站内链接'))
  const summary=d.historySample?'<p class="cpMeter">W4 历史样表 · 按历史配置对比，不代表实时库存。</p>':''
  const profile=d.guideProfile||weeklyGuide.profile(d,list)
  const clashes=d.approved?[]:pageRules.headingClashes(d)
  const clashNote=clashes.length?note(clashes.map(c=>'与原文标题重复：「'+esc(c.title)+'」/ 原文「'+esc(c.old)+'」。请改名，或与原文该板块合并并保留旧表。').join('<br>')):''
  return exportsBar()+'<div class="cpMeter" id="cpMeter">'+meter()+'</div><p class="writingTip">先回答读者的选择难题，用具体配置解释取舍。删掉空泛开场、重复结论和没有依据的最高级。</p>'+clashNote+settings+summary+
   block('搜索信息','搜索结果',1,fieldFor('title','搜索标题')+fieldFor('meta','搜索摘要 · 50–160 字符',2),d.title&&d.meta)+
   block('页面标题',pdp?'首屏':'H1 下方',1,fieldFor('suggestedH1','建议标题')+(d.allowH1?fieldFor('h1','实际应用标题'):'<p>沿用原 H1 · '+esc(d.old.h1||'待核对，请在页面资料中补充或授权新建')+'</p>')+
    (pdp?'':fieldFor('intro','简要描述 · H1 下方',3))+(d.outlinePlan&&!pdp?'<div id="cpPlan">'+tree(d.outlinePlan,d.suggestedH1)+'</div>'+expand('调整建议标题结构',fieldFor('outlinePlan','建议页面结构',4)):'')+
    fieldFor('placement','插入位置 · 交付备注'),d.suggestedH1&&(pdp||d.intro))+
   (pdp?block('产品描述','商品详情区',2,options('descriptionMode','处理方式',['保留原文','局部替换','补充首段','重写'])+fieldFor('descriptionReason','判断依据',2)+
    expand('核对原描述',display(d.old.intro||d.old.description||'未读取'))+fieldFor('descriptionCopy','改文 · 保留原文时不导出',4),d.descriptionMode==='保留原文'?d.old.intro||d.old.description:d.descriptionCopy):'')+
   (d.pageType==='内容页'?block('SEO 正文','原有长文区域',3,fieldFor('sections','正文分节',6),d.sections):'')+
   (plp&&!d.skipCatalog?block('Quick Picks · 选购对比','商品网格后 · 原长文前',2,
    '<small>'+esc(profile.source+' · '+profile.task)+'</small>'+fieldFor('catalogHeading','导购标题')+fieldFor('quick','首选场景与理由')+fieldFor('reason','比较说明')+
    '<div id="cpTable">'+fieldFor('comparison',d.historySample?'W4 历史样表 · 仅供参考':'商品对比表 · 点击单元格编辑')+'</div>',d.quick&&d.comparison):'')+
   (plp&&!d.skipGuide?block('要点说明','原有长文前',3,fieldFor('guide','板块标题')+fieldFor('guideBody','选购说明',3)+fieldFor('points','选购要点',4)+fieldFor('conclusion','总结',2),d.guide&&d.points&&d.conclusion):'')+
   (d.skipFaq?'':block('常见问题','FAQ 区域',4,(d.prompt?expand('提示词',display(d.prompt)):'')+fieldFor('faq','新增问答 · 原有问答保留并顺延编号',5),d.faq&&rows(d.faq).every(r=>r[1])))+
   (d.skipLinks?'':block('站内链接与内容集群','正文内',3,'<div id="cpLinked">'+linkMap(d)+'</div>'+expand('编辑链接与页面分工',fieldFor('links','正文出链',3)+fieldFor('inbound','建议入链',3)+fieldFor('cluster','页面分工',4)),d.links))+
   expand('关键词与提示词的落位',relations(d.mapping)+fieldFor('mapping','调整落位建议',3))+
   fieldFor('questions','待确认事项或处理结果',3)+group(button(d.daily?'预览并自行确认':'人工确认','review','primary','shield')+button('重新生成','generate')+(model?button('用模型重写','modelDraft'):''))
 }
 function comparison(){
  const pdp=pageWorkflow.type(d),plp=!editorial(d)
  function pair(name,old,next,reason,render=v=>esc(v)){
   const same=(old||'').trim()===(next||'').trim()
   return '<article class="cpPair '+(same?'same':'diff')+'"><div class="group"><strong>'+name+'</strong><small>'+(same?'一致':'有修改')+'</small></div><div class="pairBody">'+
    [old,next].map((v,i)=>'<div><small>'+(i?'修改后（建议稿）':'修改前')+'</small>'+(v?render(v):'<span>—</span>')+'</div>').join('')+'</div><p>'+esc(same?'原文与建议一致，保留现有内容。':reason)+'</p></article>'
  }
  const entry=(name,v,r,render)=>v?pair(name,'',v,r,render):''
  const oldDesc=d.old.intro||d.old.description
  const suggested=d.allowH1?d.h1:d.suggestedH1||d.h1
  const html=pair('搜索标题',d.old.title,d.title,'明确页面主题，让读者在搜索结果中识别品牌。')+
   pair('搜索摘要',d.old.meta,d.meta,'概括选择依据，帮助读者判断页面是否符合需求。')+
   pair('H1',d.old.h1,suggested,d.allowH1?'让页面主标题与搜索意图一致。':'仅供参考，未授权变更 H1。')+
   (pdp?pair('产品描述 · '+esc(d.descriptionMode),oldDesc,d.descriptionMode==='保留原文'?oldDesc:d.descriptionCopy,d.descriptionReason||'补充产品版本与适用条件。'):
    pair('简要描述',d.old.intro,d.intro,'在首屏说明页面范围与下一步。'))+
   (pdp?'':pair('标题结构',d.structure||'H1 '+(d.old.h1||''),d.outlinePlan,'按选购、比较和答疑安排阅读顺序。',v=>tree(v)))+
   entry('插入位置',d.placement,'保留原页内容顺序，标明新增区域。')+
   (d.pageType==='内容页'?entry('SEO 正文',d.sections,'按小标题分段回答读者需求。',relations):'')+
   (plp&&!d.skipCatalog?entry('导购标题',d.catalogHeading,'让读者快速定位选购入口。')+entry('导购建议',d.quick,'按使用场景缩小范围。',relations)+entry('对比依据',d.reason,'说明选择时需要检查的条件。')+entry('商品对比表',d.comparison,'对比各方案的适用场景。',()=>'<div class="tableScroll">'+richCopy.table(d)+'</div>'):'')+
   (plp&&!d.skipGuide?entry('说明标题',d.guide,'标明选购要点。')+entry('选购说明',d.guideBody,'说明选购条件与取舍。')+entry('要点说明',d.points,'解释配置如何影响选择。',relations)+entry('总结',d.conclusion,'给出购买前的检查建议。'):'')+
   (!d.skipLinks&&d.links?entry('段落内链',d.links,'核对源页、锚点与目标页。',()=>linkMap(d)):'')+
   (plp?entry('建议入链',d.inbound,'从相关页面引导读者继续选购。',relations)+entry('内容集群',d.cluster,'区分相邻页面的目标关键词。',relations):'')+
   (d.skipFaq?'':rows(d.old.faq).map(([q,a])=>pair(esc(q),a,a,'')).join('')+rows(d.faq).map(([q,a])=>entry(esc(q),a,'补充原页未回答的问题。')).join(''))+
   entry('关键词与提示词',d.mapping,'逐条核对目标读者的问题是否得到回应。',relations)
  return html
 }
 function factPanel(){
  const report=d.factCheck
  const names={title:'搜索标题',meta:'摘要',intro:'简要描述',quick:'选购建议',comparison:'对比表',reason:'比较说明',points:'要点',conclusion:'总结',faq:'常见问题',descriptionCopy:'产品描述',sections:'正文',guide:'说明标题',catalogHeading:'导购标题'}
  const changes=Object.entries(report?.changed||{})
  const can=model&&pageProfile(d)&&pageProfile(d).permission!=='仅限本地'
  return section('事实核查',(!d.approved?group((can?button('模型核查并修正','verify','btn','shield'):'<small>连接文字模型并选择已授权品牌后可核查。</small>')+button('手动编辑建议稿','step2','btn','edit')+(changes.length?button('撤销本轮修正','undoCheck'):'')):'')+
   (report?'<p>'+esc(report.stale?'稿件已编辑，建议重新核查。':'已修正 '+changes.length+' 处 · 待核 '+report.pending.length+' 项')+'</p>'+
   changes.map(([k,r])=>'<article class="cpPair diff"><strong>'+esc(names[k]||k)+'</strong><div class="pairBody"><div><small>改前</small>'+esc(r.before)+'</div><div><small>建议稿</small>'+esc(d[k])+'</div></div><p>依据 · '+esc(r.quote)+'</p></article>').join('')+
   report.pending.map(t=>'<p class="accent">'+esc(t)+'</p>').join(''):''),'仅比对本次提供的资料。核查不会联网，也不会替你确认。')
 }
 function review(){
  const errors=validate(d)
  const log=d.history.map(h=>'<p>'+esc([h.date,h.name,h.action,h.note].join(' · '))+'</p>').join('')
  return exportsBar()+group(button('下载页面规范','spec','btn','download'))+(log?section(d.daily?'确认记录':'审核记录',log):'')+
   (errors.length?note(errors.map(esc).join('<br>')):'<p class="ok">格式检查通过，请核对事实与来源。</p>')+
   factPanel()+section('修改前与建议稿',comparison()+expand('核对依据',code('原始资料',[pageProfile(d)?.positioning,d.references,d.prompt,editorial(d)?d.material:d.skus,d.facts].filter(Boolean).join('\\n')))+
    '<p>'+esc(d.questions)+'</p>')+
   (d.approved?note('版本已冻结 · '+d.release.map(k=>modules[k]).join('、'))+release():
    d.daily?section('自行确认',button('确认并生成交付包','self','primary','check'),'将保存当前版本，导出允许修改的内容，不进入排期或审核。'):
    '')
 }
 function release(){
  const pack=assemble(d)
  return section('放行内容',group(button('下载页面规范','spec','btn','download')+button('下载修改前原文','backup','btn','download')+button(d.daily?'下载交付包':'下载放行包','download','primary','download'))+
    Object.entries(pack).map(([k,v])=>code(modules[k]||k,v)).join(''),
    '先备份，再应用获准字段。'+(pack.seo_post_html?'正文位置 · '+(d.placement||'按站点结构确认').replace(/。+$/,'')+'。':'')+(pack.faq_html?'问答仅渲染一次，结构化数据保留一份。':''))
 }
 function view(){
  const batch=list.filter(x=>d.daily?x.daily:!x.daily&&x.week===week)
  const other=list.filter(x=>!batch.includes(x))
  const titles=d.daily?[...steps.slice(0,3),'自行确认']:steps
  const mode='<label class="check modeToggle"><input type="checkbox" id="dailyMode" '+(d.daily?'checked ':'')+(d.approved?'disabled':'')+'>日常生产</label>'
  const transfer='<details class="cpFiles cpSources"><summary>周清单'+icon('down')+'</summary><div>'+button('本机 FMS 周表','localWeekly')+'<label class="btn cpUpload" title="导入 XLSX、CSV 或 TSV">'+icon('upload')+'导入周清单<input type="file" id="weeklySource" accept=".xlsx,.csv,.tsv"></label></div></details><details class="cpFiles"><summary>手稿'+icon('down')+'</summary><div><label class="btn cpUpload">'+icon('file')+'导入手稿<input type="file" id="cpImport" accept=".json,application/json"></label>'+button('导出手稿','draft','btn','download')+'</div></details>'
  const locked=d.approved&&step<3
  const item=x=>button((x.daily?'日常 · ':x.week===week?'':x.week+' · ')+(x.term||x.geoTopic||x.label||x.url)+' · '+status(x),'open'+x.id,'cpItem '+(x.id===d.id?'chosen':''))
  return '<div class="cpDesk">'+featureHead('Site pages','页面生产',group(transfer+button('新建页面','new','primary','plus')))+
   '<div id="weeklyPanel">'+weeklyPanel()+'</div>'+
   (state.collectionReads?'':'<p class="cpLocal">本地模式可粘贴原页源码。重启工作台服务后可直接读取公开页面。</p>')+
   '<div class="cpLayout"><aside class="cpRail"><div class="cpWeek">'+mode+'<div class="group"><strong>'+(d.daily?'日常手稿':'本周排期')+'</strong><b>'+batch.length+' 页</b></div>'+
   (d.daily?'<small>不排期 · 自行确认</small>':'<input type="date" aria-label="切换排期" id="cpWeek" value="'+week+'">')+'<div class="cpSlots">'+
   batch.map(item).join('')+'</div></div>'+
   '<div class="cpSteps">'+titles.map((t,i)=>button('0'+(i+1)+'　'+t,'step'+i,step===i?'chosen':'')).join('')+'</div>'+
   (other.length?expand('其他手稿 · '+other.length,other.map(item).join('')):'')+
   '<small>本机存档 · 按项目隔离</small></aside>'+
   '<div class="cpPaper"><div class="group cpHeader"><h2>'+titles[step]+'</h2><span id="cpState">'+esc(status(d))+' · v'+d.version+'</span></div>'+
   '<div id="cpError" role="alert" tabindex="-1"></div>'+
   (d.returned?note('退回意见 · '+esc(d.history.at(-1).note)):'')+
   '<fieldset '+(locked?'disabled':'')+'>'+[brief,brand,content,review][step]()+'</fieldset>'+
   '<div class="group cpSave">'+(step?button('上一步','step'+(step-1),'btn','back'):'')+button('撤销未保存编辑','reset')+(d.approved?'<b>上线稿已冻结</b>':button('保存进度','save','primary','save'))+'</div></div></div></div>'
 }

 function specification(x){
  const fields=[['搜索标题',x.old.title,x.title],['摘要',x.old.meta,x.meta],['H1',x.old.h1,x.h1],['导语',x.old.intro,x.intro]]
  const section=(title,body)=>body?'## '+title+'\n\n'+body:''
  return ['# '+(x.label||x.term||'页面规范'),x.url,
   '内部审阅 · '+status(x)+' · '+(x.daily?'日常':x.week)+' · '+(x.pageType||'集合页'),
   section('范围',[x.term,x.secondary,x.prompt,x.references].filter(Boolean).join('\n\n')),
   ...fields.map(([title,a,b])=>section(title,'原文　'+(a||'无')+'\n\n建议　'+(b||'未填写'))),
   pageWorkflow.report(x),section('插入位置',x.placement),section('原正文',x.old.post),
   section('建议正文',[editorial(x)?x.sections:'',catalog(x)?[x.catalogHeading,x.reason,x.picks].join('\n'):'',guideOn(x)?[x.guide,x.guideBody,x.points,x.conclusion].join('\n'):''].filter(Boolean).join('\n\n')),
   section('原有问答',x.old.faq),section('新增问答',!x.skipFaq&&x.faq),section('相关链接',!x.skipLinks&&x.links),
   section('资料依据',[x.facts,editorial(x)?x.material:x.skus].filter(Boolean).join('\n')),
   section('待确认事项',x.questions),section('本次放行',x.approved?x.release.map(k=>modules[k]).join('、'):'待确认'),
   section('审核记录',x.history.map(h=>[h.date,h.name,h.action,h.note].join(' · ')).join('\n'))].filter(Boolean).join('\n\n')
 }
 function download(tag,obj){
  const a=document.createElement('a')
  const spec=tag==='spec'
  a.href=URL.createObjectURL(new Blob([spec?obj:JSON.stringify(obj,null,2)],{type:spec?'text/plain;charset=utf-8':'application/json'}))
  a.download='Inkflow-'+(d.week||week)+'-'+tag+'-'+d.id.slice(0,8)+(spec?'.txt':'.json')
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
 function show(i=step){
  step=i;$('view').innerHTML=view()
  document.querySelector('.cpSteps .chosen')?.scrollIntoView({block:'nearest',inline:'center'})
  document.querySelector('.cpPaper').scrollIntoView({block:'start'})
 }
 function mark(el,message){
  if(!el)return
  if(el.type==='file'){
   const root=el.closest('.cpUpload')
   const note=document.createElement('span')
   note.className='invalid cpInvalid';note.role='alert';note.textContent=message
   root.after(note);el.setAttribute('aria-invalid','true')
   return
  }
  let root=el.closest('.field,.check,.tagEntry,.brandRow,.oldCard,.cpUpload')||el
  let note=root.querySelector('.cpInvalid')
  if(!note){note=document.createElement('span');note.className='invalid cpInvalid';note.role='alert';root.append(note)}
  note.textContent=message
  el.setAttribute('aria-invalid','true')
  for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true
 }
 function point(el){
  if(!el)return
  el.closest('.cpDesk').inert=false
  el.scrollIntoView({block:'center'});el.focus({preventScroll:true})
 }
 function check(action){
  const bad=new Map()
  const fail=(k,msg)=>{if(!bad.has(k))bad.set(k,msg)}
  const gen=['modelDraft','generate'].includes(action),reviewing=action==='review'
  if(action==='applyWeekly'){
   if(!d.daily&&!weekly.schedule)fail('#cpSchedule','请选择排期周')
  }else{
   if(!url(d.url))fail('url','请填写完整的 HTTPS 网址')
   if(!d.daily&&!d.week&&action!=='step1'&&action!=='read')fail('week','请选择排期周')
   if(['save','review'].includes(action)||gen){
    if(!d.daily&&d.week&&url(d.url)&&list.some(r=>r.id!==d.id&&r.week===monday(d.week)&&canonical(d.url)===canonical(r.url)))fail('url','本周已录入此 URL，请从排期打开')
    if((gen||reviewing)&&snapshotStale(d))fail('url','目标网址已修改，原页快照仍来自 '+d.readUrl+'，请先重新读取原页')
   }
   if((gen||reviewing)&&url(d.url)&&!d.term&&!(d.geoTopic&&d.prompt))fail('#add-words','请添加至少一个关键词')
   if(action==='modelDraft'&&!pageProfile(d))fail('#pageBrand','请选择带官网的品牌资料')
   if(action==='modelDraft'&&pageProfile(d)?.permission==='仅限本地')fail('#pageBrand','该品牌仅限本地，请使用本地草稿')
   if(gen&&d.pageType==='内容页'&&(!rows(d.material).length||rows(d.material).some(r=>r.length!==2||!r.every(Boolean))))fail('material','请每行填写小标题 | 已核实段落')
   
   if(reviewing){
    validate(d,(k,msg)=>{
     if(k==='descriptionCopy'){if(!d.placement)fail('placement','请填写插入位置');if(d.descriptionCopy)return}
     if(k==='points'){
      if(!d.guide)fail('guide','请填写说明标题')
      if(!d.conclusion)fail('conclusion','请填写总结')
      if(lines(d.points).length>=Math.min(rows(d.skus).filter(r=>r[0]==='在售').length,3))return
     }
     if(k==='picks'&&!d.catalogHeading){fail('catalogHeading','请填写对比标题');if(d.picks&&lines(d.picks).every(n=>rows(d.skus).some(r=>r[1]===n)))return}
     if(k==='h1'&&!d.allowH1)return fail('old.h1','请填写原 H1，或允许新建 H1')
     if(k==='banned'){
      const before=bad.size
      const banned=lines(d.banned).concat(rows(d.skus).filter(r=>['停售','停产','排除'].includes(r[0])).map(r=>r[1]).filter(Boolean))
      for(const key of ['title','meta','h1','intro','descriptionCopy','quick','comparison','reason','catalogHeading','points','guide','guideBody','conclusion','links','faq','sections'])if(banned.some(t=>d[key]?.toLowerCase().includes(t.toLowerCase())))fail(key==='h1'&&!d.allowH1?'old.h1':key,msg)
      if(bad.size>before)return
     }
     fail(k,msg)
    })
   }
  }
  if(!bad.size)return true
  const locate=k=>k==='picks'?document.querySelector('[data-key=comparison]'):k.startsWith('#')?$(k.slice(1)):document.querySelector('[data-key="'+k+'"]')
  const target=k=>['url','old.h1','old.intro','old.faq'].includes(k)?0:['#add-words','week','material','skus','banned','#pageBrand'].includes(k)?1:2
  if(![...bad.keys()].some(locate))show(target(bad.keys().next().value))
  for(const key of bad.keys())if(!locate(key))document.querySelector('[data-desk="step'+target(key)+'"]')?.classList.add('needsFix')
  for(const [k,msg] of bad){
   if(k==='old.faq'){
    for(const card of document.querySelectorAll('.oldCard'))for(const input of card.querySelectorAll('[data-part]'))if(!input.value.trim()||input.value.includes('|'))mark(input,msg)
   }else mark(locate(k),msg)
  }
  point(document.querySelector('.cpDesk [aria-invalid=true]'))
  return false
 }
 function invalidate(){
  if(d.title)d.inputsChanged=true
  resetReview();changed()
 }
 function setTags(k,items){
  const input=$('add-'+k),value=input.value,rank=input.closest('.tagEntry').querySelector('select').value
  pageTags.sync(d,k,items)
  $('tags-'+k).outerHTML=pageTags.view(d,k)
  $('add-'+k).value=value
  if(value)$('add-'+k).closest('.tagEntry').querySelector('select').value=rank
  invalidate()
 }
 function addTags(k,text){
  const input=$('add-'+k),box=$('tags-'+k)
  const list=pageTags.get(d,k),p=box.querySelector('[data-rank="-1"]').value
  const items=pageTags.parse(text||input.value,k)
  if(!items.length){mark(input,'请输入有效条目');point(input);return false}
  const idx=input.dataset.edit
  if(idx!=null&&list.some((v,i)=>i!==Number(idx)&&v.text.toLowerCase()===items[0].text.toLowerCase())){mark(input,'已存在相同条目');point(input);return false}
  list.splice(idx==null?list.length:Number(idx),idx==null?0:1,...items.map(t=>({...t,priority:t.priority||p})))
  if(idx!=null&&box.querySelector('.promote input')?.checked)list.unshift(...list.splice(Number(idx),1))
  input.value=''
  setTags(k,list)
  $('add-'+k).focus({preventScroll:true})
  return true
 }
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')document.querySelectorAll('.cpFiles[open]').forEach(n=>n.open=false)
  if(e.key==='Escape'&&e.target.matches('.tagDrop input')){
   const box=e.target.closest('.cpTags')
   box.outerHTML=pageTags.view(d,box.dataset.tags)
  }
  if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.tagDrop input')){e.preventDefault();addTags(e.target.closest('.cpTags').dataset.tags)}
 })
 document.addEventListener('paste',e=>{
  const box=e.target.closest('.cpTags')
  if(!box||!e.target.matches('.tagDrop input'))return
  const value=e.clipboardData.getData('text/plain')
  if(/[\t\r\n]/.test(value)){e.preventDefault();addTags(box.dataset.tags,value)}
 })
 document.addEventListener('click',e=>{
  const t=e.target.closest('[data-tag]')
  if(!t||pending||d.approved)return
  const k=t.closest('.cpTags').dataset.tags,list=pageTags.get(d,k),i=Number(t.closest('[data-index]')?.dataset.index)
  const input=$('add-'+k)
  switch(t.dataset.tag){
   case 'add':return addTags(k)
   case 'edit':
    if(input.value.trim()&&input.dataset.edit!==String(i)){
     const idx=input.dataset.edit
     if(idx==null||input.value!==list[idx]?.text){
      mark(input,'请先按回车保存输入，或按 Esc 取消');point(input);return
     }
    }
    if(k==='words')t.closest('.cpTags').querySelector('.promote input').checked=false
    input.dataset.edit=i;input.value=list[i].text
    t.closest('.cpTags').querySelector('[data-rank="-1"]').value=list[i].priority
    t.closest('.cpTags').querySelector('[data-tag="add"]').textContent='更新'
    input.focus();input.select();return
   case 'remove':list.splice(i,1);break
  }
  if(input.dataset.edit!=null){
   if(Number(input.dataset.edit)!==i){mark(input,'请先按回车保存编辑，或按 Esc 取消');point(input);return}
   input.value=''
  }
  setTags(k,list)
 })
 document.addEventListener('change',async e=>{
  const el=e.target,box=el.closest('.cpTags')
  if(!box||pending||sending||d.approved)return
  if(el.dataset.importTags&&el.files.length)await importTags(box,el.files)
 })
 for(const name of ['dragover','dragleave','drop'])document.addEventListener(name,e=>{
  if(page!=='collections'||step!==1||$('modal').open)return
  const box=e.target.closest('.cpTags')
  if(name==='dragleave'){
   if(!box?.contains(e.relatedTarget))box?.classList.remove('dropping')
   return
  }
  if(!e.dataTransfer.types.includes('Files'))return
  e.preventDefault()
  if(!box||d.approved||pending||sending){e.dataTransfer.dropEffect='none';return}
  if(name==='dragover'){
   e.dataTransfer.dropEffect='copy';box.classList.add('dropping')
  }else{
   box.classList.remove('dropping')
   importTags(box,e.dataTransfer.files)
  }
 })
 async function importTags(box,files){
  const k=box.dataset.tags,el=box.querySelector('[data-import-tags]'),desk=box.closest('.cpDesk')
  const message=box.querySelector('.tagMessage')
  const list=pageTags.get(d,k),input=$('add-'+k)
  pending=sending=desk.inert=true
  message.classList.remove('invalid')
  message.innerHTML=spinning('正在识别文件…')
  try{
   ensure(files.length===1,'每次请拖入一个文件')
   ensure(input.dataset.edit==null,'请先按回车完成当前编辑，或按 Esc 取消')
   const items=await pageTags.extract(files[0],k,d)
   if(!items){message.textContent='已取消识别';return}
   ensure(items.length,'未识别到可用条目，请核对文件或粘贴 Excel 列')
   setTags(k,[...list,...items])
   $('tags-'+k).querySelector('.tagMessage').textContent='识别完成 · 新增 '+(pageTags.get(d,k).length-list.length)+' 条，已合并重复项'
  }catch(err){message.textContent=err.message;message.classList.add('invalid')}
  finally{el.value='';pending=sending=desk.inert=false}
 }
 function syncFaq(){
  d.old.faq=[...document.querySelectorAll('.oldCard')].map(c=>[...c.querySelectorAll('[data-part]')].map(t=>t.value.trim().replace(/\r?\n/g,' ')).join(' | ')).join('\n')
  invalidate()
 }
 function changed(){
  onlyBrand=false
  dirty=true
  $('cpState').textContent='尚未保存'
  if($('cpMeter'))$('cpMeter').textContent=meter()
 }
 function resetReview(target=d){
  for(const k of baseline)delete target['grant_'+k]
  target.verified=target.backed=false;target.opinion=target.reviewer=''
 }
 document.addEventListener('input',e=>{
  const box=e.target.closest('.richBox')
  const el=box||e.target,k=el.dataset.key
  if(el.id==='dailyMode'&&!d.approved&&!pending){
   d.daily=el.checked;d.week=d.daily?'':week||monday(today())
   localStorage.setItem(dailyKey(),d.daily?'1':'0')
   const {entries}=deskLocation(true)
   const hasWork=dirty||d.version||d.url
   resetReview();show();resumeTags(entries);if(hasWork)changed();return
  }
  if(el.closest('.cpDesk')&&!pending){
   el.closest('.field,.check,.tagEntry,.brandRow,.oldCard')?.querySelector('.cpInvalid')?.remove()
   if(k?.startsWith('grant_')&&el.checked){const grant=document.querySelector('[data-key=grant_title]');clearIssue(grant);grant?.closest('.check')?.querySelector('.cpInvalid')?.remove()}
   if(el.type==='file')el.closest('.cpUpload')?.parentElement.querySelectorAll('.cpInvalid').forEach(n=>n.remove())
   if(el.dataset.part)return syncFaq()
   if(el.id==='cpSchedule')weekly.schedule=el.value
  }
  if(el.dataset.module&&step===2&&!d.approved&&!pending){
   d[el.dataset.module]=!el.checked
   resetReview();changed()
   const y=scrollY
   $('view').innerHTML=view()
   document.querySelector('[data-module="'+el.dataset.module+'"]').focus({preventScroll:true})
   scrollTo(0,y);return
  }
  if(!k||!el.closest('.cpDesk')||pending||(d.approved&&step<3))return
  if(box)richCopy.read(d,box)
  const v=box?d[k]:el.type==='checkbox'?el.checked:el.value.trim()
  if(k.startsWith('old.'))d.old[k.slice(4)]=v
  else d[k]=v
  if(step<2){
   if(d.title)d.inputsChanged=true
   resetReview()
   if(!d.allowH1)d.h1=d.old.h1
   else if(k==='allowH1')d.h1=d.suggestedH1||d.old.h1||d.term
   if(k==='old.h1'||k==='structure')$('cpOutline').innerHTML=tree(d.structure,d.old.h1)
   if(k==='url'){$('readState').textContent='';$('readState').classList.remove('failed');if(snapshotStale(d)){$('readState').textContent='网址已更改，请重新读取原页';$('readState').classList.add('failed')}}
  }else if(step===2){
   resetReview()
   if(d.factCheck)d.factCheck.stale=true
   if(k==='suggestedH1'&&d.allowH1){d.h1=v;document.querySelector('[data-key=h1] .writeCell').textContent=v}
   if($('cpLinked'))$('cpLinked').innerHTML=linkMap(d)
   const region=el.closest('.cpRegion'),badge=region?.querySelector('.regionHead small')
   if(badge&&!badge.textContent.includes('通用稿')){
    const ok=[...region.querySelectorAll('[data-key]')].every(n=>['placement','outlinePlan','inbound','descriptionCopy','guideBody'].includes(n.dataset.key)||d[n.dataset.key]?.trim())&&
     (k!=='faq'||rows(d.faq).every(r=>r[1]))
    badge.textContent=ok?'已编辑':'待补充';badge.className=ok?'ok':'accent'
   }
   if($('cpPlan'))$('cpPlan').innerHTML=tree(d.outlinePlan,d.suggestedH1)
   if(k==='mapping')el.closest('details').querySelector('.cpRelations').outerHTML=relations(v)
  }
  changed()
  if(k==='url'&&url(d.url)){
   const prior=d.pageType
   pageWorkflow.infer(d)
   if(prior!==d.pageType||$('pageBrand')?.value!==(d.brandId||'')){
    const cursor=el.selectionStart
    const expanded=[...document.querySelectorAll('.cpFold')].map(n=>n.open)
    $('view').innerHTML=view()
    document.querySelectorAll('.cpFold').forEach((n,i)=>n.open=expanded[i])
    const input=document.querySelector('[data-key=url]')
    input.focus({preventScroll:true});input.setSelectionRange(cursor,cursor)
   }

  }

  if(k==='pageType'){
   d.explicitType=true
   const y=scrollY
   $('view').innerHTML=view()
   document.querySelector('[data-key=pageType]').focus({preventScroll:true})
   scrollTo(0,y)
  }
 })
 function restoreDraft(data){
  ensure(data?.old&&typeof data.old==='object'&&typeof data.url==='string'&&url(data.url)&&typeof data.term==='string','请选择含目标 URL 和关键词的内部手稿')
  const next=blank()
  if(Array.isArray(data.brandReferences))next.brandReferences=data.brandReferences.filter(id=>typeof id==='string')
  for(const k of [...pageWorkflow.keys,'label','brand','material','sections','related','catalogHeading','placement','period','references','url','term','priority','secondary','prompt','skus','facts','banned','structure','title','meta','h1','intro','reason','picks','guide','guideBody','points','conclusion','faq','links','questions','raw']){
   if(typeof data[k]==='string')next[k]=data[k]
  }
  for(const k of [...baseline,'description']){
   if(typeof data.old[k]==='string')next.old[k]=data.old[k]
  }
  next.pageType=['集合页','详情页','内容页'].includes(data.pageType)?data.pageType:pageWorkflow.kind(data.url)
  next.explicitType=true
  for(const k of ['words','prompts'])if(Array.isArray(data.tags?.[k]))pageTags.sync(next,k,pageTags.get(data,k))
  next.inlineLinks=!!data.inlineLinks
  if(data.daily){next.daily=true;next.week=''}
  next.historySample=!!data.historySample&&!next.skus&&weeklyGuide.is118(next)
  if(data.guideProfile)next.guideProfile=weeklyGuide.profile(next,list)
  if(data.markup&&typeof data.markup==='object')next.markup=Object.fromEntries(Object.entries(data.markup).filter(([,v])=>Array.isArray(v)&&v.every(row=>Array.isArray(row)&&row.every(c=>typeof c==='string'))))
  for(const k of ['skipCatalog','skipGuide','skipLinks','skipFaq'])next[k]=data[k]===true
  next.freeze=data.freeze===true
  next.allowH1=false
  next.h1=next.old.h1
  return next
 }
 document.addEventListener('change',async e=>{
  if(e.target.id!=='cpImport'||!e.target.files.length||pending||sending)return
  const file=e.target.files[0]
  e.target.value=''
  if(!await leave())return
  pending=sending=true
  const desk=e.target.closest('.cpDesk')
  desk.inert=true
  try{
   const next=restoreDraft(JSON.parse(await file.text()))
   d=next;show(0);changed()
   toast('已载入草稿，请重新核对 H1 授权并保存')
  }catch(err){mark(e.target,err instanceof SyntaxError?'手稿 JSON 格式不正确':err.message);point(e.target)}
  finally{pending=sending=false;desk.inert=false}
 })
 document.addEventListener('change',async e=>{
  const el=e.target
  if(el.id==='cpSchedule'){weekly.schedule=el.value;return}
  if(['cpPeriod','cpTarget'].includes(el.id)){
   if(el.id==='cpPeriod'){period=el.value;choice=weekly.pages.findIndex(p=>p.period===period)}
   else choice=Number(el.value)
   $('weeklyPanel').innerHTML=weeklyPanel()
   $(el.id).focus({preventScroll:true})
   return
  }
  if(el.id!=='weeklySource'||pending||sending||!el.files.length)return
  const file=el.files[0],desk=el.closest('.cpDesk')
  el.value='';pending=sending=desk.inert=true
  try{
   ensure(file.size>0&&file.size<=8000000,'请选择 8 MB 以内的清单')
   const {tabs}=await api('weekly',file)
   const result=weeklyPages(tabs)
   ensure(result.pages.length,'未识别到页面。请提供目标 URL（完整 HTTPS）与关键词或提示词列。')
   el.closest('details').open=false
   weekly={...result,name:file.name,schedule:d.week||week}
   choice=0;period=weekly.pages[0].period
   $('weeklyPanel').innerHTML=weeklyPanel()
   $('weeklyPanel').scrollIntoView({block:'nearest'})
  }catch(err){mark(el,err.message);point(el)}
  finally{pending=sending=desk.inert=false}
 })
 
 function leave(){return !dirty||askAction('离开后将丢失当前页面尚未保存的修改。','放弃修改','离开当前页面')}
 document.addEventListener('change',async e=>{
  if(e.target.id!=='cpWeek')return
  if(!e.target.value||!await leave()){e.target.value=week;return}
  week=monday(e.target.value);d=blank();dirty=false;show(0)
 })
 const source=async (url,device)=>api('collection-source',{url,device})
 async function run(action){
  if(action==='brandFacts'){
   const b=pageProfile(d)
   if(!b||d.approved)return
   if(!await askAction('将禁用词和证据合并到当前页面。模型生成与核查时将同时检查原品牌的外发权限，继续吗？','导入','合并品牌资料'))return
   d.brandReferences=[...new Set([...(d.brandReferences||[]),b.id])]
   for(const [k,extra] of [['banned',b.banned],['facts',b.evidence]]){
    d[k]=[...new Set([d[k],extra].filter(Boolean).join('\n').split('\n').filter(Boolean))].join('\n')
   }
   invalidate();show(1);toast('品牌资料已合并');return
  }
  if(d.approved&&['sample','verify','self','undoCheck'].includes(action))throw Error('已确认的稿件不可修改')
  if(action==='sample'){
   if(d.skus&&!await askAction('用 W4 参考型号替换商品资料？','替换','替换商品资料'))return
   d.skus=weeklyGuide.sampleSkus(d);invalidate();show(1);return
  }
  if(action==='verify'){
   $('cpState').innerHTML=spinning('正在核查…')
   try{
    const next=await pageWorkflow.verify(structuredClone(d))
    if(next){resetReview(next);await commit(next);show(3)}
   }finally{if($('cpState').querySelector('.progressNote'))$('cpState').textContent=status(d)}
   return
  }
  if(action==='undoCheck'){
   if(d.factCheck.stale&&!await askAction('本轮修正的字段将恢复到核查前，包括之后手动编辑的内容。继续？','撤销修正','撤销本轮修正'))return
   const next=structuredClone(d)
   for(const [k,r] of Object.entries(next.factCheck.changed)){
    next[k]=r.before
    ;(next.markup??={})[k]=r.markup
   }
   delete next.factCheck
   resetReview(next);await commit(next);show(3);return
  }
  if(action==='self'&&d.daily){
   if(!check('review'))return
   const release=allowed(d).filter(k=>k!=='faq'||d.faq||d.old.faq)
   if(!await askAction('已核对内容与来源，确认保存定稿？确认后该版本会冻结。','确认定稿','确认页面定稿'))return
   const next={...d,release,approved:true,returned:false,live:d.url,history:[...d.history,event({...d,reviewer:'本人',reviewDate:today(),opinion:'日常生产'},'自行确认',release)]}
   await commit(next);show(3);return
  }
  if(action==='localWeekly'){
   const result=await api('local-weekly',{})
   document.querySelector('.cpSources').open=false
   weekly={...weeklyPages(result.tabs),name:result.name,schedule:d.week||week}
   ensure(weekly.pages.length,'未找到有效周次')
   choice=0;period=weekly.pages[0].period
   $('weeklyPanel').innerHTML=weeklyPanel()
   $('weeklyPanel').scrollIntoView({block:'nearest'});return
  }
  if(d.approved&&['modelDraft','generate','capture','read','review'].includes(action))throw Error('已冻结，请新建页面版本')
  if(action==='dismissWeekly'){weekly=null;$('weeklyPanel').replaceChildren();return}
  if(action==='draft')$('cpImport').closest('details')?.removeAttribute('open')
  if(action==='preview'){
   const box=$('cpPreview');box.open=true;box.scrollIntoView({block:'start'});return
  }
  if(action==='addFaq'||action.startsWith('removeFaq')){
   const a=lines(d.old.faq)
   if(action==='addFaq')a.push(' | ')
   else a.splice(Number(action.slice(9)),1)
   d.old.faq=a.join('\n')
   $('oldCards').outerHTML=oldFaq()
   invalidate()
   if(action==='addFaq')point($('oldCards').lastElementChild.querySelector('input'))
   return
  }
  if(!d.approved&&step===1&&['step0','step1','step2','step3','generate','modelDraft','save','draft'].includes(action)){
   for(const k of ['words','prompts'])if($('add-'+k).value.trim()&&!addTags(k))return
  }
  if(!d.approved&&['step1','read','save','review'].includes(action)&&!check(action))return
  if(action==='applyWeekly'){
   if(!check('applyWeekly'))return
   const target=weekly.pages[choice],date=d.daily?week:monday(weekly.schedule)
   const existing=!d.daily&&list.find(r=>!r.daily&&r.week===date&&canonical(r.url)===canonical(target.url))
   const brand=pageProfile(d)

   if(!onlyBrand&&!await leave())return
   onlyBrand=false
   week=date
   d=existing?structuredClone(existing):{...blank(),...target,daily:!!d.daily,week:d.daily?'':date,brandId:brand?.id,brand:brand?.name,pageType:pageWorkflow.kind(target.url)}
   if(!existing)pageWorkflow.infer(d)
   dirty=!existing
   show(d.approved?3:0)
   if(existing)toast('已打开同周已有页面，保留原稿')
   else changed()
   return
  }
  if(action.startsWith('step')){
   const i=Number(action.slice(-1))
   if(!d.approved&&i===2&&(!d.title||d.inputsChanged))return run(model&&pageProfile(d)&&pageProfile(d).permission!=='仅限本地'?'modelDraft':'generate')
   if(!d.approved&&i===3)return d.title&&!d.inputsChanged?run('review'):run('step2')
   show(i);return
  }
  if(action==='new'||action==='reset'||action.startsWith('open')){
   if(!await leave())return
   const id=action==='reset'?d.id:action.slice(4)
   d=structuredClone(list.find(x=>x.id===id)||blank())
   week=d.week||week||monday(today());dirty=false;show(d.approved?3:d.title?2:0);return
  }
  switch(action){
   case 'word':case 'html':return pageExport.download(d,action)
   case 'spec':return download('spec',specification(d))
   case 'draft':return download('internal',d)
   case 'backup':return download('before',{url:d.url,...d.old,source:d.raw})
   case 'download':return download('page',assemble(d))
   case 'read':
   case 'capture':{
    const link=x=>/^https?:\/\/\S+$/i.test(String(x||'').trim())
    const fromRaw=link(d.raw)?String(d.raw).trim():''
    const target=action==='read'?d.url:fromRaw
    $('readState').innerHTML=spinning('正在读取原页…')
    const markup=target?(await source(target,'desktop')).html:(action==='capture'?(d.raw||''):'')
    ensure(markup,'请粘贴完整 HTML 源码，或填写页面网址')
    const result=snapshot(markup)
    ensure(result.old.h1||result.old.title||result.old.intro||result.old.post||result.old.faq,'未识别到页面标题或正文，请检查源码或手工填写')
    if(Object.values(d.old).some(Boolean)&&!await askAction('用识别结果替换原页快照？','替换','更新原页快照')){$('readState').textContent='已取消替换';return}
    d.raw=markup;d.old=result.old;pageWorkflow.infer(d);
    if(d.pageType==='集合页'&&!d.skus)d.skus=pageWorkflow.extractProducts(result.root,d.url)
    d.structure=result.structure;d.h1=d.old.h1
    d.readUrl=d.url||target||'manual'
    show();invalidate();$('readState').textContent='读取完成'+(d.old.h1?'':' · 请补充 H1')
    return
   }
   case 'modelDraft':
   case 'generate':{
    if(!check(action))return
    if(d.title&&!d.inputsChanged&&step!==2){show(2);return}
    if(d.title&&!await askAction('将按页面资料重建草稿，替换现有编辑？取消可保留原稿。','重新生成','覆盖当前草稿')){d.inputsChanged=false;show(2);return}
    const status=$('cpState')
    const indicator=document.createElement('div')
    indicator.className='generationOverlay'
    document.body.append(indicator)
    const meter=generationMeter(indicator)
    const progress=(value,text,waiting=false)=>{
     status.textContent=text
     meter.update(value,text,waiting)
    }
    progress(10,'整理页面资料')
    try{
     const next=await pageWorkflow.generate({...structuredClone(d),guideProfile:weeklyGuide.profile(d,list)},action==='modelDraft',progress)
     if(!next)return
     next.inputsChanged=false
     resetReview(next)
     progress(90,'正文已整理，正在保存')
     await commit(next)
     progress(100,'已生成并保存')
     show(2)
    }finally{
     meter.stop()
     if(status.isConnected){indicator.remove();status.textContent=dirty?'尚未保存':'生成未完成'}
     else setTimeout(()=>indicator.remove(),750)
    }
    return
   }
   case 'review':if(!d.approved)d.inlineLinks=true;await commit(d);show(3);return
   case 'save':await commit(d);show();toast('已保存到本机存档');return
  }
 }
 document.addEventListener('click',async e=>{
  for(const menu of document.querySelectorAll('.cpFiles[open]'))if(!menu.contains(e.target))menu.open=false
  if(e.target.closest('[data-copy-region]')){
   try{await pageExport.copy(e.target.closest('.cpRegion'))}catch(err){toast(err.message)}
   return
  }
  const tool=e.target.closest('[data-format]')
  if(tool&&!tool.hasAttribute('data-prose')&&!pending&&!sending&&!d.approved){
   try{await richCopy.action(d,tool)}catch(err){toast(err.message)}
   return
  }
  const b=e.target.closest('[data-desk]')
  if(!b||pending||sending)return
  const desk=b.closest('.cpDesk')
  pending=sending=true
  desk.inert=true
  desk.querySelectorAll('.needsFix').forEach(n=>n.classList.remove('needsFix'))
  desk.querySelectorAll('.cpInvalid').forEach(n=>n.remove())
  desk.querySelectorAll('[aria-invalid]').forEach(n=>n.removeAttribute('aria-invalid'))
  $('cpError').textContent=''
  try{await run(b.dataset.desk)}
  catch(e){
   desk.inert=false
   if(['read','capture'].includes(b.dataset.desk)){
    $('readState').classList.add('failed');$('readState').textContent='读取失败'
    const input=document.querySelector(b.dataset.desk==='read'?'[data-key=url]':'[data-key=raw]')
    mark(input,e.message);point(input);return
   }
   const node=$('cpError')
   if(node){node.textContent=e.message;node.focus()}else error(e)
  }finally{pending=sending=false;desk.inert=false}
 })
 function resumeTags(entries=[]){
  if(step!==1||d.approved)return
  for(const {k,text,edit,priority} of entries){
   const el=$('add-'+k)
   if(!el)continue
   el.value=text
   el.closest('.tagEntry').querySelector('select').value=priority
   if(edit!=null){el.dataset.edit=edit;el.closest('.tagEntry').querySelector('button').textContent='更新'}
  }
 }
 return {current:()=>d,load,view,resumeTags,bindBrand,location:deskLocation,legacyDB:database,count:async()=> (await localArchive.collect()).length}
})()
