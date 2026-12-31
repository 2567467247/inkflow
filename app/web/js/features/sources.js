// 扩展工作区：知识库、文件上传与版本核对（js/features/sources.js，拆分自原 features.js）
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
