// 生成请求：外发确认与批量执行（js/app/request.js，拆分自原 app.js）
function request(op,docs,confirmStage=false,retryUnknown=false){
 if(dirty)throw Error('请先保存当前编辑')
 if(!docs.length)throw Error('请先选择文章')
 const eligible=docs.filter(d=>{
  if(['pause','cancel'].includes(op))return busy(d)
  if(op==='checked')return d.job==='unknown'
  if(retryUnknown)return d.job==='unknown'&&op===d.op&&op===byStage[d.stage]
  if(busy(d)||d.job==='unknown')return false
  if(confirmStage)return op==='outline'?d.stage==='brief'&&d.title&&!d.parts.length:op==='write'&&d.stage==='outline'
  if(op==='bypass')return d.stage==='brief'&&d.title
  if(op==='review')return d.stage==='writing'
  return byStage[d.stage]===op&&(op!=='approve'||d.title)
 })
 if(!eligible.length)throw Error('没有符合此操作的稿件，请检查阶段、标题和受理状态')
 const remote=['plan','outline','write'].includes(op)
 if(remote&&eligible.some(d=>!boundBrand(d)))throw Error('请先为每篇文章选择品牌资料')
 if(remote&&eligible.some(d=>!['每次确认','允许已授权模型'].includes(boundBrand(d).permission)))throw Error('品牌未授权，请在品牌信息中修改权限')
 if(remote&&eligible.length>1&&eligible.some(d=>d.sources.some(k=>byId('sources',k)?.permission==='每次确认')))throw Error('资料需逐篇授权，请一次选择一篇')
 if(remote&&!state.providers)throw Error('请保存稿件并重新启动本机服务，以核对模型接收方')
 if(remote&&!model)throw Error('请先前往模型连接，测试并选用模型')
 pending={items:eligible.map(ref),op,confirmStage,retryUnknown,epoch:state.epoch,model,consent:remote}
 let msg=eligible.length===docs.length?'':'<p>可处理 '+eligible.length+' 篇，已跳过 '+(docs.length-eligible.length)+' 篇。</p>'
 if(retryUnknown)msg+=note('上次请求可能已受理并计费。请先核对用量，确认后将重新发送本步骤。')
 if(remote)msg+=remoteInfo(eligible)
 if(op==='write'&&eligible.some(d=>confirmStage||d.parts.some(p=>!p.trim())))msg+='<p>一次写完全部空节并统稿，保留已有正文。请确认单次输出上限足够。</p>'
 if(op==='bypass')msg+=note('仅跳过本次方案确认，仍需核对事实和终稿。') 
 if(op==='checked')msg+=note('请先核对上一次请求的受理状态，避免重复提交。')
 if(op==='accept')msg+=note('请确认正文、事实和链接均已核对。')
 msg+='<div class="lines">'+eligible.map(d=>{
   let view={keyword:d.keyword,secondary:d.secondary,questions:d.questions,kind:d.kind,length:d.length,language:d.language,notes:d.notes}
   if(op!=='plan')Object.assign(view,{title:d.title,brief:d.brief})
   if(['write','accept','confirm','export'].includes(op))Object.assign(view,{outline:d.outline,headings:d.headings,parts:d.parts,blocks:d.blocks})
   return expand((d.title||d.keyword)+' · 查看内容',contentView(view))
 }).join('')+'</div>'+group(btn(remote?'授权发送并执行':ops[op].startsWith('确认')?ops[op]:'确认'+ops[op],'execute','primary')+btn('返回','close'))
 dialog(confirmStage?'确认并'+ops[op]:ops[op],msg)
}
async function execute(){
 const x=pending
 x.bypass=x.op==='bypass';x.override=val('onceModel')
 if(x.op==='export'){
  const blob=await api('export',x),link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download='Inkflow-读者稿.zip';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  $('modal').close();return
 }
 const go=document.querySelector('[data-cmd="execute"]')
 const original=go.innerHTML
 go.innerHTML=spinning('正在提交');go.disabled=true
 let res
 try{res=await api('action',x)}finally{go.innerHTML=original;go.disabled=false}
 $('modal').close()
 await refresh();selected.clear()
 if(page==='article')openDoc(active.id);else render()
 const bad=res.results.filter(r=>!r.ok)
 if(bad.length)dialog('处理结果','<p>成功 '+(res.results.length-bad.length)+' 篇</p>'+bad.map(r=>note(esc(state.articles.find(d=>d.id===r.id)?.keyword+' · '+userMessage(r.error)))).join(''))
 else if(!['plan','outline','write'].includes(x.op))toast('已完成 · '+res.results.length+' 篇')
}
