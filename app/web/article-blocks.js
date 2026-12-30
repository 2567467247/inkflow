function moduleEditor(i,working,focus,phrase){
 const b=working||active.blocks?.[i]||{}
 const fields=(k,labels,rows)=>'<fieldset><legend>'+labels+'</legend><div id="'+k+'Rows">'+rows.map(row=>moduleRow(k,row)).join('')+'</div>'+fbtn('添加一行','addRow:'+k)+'</fieldset>'
 dialog('第 '+(+i+1)+' 节 · 文章模块',fields('table','对比表 · 首行为列名，空行不保存',b.table?.length?b.table:[['',''],['','']])+fbtn('增加一列','addColumn')+
 area('bulletItems','无序列表 · 每行一条',(b.bullets||[]).join('\n'))+fields('faq','常见问题',b.faq?.length?b.faq:[['','']])+fields('links','锚文本与网址 · 自动链接正文首次出现的文字，其余放在节末',b.links?.length?b.links:[['','']])+fbtn('保存模块','saveBlocks:'+i,'primary'))
 if(focus==='links'&&phrase){
  const found=b.links?.findIndex(([v])=>v===phrase)
  if(found>=0)$('linksRows').children[found].querySelectorAll('textarea')[1].focus()
  else{
   if(b.links?.length)$('linksRows').insertAdjacentHTML('beforeend',moduleRow('links',['','']))
   const [label,url]=$('linksRows').lastElementChild.querySelectorAll('textarea')
   label.value=phrase;url.focus()
  }
 }else if(focus)(focus==='bullets'?$('bulletItems'):$(focus+'Rows').querySelector('textarea')).focus()
}
function moduleRow(k,row){
 return '<div class="moduleRow">'+row.map((v,j)=>'<textarea rows="2" aria-label="'+(k==='faq'?['问题','回答'][j]:k==='links'?['链接文字','网址'][j]:'第 '+(j+1)+' 列')+'" placeholder="'+(k==='faq'?['问题','回答'][j]:k==='links'?['链接文字','https://'][j]:'第 '+(j+1)+' 列')+'">'+esc(v)+'</textarea>').join('')+fbtn('移除','dropRow','muted')+'</div>'
}
function readRows(k){
 return [...$(k+'Rows').children].map(r=>[...r.querySelectorAll('textarea')].map(t=>t.value.trim())).filter(row=>row.some(Boolean))
}


function blogHref(href){
 return /^#(?:article-start|part-[1-9]\d?)$/.test(href)||/^https?:\/\//i.test(href)
}
function articleBlocks(b={},locked){
 const edit=locked?'':' contenteditable="plaintext-only"'
 const list=b.bullets?.length?'<ul>'+b.bullets.map(v=>'<li'+edit+'>'+esc(v)+'</li>').join('')+'</ul>':''
 const faq=(b.faq||[]).map(([q,a])=>'<div class="qaPair"><strong'+edit+'>'+esc(q)+'</strong><p'+edit+'>'+esc(a)+'</p></div>').join('')
 const links=(b.links||[]).map(([text,href])=>blogHref(href)?'<a href="'+esc(href)+'">'+esc(text)+'</a>':'').join('')
 const table=b.table?.length?'<div class="blockScroll"><table>'+b.table.map((row,n)=>{
  const tag=n?'td':'th'
  return '<tr>'+row.map(v=>'<'+tag+edit+'>'+esc(v)+'</'+tag+'>').join('')+'</tr>'
 }).join('')+'</table></div>':''
 return list||faq||links||table?'<div class="articleBlocks">'+list+table+faq+links+'</div>':''
}

