// 文章编辑：打开稿件、正文编辑与保存（js/app/article.js，拆分自原 app.js）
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
 return heading('Article · '+(stage.n)+' / 7',d.title||d.geoTopic||d.keyword,'',buttons)+workflow(d)+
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
  if(active.geoTopic&&!val('questions'))throw Error('请填写核心问题')
  if(!validate(active.geoTopic?['lang']:['keyword','lang']))return false
  Object.assign(x,{notes:val('notes'),keyword:val('keyword'),secondary:val('secondary'),questions:val('questions'),language:val('lang'),brandId:val('brandChoice')})
  if(active.geoTopic){delete x.keyword;delete x.secondary}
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
