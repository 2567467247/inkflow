// Draft exports use the current edited fields. They never change release permissions.
const pageExport=(()=>{
 const {rows,lines,editorial}=pageRules
 // Rebuild retained storefront markup from an inert template. Never copy scripts,
 // event handlers, embedded widgets or untrusted attributes to a downloaded file.
 // Wrapper divs are unwrapped and <br> runs between blocks are dropped, so the
 // original body reads as clean semantic HTML instead of CMS line-break soup.
 function original(x,source){
  if(!source)return ''
  if(!/<[a-z][^>]*>/i.test(source))return lines(source).map(t=>'<p>'+esc(t)+'</p>').join('')
  const template=document.createElement('template')
  template.innerHTML=source
  const safe=new Set('p h2 h3 h4 h5 h6 ul ol li strong em b i u blockquote table thead tbody tr th td'.split(' '))
  const blocks='p|h[2-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote'
  const marker='\u0001'
  function render(n){
   if(n.nodeType===3)return esc(n.data.replace(/\s+/g,' '))
   if(n.nodeType!==1||n.matches('script,style,form,svg,math,iframe,object,noscript,template,[hidden],[aria-hidden=true],button,nav'))return ''
   if(n.localName==='br')return marker
   if(n.localName==='details'&&n.querySelector('summary')&&x.old.faq)return ''
   const content=Array.from(n.childNodes,render).join('')
   if(n.localName==='a'&&!x.skipLinks&&n.getAttribute('href')){
    try{
     const href=new URL(n.getAttribute('href'),x.url).href
     if(pageRules.url(href,x.url))return '<a href="'+esc(href)+'">'+content+'</a>'
    }catch{}
   }
   const tag=n.localName==='h1'?'h2':n.localName
   return safe.has(tag)?'<'+tag+'>'+content+'</'+tag+'>':content
  }
  let html=Array.from(template.content.childNodes,render).join('')
  html=html.replace(/<p>([\s\S]*?)<\/p>/g,(m,inner)=>inner.split(new RegExp('(?:'+marker+'\\s*){2,}')).map(t=>t.trim()).filter(Boolean).map(t=>'<p>'+t+'</p>').join(''))
  html=html.replace(new RegExp(marker+'(?:\\s*'+marker+')*','g'),marker)
  html=html.replace(new RegExp(marker+'(?=\\s*</?(?:'+blocks+')>)','g'),'')
  html=html.replace(new RegExp('(<(?:'+blocks+')>)\\s*'+marker,'g'),'$1')
  html=html.replace(new RegExp(marker+'\\s*(</(?:'+blocks+')>)','g'),'$1')
  html=html.replace(new RegExp('^\\s*(?:'+marker+'\\s*)+'),'').replace(new RegExp('(?:\\s*'+marker+')+\\s*$'),'')
  html=html.replace(/\u0001/g,'<br>')
  html=html.replace(new RegExp('\\s*(</?(?:'+blocks+')>)\\s*','g'),'$1')
  let prev
  do{prev=html;html=html.replace(/<(p|li|th|td|ul|ol|tbody)>\s*<\/\1>/g,'')}while(html!==prev)
  return html.trim()
 }
 const paragraphs=html=>html.split(/(?:<br>\s*){2,}/).filter(Boolean).map(t=>'<p>'+t+'</p>').join('')
 function field(x,k){
  if(!x[k])return ''
  if(k==='comparison')return richCopy.table(x)
  return richCopy.cells(k,x[k]).map((row,i)=>{
   const values=row.map((v,j)=>richCopy.inline(x,k,v,i,j))
   if(k==='faq')return '<h3>'+values[0]+'</h3><p>'+values[1]+'</p>'
   if(k==='sections'){
    const depth=/^H([2-6])\s*[:·-]\s*/i.exec(values[0])
    const tag='h'+(depth?.[1]||2)
    return '<'+tag+'>'+values[0].slice(depth?.[0].length||0)+'</'+tag+'>'+paragraphs(values[1])
   }
   return paragraphs(values.join(' | '))
  }).join('')
 }
 function editorNotes(x,clashes){
  const items=clashes.map(c=>'“'+esc(c.title)+'” repeats the original heading “'+esc(c.old)+'”. Rename it or merge it with the original section and keep the old table.')
  if(x.placement)items.push('Placement: '+esc(x.placement).replace(/\n/g,'<br>'))
  if(!items.length)return ''
  return '<section class="editor-notes" data-internal="true"><p><strong>Editor notes (do not publish)</strong></p><ul>'+items.map(t=>'<li>'+t+'</li>').join('')+'</ul></section>'
 }
 function body(x){
  x=pageRules.splitHeadings({...x,markup:{...x.markup}})
  weeklyGuide.cleanNotes(x)
  const clashes=pageRules.headingClashes(x)
  const title=x.allowH1?x.h1:x.old.h1
  const key=x.allowH1&&x.h1?'h1':'suggestedH1'
  let html='<h1>'+richCopy.inline(x,key,title||x.suggestedH1||x.title||x.term)+'</h1>'
  const head=k=>{
   if(!x[k])return ''
   const clash=clashes.find(c=>c.key===k)
   return '<h2'+(clash?' data-clash="'+esc(clash.old)+'"':'')+'>'+richCopy.inline(x,k,x[k])+'</h2>'
  }
  if(x.pageType==='详情页'){
   if(x.descriptionMode==='保留原文'||x.descriptionMode==='补充首段'){
    if(x.descriptionMode==='补充首段')html+=field(x,'descriptionCopy')
    html+=original(x,x.old.description||x.old.intro)
   }else html+=field(x,'descriptionCopy')
  }else{
   html+=field(x,'intro')
   if(editorial(x))html+=field(x,'sections')
   else{
    if(x.historySample&&!x.skipCatalog)html+='<p><em>Historical examples</em></p>'
    if(!x.skipCatalog)html+=head('catalogHeading')+field(x,'quick')+field(x,'reason')+field(x,'comparison')
    if(!x.skipGuide)html+=head('guide')+field(x,'guideBody')+(lines(x.points).length?'<ul>'+lines(x.points).map((v,i)=>'<li>'+richCopy.inline(x,'points',v,i)+'</li>').join('')+'</ul>':'')+field(x,'conclusion')
   }
  }
  const retained=original(x,x.old.post)
  if(retained)html+='<hr class="original-divider"><section class="original-body" data-original="true" aria-label="Original page body">'+retained+'</section>'
  if(!x.skipFaq&&(x.faq||x.old.faq))html+='<h2>FAQs</h2>'+rows(x.old.faq).map(([q,a])=>'<h3>'+esc(q)+'</h3><p>'+esc(a)+'</p>').join('')+field(x,'faq')
  const tmp=document.createElement('template')
  tmp.innerHTML=html
  const used=new Set([...tmp.content.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')))
  html+=pageRules.linkTail(x,used)
  html+=editorNotes(x,clashes)
  return html
 }
 function htmlPage(x){
  const faq=x.skipFaq?[]:[...rows(x.old.faq),...rows(x.faq)].filter(([q,a])=>q&&a)
  const schema={'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(x.title)+'</title><meta name="description" content="'+esc(x.meta)+'">'+
   '<style>body{max-width:920px;margin:auto;padding:4%;font:17px/1.7 system-ui;color:#241e20;background:#fffff9;overflow-wrap:anywhere}h1,h2,h3,h4,h5,h6{line-height:1.35;margin:1.5em 0 .6em;font-family:Georgia,serif}h1{margin-top:0}h2{border-top:1px solid #dedbd4;padding-top:1em}h3,h4,h5,h6{font:600 1.08em/1.4 system-ui}h1:before{content:"H1"}h2:before{content:"H2"}h3:before{content:"H3"}h4:before{content:"H4"}h5:before{content:"H5"}h6:before{content:"H6"}h1:before,h2:before,h3:before,h4:before,h5:before,h6:before{display:inline-block;vertical-align:middle;font:600 12px/1.5 system-ui;background:#ffeae3;color:#b42e08;padding:2px 6px;border-radius:5px;margin-right:9px}hr{border:0;border-top:2px dashed #c9c0b5;margin:2em 0 1.5em}[data-clash]{border-left:3px solid #b42e08;padding-left:.6em}.editor-notes{margin-top:2.5em;border-top:2px dashed #c9c0b5;padding-top:1em;font-size:.86em;color:#6b5f47}.editor-notes ul{margin:.4em 0 0;padding-left:1.2em}a{color:#b42e08;text-underline-offset:3px}table{border-collapse:collapse;width:100%;font-size:.9em}th,td{padding:.7em;border:1px solid #ddd5cc}th{background:#f6f5ef}@media(max-width:680px){table{display:block;overflow:auto}}</style></head><body><main>'+body(x)+'</main>'+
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
