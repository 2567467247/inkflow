// Use a separate top-layer dialog so nested decisions preserve the parent form and its scroll position.
function askAction(message,accept='确认',title='确认操作',initial=null){
 const link=initial!==null
 const box=document.createElement('dialog')
 box.className='decision'
 box.setAttribute('aria-labelledby','decisionTitle')
 box.setAttribute('aria-describedby','decisionBody')
 box.innerHTML='<form method="dialog"><div class="group"><h2 id="decisionTitle">'+esc(title)+'</h2>'+
  '<button type="button" aria-label="关闭" class="icon">'+icon('cross')+'</button></div>'+
  '<p id="decisionBody">'+esc(message)+'</p>'+
  (link?'<input type="url" aria-label="链接地址" autocomplete="off" required autofocus>':'')+
  '<div class="actions"><button type="button" class="btn" data-cancel '+(link?'':'autofocus')+'>取消</button>'+
  '<button type="submit" class="primary" value="ok">'+esc(accept)+'</button></div></form>'
 const input=box.querySelector('input')
 if(input){
  if(initial.startsWith('#'))input.type='text'
  input.value=initial
 }
 document.body.append(box)
 return new Promise(resolve=>{
  box.querySelectorAll('[type=button]').forEach(b=>b.onclick=()=>box.close())
  box.addEventListener('close',()=>{
   const ok=box.returnValue==='ok'
   box.remove()
   resolve(link?(ok?input.value.trim():null):ok)
  },{once:true})
  box.showModal()
  input?.select()
 })
}
async function askLink(editor,message,initial=''){
 const sel=getSelection()
 if(!sel.rangeCount)return
 const range=sel.getRangeAt(0).cloneRange()
 const result=await askAction(message,initial?'保存链接':'插入链接',initial?'编辑链接':'添加链接',initial||'https://')
 if(!editor.isConnected||!editor.contains(range.commonAncestorContainer))return
 editor.focus({preventScroll:true})
 sel.removeAllRanges()
 sel.addRange(range)
 return result
}

// Keep only navigation context. Reload saved documents from their own stores on return.
function currentSettings(){
 const modal=$('modal')
 if(!modal.open)return
 return modal.querySelector('.preferences [aria-pressed=true]')?.dataset.cmd.split(':')[1]||modal.dataset.parentSettings
}
function closePanel(){
 const modal=$('modal'),parent=modal.dataset.parentSettings
 if(parent)return settingsDialog(parent)
 modal.close()
}
document.getElementById('modal').addEventListener('cancel',e=>{
 if($('modal').dataset.parentSettings){
  e.preventDefault()
  closePanel()
 }
})
const trail=(()=>{
 const stack=[]
 function remember(next){
  if(next==='home'){stack.length=0;return}
  if(page==='brandReport'&&next==='brands'&&stack.at(-1)?.page==='brands'){stack.pop();return}
  if(page===next)return
  stack.push({scope,page,scroll:scrollY,settings:currentSettings(),
   batch,filter,query,offset,sourceQuery,sourcePage,chosenSource,
   article:page==='article'?active.id:null,
   planning:page==='planning'?planning.location():null,
   desk:page==='collections'?collectionDesk.location():null})
  if(stack.length>40)stack.shift()
 }
 async function back(){
  const prev=stack.at(-1)
  if(!prev||prev.scope!==scope)return navigate('home')
  const doc=prev.article&&localItems('articles').find(x=>x.id===prev.article)
  if(prev.article&&!doc){stack.pop();return back()}
  if(prev.page==='schedule')await schedule.load(schedule.location())
  if(prev.page==='planning')await planning.load(prev.planning)
  if(prev.desk)await collectionDesk.load(prev.desk)
  stack.pop()
  ;({page,batch,filter,query,offset,sourceQuery,sourcePage,chosenSource}=prev)
  if(doc){active=doc;articleView=''}
  dirty=false
  selected.clear()
  clearTimeout(timer);$('toast').textContent=''
  render()
  scrollTo(0,prev.scroll)
  if(prev.settings)await settingsDialog(prev.settings)
 }
 return {remember,back}
})()
