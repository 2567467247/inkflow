// 文章库：首页、筛选、回收站、导入与编辑器（js/app/library.js，拆分自原 app.js）
function row(d,multi=false){
 const head=d.title||d.geoTopic||d.keyword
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
 dialog('新建文章',intro+grid(languageField()+field('type','文章类型',select('type',types,kind)))+brandField()+keywordFields({keyword:promptValue})+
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
