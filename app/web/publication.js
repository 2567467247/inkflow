const publication=(()=>{
 function promptText(d,scene='封面'){
  if(scene==='封面'&&d.imagePrompt)return d.imagePrompt
  const subject=scene==='封面'?d.title||d.keyword:scene
  const frame=scene==='封面'?'横向 16:9 编辑摄影，主体稍偏右，左侧留出干净背景':'横向 3:2 近景，突出本节需要观察的细节，背景虚化'
  return '为《'+(d.title||d.keyword)+'》创作'+(scene==='封面'?'封面':'正文插图')+'。主题为 '+subject+'。'+
    (d.kind==='对比文章'?'同一机位并排展示两种选择，比例与光线保持一致。':d.kind==='教程'?'展示操作中的关键一步，清楚呈现手与工具的位置。':'把主体放在真实使用环境中，呈现选择时最值得观察的细节。')+
    frame+'。柔和自然侧光，保留真实纹理。不要添加文字、水印、未经确认的商标或参数。'
 }
 function panel(d){
  const picture=d.picture?'<figure class="cover"><img src="/api/picture/'+esc(d.picture.key)+'" alt="'+esc(d.picture.alt)+'"><figcaption>Alt · '+esc(d.picture.alt)+'</figcaption></figure>':''
  return '<div class="publishBox"><span class="cpLocal" id="urlHint">'+esc(d.url||'准备建议网址…')+'</span>'+
   group(btn('文章网址与查重','pub:url','btn','globe')+btn(d.picture?'配图与提示词':'生成配图提示词','pub:image')+btn('结构化数据','pub:schema'))+picture+'</div>'
 }
 async function hint(){
  const box=$('urlHint')
  if(!box||page!=='article')return
  try{
   const t=await api('address',ref(active))
   box.textContent=(t.verified?'原站已查 · ':'建议网址 · ')+t.url
  }catch{box.textContent='暂无法获取建议网址'}
 }
 async function run(action){
  if(action==='prompt'){
   const i=val('imageScene')
   $('imagePrompt').value=promptText(active,i===''?'封面':active.headings?.[i]||active.outline[i])
   return
  }
  if(action==='copyPrompt'){
   await navigator.clipboard.writeText(val('imagePrompt'))
   $('promptCopied').textContent='已复制'
   return
  }
  if(dirty&&!(await save()))return
  if(action==='schema'){
   const result=await api('reader',ref(active))
   const preview=document.createElement('template')
   preview.innerHTML=result.html
   const schema=preview.content.querySelector('script[type="application/ld+json"]')
   dialog('结构化数据 · JSON-LD',area('structuredPreview','根据当前已保存正文自动生成',JSON.stringify(JSON.parse(schema.textContent),null,2),15,'readonly'))
   return
  }
  if(action==='url'){
   const info=await api('address',ref(active))
   dialog('文章网址与查重',input('articleAddress','文章网址 · 可改栏目和路径',info.url)+
    '<p>已避开本地已登记地址。请核对站点和博客栏目。点击检查将访问目标网址，遇到占用或跳转会尝试数字后缀。只有原站返回 404 或 410 才会保存为正式地址。</p>'+
    (active.url?'<p>上次核对 '+esc(active.urlChecked)+' · '+esc(active.url)+'</p>':'')+btn('检查原站并保存','pub:check','primary'))
   return
  }
  if(action==='image'){
   const models=state.imageModels||[]
   const remove=active.picture?input('editAlt','现有封面替代文字',active.picture.alt)+group(btn('保存替代文字','pub:alt')+btn('移除当前配图','pub:remove')):''
   const promptFields=group(selectKey('imageScene',[['','文章封面'],...active.outline.map((v,i)=>[String(i),'第 '+(i+1)+' 节 · '+(active.headings?.[i]||v)])],'','配图位置')+btn('生成提示词','pub:prompt'))+
    area('imagePrompt','配图提示词 · 可编辑',promptText(active),6)+group(btn('复制提示词','pub:copyPrompt','btn','clip')+'<small role="status" id="promptCopied"></small>')
   const fields=models.length?label('图片模型',select('pictureModel',models,models[0]))+
    input('imageAlt','替代文字 alt · 用文章语言描述图片',active.picture?.alt||'')+
    note('仅使用封面描述，不发送正文或品牌资料。')+btn('生成一张封面','pub:create','primary'):
    note('当前连接未发现支持的图片模型。可在模型连接中选用提供 GPT Image 或 DALL·E 图片接口的服务。不会影响文字写作。')
   dialog('文章配图',promptFields+fields+remove)
   return
  }
  if(action==='alt'){
   await api('illustrate',{...ref(active),editAlt:val('editAlt')})
   toast('替代文字已保存')
  }else if(action==='check'){
   const url=val('articleAddress')
   if(!url)throw Error('请输入本站完整网址')
   const res=await api('address',{...ref(active),url,check:true})
   toast((res.conflict?'已避开占用地址 · ':'已核对 · ')+res.url)
  }else if(action==='create'||action==='remove'){
   const remove=action==='remove'
   if(remove&&!await askAction('从当前文章移除图片？历史版本保留。','移除','移除文章图片'))return
   const send=document.querySelector('[data-cmd="pub:create"]')
   if(send){send.disabled=true;send.textContent='正在处理图片…'}
   try{await api('illustrate',{...ref(active),epoch:state.epoch,remove,model:val('pictureModel'),prompt:val('imagePrompt'),alt:val('imageAlt'),consent:true})}
   finally{if(send){send.disabled=false;send.textContent='生成一张封面'}}
   toast('配图已更新，请核对图片与替代文字')
  }
  $('modal').close();await refresh();openDoc(active.id)
 }
 return {panel,hint,run}
})()
