// Only decorate text nodes. Keep the exact reference string when editing or exporting.
const citationUI=(()=>{
 const urlText=/https?:\/\/[^\s<>\[\]"']+/gi
 const cluster=/\[(?:https?:\/\/[^\s<>\[\]"']+)\](?:[ \t]*\[(?:https?:\/\/[^\s<>\[\]"']+)\])*/gi
 function group(raw){
  const box=document.createElement('span')
  box.className='sourceGroup'
  box.contentEditable='false'
  box.dataset.original=raw
  const urls=[...new Set(raw.match(urlText))]
  for(const href of urls){
   let url
   try{url=new URL(href)}catch{return document.createTextNode(raw)}
   if(url.username||url.password||!url.hostname)return document.createTextNode(raw)
   const host=url.hostname.replace(/^www\./,'')
   const a=document.createElement('a')
   a.className='sourcePill'
   a.href=url.href;a.target='_blank';a.rel='noopener noreferrer'
   a.title=href;a.setAttribute('aria-label','打开来源 '+href+'（新标签页）')
   a.dataset.letter=host[0].toUpperCase()
   const name=document.createElement('span')
   name.textContent=host
   a.append(name);box.append(a)
  }
  if(urls.length>1){
   const more=document.createElement('button')
   more.type='button';more.className='sourceMore'
   more.setAttribute('aria-expanded','false')
   more.setAttribute('aria-label','展开其余 '+(urls.length-1)+' 个来源')
   more.textContent='+'+(urls.length-1)
   box.append(more)
  }
  return box
 }
 function render(html,standalone=false){
  html=html.replace(/[ \t]*\[(?:supplemental materials?|补充资料|识别确认|待(?:品牌方)?确认)\]/gi,'')
  if(!/\[https?:\/\//i.test(html))return html
  const template=document.createElement('template')
  template.innerHTML=html
  const walker=document.createTreeWalker(template.content,NodeFilter.SHOW_TEXT)
  const nodes=[]
  while(walker.nextNode())if(!walker.currentNode.parentElement?.closest('a,code,pre'))nodes.push(walker.currentNode)
  for(const n of nodes){
   let start=0
   const out=document.createDocumentFragment()
   for(const m of n.data.matchAll(cluster)){
    out.append(n.data.slice(start,m.index),group(m[0]))
    start=m.index+m[0].length
   }
   if(start){out.append(n.data.slice(start));n.replaceWith(out)}
  }
  if(standalone)for(const box of template.content.querySelectorAll('.sourceGroup')){
   box.replaceWith(...box.querySelectorAll('.sourcePill'))
  }
  return template.innerHTML
 }
 function serialize(el){
  if(!el.querySelector('.sourceGroup'))return el.innerHTML
  const copy=el.cloneNode(true)
  for(const box of copy.querySelectorAll('.sourceGroup'))box.replaceWith(document.createTextNode(box.dataset.original))
  return copy.innerHTML
 }
 document.addEventListener('click',e=>{
  const button=e.target.closest('.sourceMore')
  if(!button)return
  const box=button.parentElement,open=box.classList.toggle('expanded')
  button.setAttribute('aria-expanded',String(open))
  button.setAttribute('aria-label',open?'收起来源':'展开更多来源')
  button.textContent=open?'收起':'+'+(box.querySelectorAll('a').length-1)
 })
 return {render,serialize}
})()

// The editor writes changes to a working copy. Consumers only see immutable source revisions.
const brandReport=(()=>{
 const chapters=[
  ['productOverview','Product Overview','产品概览',/产品|型号|服务|平台|品类|product|service|model/i],
  ['targetAudience','Target Audience','目标受众',/市场|地区|用户|受众|人群|客户群|买家|audience|market|buyer/i],
  ['personas','Personas','用户画像',/画像|persona|兴趣|入门|新手|爱好者/i],
  ['problems','Problems & Pain Points','问题与痛点',/痛点|问题|困难|pain|problem/i],
  ['competitiveLandscape','Competitive Landscape','竞争格局',/竞品|竞争|替代|competit|alternative/i],
  ['differentiation','Differentiation','差异化',/差异|独特|不同|卖点|优势|领先|专利|unique|different|feature/i],
  ['objections','Objections & Anti-Personas','异议与反画像',/异议|不适合|配送|反画像|售后|objection|faq/i],
  ['switching','Switching Dynamics','切换动力',/切换|顾虑|惯性|迁移|switch|habit|anxiety/i],
  ['customerLanguage','Customer Language','客户语言',/原话|引语|术语|用词|禁用|推荐词|词汇|语言|words|avoid|glossary/i],
  ['brandVoice','Brand Voice','品牌口吻',/口吻|调性|风格|个性|语气|voice|tone/i],
  ['proofPoints','Proof Points','信任证据',/证据|成立|历史|保障|保修|政策|认证|数据|销量|里程碑|proof|warranty|policy|guarantee/i],
  ['goals','Goals','目标',/目标|指标|转化|复购|流量|营收|goal|metric|aov|cac|conversion/i]
 ]
 const number=i=>String(i+1).padStart(2,'0')
 const sectionName=k=>chapters.find(c=>c[0]===k)?.[2]
 const changed=round=>round.changedSections.map(sectionName).join('、')
 const local=p=>['仅限本地','已撤销'].includes(p)
 const formatDate=v=>v?.replace('T',' ').slice(0,16)||''
 const get=id=>byId('sources',id)
 const current=()=>get(chosenSource)
 const working=s=>brandEdit(s.id)?.report||s.report
 const refFor=s=>({project:scope,base:s?.id||'',baseRevision:s?.revision||0,draftRevision:s?brandEdit(s.id)?.revision||0:0})
 const call=(s,op,data={})=>{
  if(!state.brandEdits)throw Error('请保存工作并重启工作台，以启用品牌报告服务。')
  return api('brand-report',{...refFor(s),op,...data})
 }
 const action=(t,c,style='btn',pic='')=>btn(t,'br:'+c,style,pic)
 let timer,changes={},unsaved=false,saving,section=0,editorId=''
 function modelPicker(permission){
  return label('生成方式',selectKey('brModel',[['','本地整理'],...state.valid.map(v=>[v,v])],'').replace('<select ','<select '+(local(permission)||!state.valid.length?'disabled ':'') ))
 }
 function toggleModel(permission){
  const el=$('brModel')
  el.disabled=local(permission)||!state.valid.length
  if(el.disabled)el.value=''
 }
 function consent(permission,old){
  const name=val('brModel')
  if(!name||local(permission))return {model:''}
  if(old&&local(old.permission))throw Error('旧版未授权。请先在知识库中更新品牌权限，或选用本地整理。')
  return {model:name,consent:true,epoch:state.epoch,revision:config().revision||0}
 }
 async function busyCall(label,job){
  const root=$('modal').open?$('modal'):$('brWorkspace')
  const msg=document.createElement('div')
  msg.className='brBusy'
  const meter=generationMeter(msg)
  meter.update(15,label,true)
  root.prepend(msg);root.scrollTop=0
  const siblings=[...root.children].filter(el=>el!==msg)
  siblings.forEach(el=>el.inert=true)
  if(root===$('modal'))root.addEventListener('cancel',blockCancel)
  try{return await job()}finally{
   meter.stop()
   root.removeEventListener('cancel',blockCancel)
   siblings.forEach(el=>el.inert=false);msg.remove()
  }
 }
 function blockCancel(e){e.preventDefault()}
 async function generate(prior,fields){
  if(prior?.report&&!await askAction('将重新读取官网并生成独立草稿。历史版本仍可查看，原定稿继续使用。是否继续？','重新生成','重新生成报告'))return
  if(prior&&local(fields.permission)&&prior.permission!==fields.permission&&!await askAction('所有同名旧版也将停止外发，继续吗？','停止外发','更改资料权限'))return
  const data={...fields,confirm:true,regenerate:!!prior?.report,language:val('brLanguage'),limit:val('brLimit'),...consent(fields.permission,prior)}
  const saved=await busyCall('正在读取官网，生成 12 节报告…',()=>call(prior,'generate',data))
  await open(saved.id)
 }
 async function open(id){
  await refresh()
  const s=get(id)
  if(!s?.report)throw Error('报告不存在，请刷新品牌列表')
  const head=brandHeads().find(b=>b.name===s.name)
  section=0
  navigate('brandReport',head.id)
 }
 function track(){
  unsaved=true
  $('brSaved').textContent='正在编辑'
  $('brStatus').textContent='草稿'
  clearTimeout(timer)
  timer=setTimeout(()=>flush().catch(error),550)
 }
 async function flush(){
  clearTimeout(timer)
  if(saving)await saving
  if(!unsaved)return
  const s=current(),pending=changes,input=$('brInput').value
  changes={};unsaved=false
  $('brSaved').textContent='保存中…'
  saving=call(s,'edit',{changes:pending,input}).then(result=>{
   state.brandEdits=[result,...state.brandEdits.filter(d=>d.id!==s.id)]
   $('brSaved').textContent=unsaved?'正在编辑':'草稿已保存'
   $('brPending').textContent=pendingLabel(result.report)
  }).catch(e=>{
   for(const k in pending)changes[k]={...pending[k],...changes[k]}
   unsaved=true
   $('brSaved').textContent='未保存 · '+e.message
   throw e
  }).finally(()=>saving=null)
  await saving
  if(unsaved)await flush()
 }
 window.addEventListener('beforeunload',e=>{
  if(unsaved||saving){e.preventDefault();e.returnValue=true}
 })
 function mark(el){
  const key=el.dataset.chapter
  changes[key]={html:citationUI.serialize(el),status:'待确认'}
  const link=$('brLink-'+key)
  link.dataset.state='已人工修改';link.title='已人工修改'
  $('brCheck-'+key).textContent='确认本节'
  track()
 }
 document.addEventListener('input',e=>{
  if(page!=='brandReport')return
  if(e.target.matches('[data-chapter]'))mark(e.target)
  if(e.target.id==='brInput')track()
 })
 document.addEventListener('change',e=>{
  if(e.target.id==='brJump')command('br:part:'+e.target.value).catch(error)
 })
 document.addEventListener('paste',e=>{
  if(!e.target.closest('[data-chapter]'))return
  e.preventDefault()
  document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))
 })
 document.addEventListener('drop',e=>{if(e.target.closest('[data-chapter]'))e.preventDefault()})
 document.addEventListener('mousedown',e=>{
  if(e.target.closest('[data-rich]'))e.preventDefault()
 })
 document.addEventListener('click',async e=>{
  const tool=e.target.closest('[data-rich]')
  if(!tool)return
  const sel=getSelection(),box=sel.anchorNode?.parentElement?.closest('[data-chapter]')||document.activeElement.closest('[data-chapter]')
  if(!box||!box.contains(sel.anchorNode)||!box.contains(sel.focusNode))return toast('请先在正文中放置光标或选择文字')
  let cmd=tool.dataset.rich,arg=null
  if(cmd==='createLink'){
   if(sel.isCollapsed)return toast('请先选中链接文字')
   arg=await askLink(box,'请输入 HTTP 或 HTTPS 网址。')
   if(!arg)return
   if(!/^https?:\/\/[^\s<>]+$/i.test(arg))return toast('请填写 HTTP 或 HTTPS 地址')
  }
  if(cmd==='table'){
   cmd='insertHTML'
   arg='<table><thead><tr><th>字段</th><th>内容</th></tr></thead><tbody><tr><td>项目</td><td>待确认</td></tr></tbody></table><p><br></p>'
  }
  if(cmd==='formatBlock')arg='h3'
  document.execCommand(cmd,false,arg)
  mark(box)
 })
 const toolbar=()=>'<div class="brTools" role="toolbar" aria-label="正文格式">'+[
  ['bold','加粗','<strong>B</strong>'],['italic','斜体','<i>I</i>'],['formatBlock','标题','H'],['insertUnorderedList','项目列表',icon('list')],
  ['insertOrderedList','编号列表','1.'],['table','表格',icon('table')],['createLink','链接',icon('clip')],['removeFormat','清除格式','T×']
 ].map(([cmd,t,v])=>'<button type="button" title="'+t+'" aria-label="'+t+'" data-rich="'+cmd+'">'+v+'</button>').join('')+'<small role="status" id="brSaved">已保存到本机</small></div>'
 function pendingLabel(r){
  return r.pending.length?'含待核信息 '+r.pending.length+' 节':'无待核标记'
 }
 function sources(r){
  const names={ok:'已读取',failed:'读取失败',skipped:'无可用正文'}
  return r.pages.map(p=>'<p>'+names[p.status]+' · '+p.chars+' 字符 · '+esc(p.url)+'</p>').join('')
 }
 function chapterState(part){
  return part.status==='已确认'?part.status:part.source==='optimized'?'已优化':part.edited?'已人工修改':'待确认'
 }
function editor(r){
 const zh=r.language==='zh'
 const links=chapters.map(([k,t,cn],i)=>{
  const status=chapterState(r.sections[k])
  return '<button type="button" id="brLink-'+k+'" title="'+esc(zh?t:cn)+' · '+status+'" data-state="'+status+'" aria-current="'+(i===section)+'" data-cmd="br:part:'+i+'"><small>'+number(i)+'</small><span>'+esc(zh?cn:t)+'</span><i></i></button>'
 }).join('')
 const content=chapters.map(([k,t,cn],i)=>{
  if(section!==-1&&section!==i)return ''
  const part=r.sections[k]
  return '<section class="brPart"><div class="group"><small>'+number(i)+' / 12　'+esc(zh?t:cn)+'</small><button id="brCheck-'+k+'" data-cmd="br:check:'+k+'" class="accent">'+(part.status==='已确认'?'已确认 · 撤销':'确认本节')+'</button></div><h2>'+esc(zh?cn:t)+'</h2>'+
    '<div class="brRich" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true" aria-label="'+esc(zh?cn:t)+'" data-chapter="'+k+'">'+citationUI.render(part.html)+'</div></section>'
 }).join('')
  return '<aside class="brIndex"><div class="group"><b>报告目录</b>'+action('整篇','part:-1',section===-1?'accent':'','book')+'</div>'+links+
   '<small class="brLegend">灰色待确认　橙色已修改<br>绿色已确认　蓝色已优化</small></aside>'+
   '<div class="brPaper">'+selectKey('brJump',[['-1','整篇报告'],...chapters.map(([,t,cn],i)=>[String(i),number(i)+' '+cn+' · '+t])],String(section),'切换章节')+toolbar()+content+'</div>'
 }
 function view(){
  const s=current()
  if(!s?.report)return brandsView()
  if(editorId!==s.id){section=0;editorId=s.id}
  const r=working(s),last=r.rounds.at(-1)
  const meta=[formatDate(r.generatedAt),r.language==='en'?'英文':'中文',r.model||'本地整理',s.permission].map(esc).join(' · ')
  const version=brandHeads().find(b=>b.name===s.name)
  if(version.id!==s.id)return '<section class="page">'+action('打开最新版本','open:'+version.id,'btn','right')+'</section>'+preview(s)
  return '<div id="brWorkspace"><section class="brTop"><div class="group">'+action('品牌信息','library','btn','back')+
   group(fbtn('重新识别','newBrand:'+s.id,'btn','refresh')+action('版本历史','history:'+s.id,'btn','clock')+action('导出','export','btn','download')+action('确认定稿','final','primary','check'))+'</div>'+
   '<div class="brName brandRecord"><div class="brandMark">'+brandMark(s.name,s.logo)+'</div><div><h1>Product Marketing Context: '+esc(s.name)+'</h1>'+
   '<p>'+esc(s.website)+'　·　v'+s.version+'　<span id="brStatus">'+(r.status==='confirmed'?'已确认':'草稿')+'</span>　·　<span id="brPending">'+pendingLabel(r)+'</span></p></div></div>'+
   expand('报告信息与来源 · '+r.pages.filter(p=>p.status==='ok').length+' / '+r.pages.length+' 页已读取','<p>'+meta+'</p><p>'+esc([s.targetMarket,s.productIntro].filter(Boolean).join(' · '))+'</p>'+sources(r)+(r.confirmedAt?'<p>'+esc(r.confirmedBy)+' · '+formatDate(r.confirmedAt)+' 定稿</p>':'')+display(s.notes))+
   (last?.version===s.version?note('本版改动　'+changed(last)+'　'+action('继续补充','focus','accent')):'')+'</section>'+
   '<div class="brLayout" id="brLayout">'+editor(r)+'</div>'+
   '<section class="brSupplement"><div class="group"><h3>补充资料</h3>'+brandUpload('brFile','添加文件')+'</div>'+
   '<textarea rows="3" aria-label="补充资料" id="brInput" placeholder="还有什么可以补充的？">'+esc(r.input)+'</textarea>'+
   '<div class="group"><small role="status" id="brHint">'+(local(s.permission)||!state.valid.length?'本地整理会把补充原文追加到所选章节。':'可选择已验证的模型，仅优化勾选章节。')+'</small>'+
   group(action('只保存补充','supplement')+action('局部优化一版','scope','primary','edit'))+'</div>'+
   (r.supplements.length?expand('补充记录 · '+r.supplements.length,r.supplements.map(a=>'<p>'+formatDate(a.createdAt)+' · '+(a.round?'第 '+a.round+' 轮 · '+changed(r.rounds[a.round-1]):'待优化')+'</p>'+display(a.text)).join('')):'')+
   '</section></div>'
 }
function preview(s){
 const r=s.report
 if(!r)return display(s.text)
 const zh=r.language==='zh'
 return '<div class="brRich"><h2>'+esc(s.name)+' · v'+s.version+'</h2><p>'+esc(s.website)+' · '+esc(s.permission)+' · '+formatDate(r.confirmedAt||r.generatedAt)+'</p>'+
  sources(r)+chapters.map(([k,t,cn])=>'<h2>'+esc(zh?cn:t)+'</h2>'+citationUI.render(r.sections[k].html)).join('')+'</div>'
}
 function history(s){
  dialog('版本历史',brandVersions().filter(b=>b.name===s.name).map(v=>{
   const r=v.report,last=r?.rounds.at(-1)
   const label=!r?'品牌资料':r.status==='confirmed'?'已确认 · '+esc(r.confirmedBy):last?.version===v.version?'优化版 · '+changed(last):'生成草稿'
   return '<div class="group"><div><b>v'+v.version+'　'+label+'</b><p>'+formatDate(r?.confirmedAt||last?.createdAt||r?.generatedAt||v.updated)+'</p></div>'+
    group(action('查看','preview:'+v.id)+(brandEdit(v.id)?action('查看编辑稿','draft:'+v.id,'accent'):''))+'</div>'
  }).join(''))
 }
 function additions(r){
  return [...r.supplements.filter(a=>!a.round).map(a=>a.text),r.input?.trim()].filter(Boolean)
 }
 function selectLines(r,keys){
  const matches=chapters.filter(([key])=>keys.includes(key))
  const result=Object.fromEntries(keys.map(k=>[k,{}]))
  additions(r).forEach((text,i)=>{
   let active=keys
   text.split(/\r?\n/).forEach((line,j)=>{
    const hits=matches.filter(c=>c[3].test(line)).map(c=>c[0])
    if(hits.length)active=hits
    for(const k of active)(result[k][i]??=[]).push(j)
   })
  })
  return result
 }
 function scopeDialog(s,r){
  const input=additions(r).join('\n').trim()
  if(!input){$('brInput').focus();throw Error('请先填写补充资料')}
  const hits=chapters.map(c=>c[3].test(input))
  if(!hits.some(Boolean))hits[Math.max(section,0)]=true
  dialog('局部优化一版','<p>已根据补充内容勾选相关章节，可调整范围。未选章节保持原文。</p><div class="brChoices">'+
   chapters.map(([k,,cn],i)=>check('brPick'+i,number(i)+' '+cn+(r.sections[k].edited?' · 人工修改':''),hits[i])).join('')+'</div>'+
   modelPicker(s.permission)+'<small>本地整理会追加原文。选择模型后，点击确认优化将发送当前报告和补充资料。</small>'+action('确认优化','optimize','primary','edit'))
 }
 function finalizeDialog(s,r){
  const words=r.sections.customerLanguage.plain.split(/\n/),i=words.findIndex(t=>/^(Words to Avoid|禁用词)$/i.test(t.trim()))
  const clean=v=>v.replace(/\s*\[[^\]]*\]/g,'').trim()
  const terms=[]
  if(i>=0)for(const term of words.slice(i+1)){
   if(term.includes(' | ')||term.startsWith('补充资料 ·'))break
   if(!term.includes('待确认'))terms.push(clean(term))
  }
  for(const term of words){
   const hit=term.match(/(?:^|\s)(?:Words to Avoid|禁用词)\s*[:：](.+)/i)
   if(hit)terms.push(clean(hit[1]))
  }
  const banned=r.usageSnapshot?.customerLanguage===r.sections.customerLanguage.plain?s.banned:terms.join('\n').replace(/[,，、]/g,'\n')
  const evidence=r.usageSnapshot?.proofPoints===r.sections.proofPoints.plain?s.evidence:r.sections.proofPoints.plain.split('\n').filter(t=>t&&!/待确认|待品牌方确认|^(Metrics & Operational Milestones|Customer Guarantees & Support Policies|指标与里程碑|保障与支持政策)$|^(Value Themes|价值主题) \||^补充资料 ·/.test(t)).join('\n')
  dialog('确认定稿',note(pendingLabel(r)+'。定稿将保存为 v'+(s.version+1)+'，不改变已有稿件的引用。请核对下方用于页面生产的资料。')+
   input('brAuthor','确认人',r.confirmedBy||'本机用户')+area('brBanned','禁用词 · 每行一个',banned,3)+area('brEvidence','可引用证据 · 请核实来源',evidence,3)+
   label('资料使用权限',select('brPermission',state.permissions,s.permission))+action('保存为已确认版本','confirm','primary','check'))
 }
 function markdown(html){
  html=html.replace(/[ \t]*\[(?:supplemental materials?|补充资料|识别确认|待(?:品牌方)?确认)\]/gi,'')
  const box=document.createElement('template')
  box.innerHTML=html
  function convert(n){
   if(n.nodeType===3)return n.data.replace(/[<>]/g,c=>c==='<'?'&lt;':'&gt;')
   const body=[...n.childNodes].map(convert).join('')
   switch(n.nodeName){
    case 'H2':case 'H3':case 'H4':return '\n### '+body+'\n\n'
    case 'B':case 'STRONG':return '**'+body+'**'
    case 'I':case 'EM':return '*'+body+'*'
    case 'A':return n.hasAttribute('href')?'['+body+']('+n.getAttribute('href')+')':body
    case 'BR':return '  \n'
    case 'P':case 'DIV':return body+'\n\n'
    case 'LI':return (n.parentElement.tagName==='OL'?'1. ':'- ')+body+'\n'
    case 'TABLE':return [...n.rows].map((row,i)=>'| '+[...row.cells].map(c=>convert(c).trim().replaceAll('|','\\|').replaceAll('\n',' ')).join(' | ')+' |\n'+(i?'':'|'+' --- |'.repeat(row.cells.length)+'\n')).join('')+'\n'
    default:return body
   }
  }
  return convert(box.content)
 }
function download(s,r,type){
 const title='Product Marketing Context: '+s.name,zh=r.language==='zh'
 const meta=[s.website,'v'+s.version,r.language,r.model||'本地整理',formatDate(r.generatedAt),r.status==='confirmed'?'已确认 · '+r.confirmedBy+' · '+formatDate(r.confirmedAt):'草稿',pendingLabel(r)].join(' · ')
 const links=r.pages.map(p=>p.url+' · '+p.status+' · '+p.chars).join('\n')
 const body=type==='json'?JSON.stringify({...s,report:r},null,2):type==='md'?'# '+title+'\n\n'+meta+'\n\n'+links+'\n\n'+chapters.map(([k,t,cn])=>'## '+(zh?cn:t)+'\n\n'+markdown(r.sections[k].html)).join('\n'):
   '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'+esc(title)+'</title><style>body{max-width:820px;margin:auto;padding:4%;font:16px/1.6 system-ui;overflow-wrap:anywhere}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:8px}.sourcePill{display:inline-block;background:#f2f2ef;border-radius:20px;padding:1px 7px;margin-inline:3px;color:#514d48;font-size:12px;text-decoration:none;max-width:100%}.sourcePill:hover{text-decoration:underline}</style><h1>'+esc(title)+'</h1><p>'+esc(meta)+'</p>'+sources(r)+chapters.map(([k,t,cn])=>'<h2>'+esc(zh?cn:t)+'</h2>'+citationUI.render(r.sections[k].html,true)).join('')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([body],{type:({html:'text/html',md:'text/markdown',json:'application/json'})[type]+';charset=utf-8'}))
  a.download=s.name+'-v'+s.version+'.'+type
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 async function run(op,id){
  if(op==='focus')return $('brInput').focus()
  if(page==='brandReport')await flush()
  if(op==='open')return open(id)
  if(op==='library'){await refresh();return navigate('brands')}
  if(op==='history')return history(get(id))
  if(['preview','legacy','draft'].includes(op)){
   const item=get(id)
   return dialog(op==='draft'?'编辑草稿 · 只读':'品牌资料 · 只读',preview(op==='draft'?{...item,report:working(item)}:item)+action('版本历史','history:'+id,'btn','clock'))
  }
  const s=current(),r=working(s)
  switch(op){
   case 'part':
    section=Number(id);$('brLayout').innerHTML=editor(r)
    if(section>=0)$('brLink-'+chapters[section][0]).scrollIntoView({block:'nearest'})
    if($('brLayout').getBoundingClientRect().top<0)$('brLayout').scrollIntoView()
    break
   case 'check':
    changes[id]={status:r.sections[id].status==='已确认'?'待确认':'已确认'}
    track();await flush();$('brLayout').innerHTML=editor(working(s));break
   case 'supplement':
    await busyCall('正在保存补充…',()=>call(s,'supplement'))
    await refresh();render();toast('已保存补充，可继续填写或局部优化');break
   case 'scope':return scopeDialog(s,r)
   case 'optimize':{
    const keys=chapters.filter((c,i)=>checked('brPick'+i)).map(c=>c[0])
    if(!keys.length)throw Error('请至少选择一个章节')
    const edited=keys.filter(k=>r.sections[k].edited)
    if(edited.length&&!await askAction(edited.map(sectionName).join('、')+' 含人工修改。允许更新这些章节吗？','允许更新','更新人工编辑的章节'))return
    const data={keys,allowEdited:!!edited.length,...consent(s.permission,s)}
    if(!data.model)data.lineSelection=selectLines(r,keys)
    const result=await busyCall('正在优化所选章节…',()=>call(s,'optimize',data))
    await open(result.id)
    const first=result.report.rounds.at(-1).changedSections[0]
    section=chapters.findIndex(c=>c[0]===first);$('brLayout').innerHTML=editor(result.report)
    break
   }
   case 'final':
    if(r.input?.trim()){ $('brInput').focus();throw Error('请先保存补充或进行局部优化') }
    return finalizeDialog(s,r)
   case 'confirm':{
    const permission=val('brPermission')
    if(local(permission)&&permission!==s.permission&&!await askAction('所有同名旧版也将停止外发，继续吗？','停止外发','更改资料权限'))return
    const result=await call(s,'confirm',{confirm:true,author:val('brAuthor'),permission,banned:val('brBanned'),evidence:val('brEvidence')})
    await open(result.id);toast('已确认定稿 · v'+result.version);break
   }
   case 'export':return dialog('导出当前报告',group(['Markdown','JSON','HTML'].map((t,i)=>action(t,'download:'+['md','json','html'][i],'btn','download')).join('')))
   case 'download':download(s,r,id);break
  }
 }
 return {view,run,flush,generate,modelPicker,toggleModel}
})()

