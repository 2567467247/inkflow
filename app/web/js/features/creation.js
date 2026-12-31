// 扩展工作区：写作授权确认、内部报告与更多创建入口（js/features/creation.js，拆分自原 features.js）
function remoteInfo(docs){
 const c=config()
 pending.revision=c.revision||0
 pending.materials={}
 pending.once=true
 let message=(docs.some(d=>d.mode==='高效生产'||(d.mode==='自定义'&&!d.stops.includes('outline')))&&pending.op==='outline'?'<p>大纲生成后将继续写正文。</p>':'')
 if(state.valid.length>1)message+=expand('高级选项',label('仅本次改用',pickModel('onceModel')))
 for(const d of docs){
  const materials=d.sources.map(k=>byId('sources',k)).filter(s=>s&&!['仅供核验','排除使用'].includes(s.use)&&['每次确认','允许已授权模型'].includes(s.permission))
  if(d.skill)materials.push(byId('skills',d.skill))
  const r=byId('reports',d.report)
  if(r?.external)materials.push(r)
  pending.materials[d.id]=materials.map(s=>s.id)
  message+=expand(boundBrand(d).name+' · 查看发送资料',contentView({old:d.original,structure:d.structure,materials:materials.map(s=>({name:s.name||s.query,text:s.text,页面:s.pages}))}))
 }
 return message
}
function internalReport(d){
 return {
  需求:{主词:d.keyword,相关词:d.secondary,读者问题:d.questions,品牌:boundBrand(d)?.name,类型:d.kind,篇幅:d.length,语言:d.language,备注:d.notes,项目:pathName(project()),批次:d.batch},
  标题与Meta:{标题:d.title,策略:d.brief,Meta标题:d.meta.title,摘要:d.meta.summary},
  文章网址:d.url||'尚未核对',网址检查时间:d.urlChecked||'',配图替代文字:d.picture?.alt||'',
  目录:d.outline.length?d.outline:'尚无大纲',正文:d.parts,小标题:d.headings,模块:d.blocks,链接:d.quality.links,
  媒体:d.meta.media||'未登记',SEO:{状态:d.checks['SEO 结构']||'未测',字符:d.quality.count,主词次数:d.quality.keywords},
  'CORE-EEAT':d.checks['CORE-EEAT']||'未测',
  证据:d.claims.map(c=>({说法:c.claim,位置:c.place,状态:c.status,风险:c.risk,来源:c.sources.map(k=>{const s=byId('sources',k);return {名称:s.name,版本:s.version,摘录:c.quotes[k]}})})),
  准备状态:{阶段:current(d),方案确认:d.approval,检查:d.checks,问题:d.quality.issues,本机验收通过:d.quality.ready}
 }
}
function restorePanel(){
 return historyRows.map((h,i)=>expand('v'+h.version+' · '+h.event+' · '+h.doc.updated,display({title:h.doc.title,brief:h.doc.brief,parts:h.doc.parts,approval:h.doc.approval})+fbtn('恢复为新修订','restore:'+i))).join('')
}
function focusPart(loc){
 const target=loc==='标题'?document.querySelector('h1'):$('part'+(+loc-1))
 if(target){if(target.closest('.revision'))target.closest('.revision').open=true;target.scrollIntoView({block:'center'});target.focus();target.classList.add('tracked');setTimeout(()=>target.classList.remove('tracked'),2500)}
}
function inputSource(mode='自然语言',raw=''){
 dialog('描述与旧文',label('来源',select('inputMode',['自然语言','旧文'],mode))+area('rawInput','描述写作需求或粘贴原文',raw,7)+fbtn('解析并核对','parse','primary'))
}
function moreCreation(source){
 let k=source?.keyword||'',old='',desc=''
 if(!source){
   const value=val('rawInput')
   if(!value)throw Error('请先输入内容')
   if(val('inputMode')==='旧文'){
    old=value
    const [first,...rest]=value.split(/\r?\n/)
    const title=first.match(/^(?:#{1,6}\s+|标题[：:]\s*)(.+)$/)?.[1]
    if(title&&title.length<=48)k=title
    else if(rest.some(s=>s.trim())&&first.length<=24&&!/[，。！？；.!?]/.test(first))k=first.trim()
   }else{
    desc=value
    k=value.match(/[《「“](.+?)[》」”]/)?.[1]||value.match(/(?:关键词|关于|主题)[：:\s]*([^，。；\n]+)/)?.[1]||value.slice(0,40)
   }
 }
 const reason=source?'沿用原任务的需求与结构，保存为独立草稿。':old?
  (k?'根据旧文首行标题建议主关键词，请核对。':'未找到清晰的独立标题，请填写主关键词。')+'原文将单独保留为只读参考，不会自动写入要求。':
  '根据描述提取主题、语言和篇幅。未识别的字段使用默认值，请核对。'
 create(note(reason+'新稿不继承审批。')+(source?'':fbtn('返回修改原输入','reparse','accent')+expand('查看原输入',display(old||desc))))
 pendingImport=source?{copy:ref(source)}:{original:old,description:desc}
 $('keyword').value=k
 $('keyword').dispatchEvent(new Event('input',{bubbles:true}))
 const appendChoice=(el,value)=>(el.querySelector('.pickerList')||el).append(new Option(value,value))
 if(source&&!types.includes(source.kind))appendChoice($('type'),source.kind)
 $('type').value=source?.kind||types.find(t=>desc.includes(t))||types[0]
 if(!$('type').value)$('type').value=types[0]
 const lang=source?.language||desc.match(/英语|英文|中文|德语|日语|法语/)?.[0]||articleLanguage
 if(![...$('lang').options].some(o=>o.value===lang))appendChoice($('lang'),lang)
 $('lang').value=lang
 if(source){$('secondary').value=source.secondary||'';$('questions').value=source.questions||''}
 $('length').value=source?.length||desc.match(/\d+(?:[-–至]\d+)?(?=\s*字)/)?.[0]||'1800–2200'
 $('notes').value=source?.notes||desc
 $('modal').scrollTop=0
}
