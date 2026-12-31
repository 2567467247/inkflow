// 命令分发与全局事件监听（js/app/commands.js，拆分自原 app.js）
async function command(c){
 if(c.startsWith('br:'))return brandReport.run(...c.split(':').slice(1))
 if(page==='brandReport'&&!['close','theme','recognize'].includes(c))await brandReport.flush()
 if(c.startsWith('pub:'))return publication.run(c.split(':')[1])
 if(c.startsWith('storage:'))return localArchive.run(...c.split(':').slice(1))
 if(c.startsWith('x:'))return featureCommand(c)
 const [cmd,id]=c.split(':')
 if(cmd==='theme'){
  theme=!theme;localStorage.theme=theme?'dark':'light';nav()
  $('nav').querySelector('[data-cmd="theme"]').focus({preventScroll:true});return
 }
 if(cmd==='recognize')return recognizeSite()
 if(cmd==='close')return closePanel()
 if(cmd==='menu')return mobileNavigation()
 if(cmd==='settings')return settingsDialog(id)
 if(dirty&&currentSettings()&&['collections','model'].includes(cmd))throw Error('请先保存当前编辑')
 if(cmd==='filePage')return renderLocalFiles(Number(id))
 if(cmd==='fileText')return saveSourceText(id)
 if(cmd==='access')return showAccess()
 if(cmd==='plan')return schedule.run(...c.split(':').slice(1))
 if(cmd==='kw')return planning.run(...c.split(':').slice(1))
 if(cmd==='planning'){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  if(typeof planning==='undefined')throw Error('请重启工作台以加载关键词规划')
  await planning.load()
  return navigate('planning')
 }
 if(cmd==='acceptedDocs'){await refresh();navigate('list');filter=stages.accepted;render();return}
 if(cmd==='schedule'){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  await refresh();await schedule.load()
  return navigate('schedule')
 }
 if(cmd==='collections'){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  await collectionDesk.load()
  return navigate('collections')
 }
 if(['article','list','batch','home','queue','model','back','reload','import'].includes(cmd)){
  if(dirty&&!await askAction('尚未保存，确定放弃修改？','放弃修改','放弃未保存的修改'))return
  await refresh()
  if(cmd==='reload')return openDoc(active.id)
  if(cmd==='back')return trail.back()
  if(cmd==='import')return startImport()
  return navigate(cmd)
 }
 switch(cmd){
 case 'seoNext':case 'seoPrev':
  offset=Math.max(0,offset+(cmd==='seoNext'?12:-12));render();scrollTo(0,0);break
 case 'refresh':await refresh();selected.clear();render();break
 case 'tab':
  tab=+id
  $('view').querySelector('.activity').outerHTML=homeActivity()
  $('view').querySelector('.tabs .current').focus({preventScroll:true})
  break
 case 'create':create();break
 case 'preview':await preview();break
 case 'commit':await commit(false);break
 case 'saveNew':await commit(true);break
 case 'saveAndPlan':
  if(!['每次确认','允许已授权模型'].includes(byId('sources',val('brandChoice'))?.permission)){
   $('brandChoice').focus();throw Error('请先选择允许发送给模型的品牌资料')
  }
  await commit(true)
  if(!$('modal').open)request('plan',[active])
  break
 case 'revise':{
  openDoc(id)
  const revision=document.querySelector('.revision')
  if(revision)revision.open=true
  const field=$('headline')||$('title')||$('outline')||$('keyword')
  field?.focus({preventScroll:true})
  if(field)field.scrollIntoView({block:'center'})
  break}
 case 'bin':recycleBin();break
 case 'trash':{
  const d=byId('articles',id)
  dialog('移至回收站？','<h3>'+esc(d.title||d.keyword)+'</h3><p>保留历史版本，可在文章库恢复。</p>'+
   group(btn('取消','close')+btn('移至回收站','moveTrash:'+id+':'+d.version,'primary','trash')))
  break}
 case 'moveTrash':await moveArticle('trash',id,c.split(':')[2]);break
 case 'untrash':await moveArticle('untrash',id,byId('trash',id).version);break
 case 'open':openDoc(id);break
 case 'manual':if(dirty&&!(await save()))return;dialog('编辑写作方案',briefForm(active)+btn('保存方案','saveManual','primary'));break
 case 'saveManual':if(await save())$('modal').close();break
 
 case 'step':{
  if(!Object.hasOwn(articleSteps,id)||dirty&&!(await save()))return
  if(articleSteps[id].n>articleSteps[active.stage].n)return toast('修改已保存，请从当前步骤继续')
  articleView=id===active.stage?'':id
  render();document.querySelector('.flow').scrollIntoView({block:'start'});break
 }
 case 'retry':request(active.op||byStage[active.stage],[active],false,true);break
 case 'showScore':$('blogScore').focus({preventScroll:true});$('blogScore').scrollIntoView({block:'center'});break
 case 'save':await save();break
 case 'pick':{
  const d=localItems('articles').find(d=>d.id===id),title=$('pick'+id).value
  if(!title)throw Error('请选择一个候选标题')
  await api('edit',{...ref(d),title,brief:d.brief})
  selected.delete(id);await refresh()
  const choices=[...document.querySelectorAll('.choice')].map(el=>[el.id,el.value])
  $('results').innerHTML=results(filtered())
  for(const [key,v] of choices)if($(key))$(key).value=v
  $('num').textContent='已选 '+selected.size+' 篇'
  toast('标题已保存，请重新勾选后确认');break}
 case 'all':{
   const docs=filtered(),all=docs.every(d=>selected.has(d.id))
   selected.clear();if(!all)docs.forEach(d=>selected.set(d.id,d))
   $('results').innerHTML=results(docs);$('num').textContent='已选 '+selected.size+' 篇';break}
 case 'apply':request(Object.keys(ops).find(k=>ops[k]===$('operation').value),[...selected.values()]);break
 case 'advance':if((dirty||!active.title)&&!(await save()))return;request(id,[active],true);break
 case 'run':if(dirty||(id==='approve'&&!active.title)){if(!(await save()))return;if(byStage[active.stage]!==id&&!(id==='review'&&active.stage==='writing')){toast('已保存，请按当前步骤继续');return}}request(id,[active]);break
 case 'execute':await execute();break
 case 'connect':case 'connectEnv':case 'disconnect':await changeConnection(cmd);break
 case 'test':{
   const m=$('models').value
   const output=$('testResult')
   output.innerHTML=spinning('正在验证 '+m)
   $('models').disabled=true
   try{
    const result=await api('test',{project:scope,model:m,epoch:state.epoch,consent:true})
    model=m;await refresh();render()
    const reported=result.diagnostic?.reportedModel
    $('testResult').innerHTML='<strong class="ok">连接测试通过，已选用 '+esc(m)+'</strong>'+
      (reported?'<p>服务返回的模型标识 · '+esc(reported)+'</p>':'')
   }catch(e){
    output.innerHTML=note(esc(m+' · '+e.message))
    output.scrollIntoView({block:'nearest'})
   }finally{if($('models'))$('models').disabled=false}
   break}
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-cmd]')
 if(!b||sending)return
 if($('modal').open&&$('err'))$('err').textContent=''
 sending=true
 try{if(b.dataset.cmd==='x:dropRow'){b.closest('.moduleRow').remove();return}await command(b.dataset.cmd)}catch(e){error(e)}finally{sending=false}
})
document.addEventListener('input',e=>{
 const t=e.target
 if(t.id==='jumpPart')return
 if(t.matches('.blogBox .editable')&&$('written')){
  const fields=[...document.querySelectorAll('.part .blogBox .editable')]
  const done=fields.filter(field=>field.innerText.trim()).length
  $('written').textContent='已写 '+done+' / '+fields.length+' 节'
  $('written').nextElementSibling.value=done
  if(active.stage==='writing'&&!articleView){
   const full=done===fields.length
   document.querySelector('.articleDock [data-cmd="run:review"]').className=full?'primary':'btn'
   const write=document.querySelector('.articleDock [data-cmd="run:write"]')
   write.className=full?'btn':'primary'
   write.textContent=full?'重新统稿':'生成全文并统稿'
  }
 }
 if(t.name==='candidate'){
  $('title').value=active.titles[+t.value]
  $('title').dispatchEvent(new Event('input',{bubbles:true}))
  return
 }

 if(t.id==='prompt')promptValue=t.value
 if(t.id==='keyword'&&$('suggested'))$('suggested').innerHTML=recommend(t.value)
 if(t.id==='keyword'&&$('dupPreview'))$('dupPreview').textContent=duplicates(t.value).join(' / ')
 if(t.id==='kind')kind=t.value
 if(t.id==='query'){offset=0;query=t.value;selected.clear();$('results').innerHTML=results(filtered());if($('num'))$('num').textContent='已选 0 篇'}
 if(t.closest('#modal')&&$('preview')&&!t.hasAttribute('data-line')){
   $('preview').innerHTML=''
   if(t.id==='file')$('paste').value=''
   if(t.id==='paste'){$('file').value='';updateFileName($('file'))}
 }
 if(page==='article'&&!$('modal').open&&t.closest('main')){dirty=true;$('saved').textContent='未保存';$('saved').classList.add('unsaved')}
})
document.addEventListener('change',e=>{
 let t=e.target
 if(t.id==='jumpPart'&&t.value!==''){
   const target=$('part'+t.value)
   target.focus({preventScroll:true});target.scrollIntoView({block:'center'});t.value=''
 }
 if(t.dataset.pick){
   if(t.checked)selected.set(t.dataset.pick,state.articles.find(d=>d.id===t.dataset.pick));else selected.delete(t.dataset.pick)
   $('num').textContent='已选 '+selected.size+' 篇'
 }
 if(['batches','filter'].includes(t.id)){
  offset=0;batch=$('batches').selectedIndex?$('batches').value:''
  filter=$('filter').selectedIndex?$('filter').value:''
  selected.clear();render()
 }
})
$('modal').addEventListener('close',()=>{if(!$('modal').open)$('modal').replaceChildren()})
document.addEventListener('change',e=>{
 if(e.target.id==='provider')updateReceiver()
 if(e.target.id==='homeMode')homeMode=e.target.value
})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.getAttribute('aria-invalid'))clearIssue(el)
 if(el.id==='lookup')$('hits').textContent=''
 if(el.id==='key')$('connectionIssue').textContent=''
 if(el.closest('#modal')&&$('err'))$('err').textContent=''
})
