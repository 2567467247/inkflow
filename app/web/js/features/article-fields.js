// 文章表单：语言、步骤、质检与关键词提示（js/features/article-fields.js，拆分自原 features.js）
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
const generationProgress=t=>'<div class="generationProgress" role="status"><span>'+esc(t)+'</span><progress max="100" aria-label="'+esc(t)+'"></progress></div>'
// Only advance on completed work. While a single model request runs, show elapsed time.
function generationMeter(host){
 const started=Date.now()
 host.innerHTML=generationProgress('准备中')
 const bar=host.querySelector('progress'),label=host.querySelector('span')
 let phase='',waiting=false
 const tick=()=>{label.textContent=phase+(waiting?' · '+Math.floor((Date.now()-started)/1000)+' 秒':'')}
 const timer=setInterval(tick,1000)
 function update(value,text,pending=false){
  phase=text;waiting=pending;tick()
  bar.value=value;bar.setAttribute('aria-label',text)
  bar.parentElement.classList.toggle('waiting',pending)
 }
 return {update,stop:()=>clearInterval(timer)}
}
const spinning=t=>'<span class="progressNote" role="status"><i aria-hidden="true"></i>'+esc(t)+'</span>'
function jobLabel(d){
 const done=d.parts.filter(p=>p.trim()).length
 return d.job==='queued'?'正在排队':d.op==='plan'?'正在生成方案':d.op==='outline'?'正在生成大纲':done===d.parts.length?'正在统稿':'正在生成全文并统稿 · '+d.parts.length+' 节'
}
document.addEventListener('change',e=>{if(e.target.id==='homeLang')articleLanguage=e.target.value})
function keywordFields(d={}){
 if(d.geoTopic)return area('questions','GEO 创作主题与提示词 · 首行为核心问题',d.questions,5)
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
