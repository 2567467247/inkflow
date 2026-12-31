// Shared toolbar. Keep the DOM selection alive while the modal owns focus.
const richActions=(()=>{
 const extras='<button type="button" data-rewrite title="选中文字只改选区，未选择时重写本框">局部重新生成</button><button type="button" data-copy>复制</button>'
 function tools(blog,links){
  const cmd=(op,text,label=text)=>'<button type="button" data-prose="'+op+'" '+(blog?'':'data-format="'+op+'" ')+'title="'+label+'" aria-label="'+label+'">'+text+'</button>'
  return cmd('bold','<b>B</b>','加粗')+cmd('italic','<i>I</i>','斜体')+cmd('underline','<u>U</u>','下划线')+
   (links?cmd('link','链接')+cmd('unlink','取消链接'):'')+cmd('removeFormat','清除格式')
 }
 function valid(href,blog){
  if(!blog)return pageRules.url(href,collectionDesk.current().url)
  if(href==='#article-start'||/^#part-[1-9]\d?$/.test(href)&&Number(href.slice(6))<=active.parts.length)return true
  try{
   const u=new URL(href)
   return /^https?:\/\//i.test(href)&&!u.username&&!u.password&&!/[\s\\<>"]/.test(href)
  }catch{return false}
 }
 function changed(node){node.dispatchEvent(new Event('input',{bubbles:true}))}
 async function format(box,op,a){
  const blog=box.classList.contains('blogBox')
  const cell=a?.closest('.writeCell')||a?.closest('.articleBlocks')||document.activeElement.closest('.writeCell')
  if(!cell||!box.contains(cell))return toast('请先选中需要编辑的文字')
  if(op!=='link'){
   document.execCommand(op)
   return
  }
  const selection=getSelection()
  if(a)selection.selectAllChildren(a)
  if(!selection.toString().trim()||!cell.contains(selection.getRangeAt(0).commonAncestorContainer))return toast('请先选中锚文本')
  if(blog&&selection.toString().includes('\n'))return toast('请在同一段内选择锚文本')
  const hint=blog?'请输入完整的 HTTP 或 HTTPS 网址。':'请输入同站 HTTPS 网址。'
  const href=await askLink(cell,hint,a?.getAttribute('href'))
  if(!href)return
  if(!valid(href,blog))return toast(hint)
  if(a){
   a.setAttribute('href',href);a.title=href
   changed(cell)
  }else document.execCommand('createLink',false,href)
 }
 async function rewrite(box){
  const blog=box.classList.contains('blogBox'),x=blog?active:collectionDesk.current(),key=box.dataset.key
  if(!model)throw Error('请先在模型连接中验证文字模型')
  const brand=blog?boundBrand(x):pageProfile(x)
  if(!brand||!['每次确认','允许已授权模型'].includes(brand.permission))throw Error('请选择允许模型使用的品牌资料')
  const sel=getSelection(),range=sel.rangeCount&&!sel.isCollapsed?sel.getRangeAt(0).cloneRange():null
  const cells=[...box.querySelectorAll('.writeCell,[contenteditable="plaintext-only"]')]
  const cell=range&&cells.find(c=>c.contains(range.commonAncestorContainer))
  if(range&&box.contains(range.startContainer)&&!cell)throw Error('请在同一个文本框或单元格内拖选')
  const selected=cell&&sel.toString().trim()
  const targets=selected?[cell]:cells.filter(c=>!(key==='comparison'&&(c.dataset.row==='0'||c.dataset.col==='1'&&pageRules.selling(x)))&&!/^https?:\/\//i.test(c.innerText))
  if(cell&&!selected)throw Error('请选择要改写的文字')
  const items=selected?[range.toString()]:targets.map(c=>c.innerText)
  if(!items.length)throw Error('没有可改写的文字')
  const refs=blog?x.sources.map(k=>byId('sources',k)).filter(s=>s&&!['仅供核验','排除使用'].includes(s.use)&&['每次确认','允许已授权模型'].includes(s.permission)).map(s=>s.id):[...new Set([brand.id,...(x.brandReferences||[])])]
  if(blog&&x.skill)refs.push(x.skill)
  if(blog&&byId('reports',x.report)?.external)refs.push(x.report)
  const context=blog?{}:Object.fromEntries(['term','url','pageType','skus','facts','old','banned','material','related'].map(k=>[k,x[k]]))
  const body={kind:blog?'blog':'page',...ref(x),section:+box.dataset.section,brandId:brand.id,brandReferences:x.brandReferences,
   materials:refs,context,field:box.dataset.label,items,anchors:targets.map(c=>[...c.querySelectorAll('a')].map(a=>a.textContent)),cells:targets.map(c=>[c.dataset.row,c.dataset.col]),surroundings:blog?cells.map(c=>c.innerText):x[key],project:scope,model,revision:config().revision||0,epoch:state.epoch,consent:true}
  // The blinking caret changes CSS classes on focus. Only compare editable content.
  const before=cells.map(c=>c.innerHTML)
  const dlg=document.createElement('dialog')
  dlg.className='decision rewriteDialog'
  dlg.setAttribute('aria-labelledby','rewriteTitle')
  dlg.innerHTML='<form method="dialog" class="stack"><div class="group"><h2 id="rewriteTitle">局部重新生成</h2><button class="icon" type="button" aria-label="关闭">'+icon('cross')+'</button></div>'+
   '<label class="field">改写要求（可选）<textarea autofocus rows="2" placeholder="例如，精简表述并保留专业术语"></textarea></label><div role="alert"></div>'+
   '<div class="actions"><button type="button" class="btn">取消</button><button class="primary">确认生成</button></div></form>'
  document.body.append(dlg)
  const form=dlg.querySelector('form'),status=dlg.querySelector('[role=alert]'),submit=dlg.querySelector('.primary')
  let output,fragments
  dlg.querySelector('.icon').onclick=dlg.querySelector('.btn').onclick=()=>dlg.close()
  dlg.onclose=()=>dlg.remove()
  form.onsubmit=async e=>{
   e.preventDefault()
   if(output){
    if(!box.isConnected||cells.some((c,i)=>!box.contains(c)||c.innerHTML!==before[i]))return dlg.close(),toast('原稿已变化，未替换内容')
    dlg.close()
    if(selected){
     cell.focus({preventScroll:true});sel.removeAllRanges();sel.addRange(range)
     document.execCommand('insertText',false,output[0])
    }else{
     targets.forEach((c,i)=>c.replaceChildren(fragments[i]))
    }
    changed(targets[0]);toast('已替换，请核对后保存');return
   }
   if(submit.disabled)return
   submit.disabled=true
   submit.textContent='生成中…'
   form.querySelector('textarea').readOnly=true
   const meter=generationMeter(status)
   meter.update(30,'正在改写',true)
   try{
    const result=await api('rewrite',{...body,instruction:form.querySelector('textarea').value.trim()})
    if(!dlg.open)return
    if(!selected){
    // Replace only the targeted cells. Preserve existing inline links by matching their labels.
     fragments=targets.map((c,i)=>{
      const part=document.createDocumentFragment()
      let rest=result.items[i]
      for(const a of c.querySelectorAll('a')){
       const idx=rest.indexOf(a.textContent)
       if(idx<0)throw Error('改写缺少原锚文本，请缩小选区重试')
       part.append(rest.slice(0,idx),a.cloneNode(true))
       rest=rest.slice(idx+a.textContent.length)
      }
      part.append(rest)
      return part
     })
    }
    output=result.items
    status.innerHTML='<strong>建议稿</strong><div class="prose">'+esc(output.join('\n'))+'</div>'
    submit.textContent='替换原文'
    form.querySelector('textarea').readOnly=true
   }catch(err){status.textContent=err.message;submit.textContent='重新生成';form.querySelector('textarea').readOnly=false}
   finally{meter.stop();submit.disabled=false}
  }
  dlg.showModal()
 }
 document.addEventListener('click',async e=>{
  const box=e.target.closest('.richBox')
  if(!box)return
  if(e.target.closest('a'))e.preventDefault()
  if(sending||box.closest('[inert]'))return
  try{
   const tool=e.target.closest('[data-prose]')
   if(tool)await format(box,tool.dataset.prose)
   if(e.target.closest('[data-rewrite]'))await rewrite(box)
   if(e.target.closest('[data-copy]'))await pageExport.copy(box)
  }catch(err){toast(err.message)}
 })
 document.addEventListener('dblclick',e=>{
  const a=e.target.closest('.richBox a'),box=a?.closest('.richBox')
  if(!box?.querySelector('.writeTools')||sending)return
  e.preventDefault();format(box,'link',a).catch(error)
 })
 return {tools,extras}
})()
