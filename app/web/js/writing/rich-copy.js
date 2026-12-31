// Plain text stays canonical for checks, the model and JSON-LD. Store only inline formatting by cell.
const richCopy=(()=>{
 const {rows,lines,url}=pageRules
 const schemas={comparison:[],faq:['H3 · 问题','直接回答'],sections:['H2 · 小标题','正文'],links:['锚点关键词','目标网址'],inbound:['源页面','插入位置','锚点关键词','目标页面']}
 const multi=['points','picks','descriptionCopy']
 function cells(k,value){
  if(schemas[k]){
   const width=schemas[k].length||rows(value)[0]?.length||4
   const data=rows(value)
   if(!data.length)data.push([])
   return data.map(r=>Array.from({length:width},(_,i)=>i===width-1?r.slice(i).join(' | '):r[i]||''))
  }
  return multi.includes(k)?(lines(value).length?lines(value):['']).map(v=>[v]):[[value||'']]
 }
 function clean(node,x,allowLinks=true){
  if(node.nodeType===3)return esc(node.data)
  const tag=node.localName
  if(['style','script','svg','math','template'].includes(tag))return ''
  if(tag==='br')return '<br>'
  if(['div','p'].includes(tag)&&!node.classList.contains('writeCell')){
   return (node.previousSibling?'<br>':'')+Array.from(node.childNodes,n=>clean(n,x,allowLinks)).join('')
  }
  const inside=Array.from(node.childNodes,n=>clean(n,x,allowLinks)).join('')
  if(['b','i','strong','em','u','s'].includes(tag))return '<'+tag+'>'+inside+'</'+tag+'>'
  if(tag==='a'&&allowLinks&&!x.skipLinks&&url(node.getAttribute('href'),x.url))return '<a href="'+esc(node.getAttribute('href'))+'">'+inside+'</a>'
  return inside
 }
 function inline(x,k,value,i=0,j=0){
  const v=String(value||''),saved=x.markup?.[k]?.[i]?.[j]
  const text=document.createElement('template')
  const linkable=['intro','quick','reason','guideBody','points','conclusion','descriptionCopy','sections','faq','comparison'].includes(k)
  const model=k==='comparison'&&i>0&&j===1
  if(typeof saved==='string'){
   text.innerHTML=saved
   for(const br of text.content.querySelectorAll('br'))br.replaceWith('\n')
   if(text.content.textContent.trim()===v.trim())return clean(text.content,x,linkable).replaceAll('\n','<br>')
  }
  if(!saved||text.content.textContent.trim()!==v.trim())text.content.textContent=v
  const plain=clean(text.content,x,linkable&&!model)
  if(model){
   const r=pageRules.products(x.historySample&&weeklyGuide.is118(x)?{...x,skus:weeklyGuide.sampleSkus(x)}:x).find(r=>r[1]===v)
   if(!x.skipLinks&&r&&url(r[3],x.url))return '<a href="'+esc(r[3])+'">'+plain+'</a>'
  }
  if(!linkable||x.skipLinks||plain.includes('<a '))return plain.replaceAll('\n','<br>')
  if(!plain.includes('<'))return pageRules.linked(x,v).replaceAll('\n','<br>')
  // Formatting a phrase must not break an anchor on the remaining text.
  const used=new Set()
  return plain.split(/(<[^>]+>)/).map(s=>{
   if(s.startsWith('<'))return s
   const t=document.createElement('template');t.innerHTML=s
   return pageRules.linked(x,t.content.textContent,used).replaceAll('\n','<br>')
  }).join('')
 }
 function table(x,editing=false){
  const render=(r,i)=>'<tr>'+r.map((v,j)=>{
   const tag=i&&j?'td':'th',attrs=i?' data-heading="'+esc(data[0][j])+'"'+(j?'':' scope="row"'):' scope="col"'
   return '<'+tag+attrs+'>'+(editing?slot(x,'comparison',v,i,j):inline(x,'comparison',v,i,j))+'</'+tag+'>'
  }).join('')+'</tr>'
  const data=cells('comparison',x.comparison)
  return '<table class="pickTable"><thead>'+render(data[0],0)+'</thead><tbody>'+data.slice(1).map((r,i)=>render(r,i+1)).join('')+'</tbody></table>'
 }
 function slot(x,k,v,i,j){
  const name=schemas[k]?.[j]||k
  return '<div class="writeCell" data-row="'+i+'" data-col="'+j+'" role="textbox" aria-label="'+esc(name+' '+(i+1))+'" contenteditable="'+!x.approved+'">'+inline(x,k,v,i,j)+'</div>'
 }
 function editor(x,k,label){
  const data=cells(k,x[k]),structured=schemas[k]||multi.includes(k)
  const cmd=(op,text,title=text)=>'<button type="button" data-format="'+op+'" title="'+title+'" aria-label="'+title+'">'+text+'</button>'
  const toolbar=richActions.tools(false,['intro','quick','reason','guideBody','points','conclusion','descriptionCopy','sections','faq','comparison'].includes(k)&&!x.skipLinks)+
   (structured?cmd('add','＋ 行','添加行')+cmd('remove','－ 行','删除当前行'):'')+(k==='comparison'?cmd('column','＋ 列','添加列')+cmd('drop','－ 列','删除当前列')+cmd('rebuild','按资料重建','仅按本机资料重建对比表'):'')+richActions.extras
  const body=k==='comparison'?'<div class="tableScroll">'+table(x,true)+'</div>':data.map((r,i)=>'<div class="editRow">'+r.map((v,j)=>'<div>'+(schemas[k]?'<small>'+schemas[k][j]+'</small>':'')+slot(x,k,v,i,j)+'</div>').join('')+'</div>').join('')
  const depth=({suggestedH1:1,h1:1,catalogHeading:2,guide:2,faq:2})[k]
  return '<div class="field richField"><span>'+(depth?'<b class="headingLevel">H'+depth+'</b>':'')+esc(label)+'</span><div class="richBox" tabindex="-1" data-key="'+k+'" data-label="'+esc(label)+'">'+(x.approved?'':'<div class="writeTools">'+toolbar+'</div>')+body+'</div></div>'
 }
 function read(x,box){
  const k=box.dataset.key,data=[],markup=[]
  for(const cell of box.querySelectorAll('.writeCell')){
   const i=+cell.dataset.row,j=+cell.dataset.col
   const v=cell.innerText.replace(/\r?\n/g,schemas[k]||multi.includes(k)?' ':'\n').trim()
   ;(data[i]??=[])[j]=schemas[k]?v.replace(/[|\t]/g,'｜'):v
   ;(markup[i]??=[])[j]=clean(cell,x)
  }
  const keep=data.map((r,i)=>i).filter(i=>k==='comparison'||data[i].some(Boolean))
  ;(x.markup??={})[k]=keep.map(i=>markup[i])
  x[k]=keep.map(i=>data[i].join(' | ')).join('\n')
  if(k==='comparison'){
   x.picks=data.slice(1).map(r=>r[1]).join('\n')
   for(const cell of box.querySelectorAll('tbody [data-heading]'))cell.dataset.heading=data[0][cell.cellIndex]
  }
 }
 async function action(x,button){
  const box=button.closest('.richBox'),k=box.dataset.key,op=button.dataset.format
  const cell=document.activeElement.closest('.writeCell')
  const active=cell&&box.contains(cell)
  if(op==='rebuild'){
   if(!await askAction('仅替换当前表格的内容和格式，保留其他板块。不会调用模型。','重建表格','按资料重建对比表'))return
   const next=weeklyGuide.finish({...x,guideProfile:x.guideProfile||weeklyGuide.profile(x)})
   x.comparison=next.comparison;x.historySample=next.historySample
   if(x.markup)delete x.markup.comparison
   box.parentElement.outerHTML=editor(x,k,next.historySample?'W4 历史样表 · 仅供参考':'商品对比表 · 点击单元格编辑')
   const replacement=document.querySelector('#cpTable .richBox')
   replacement.dispatchEvent(new Event('input',{bubbles:true}))
   toast('已按本机资料重建表格，请核对后保存')
   return
  }
  const data=[],marks=[]
  for(const c of box.querySelectorAll('.writeCell')){
   const i=+c.dataset.row
   ;(data[i]??=[]).push(c.innerText.trim().replace(/\n/g,' '))
   ;(marks[i]??=[]).push(clean(c,x))
  }
  const i=active?+cell.dataset.row:data.length-1,j=active?+cell.dataset.col:data[0].length-1
  if(op==='add'){data.push(data[0].map(()=>''));marks.push([])}
  if(op==='remove'){
   if(k==='comparison'&&!i)return toast('请在数据行内选择')
   if(data[i].some(Boolean)&&!await askAction('删除选中行？','删除行','删除表格行'))return
   data.splice(i,1);marks.splice(i,1)
  }
  if(op==='column')data.forEach(r=>r.push(''))
  if(op==='drop'){
   if(j<2)return toast('请保留场景与型号列')
   if(!await askAction('删除选中列？','删除列','删除表格列'))return
   for(const r of [...data,...marks])r.splice(j,1)
  }
  const temp={...x,[k]:data.map(r=>r.join(' | ')||' ').join('\n'),markup:{...x.markup,[k]:marks}}
  const parent=box.parentElement
  // Add empty list entries in the DOM, since canonical lists omit blank lines.
  if(op==='add'&&multi.includes(k))box.insertAdjacentHTML('beforeend','<div class="editRow"><div>'+slot(x,k,'',data.length-1,0)+'</div></div>')
  else parent.outerHTML=editor(temp,k,box.dataset.label)
  const next=document.querySelector('.richBox[data-key="'+k+'"]')
  const target=next.querySelector('[data-row="'+(op==='add'?data.length-1:i)+'"][data-col="'+(op==='column'?data[0].length-1:0)+'"]')||next.querySelector('.writeCell')
  target.focus();target.dispatchEvent(new Event('input',{bubbles:true}))
 }
 document.addEventListener('mousedown',e=>{if(e.target.closest('.writeTools button'))e.preventDefault()})
 document.addEventListener('paste',e=>{
  if(!e.target.closest('.writeCell'))return
  e.preventDefault()
  const text=e.clipboardData.getData('text/plain')
  document.execCommand('insertText',false,text)
 })
 document.addEventListener('drop',e=>{if(e.target.closest('.writeCell'))e.preventDefault()})
 document.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing||!e.target.closest('.writeCell'))return
  e.preventDefault()
  const box=e.target.closest('.richBox'),add=box.querySelector('[data-format=add]')
  if(add){
   const next=Array.from(box.querySelectorAll('.writeCell'))
   const target=next[next.indexOf(e.target)+1]
   if(target)target.focus()
   else add.click()
  }else document.execCommand('insertText',false,'\n')
 })
 return {editor,read,action,inline,table,clean,cells}
})()

