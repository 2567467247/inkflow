// Brand revisions are shared across projects. Draft reports never displace a published revision.
function brandVersions(){
 return state.sources.filter(s=>s.brandProfile).sort((a,b)=>b.version-a.version)
}
function brandHeads(){
 const seen=new Set()
 return brandVersions().filter(s=>!seen.has(s.name)&&seen.add(s.name))
}
function brandList(){
 const versions=brandVersions()
 return brandHeads().map(head=>versions.find(s=>s.name===head.name&&s.report?.status!=='draft')||head)
}
const brandEdit=id=>state.brandEdits?.find(d=>d.id===id)
const boundBrand=d=>d?.sources?.map(k=>byId('sources',k)).find(s=>s?.brandProfile)
function brandOptions(id=''){
 const items=brandList(),prior=byId('sources',id)
 if(prior&&!items.some(x=>x.id===id))items.push(prior)
 return selectKey('brandChoice',[['','选择品牌'],...items.map(x=>[x.id,x.name+' · '+x.permission+(x===prior&&brandList().every(s=>s.id!==id)?'（旧版）':'')])],id)
}
function brandMark(name,logo){
 return logo?'<img src="'+esc(logo)+'" alt="">':esc([...name||'·'][0].toUpperCase())
}
function brandUpload(id,title){
 return '<label class="cpUpload btn">'+icon('upload')+title+'<input type="file" id="'+id+'" accept=".txt,.md,.docx,.pptx,.pdf,.html"></label>'
}
function brandForm(s,inline=false){
 const full=!inline&&['brands','brandReport'].includes(page),ready=!!s?.website
 const controls=grid(field('brandName','品牌名称','<input id="brandName" placeholder="未识别时使用官网域名" value="'+esc(s?.name)+'" '+(s?'readonly':'')+'>')+
 field('brandPosition','面向市场','<input id="brandPosition" value="'+esc(s?.targetMarket??s?.positioning)+'" placeholder="未识别到，请补充地区或受众">'))+
 area('brandIntro','产品 / 服务介绍',s?.productIntro,2,'maxlength="600" placeholder="未识别到，请补充产品或服务特点"')+
 '<div class="brandNotes"><div class="group"><label for="brandText">补充资料 · 选填</label>'+brandUpload('brandFile','从文件导入')+'</div>'+
 '<textarea id="brandText" rows="2" placeholder="产品、读者、语气与禁用说法">'+esc(s?.notes??s?.text)+'</textarea>'+
 '<small id="fileHint" role="status">TXT、MD、DOCX、PPTX、PDF、HTML · 8 MB 内</small></div>'+
 grid(label('资料使用权限',select('brandPermission',state.permissions,s?.permission||'每次确认'))+
 (full?brandReport.modelPicker(s?.permission):''))+
 (full?expand('生成设置 · 语言与官网页数',grid(label('正文语言',selectKey('brLanguage',[['en','英文'],['zh','中文']],s?.report?.language||'en'))+label('官网读取上限',selectKey('brLimit',[1,2,3,4,5,6].map(i=>[String(i),i+' 页']),String(s?.report?.limit||6))))):'')+
 '<div class="group"><small id="brandSaveHint">'+(full?'生成草稿后可逐章编辑，定稿前不替换旧版。':'保存后可在「品牌信息」生成定位报告。')+'</small>'+fbtn(full?'确认并生成全文':'保存品牌','storeBrand:'+(s?.id||''),'primary',full?'right':'save')+'</div>'
 return '<div class="stack brandForm" data-full="'+full+'" data-ready="'+(ready?'yes':'')+'"><div class="siteInput"><div class="brandMark" id="brandBadge">'+brandMark(s?.name,s?.logo)+'</div>'+
 field('brandWebsite','品牌官网','<input id="brandWebsite" inputmode="url" autocomplete="url" placeholder="example.com" value="'+esc(s?.website)+'">')+
 btn(ready?'重新识别':'识别','recognize','btn','refresh')+'</div><small id="siteNotice" role="status">'+(ready?'请核对品牌信息。':'输入官网域名，自动识别品牌名称、市场和产品。')+'</small>'+
 '<div id="brIdentity" class="stack" '+(full&&!ready?'hidden':'')+'>'+controls+'</div></div>'
}
function clearSuggestions(form){
 clearTimeout(form.timer)
 form.lookup=null
 form.dataset.ready=''
 if(form.dataset.full==='true')$('brIdentity').hidden=true
 for(const el of form.querySelectorAll('[data-suggested]')){
  if(el.value===el.dataset.suggested)el.value=''
  delete el.dataset.suggested
 }
 $('brandBadge').textContent=val('brandName').slice(0,1)||'·'
}
async function recognizeSite(){
 const el=$('brandWebsite'),form=el.closest('.brandForm'),website=el.value.trim()
 if(!website)return issue(el,'请填写品牌官网')
 clearIssue(el)
 if(form.lookup&&!form.dataset.ready)return
 if(form.dataset.ready){
  if($('brandName').readOnly&& !await askAction('将重新识别面向市场和产品介绍，保留已保存的品牌名称与补充资料。继续吗？','重新识别','更新识别信息'))return
  if($('brandName').readOnly)$('brandPosition').value=$('brandIntro').value=''
  clearSuggestions(form)
 }
 clearTimeout(form.timer)
 const request={}
 form.lookup=request
 $('siteNotice').textContent='正在识别官网…'
 try{
  const data=await api('brand-preview',{website,limit:Number(val('brLimit')||3)})
  if(!el.isConnected||form.lookup!==request)return
  el.value=data.website
  form.dataset.ready='yes'
  $('brIdentity').hidden=false
  for(const [key,v] of [['brandName',data.name],['brandPosition',data.targetMarket],['brandIntro',data.productIntro]]){
   const input=$(key)
   if(v&&!input.readOnly&&!input.value.trim())input.dataset.suggested=input.value=v
  }
  $('brandBadge').innerHTML=brandMark(val('brandName'),data.logo)
  const missing=[['brandName','名称'],['brandPosition','市场'],['brandIntro','产品介绍']].filter(([id])=>!val(id)).map(([,label])=>label)
  $('siteNotice').textContent=[data.notice||'已识别官网，请核对资料',missing.length?'未识别到'+missing.join('、')+'，可手动补充。':''].filter(Boolean).join(' ')
 }catch(e){
  if(el.isConnected&&form.lookup===request){form.lookup=null;$('siteNotice').textContent=e.message}
 }
}
document.addEventListener('input',e=>{
 const t=e.target
 if(t.id==='brandPermission'&&$('brModel'))brandReport.toggleModel(t.value)
 if(['brandPermission','brModel'].includes(t.id)&&$('brandSaveHint')&&$('brModel')){
  $('brandSaveHint').textContent=val('brModel')?'确认后发送品牌信息、官网摘录与补充资料。':'生成草稿后可逐章编辑，定稿前不替换旧版。'
 }
 if(t.matches('[data-suggested]'))delete t.dataset.suggested
 if(t.id==='brandWebsite'){
  const form=t.closest('.brandForm')
  if(form.dataset.ready&&$('brandName').readOnly)$('brandPosition').value=$('brandIntro').value=''
  clearSuggestions(form)
  $('siteNotice').textContent='填写后自动读取公开首页与标志'
  if(t.value.includes('.'))form.timer=setTimeout(()=>{
   if(t.isConnected&&$('brandWebsite')===t)recognizeSite()
  },650)
 }
})
document.addEventListener('change',e=>{
 if(e.target.id==='brandWebsite'&&e.target.value.trim()&&!e.target.closest('.brandForm').lookup)recognizeSite()
})
function brandField(d,inline=true){
 const b=boundBrand(d)
 return '<div class="brandPicker">'+label(choiceLabel('brandChoice','品牌资料 · 生成前必选'),brandOptions(b?.id))+
 (inline?'<details id="brandInline"><summary>'+icon('brand')+'新建或上传品牌</summary>'+brandForm(null,true)+'</details>':fbtn('管理品牌','brands','accent'))+'</div>'
}
function brandsView(){
 const heads=brandHeads(),live=brandList()
 const record=s=>{
  const status=brandEdit(s.id)||s.report?.status==='draft'?'草稿':s.report?'已确认':'待生成'
  const published=live.find(v=>v.name===s.name)
  return '<div class="brandRecord"><div class="brName"><div class="brandMark">'+brandMark(s.name,s.logo)+'</div><div><strong>'+esc(s.name)+'</strong><small>'+esc(s.website||'请补充官网')+'</small></div></div>'+
   '<p>'+esc(s.targetMarket||s.positioning||'市场待补充')+'</p><div><span class="brBadge '+(status==='已确认'?'done':'')+'">'+status+' · v'+s.version+'</span><small>'+esc(s.permission)+(published.id!==s.id||status==='草稿'&&published.report?.status==='confirmed'?' · 在用 v'+published.version:'')+'</small></div>'+
   group(s.report?btn('查看 / 编辑报告','br:open:'+s.id,'btn','edit')+iconButton('版本历史','br:history:'+s.id,'clock'):fbtn('生成定位报告','newBrand:'+s.id,'btn','right')+btn('查看资料','br:legacy:'+s.id,'accent'))+'</div>'
 }
 return heading('Brand Library','品牌信息','所有项目共享。文章和页面优先使用最新定稿，已选用的版本保持不变。',fbtn('新建品牌','newBrand','primary','plus'))+
 (heads.length?'<section class="brLibrary"><div class="brColumns"><span>品牌 / 官网</span><span>面向市场</span><span>状态与权限</span><span>操作</span></div>'+heads.map(record).join('')+'</section>':
 '<section class="brEmpty"><div class="brSymbol">'+icon('brand')+'</div><h2>从品牌官网开始</h2><p>输入网址，核对识别结果，再生成可编辑的 12 节品牌定位报告。</p>'+fbtn('添加第一个品牌','newBrand','btn','right')+'</section>')
}
async function storeBrand(id){
 const form=$('brandWebsite').closest('.brandForm')
 if(!validate(['brandWebsite']))return
 if(form.dataset.ready!=='yes'){await recognizeSite();return}
 const name=val('brandName')||new URL(val('brandWebsite')).hostname,text=val('brandText'),permission=val('brandPermission')
 const website=val('brandWebsite'),positioning=val('brandPosition'),logo=$('brandBadge').querySelector('img')?.getAttribute('src')||''
 const productIntro=val('brandIntro')
 const prior=byId('sources',id)
 if(prior&&prior.name!==name)throw Error('改名请另建品牌，以保留旧稿引用')
 if(!prior&&state.sources.some(s=>s.name===name&&(s.brandProfile||s.project===scope)))throw Error('已有同名资料，请编辑原资料或换个名称')
 if(form.dataset.full==='true')return brandReport.generate(prior,{name,notes:text,permission,website,targetMarket:positioning,productIntro,logo})
 if(prior&&prior.productIntro===productIntro&&prior.text===text&&prior.permission===permission&&prior.website===website&&prior.positioning===positioning&&prior.logo===logo)return $('modal').close()
 if(prior&&['仅限本地','已撤销'].includes(permission)&&!await askAction('所有同名旧版也将停止外发，继续吗？','停止外发','更改资料权限'))return
 let saved
 try{
  saved=await manage('source',{name,text,website,positioning,productIntro,logo,permission,use:'手动指定',brandProfile:true,confirm:true,base:id||''},true)
 }catch(err){
  if(/官网|域名|网址/.test(err.message))return issue($('brandWebsite'),err.message)
  throw err
 }
 if(page==='planning'&&$('brandChoice')){
   $('modal').close()
   $('brandChoice').outerHTML=brandOptions(saved.id)
   $('brandChoice').dispatchEvent(new Event('change',{bubbles:true}))
   return
 }
 if(page==='collections'&&$('modal').querySelector('.brandForm')){
   $('modal').close()
   collectionDesk.bindBrand(saved.id)
 }else if($('brandInline')){
   $('brandChoice').outerHTML=brandOptions(saved.id)
   $('brandInline').open=false
   $('brandInline').querySelector('.brandForm').outerHTML=brandForm(null,true)
   if($('preview'))$('preview').innerHTML=''
 }else{$('modal').close();render()}
 toast('品牌资料已保存')
}
document.addEventListener('change',async e=>{
 const supplement=e.target.id==='brFile'
 if(!supplement&&e.target.id!=='brandFile')return
 const file=e.target.files[0],box=$(supplement?'brInput':'brandText'),hint=$(supplement?'brHint':'fileHint'),button=document.querySelector(supplement?'[data-cmd="br:scope"]':'[data-cmd^="x:storeBrand:"]')
 if(!file)return
 e.target.disabled=true
 button.disabled=true;hint.innerHTML=spinning('正在读取资料')
 try{
   if(!file.size||file.size>8000000)throw Error('请选择 8 MB 以内的非空文件')
   const r=await fetch('/api/extract',{method:'POST',headers:{'X-Name':encodeURIComponent(file.name),'X-Inkflow':'local'},body:file})
   const data=await r.json()
   if(!r.ok||!data.text?.trim())throw Error(data.error||'未读到文字，请粘贴资料')
   if(e.target.files[0]!==file||!box.isConnected)return
   box.value=[box.value.trim(),data.text].filter(Boolean).join('\n\n')
   box.dispatchEvent(new Event('input',{bubbles:true}))
   delete box.dataset.suggested
   hint.textContent=file.name+' · 已追加 '+data.text.length+' 个字符'
 }catch(err){hint.textContent=err.message}finally{button.disabled=false;e.target.disabled=false}
})