// Keep the same text and style boundaries as the reader and ZIP renderer.
function blogBody(d,i){
 const text=d.parts[i],locked=d.locks[i],blocks=d.blocks?.[i]||{},runs=d.styles?.[i]||[]
 const anchors=[],links=[]
 for(const pair of [...(blocks.links||[])].sort((a,b)=>b[0].length-a[0].length)){
  const [label,url]=pair,offset=blocks.linkStarts?.[blocks.links.indexOf(pair)]
  const known=offset>=0?Array.from(text).slice(0,offset).join('').length:-1
  const start=known>=0&&text.startsWith(label,known)?known:text.indexOf(label),end=start+label.length
  if(start<0||label.includes('\n')||!blogHref(url)||anchors.some(a=>a.start<end&&a.end>start))links.push(pair)
  else anchors.push({start,end,url})
 }
 let pos=0,html=''
 const breaks=anchors.flatMap(a=>[a.start,a.end])
 for(const [chunk,mask] of runs.length?runs:[[text,0]]){
  const end=pos+chunk.length
  while(pos<end){
   const anchor=anchors.find(a=>a.start===pos)
   if(anchor)html+='<a href="'+esc(anchor.url)+'">'
   const next=Math.min(end,...breaks.filter(v=>v>pos))
   let s=esc(text.slice(pos,next))
   for(const [bit,tag] of [[1,'strong'],[2,'em'],[4,'u']])if(mask&bit)s='<'+tag+'>'+s+'</'+tag+'>'
   html+=s
   pos=next
   if(anchors.some(a=>a.end===pos))html+='</a>'
  }
 }
 const tools=richActions.tools(true,true)+richActions.extras+
  [['table','表格','table'],['faq','FAQ','book'],['bullets','无序列表','list'],['','编辑模块','edit']].map(([k,v,pic])=>fbtn(v,'blocks:'+i+(k?':'+k:''),'muted',pic)).join('')
 return '<div class="richBox blogBox" data-section="'+i+'" data-label="第 '+(i+1)+' 节正文">'+(locked?'':'<div class="writeTools">'+tools+'</div>')+
  '<div class="writeCell editable" id="part'+i+'" role="textbox" aria-label="正文 '+(i+1)+'" aria-multiline="true" contenteditable="'+!locked+'">'+html+'</div>'+
  articleBlocks({...blocks,links},locked)+'</div>'
}
function readBlog(d){
 const parts=[],styles=[],blocks=[]
 d.parts.forEach((text,i)=>{
  const cell=$('part'+i),box=cell.closest('.blogBox'),runs=[],b=d.blocks?.[i]||{}
  if(d.locks[i]){
   parts.push(text);styles.push(d.styles?.[i]||[]);blocks.push(b);return
  }
  const links=[],linkStarts=[]
  let position=0
  function chunk(s,mask){
   if(!s)return
   position+=Array.from(s).length
   if(runs.at(-1)?.[1]===mask)runs.at(-1)[0]+=s
   else runs.push([s,mask])
  }
  function walk(node,mask=0){
   if(node.nodeType===3)return chunk(node.data,mask)
   // Chromium uses an empty div with a placeholder br for a blank line.
   if(node.localName==='br')return node.parentNode.childNodes.length===1?undefined:chunk('\n',mask)
   if(node!==cell&&['div','p'].includes(node.localName)&&node.previousSibling)chunk('\n',0)
   if(node.localName==='a'&&node.textContent.trim()){
    const label=node.textContent.trim()
    links.push([label,node.getAttribute('href')])
    linkStarts.push(position+node.textContent.indexOf(label))
   }
   const bit={b:1,strong:1,i:2,em:2,u:4}[node.localName]||0
   for(const child of node.childNodes)walk(child,mask|bit)
  }
  walk(cell)
  parts.push(runs.map(r=>r[0]).join(''))
  styles.push(runs.some(r=>r[1])?runs:[])
  const rows=(sel,sub)=>Array.from(box.querySelectorAll(sel),r=>Array.from(r.querySelectorAll(sub),c=>c.innerText))
  for(const a of box.querySelectorAll('.articleBlocks a')){
   links.push([a.textContent,a.getAttribute('href')]);linkStarts.push(-1)
  }
  const needsOffsets=linkStarts.some((p,j)=>p>=0&&Array.from(parts[i]).slice(0,p).join('').length!==parts[i].indexOf(links[j][0]))
  blocks.push({links,linkStarts:needsOffsets?linkStarts:[],table:rows('tr','th,td'),faq:rows('.qaPair','strong,p'),bullets:Array.from(box.querySelectorAll('li'),li=>li.innerText)})
 })
 return {parts,styles,blocks}
}
document.addEventListener('mousedown',e=>{if(e.target.closest('.blogBox .writeTools'))e.preventDefault()})
