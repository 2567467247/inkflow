// 关键词标签输入控件（js/features/keyword-tags.js，拆分自原 features.js）
// Keep the authored string in the real control. Tags are a projection, never a second form value.
function keywordPieces(el){
 const raw=el.value
 if(el.id==='paste'){
  const lines=raw.split(/\r?\n/),column=lines[0].split('\t').map(x=>x.trim()).indexOf('主关键词')
  return lines.map((line,index)=>({index,text:line.split('\t')[Math.max(0,column)]?.trim()||'待补关键词'}))
   .filter(({index})=>(index||column<0)&&lines[index].trim())
 }
 if(el.id==='secondary')return Array.from(raw.matchAll(/[^,，、;；\n]+/g),m=>({index:m.index,text:m[0].trim()})).filter(x=>x.text)
 return raw.trim()?[{text:raw.trim(),index:0}]:[]
}
function updateTags(el){
 const host=el.closest('.tagHost')
 if(!host)return
 const strip=host.querySelector('.tagStrip')
 const items=keywordPieces(el)
 strip.replaceChildren()
 host.classList.toggle('tagged',items.length>0)
 if(!items.length)return
 const editAt=item=>{
  el.focus()
  const at=el.id==='paste'?el.value.split('\n').slice(0,item.index).reduce((n,l)=>n+l.length+1,0):item.index
  const pos=el.value.indexOf(item.text,at)
  if(pos>=0)el.setSelectionRange(pos,pos+item.text.length)
 }
 for(const item of items){
  const tag=document.createElement('span')
  tag.className='keywordTag'
  const edit=document.createElement('button'),remove=document.createElement('button')
  edit.type=remove.type='button'
  edit.textContent=item.text
  edit.title='编辑 '+item.text
  edit.onclick=e=>{e.preventDefault();editAt(item)}
  remove.className='removeTag'
  remove.innerHTML=icon('cross')
  remove.setAttribute('aria-label','删除 '+item.text)
  remove.onclick=e=>{
   e.preventDefault()
   if(el.id==='paste')el.value=el.value.split('\n').filter((_,i)=>i!==item.index).join('\n')
   else el.value=items.filter(x=>x!==item).map(x=>x.text).join(', ')
   el.dispatchEvent(new Event('input',{bubbles:true}))
   const remaining=strip.querySelectorAll('.removeTag')
   ;(remaining[Math.min(items.indexOf(item),remaining.length-1)]||el).focus()
  }
  tag.append(edit,remove)
  strip.append(tag)
 }
 if(['secondary','paste'].includes(el.id)){
  const more=document.createElement('button')
  more.type='button'
  more.className='addTag'
  more.innerHTML=icon('plus')+'添加'
  more.onclick=e=>{
   e.preventDefault()
   el.focus()
   const sep=el.id==='paste'?'\n':', '
   if(!el.value.endsWith(sep)){
    el.value+=sep
    el.dispatchEvent(new Event('input',{bubbles:true}))
   }
   el.setSelectionRange(el.value.length,el.value.length)
  }
  strip.append(more)
 }
}
function enableTags(root){
 if(!(root instanceof Element))return
 const selector='#prompt,#keyword,#secondary,#lookup,#term,#paste,#query,#sourceQuery,#projectFilter,#modelQuery,#targetQuery'
 for(const el of root.matches(selector)?[root]:root.querySelectorAll(selector)){
  if(el.closest('.tagHost'))continue
  const host=document.createElement('span'),strip=document.createElement('span')
  host.className='tagHost'
  strip.className='tagStrip'
  el.before(host)
  host.append(el,strip)
  el.addEventListener('blur',()=>updateTags(el))
  if(el.id==='secondary')el.addEventListener('paste',e=>{
   const pasted=e.clipboardData?.getData('text/plain')||''
   if(!/[\r\n]/.test(pasted))return
   e.preventDefault()
   el.setRangeText(pasted.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).join(', '),el.selectionStart,el.selectionEnd,'end')
   el.dispatchEvent(new Event('input',{bubbles:true}))
  })
  el.addEventListener('input',()=>{if(document.activeElement!==el)updateTags(el)})
  el.addEventListener('keydown',e=>{
   if(e.isComposing||e.keyCode===229)return
   if(e.key==='Enter'&&el.id!=='paste'&&!e.shiftKey&&el.value.trim()){
    e.preventDefault()
    el.blur()
    strip.querySelector('button')?.focus()
   }
  })
  updateTags(el)
 }
}
new MutationObserver(changes=>{
 for(const c of changes)for(const node of c.addedNodes)enableTags(node)
}).observe(document.body,{subtree:true,childList:true})
document.addEventListener('change',e=>{
 if(e.target.id==='file'&&$('paste'))updateTags($('paste'))
})

// Weekly site pages. All drafts stay in the project-scoped browser database.
