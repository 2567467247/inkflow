// Blog decisions share the existing title, brief and article state.
const blogDesk=(()=>{
 const presets={
  内容目标:['帮助读者做购买决定','教会读者完成一项操作','说明差异与选择条件'],
  目标读者:['第一次接触的新手','已有经验的使用者','正在比较方案的买家'],
  搜索意图:['了解原理','查找操作方法','比较选项','购买前确认'],
  文章角度:['从使用场景切入','按步骤演示','用对比表说明差异','从常见错误切入'],
  必须覆盖:['适用场景','选购清单','操作步骤','参数对比表','常见问题','使用限制'],
  明确排除:['无依据的排名','未经证实的数据','虚构亲测','竞品贬低','绝对化承诺']
 }
 function question(d,i,label){
  const k=state.fields[i],value=d.brief[k]||'',multi=i>=6
  const options=[...new Set([...(multi?value.split('\n'):[value]),...(d.choices?.[k]||[]),...presets[k]].filter(Boolean))].slice(0,7)
  return '<details class="decision"><summary><span><b>'+icon('check')+esc(label)+'</b><span data-answer="b'+i+'">'+esc(value||'选择或填写')+'</span></span></summary>'+
   '<div class="pickChoices">'+options.map(v=>'<button type="button" data-pick-brief="b'+i+'" data-many="'+multi+'" aria-pressed="'+(multi?value.split('\n').includes(v):v===value)+'">'+esc(v)+'</button>').join('')+'</div>'+
   area('b'+i,'自定义'+(multi?' · 每行一项':''),value,3)+'</details>'
 }
 function brief(d){
  const title=d.title||d.titles[0]||''
  const alternatives=d.titles.map((v,i)=>'<label class="option"><input type="radio" name="candidate" value="'+i+'" '+(title===v?'checked':'')+'><span>'+esc(v)+'<small>'+esc(titleHint(v,d.keyword))+'</small></span></label>').join('')
  return '<div class="briefPlan"><h3>推荐方案</h3><section class="recommend"><div><small id="recommendTag">'+(title===d.titles[0]?'推荐':'当前标题')+'</small><strong id="chosenTitle">'+esc(title||'填写文章标题')+'</strong><small id="titleCount">'+esc(titleHint(title,d.keyword))+'</small></div>'+
   '<button type="button" class="btn" id="switchTitle" aria-expanded="false" aria-controls="titleChoices">更换标题 '+icon('down')+'</button></section>'+
   '<div id="titleChoices" hidden><fieldset class="candidates"><legend>候选标题</legend>'+alternatives+'</fieldset>'+input('title','文章标题',title)+(d.reason?expand('推荐理由',d.reason&&esc(d.reason)):'')+'</div>'+
   '<div class="group"><h3>内容方向</h3><small>已按需求预填，点击卡片可调整</small></div><div class="direction">'+question(d,1,'写给谁')+question(d,0,'解决什么问题')+question(d,3,'从哪里切入')+'</div>'+
   '<h3>内容边界</h3><details class="planFold"><summary><b>品牌与资料约束</b><span>'+esc(d.brief[state.fields[4]]||'仅使用已确认的资料')+'</span></summary>'+area('b4',state.fields[4],d.brief[state.fields[4]],3)+area('b5',state.fields[5],d.brief[state.fields[5]],3)+'</details>'+
   '<details class="planFold"><summary><b>高级设置</b><span>搜索意图、必须覆盖、明确排除</span></summary>'+[2,6,7].map(i=>question(d,i,state.fields[i])).join('')+'</details></div>'
 }
 function sync(el){
  const id=el.id
  if(id==='title'&&$('chosenTitle')){
   document.querySelectorAll('[name=candidate]').forEach(r=>r.checked=active.titles[+r.value]===el.value)
   $('chosenTitle').textContent=el.value||'填写文章标题'
   $('recommendTag').textContent=el.value===active.titles[0]?'推荐':'当前标题'
   $('titleCount').textContent=titleHint(el.value,active.keyword)
  }
  if(!/^b[0-7]$/.test(id))return
  const card=el.closest('.decision')
  if(!card)return
  card.querySelector('[data-answer]').textContent=el.value||'选择或填写'
  for(const b of card.querySelectorAll('[data-pick-brief]'))b.setAttribute('aria-pressed',b.dataset.many==='true'?el.value.split('\n').includes(b.textContent):el.value===b.textContent)
 }
 document.addEventListener('click',e=>{
  if(e.target.closest('#switchTitle')){
   $('titleChoices').hidden=!$('titleChoices').hidden
   $('switchTitle').setAttribute('aria-expanded',!$('titleChoices').hidden)
   if(!$('titleChoices').hidden)$('title').focus({preventScroll:true})
  }
  const b=e.target.closest('[data-pick-brief]')
  if(!b)return
  const el=$(b.dataset.pickBrief),values=new Set(el.value.split('\n').filter(Boolean))
  if(b.dataset.many==='true'){
   if(values.has(b.textContent))values.delete(b.textContent)
   else values.add(b.textContent)
   el.value=[...values].join('\n')
  }else{
   el.value=b.textContent
   b.closest('details').open=false
  }
  el.dispatchEvent(new Event('input',{bubbles:true}))
 })
 document.addEventListener('input',e=>sync(e.target))
 function scores(d){
  const {flags,first}=checkFindings(d)
  const [lo,hi=lo]=d.length.split(/\s*[-–~至]\s*/).map(Number)
  const n=d.quality.units,ratio=n<lo?n/lo:n>hi?hi/n:1
  const approved=state.checklist.filter(k=>['通过','不适用'].includes(d.checks[k])).length
  const filled=d.parts.filter(s=>s.trim()).length,heads=d.parts.filter((_,i)=>d.headings?.[i]?.trim()).length
  const size=v=>[...(v||'')].length
  const title=size(d.meta.title),summary=size(d.meta.summary)
  const cn=/中|^zh/i.test(d.language),unit=cn?'字':'词'
  const lead=cn?size(d.parts.join('\n\n').trim().split(/\n\s*\n/)[0]):first.length
  const leadOK=cn?lead>=80&&lead<=140:lead>=40&&lead<=80
  const items=[
   ['篇幅匹配',Math.round(20*ratio),'当前 '+n+' '+unit+'，目标 '+d.length+' '+unit+'。在区间内得满分，偏离后按比例扣分。'],
   ['章节结构',Math.round(10*(filled+heads)/d.parts.length),filled+' 节有正文，'+heads+' 节有小标题，共 '+d.parts.length+' 节。正文与小标题各占 10 分。'],
   ['搜索信息',5*((title>=25&&title<=60)+(summary>=60&&summary<=155)+(d.quality.keywords>0)+d.title.toLowerCase().includes(d.keyword.toLowerCase())),'标题 '+title+' / 25–60 字符，摘要 '+summary+' / 60–155 字符。主词在标题与正文各占 5 分。'],
   ['开篇与措辞',(leadOK?10:5)+(flags.some(f=>f.includes('套话'))||/在当今|众所周知|毋庸置疑|颠覆性/.test(d.parts.join(' '))?0:10),'首段 '+lead+' '+unit+'，建议 '+(cn?'80–140 字':'40–80 词')+'。长度合适得 10 分，偏离得 5 分。未检测到常见套话或绝对化表达再得 10 分。'],
   ['人工核验',Math.round(20*approved/state.checklist.length),approved+' / '+state.checklist.length+' 项已通过或不适用，点开质检清单可逐项核对。']
  ]
  const total=items.reduce((sum,row)=>sum+row[1],0)
  return '<section class="grade" id="blogScore" tabindex="-1"><div class="group"><strong>'+icon('shield')+' 文章质量</strong><span><b>'+total+'</b> / 100</span></div>'+
   items.map(([key,points,reason])=>'<details class="gradeRow"><summary>'+key+'<progress max="20" value="'+points+'"></progress><b>'+points+' / 20</b></summary><small>'+esc(reason)+'</small></details>').join('')+
   '<small>按已保存稿件评分。点击分项查看依据，事实准确性仍需人工核验。</small></section>'
 }
 function sidebar(d){
  const ready=d.parts.some(s=>s.trim()),brand=boundBrand(d),hasText=ready&&!busy(d)&&d.job!=='unknown'
  const sources=d.sources.map(id=>byId('sources',id)).filter(Boolean)
  const report=byId('reports',d.report)
  return '<aside class="panel blogSide"><div class="group"><h2>写作工作台</h2><small class="saveDot" id="saved" role="status">已保存</small></div>'+
   '<p class="sub">当前文章 · '+esc(d.keyword)+'</p><section><small>创作信息</small><strong>'+esc(brand?.name||project().brand)+'</strong><p>'+esc([project().site,d.batch,d.mode].join(' · '))+'</p>'+
   expand('资料与历史',group(fbtn('资料与报告','bind')+fbtn('历史与恢复','history'))+sources.map(s=>expand(s.name,display(s.text))).join('')+(d.original?expand('旧稿 · 只读',display(d.original)):'')+(d.skill?expand('绑定规则版本',display(byId('skills',d.skill)?.text)):'')+(report?expand('研究 · '+report.date,reportView(report)):'') )+
   (d.reportRef&&!report?note('未绑定报告 · '+esc(d.reportRef)):'')+'</section>'+
   (ready?'<section>'+seoSummary(d,true)+(d.parts.every(s=>s.trim())?scores(d):articleChecks(d))+
   (d.quality.issues.length?expand('待处理 · '+d.quality.issues.length+' 项',d.quality.issues.map(v=>'<p>'+esc(v)+'</p>').join('')):'')+
   (hasText?fbtn('检查并预览文章','reader','primary','shield'):'')+'</section>':'')+
   '<section><strong>文章设置</strong><p>'+esc([d.kind,lengthLabel(d),d.language].join(' · '))+'</p>'+
   expand('写作依据',contentView({keyword:d.keyword,secondary:d.secondary,questions:d.questions,notes:d.notes,brief:d.brief})+(d.approval?'<small>'+esc(d.approvalTime)+'</small>':''))+
   expand('高级设置',group(fbtn('模式与模型','options')+btn('模型连接','model')+fbtn('复制任务','copy')+(ready?fbtn('记录改进','feedback')+fbtn('内部核验记录','internal'):'')+fbtn('反馈中心','skills'))+'<p>当前模型 · '+esc(model||'未连接')+'</p>'+(d.run?display(Object.fromEntries(Object.entries(d.run.steps).map(([k,v])=>[k,v.model]))):''))+
   (d.title?expand('证据与核验',group(fbtn('核对标题','claim::标题')+(ready?fbtn('质检清单','quality'):''))+d.claims.map(c=>group(fbtn(esc(c.place+' · '+c.status+' · '+c.claim.slice(0,30)),'claim:'+c.id,'accent')+fbtn('定位','focus:'+c.place,'muted'))).join('')):'')+
   '</section><small>本地保存 · '+esc(d.updated.replace('T',' '))+'</small></aside>'
 }
 return {brief,sidebar,sync}
})()
