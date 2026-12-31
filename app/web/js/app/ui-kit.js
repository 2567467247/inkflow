// 应用外壳：图标、按钮、表单控件与校验原语（js/app/ui-kit.js，拆分自原 app.js）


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
paths.duplicate='M9 9h12v12H9zM15 6V3H3v12h3'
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
function choiceList(items){
 return globalThis.CSS?.supports('appearance','base-select')?'<div class="pickerList">'+items+'</div>':items
}
function select(id,options,v){
 const items=options.map(t=>'<option '+optionHint(id,t)+(t===v?'selected':'')+'>'+esc(t)+'</option>').join('')
 // The native picker lives in the top layer. Scroll a normal element to share the workspace thumb.
 const list=choiceList(items)
 return '<select id="'+id+'"'+(id==='operation'?' aria-label="批量操作"':'')+'>'+list+'</select>'
}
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
