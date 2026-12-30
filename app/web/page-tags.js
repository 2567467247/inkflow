// Keep the first keyword as term. Page priority remains independent of tag priority.
const pageTags=(()=>{
 const names={words:'关键词',prompts:'提示词'}
 const rank=s=>/^P[0-3]$/i.test(s||'')?s.toUpperCase():''
 function unique(items){
  const m=new Map()
  for(const item of items){
   const text=typeof item?.text==='string'?item.text.trim():''
   if(!text)continue
   const key=text.toLowerCase(),priority=rank(item.priority)
   if(!m.has(key))m.set(key,{text,priority})
   else if(!m.get(key).priority)m.get(key).priority=priority
  }
  return [...m.values()]
 }
 function get(x,k){
  if(Array.isArray(x.tags?.[k]))return unique(x.tags[k])
  const values=k==='words'?[x.term,...(x.secondary||'').split(/[,，\n]/)]:pageRules.lines(x.prompt)
  return unique(values.map(text=>({text})))
 }
 function sync(x,k,items){
  const list=unique(items)
  x.tags={...x.tags,[k]:list}
  if(k==='words'){
   x.term=list[0]?.text||''
   x.secondary=list.slice(1).map(t=>t.text).join(', ')
  }else x.prompt=list.map(t=>t.text).join('\n')
 }
 function parse(text,k){
  const items=[]
  let col=-1,pr=-1
  for(const line of text.split(/\r?\n/)){
   if(!line.trim())continue
   const cells=line.split('\t').map(s=>s.trim())
   const idx=cells.findIndex(v=>(k==='words'?/^(主?关键词|keywords?|主词)$/i:/^(提示词|prompts?|追踪问题)$/i).test(v))
   if(idx===-1&&cells.some(v=>/^(主?关键词|keywords?|提示词|prompts?|追踪问题)$/i.test(v))){col=-2;continue}
   if(idx>=0){col=idx;pr=cells.findIndex(v=>/^(优先级|priority)$/i.test(v));continue}
   if(col===-2)continue
   const chosen=col>=0?[cells[col]]:cells
   const p=rank(pr>=0?cells[pr]:cells.find(rank))
   for(const v of chosen){
    if(!v||rank(v))continue
    for(const word of v.split(k==='words'?/[,，;；]/:/[；;]/)){
     const m=word.trim().match(/^(?:(P[0-3])\s+)?(.+?)(?:\s+(P[0-3]))?$/i)
     if(m)items.push({text:m[2],priority:m[1]||m[3]||p})
    }
   }
  }
  return unique(items)
 }
 const priority=(v,i)=>'<select aria-label="优先级" data-rank="'+i+'">'+['','P0','P1','P2','P3'].map(t=>'<option value="'+t+'" '+(t===v?'selected':'')+'>'+(t||'待评估')+'</option>').join('')+'</select>'
 function view(x,k){
  const items=get(x,k),title=names[k]
  return '<div class="cpTags" id="tags-'+k+'" data-tags="'+k+'"><b>'+title+' · '+items.length+'</b>'+
   '<div class="tagEntry"><div class="tagDrop"><input aria-label="添加'+title+'" id="add-'+k+'" placeholder="输入、粘贴 Excel 或拖入文件">'+
    '<label class="cpUpload" title="导入'+title+'文件">'+icon('upload')+'<input type="file" aria-label="导入'+title+'" data-import-tags="'+k+'" accept=".xlsx,.csv,.tsv,.md,.txt,.docx,.pptx,.pdf,.html"></label></div>'+
    priority('',-1)+'<button type="button" class="btn" data-tag="add">添加</button>'+
    (k==='words'?'<label class="check promote"><input type="checkbox">设为主关键词</label>':'')+'</div>'+
   '<small role="status" class="tagMessage"></small><div class="cpChips">'+items.map(({text,priority:p},i)=>'<div class="cpChip" data-index="'+i+'">'+
    (k==='words'&&!i?'<span class="tagLead">主关键词</span>':'')+
    '<button type="button" data-tag="edit" title="编辑'+title+'及优先级"><span>'+esc(text)+'</span><small>'+(p||'待评估')+'</small></button>'+
    '<button type="button" data-tag="remove" aria-label="删除'+esc(text)+'">×</button></div>').join('')+'</div></div>'
 }
 async function extract(file,k,x){
  if(!file.size||file.size>8000000)throw Error('请选择 8 MB 内的非空文件')
  let text=''
  const sheet=/\.(xlsx|csv|tsv)$/i.test(file.name)
  if(sheet){
   const {tabs}=await api('weekly',file)
   text=tabs.map(t=>t.rows.map(row=>row.join('\t')).join('\n')).join('\n')
  }else{
   const r=await fetch('/api/extract',{method:'POST',headers:{'X-Name':encodeURIComponent(file.name),'X-Inkflow':'local'},body:file})
   const data=await r.json()
   if(!r.ok)throw Error(data.error)
   text=data.text.replace(/^L\d+\s+/gm,'')
  }
  if(!model){
   if(!sheet&&!/\.(txt|md)$/i.test(file.name))throw Error('请连接已验证文字模型识别此文档，或粘贴 Excel 列')
   return parse(text,k)
  }
  const out=await api('page-copy',{project:scope,id:x.id,model,revision:config().revision||0,epoch:state.epoch,consent:true,extract:names[k],text})
  return unique(out.items)
 }
 return {get,sync,parse,view,extract,rank}
})()