// A page points to one brand revision. Never copy private notes into the page body.
function pageProfile(d){
 return state.sources.find(b=>b.id===d.brandId&&b.brandProfile&&b.website&&b.permission!=='已撤销')
}
function pageBrandPanel(d,compact=false){
 const selected=pageProfile(d)
 const items=brandList().filter(b=>b.website&&b.permission!=='已撤销')
 if(selected&&!items.some(b=>b.id===selected.id))items.push(selected)
 const choices=items.map(b=>[b.id,b.name+' · v'+b.version])
 const head=selected&&brandHeads().find(b=>b.name===selected.name)
 const edit=head?.report?'<a class="accent" target="_blank" rel="noopener" href="/#brand-report/'+head.id+'">另页编辑报告 '+icon('arrow')+'</a>':selected?iconButton('编辑品牌资料','x:newBrand:'+selected.id,'edit'):''
 const details=selected?'<div class="pageIdentity"><div class="brandMark">'+brandMark(selected.name,selected.logo)+'</div><div><b>'+esc(selected.name)+'</b> '+edit+'<small>'+esc(selected.website)+'</small><p>'+esc(selected.positioning||selected.text.slice(0,110))+'</p></div></div>'+
  expand('查看品牌资料',display(selected.text)):(d.daily?'<p>日常稿可在本地起稿并自行确认。使用模型需绑定授权品牌。</p>':'<p>可先本地起稿，使用模型或放行前需绑定有官网的品牌。</p>')
 const legacy=brandList().filter(b=>!b.website)
 return '<section class="cpBlock">'+(compact?'':'<h3>品牌资料</h3>')+'<div class="brandRow">'+selectKey('pageBrand',[['','选择品牌'],...choices],selected?.id||'','选择品牌')+
  fbtn('新建品牌','newBrand','btn','plus')+'</div>'+details+
  (legacy.length?group(legacy.map(b=>fbtn('补充官网 · '+esc(b.name),'newBrand:'+b.id,'btn','globe')).join('')):'')+'</section>'
}