// Native controls expose offsets, while rich fields expose a DOM Range.
;(()=>{
 const bar=document.createElement('span'),mirror=document.createElement('div'),probe=document.createElement('canvas').getContext('2d')
 bar.className='inkCaret';mirror.className='inkMirror'
 for(const node of [bar,mirror])node.setAttribute('aria-hidden','true')
 let owner,frame,composing=false
 const cache=new Map()
 function fontKey(style){return (style.fontStyle||'normal')+' '+(style.fontWeight||'400')+' '+(style.fontSize||'14px')+' '+(style.fontFamily||'sans-serif')}
 function metricsFor(style){
  const key=fontKey(style)
  let m=cache.get(key)
  if(m)return m
  const fs=parseFloat(style.fontSize)||14
  probe.font=key
  const sample=probe.measureText('Hg'),xHeight=probe.measureText('x').actualBoundingBoxAscent
  const asc=sample.fontBoundingBoxAscent||sample.actualBoundingBoxAscent||fs*0.88
  const desc=sample.fontBoundingBoxDescent||sample.actualBoundingBoxDescent||fs*0.2
  const xh=xHeight||fs*0.52
  const lh=parseFloat(style.lineHeight)||asc+desc
  // Caret height follows the font's x-height so it matches the visible text instead of a fixed font-size multiple.
  const height=Math.min(Math.max(xh*1.9,fs*0.9),fs*1.1)
  m={asc,desc,xh,lh,height}
  cache.set(key,m)
  return m
 }
 function hide(){
  bar.hidden=true
  owner?.classList.remove('inkTyping')
  owner=null
 }
 function position(){
  frame=0
  const el=document.activeElement
  if(composing||!document.hasFocus()||el.readOnly||!el.matches('.writeCell[contenteditable=true],textarea,input:not([type]),input:is([type=text],[type=search],[type=url],[type=tel])'))return hide()
  const area=el.getBoundingClientRect()
  const style=getComputedStyle(el),m=metricsFor(style)
  let left,lineTop,lineH
  if(el.isContentEditable){
   const selection=getSelection()
   if(!selection.isCollapsed||!selection.rangeCount||!el.contains(selection.anchorNode))return hide()
   const r=selection.getRangeAt(0).getBoundingClientRect()
   if(!r.height)return hide()
   left=r.left;lineTop=r.top;lineH=r.height
  }else{
   if(el.selectionStart!==el.selectionEnd||el.selectionStart==null)return hide()
   const multiline=el.tagName==='TEXTAREA'
   if(!mirror.isConnected)document.body.append(mirror)
   for(const prop of ['font','letterSpacing','lineHeight','padding','wordSpacing','tabSize','textAlign','textIndent','direction','wordBreak','textTransform','fontKerning','fontFeatureSettings','fontVariant','textRendering'])mirror.style[prop]=style[prop]||''
   mirror.style.width=el.clientWidth+'px'
   mirror.style.whiteSpace=multiline?'pre-wrap':'pre'
   mirror.style.overflowWrap=multiline?'break-word':'normal'
   const marker=document.createElement('span')
   marker.textContent=el.value.slice(el.selectionStart)||'\u200b'
   mirror.replaceChildren(el.value.slice(0,el.selectionStart),marker)
   const rect=marker.getClientRects()[0]
   if(!rect){mirror.replaceChildren();return hide()}
   // Use border widths instead of clientLeft/clientTop: newer Chrome includes padding in form-control clientLeft.
   const bw=parseFloat(style.borderLeftWidth)||0,bt=parseFloat(style.borderTopWidth)||0
   left=area.left+bw+rect.left-el.scrollLeft
   lineTop=area.top+bt+rect.top-el.scrollTop
   lineH=rect.height||m.lh
   mirror.replaceChildren()
  }
  const height=m.height
  const baseline=lineTop+(lineH-(m.asc+m.desc))/2+m.asc
  const top=baseline-m.xh/2-height/2
  if(left<area.left||left>area.right||top<area.top||top+height>area.bottom||!el.contains(document.elementFromPoint(Math.min(left+0.5,area.right-1),top+height/2)))return hide()
  const root=el.closest('dialog')||document.body
  if(bar.parentElement!==root)root.append(bar)
  if(owner!==el){hide();owner=el;el.classList.add('inkTyping')}
  bar.style.left=left+'px';bar.style.top=top+'px';bar.style.height=height+'px';bar.hidden=false
 }
 function sync(){if(!frame)frame=requestAnimationFrame(position)}
 for(const event of ['focusin','focusout','selectionchange','input','keyup','scroll','resize','pointerup'])window.addEventListener(event,sync,true)
 window.addEventListener('blur',hide)
 document.addEventListener('compositionstart',()=>{composing=true;hide()})
 document.addEventListener('compositionend',()=>{composing=false;sync()})
})()
