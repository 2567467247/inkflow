// Draft exports use the current edited fields. They never change release permissions.
const pageExport=(()=>{
 const {rows,lines,editorial,selling}=pageRules
 function field(x,k){
  if(!x[k])return ''
  if(k==='comparison')return richCopy.table(x)
  return richCopy.cells(k,x[k]).map((row,i)=>{
   const values=row.map((v,j)=>richCopy.inline(x,k,v,i,j))
   if(k==='faq')return '<h3>'+values[0]+'</h3><p>'+values[1]+'</p>'
   if(k==='sections')return '<h2>'+values[0]+'</h2><p>'+values[1]+'</p>'
   return '<p>'+values.join(' | ')+'</p>'
  }).join('')
 }
 function body(x){
  const title=x.allowH1?x.h1:x.old.h1
  let html='<h1>'+esc(title||x.suggestedH1||x.title)+'</h1>'
  const head=k=>x[k]?'<h2>'+richCopy.inline(x,k,x[k])+'</h2>':''
  if(x.pageType==='详情页'){
   if(x.descriptionMode==='保留原文'||x.descriptionMode==='补充首段'){
    if(x.descriptionMode==='补充首段')html+=field(x,'descriptionCopy')
    html+='<p>'+esc(x.old.intro||x.old.description||'').replaceAll('\n','<br>')+'</p>'
   }else html+=field(x,'descriptionCopy')
  }else{
   html+=field(x,'intro')
   if(editorial(x))html+=field(x,'sections')
   else{
    if(!selling(x)&&(!x.skipCatalog||!x.skipGuide))html+='<p><em>'+(x.historySample?'Historical sample. Verify availability before use.':'Verify product specifications and availability before use.')+'</em></p>'
    if(!x.skipCatalog)html+=head('catalogHeading')+field(x,'quick')+field(x,'reason')+field(x,'comparison')
    if(!x.skipGuide)html+=head('guide')+'<ul>'+lines(x.points).map((v,i)=>'<li>'+richCopy.inline(x,'points',v,i)+'</li>').join('')+'</ul>'+field(x,'conclusion')
   }
  }
  if(!x.skipFaq&&(x.faq||x.old.faq))html+='<h2>FAQs</h2>'+rows(x.old.faq).map(([q,a])=>'<h3>'+esc(q)+'</h3><p>'+esc(a)+'</p>').join('')+field(x,'faq')
  return html
 }
 function htmlPage(x){
  const faq=x.skipFaq?[]:[...rows(x.old.faq),...rows(x.faq)].filter(([q,a])=>q&&a)
  const schema={'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(x.title)+'</title><meta name="description" content="'+esc(x.meta)+'">'+
   '<style>body{max-width:920px;margin:auto;padding:4%;font:17px/1.65 system-ui;color:#28231e;overflow-wrap:anywhere}h1,h2,h3{line-height:1.25}h2{margin-top:1.6em}a{color:#b83209;text-underline-offset:3px}table{border-collapse:collapse;width:100%;font-size:.9em}th,td{padding:.7em;border:1px solid #ddd5cc}th{background:#f8f6f1}@media(max-width:680px){table{display:block;overflow:auto}}</style></head><body><main>'+body(x)+'</main>'+
   (faq.length?'<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>':'')+'</body></html>'
 }
 async function download(x,kind){
  const word=kind==='word'
  const blob=word?await api('word',{html:'<p><b>SEO Title</b>　'+esc(x.title)+'</p><p><b>Meta description</b>　'+esc(x.meta)+'</p>'+body(x)}):new Blob([htmlPage(x)],{type:'text/html;charset=utf-8'})
  const link=document.createElement('a')
  link.download=(x.term||x.title||'Inkflow').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').slice(0,96)+(word?'.docx':'.html')
  link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 async function copy(node){
  const blog=node.matches('.blogBox')
  let html
  if(blog){
   const data=readBlog(active),i=+node.dataset.section
   const root=document.createElement('template')
   root.innerHTML=blogBody({...active,...data},i)
   root.content.querySelector('.writeTools')?.remove()
   for(const n of root.content.querySelectorAll('*'))for(const attr of [...n.attributes])if(attr.name!=='href')n.removeAttribute(attr.name)
   html=root.innerHTML.replaceAll('\n','<br>')
  }else{
   const x=collectionDesk.current()
   const fields=node.matches('.richBox')?[node]:[...node.querySelectorAll('.richBox')]
   html=fields.map(box=>field(x,box.dataset.key)).join('')
   if(node.matches('.cpRegion')&&node.querySelector('[data-key=descriptionCopy]')&&x.descriptionMode==='保留原文'){
    html+='<p>'+esc(x.old.intro||x.old.description||'')+'</p>'
   }
  }
  const tmp=document.createElement('template')
  tmp.innerHTML=html
  for(const br of tmp.content.querySelectorAll('br'))br.replaceWith('\n')
  for(const el of tmp.content.querySelectorAll('td,th'))el.append('\t')
  for(const el of tmp.content.querySelectorAll('h2,h3,tr,p,li,div'))el.append('\n')
  const plain=tmp.content.textContent.trim()
  if(!plain)return toast('当前内容为空')
  try{
   await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})])
  }catch{
   const el=document.createElement('textarea');el.value=plain;document.body.append(el);el.select()
   const ok=document.execCommand('copy');el.remove()
   if(!ok)throw Error('复制失败，请允许剪贴板访问')
  }
  toast('已复制')
 }
 return {copy,download,htmlPage}
})()