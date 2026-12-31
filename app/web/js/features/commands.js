// 扩展工作区：命令分发与列表监听（js/features/commands.js，拆分自原 features.js）
async function featureCommand(command){
 const [,what,id,loc]=command.split(':')
 const phrase=what==='blocks'&&loc==='links'&&$('part'+id)?.contains(getSelection().anchorNode)?getSelection().toString().trim():''
 if(page==='collections'&&['newBrand','storeBrand'].includes(what)){
  if(what==='newBrand')return dialog(id?'补充品牌资料':'新建品牌',brandForm(byId('sources',id)))
  return storeBrand(id)
 }
 if(page==='collections'&&dirty)throw Error('请先保存页面，或撤销当前编辑')
 if(page==='planning'&&dirty)throw Error('请先保存或撤销当前规划修改')
 if(dirty&&currentSettings())throw Error('请先保存当前编辑')
 if(dirty&&['reader','blocks','quality','bind','brands','claim'].includes(what)&&!(await save()))return
 if(dirty&&!['focus'].includes(what))throw Error('请先保存当前编辑')
 if(pages[what]){
   await refresh();navigate(what);return
 }
 const fields={saveSource:['sourceName','sourceText'],saveFeedback:['problem','rule','case','expected'],makeProject:['brand','site','projectName'],parse:['rawInput'],research:['term'],collectSave:['sourceName'],skillSave:['skillName','ruleText']}
 if(fields[what]&&!validate(fields[what]))return
 const doc=()=>({...ref(active)})
 switch(what){
 case 'newBrand':dialog(id?'编辑品牌':'新建品牌',brandForm(byId('sources',id)));break
 case 'storeBrand':await storeBrand(id);break
 case 'blocks':moduleEditor(id,null,loc,phrase);break
 case 'addRow':{
  const n=$(id+'Rows').querySelector('.moduleRow')?.querySelectorAll('textarea').length||2
  $(id+'Rows').insertAdjacentHTML('beforeend',moduleRow(id,Array(n).fill('')));break}
 case 'addColumn':
  for(const r of $('tableRows').children){
   const n=r.querySelectorAll('textarea').length
   if(n>=10)throw Error('最多 10 列')
   r.lastElementChild.insertAdjacentHTML('beforebegin','<textarea aria-label="第 '+(n+1)+' 列" placeholder="第 '+(n+1)+' 列"></textarea>')
  }
  break
 case 'saveBlocks':{
  const table=readRows('table')
  if(table.length)for(let i=table[0].length-1;i>=0;i--)if(table.every(row=>!row[i]))table.forEach(row=>row.splice(i,1))
  await api('edit',{...doc(),section:+id,table,bullets:val('bulletItems').split(/\n/).map(s=>s.trim()).filter(Boolean),faq:readRows('faq'),links:readRows('links')})
  $('modal').close();await refresh();openDoc(active.id);$('section'+id).scrollIntoView({block:'center'});toast('已保存文章模块');break}

 case 'flash':if($('modelQuery')){$('modelQuery').value='';updateTags($('modelQuery'));filterModels('')} $('models').value=state.preferredModel;showThinkingTarget(state.preferredModel);$('testResult').textContent='已选择 '+state.preferredModel+'，请测试后使用。';break
 case 'menu':menu();break
 case 'backups':dialog('本机项目恢复点',note('从历史修订创建独立副本。保留当前稿件，不恢复审批、权限、模型或引用。完整离线备份仍请停服复制数据库。')+fbtn('建立恢复点','backup','primary')+localItems('backups').map(b=>expand(b.updated+' · '+b.docs.length+' 篇',display(b.docs.map(d=>d.title+' v'+d.version).join('\n'))+fbtn('恢复为副本','recover:'+b.id))).join(''));break
 case 'backup':await manage('backup');break
 case 'recover':if(await askAction('仅创建新副本，不覆盖当前版本。确定继续？','创建副本','恢复备份'))await manage('recover',{backup:id,confirm:true});break
 case 'newProject':dialog('新增项目',input('brand','品牌')+input('site','站点')+input('projectName','项目名称')+fbtn('创建并切换','makeProject','primary'));break
 case 'makeProject':resetScope((await manage('project',{brand:val('brand'),site:val('site'),name:val('projectName')},true)).id);break
 case 'switch':resetScope(id);break
 case 'asset':dialog('录入站内资产',area('assets','每行一条，用制表符分隔 URL、标题、主关键词、类型','',7)+fbtn('确认导入','saveAssets','primary'));break
 case 'saveAssets':await manage('asset',{rows:val('assets').split('\n').map(line=>{const [url,title,keyword,kind]=line.split('\t');return {url,title,keyword,kind}})});break
 case 'lookup':{
  $('hits').textContent=''
  if(!validate(['lookup']))break
  const items=siteInventory(),hits=duplicates(val('lookup'),items)
  const urls=new Set(items.filter(a=>a.url).map(a=>a.url)).size
  $('hits').innerHTML=items.length?display('已检查本站 '+urls+' 个已录入页面、'+items.filter(a=>!a.url).length+' 篇历史稿。\n'+
    (hits.join('\n')||'在以上范围内未命中。')):note('无法检查，本站尚无页面资产或历史稿件。请先导入页面。')
  break}
 case 'collect':{
  const r=byId('reports',id),p=r.pages[+loc]
  dialog('核对网页摘录',input('sourceName','网页地址',p.url)+display('采集时间 · '+r.date)+display(p.excerpt)+importPolicy()+fbtn('确认入库','collectSave:'+id+':'+loc,'primary'))
  break}
 case 'collectSave':{
  const r=byId('reports',id),p=r.pages[+loc],name=val('sourceName'),prior=localItems('sources').find(s=>s.name===name)
  if(prior&&!await askAction('同名网页将保存为新版本，原记录保持不变。','保存版本','更新网页资料'))return
  await manage('source',{name,text:[p.url,r.date,p.excerpt].join('\n'),use:val('use'),permission:val('perm'),base:prior?.id||'',confirm:true})
  break}
 case 'manualSource':dialog('手工摘录',input('sourceName','名称及位置')+area('sourceText','原文','',6)+importPolicy()+fbtn('确认入库','saveSource','primary'));break
 case 'saveSource':{
  const name=val('sourceName'),prior=localItems('sources').find(s=>s.name===name)
  if(prior&&!await askAction('将为同名资料建立新版本。旧版保持不变。','保存版本','更新资料'))return
  await manage('source',{name,text:val('sourceText'),use:val('use'),permission:val('perm'),base:prior?.id||'',confirm:true});break}
 case 'files':dialog('文件与文件夹',filesUI()+importPolicy()+fbtn('读取并比较','readFiles')+'<div id="fileResult"></div>');break
 case 'readFiles':await parseFiles(false);break
 case 'commitFiles':{
  const list=inspected.filter((s,i)=>checked('take'+i))
  if(!list.length)throw Error('请先选择要导入的资料')
  for(const s of list)await manage('source',{...s,use:val('use'),permission:val('perm'),confirm:true},true)
  $('modal').close();render();break}
 case 'inspect':{
  const s=byId('sources',id)
  dialog('资料版本 '+s.version,display(s.name)+display(s.text)+label('全部同名版本的外发权限',select('perm',state.permissions,s.permission))+fbtn('应用权限','permission:'+id,'primary'));break}
 case 'permission':await manage('permission',{source:id,permission:val('perm')});break
 case 'prevSource':sourcePage=Math.max(0,sourcePage-1);$('sourceRows').innerHTML=sourceRows();break
 case 'nextSource':if((sourcePage+1)*12<localItems('sources').filter(s=>normalized(s.name+' '+s.use+' '+s.text).includes(normalized(sourceQuery))).length)sourcePage++;$('sourceRows').innerHTML=sourceRows();break
 case 'reverse':navigate('claims',id);break
 case 'clearSource':return trail.back()
 case 'research':await manage('research',{mode:val('researchMode'),query:val('term'),date:val('date'),market:val('market'),language:val('language'),text:val('material'),urls:val('urls').split('\n').filter(Boolean),allow:val('allow'),deny:val('deny'),limit:val('limit'),budget:val('cap'),consent:checked('internet'),external:checked('shareReport')});break
 case 'bind':dialog('本篇资料与报告',brandField(active,true)+recommend(active.keyword)+sourceChoices(active)+label('报告',selectKey('reportId',[['','无'],...localItems('reports').map(r=>[r.id,r.query+' · '+r.date])],active.report))+fbtn('应用并重置检查','saveBind','primary'));break
 case 'saveBind':await manage('bind',{...doc(),...sourceValues()});break
 case 'claim':claimDialog(id,loc);break
 case 'saveClaim':{
  const sources=active.sources.filter(k=>val('q'+k))
  await manage('claim',{...doc(),cid:id,place:val('place'),claim:val('claim'),status:val('claimStatus'),risk:val('risk'),sources,quotes:Object.fromEntries(sources.map(k=>[k,val('q'+k)]))});break}
 case 'focus':focusPart(id);break
 case 'locate':openDoc(id);focusPart(loc);break
 case 'reader':{
  const r=await api('reader',doc())
  const issues=active.quality.issues
  dialog('读者版预览',(issues.length?note(esc(issues.join(' · '))):'')+
   expand('交稿前检查',articleChecks(active)+fbtn('打开质检清单','quality'))+'<iframe sandbox title="读者稿" class="readerFrame"></iframe>')
  $('modal').querySelector('iframe').srcdoc=r.html
  break}
 case 'internal':dialog('内部核验记录',display(internalReport(active))+fbtn('下载内部记录','download'));break
 case 'download':{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([$('modal').querySelector('.readable').innerText],{type:'text/plain;charset=utf-8'}))
  link.download=active.id+'-内部记录.txt';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);break}
 case 'quality':dialog('人工核验与质检',articleChecks(active)+seoSummary(active)+display(active.quality.links)+input('metaTitle','搜索标题',active.meta.title)+'<small id="mtLen"></small>'+area('summary','搜索摘要',active.meta.summary)+'<small id="mdLen"></small>'+area('media','媒体位置、替代文字及检查依据',active.meta.media)+state.checklist.map((t,i)=>label(t,select('check'+i,['未测','通过','失败','不适用'],active.checks[t]))).join('')+fbtn('保存核验结果','saveQuality','primary'));metaHints();break
 case 'saveQuality':await manage('quality',{...doc(),meta:{title:val('metaTitle'),summary:val('summary'),media:val('media')},checks:Object.fromEntries(state.checklist.map((t,i)=>[t,val('check'+i)]))});break
 case 'history':historyRows=await api('history',doc());dialog('版本历史',note('恢复只创建新修订，旧授权和审批不延用。')+restorePanel());break
 case 'restore':if(await askAction('创建新修订并重新审批？','恢复','恢复修订'))await manage('restore',{...doc(),from:historyRows[id].version});break
 case 'copy':moreCreation(active);break
 case 'other':inputSource();break
 case 'reparse':inputSource(pendingImport.original?'旧文':'自然语言',pendingImport.original||pendingImport.description);break
 case 'parse':moreCreation();break
 case 'options':dialog('模式与模型',modeFields(active)+input('priority','优先级 · 数字越大越优先',active.priority)+routesUI('articleRole',active.routes)+fbtn('保存设置','saveOptions','primary'));break
 case 'saveOptions':await manage('options',{...doc(),...modeValues(),priority:val('priority'),routes:routesValue('articleRole')});break
 case 'bypass':request('bypass',[active]);break
 case 'settle':dialog('核对账单',input('actual','实际支付金额（元）')+fbtn('以实付替换预估','paid:'+id,'primary'));break
 case 'paid':await manage('settle',{request:id,amount:val('actual')});break
 case 'changeProvider':await manage('provider',{receiver:state.host,revision:config().revision});break
 case 'clearCaps':
  for(const k of Object.keys(limitNames))$('cap'+k).value=''
  $('output').value=''
  toast('已清空，请点击「保存限额」应用')
  break
 case 'openThinking':thinkingDialog();break
 case 'saveThinking':{
  const c=config()
  const thinking=val('thinkingMode')==='enabled'?val('thinkingEffort'):val('thinkingMode')
  const target=val('thinkingTarget')
  if($('thinkingTarget').disabled)throw Error('请选择要设置的模型')
  await manage('generation',{model:target,epoch:state.epoch,revision:c.revision||0,receiver:c.provider||state.host,thinking,unlimited:checked('removeCaps')},true)
  $('modal').close()
  showThinkingTarget(target)
  toast(target+' · 已保存思考设置 · '+thinkingNames[thinking])
  break}
 case 'saveBudget':case 'saveRoute':{
  const c=config(),budget=what==='saveBudget'
  const preset=budget?c.preset||'均衡':val('preset')
  await manage('settings',{revision:c.revision||0,preset,backup:budget?c.backup||'':val('backup'),roles:budget?c.presets?.[preset]||{}:routesValue('role'),routes:budget?c.routes||{}:routesValue('projectRole'),
   concurrency:budget?val('concurrency'):c.concurrency||2,output:budget?val('output'):outputValue(c),
   priced:budget?val('priced'):'',price:Object.fromEntries(Object.keys(priceNames).map(k=>[k,val('price'+k)])),
   limits:Object.fromEntries(Object.keys(limitNames).map(k=>[k,budget?val('cap'+k):c.limits?.[k]==null?'':c.limits[k]/1e6]))});break}
 case 'feedback':dialog('反馈与回归样例',input('problem','重复问题')+area('rule','最小修订规则')+input('case','回归输入',page==='article'?active.keyword:'')+input('expected','预期输出必须包含')+fbtn('保存反馈','saveFeedback','primary'));break
 case 'saveFeedback':await manage('feedback',{problem:val('problem'),rule:val('rule'),case:val('case'),expected:val('expected')});break
 case 'skill':{
  const f=byId('feedback',id)
  dialog('导入规则与模板',input('skillName','名称和声明版本')+filesUI()+fbtn('合并预览文本文件','skillRead')+'<div id="fileResult"></div>'+area('ruleText','写作规则快照（仅导入 MD、TXT、JSON，使用时随请求发送）',(byId('skills',project().skill)?.text||'')+(f?'\n'+f.rule:''),6)+(f?display(f)+area('output','该输入的实际试写结果')+check('verified','我已人工复核样例输出'):'')+fbtn('比较并保存候选','skillSave:'+(id||''),'primary'));break}
 case 'skillRead':await parseFiles(true);break
 case 'skillSave':await manage('skill',{base:project().skill||'',feedback:id,name:val('skillName'),text:val('ruleText'),verified:checked('verified'),output:val('output')});break
 case 'activate':if(await askAction('仅改变当前项目后续新稿的规则。确定启用？','启用','启用规则'))await manage('activate',{skill:id,base:project().skill||'',approve:true});break
 case 'next':offset+=25;$('results').innerHTML=results(filtered());break
 case 'prev':offset=Math.max(0,offset-25);$('results').innerHTML=results(filtered());break
 }
}
document.addEventListener('change',e=>{
 const t=e.target
 if(t.id==='thinkingTarget')renderThinkingFields()
 if(t.id==='models')showThinkingTarget(t.value)
 if(t.id==='thinkingMode'||t.id==='thinkingEffort')updateThinkingHint()
 if(t.id==='evidenceStatus'){
  let count=0
  for(const panel of document.querySelectorAll('#view .panel')){
   const claims=[...panel.querySelectorAll('[data-evidence]')]
   claims.forEach(row=>row.hidden=t.value!=='全部'&&row.dataset.evidence!==t.value)
   panel.hidden=!claims.some(row=>!row.hidden)
   if(!panel.hidden)count++
  }
  $('evidenceCount').textContent=count+' 篇相关稿件 · '+(byId('sources',chosenSource)?.name||'全部来源')
 }
 if(t.id==='flowMode')$('customStops').hidden=t.value!=='自定义'
 if(t.id==='models'&&$('testResult'))$('testResult').textContent=''
 if(t.id==='priced')$('priceFields').innerHTML=priceForm(t.value)
 if(t.id==='preset')$('presetRoles').innerHTML=routesUI('role',config().presets?.[t.value])
})
document.addEventListener('input',e=>{
 if(e.target.id==='projectFilter')$('projectRows').innerHTML=projectRows(e.target.value)
 if(e.target.id==='sourceQuery'){sourcePage=0;sourceQuery=e.target.value;$('sourceRows').innerHTML=sourceRows()}
})
// Author-facing labels are separate from the article's publication language.
