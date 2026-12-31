// Editorial decisions only. Persistence, navigation and review stay in the desk.
const pageWorkflow=(()=>{
 const {rows,lines,url,canonical}=pageRules
 const kind=href=>/\/products\//i.test(href)?'详情页':/\/pages\//i.test(href)?'内容页':'集合页'
 const type=x=>x.pageType==='详情页'
 function infer(x){
  if(!url(x.url))return
  if(!x.explicitType)x.pageType=kind(x.url)
  const u=new URL(x.url)
  const brand=brandList().filter(b=>b.website&&b.permission!=='已撤销'&&new URL(b.website).hostname.replace(/^www\./,'')===u.hostname.replace(/^www\./,''))
  if(brand.length===1&&!pageProfile(x))Object.assign(x,{brandId:brand[0].id,brand:brand[0].name})
  const guessed=u.pathname.split('/').filter(Boolean).pop()?.replace(/-/g,' ')
  if(!x.tags?.words&&(!x.term||x.term===x.inferred))x.inferred=x.term=x.old.h1||guessed||''
 }
 function productDraft(x){
  const name=x.old.h1||x.label||x.term
  const known=x.old.intro||x.old.description
  return {...x,title:x.old.title||name,meta:x.old.meta||(x.old.intro?.length>=50?x.old.intro:'Review '+name+' specifications, check the exact version and confirm what is included before you order.').slice(0,155),h1:x.old.h1||(x.allowH1?name:''),
   descriptionMode:'保留原文',descriptionCopy:'',descriptionReason:known?'优先保留，核对型号、适用条件与另购件，有缺口再补充。':'未读取原描述，暂不改写。请补录原文后确认。',
   placement:'Description 标题后、首段前。FAQ 建议在规格后、视频前。',skipLinks:!!x.skipLinks,
   faq:lines(x.prompt).map(q=>q+' | ').join('\n')||(x.old.faq?'':'What should I check before ordering '+name+'? | Confirm the version, package contents and any additional equipment you need.'),questions:'核对具体版本、盒内清单、兼容性与说明书。'}
 }
 function enrich(x){
  const pdp=type(x),k=x.label||x.old.h1||x.term
  const parent=pdp?'上级品类集合':/parts|batrazzi/i.test(k)?'Part Finder':/plane|jet|warbird/i.test(k)?'RC Airplanes':'上级品类集合'
  const items=pageRules.products(x)
  const intent=x.guideProfile.task
  const mapping=['words','prompts'].flatMap(group=>pageTags.get(x,group).map(t=>{
   const source=lines(x.references).find(r=>r.split(' · ').includes(t.text))
   const r=t.text+(t.priority?' · '+t.priority:'')
   const live=source?.match(/现网 (https:\S+)/)?.[1]
   const dest=group==='words'?t.text===x.term||t.priority==='P0'?'Title / H1':'简要描述或同义归并':pdp?'FAQ / 购买条件':/best|choose|select|recommend/i.test(r)?'Quick Picks / 选购依据':/compare|difference|versus/i.test(r)?'参数对比':'FAQ'
   return r+' → '+dest+(live&&canonical(live)!==canonical(x.url)?' · 排名页不同，检查上游回链':'')
  })).join('\n')
  const nearby=lines(x.references).map(s=>s.match(/现网 (https:\S+)/)?.[1]).find(h=>url(h,x.url)&&canonical(h)!==canonical(x.url))
  const source=nearby||localItems('assets').find(a=>url(a.url,x.url)&&canonical(a.url)!==canonical(x.url)&&[a.title,a.keyword].some(s=>s&&[parent,x.term].some(term=>s.toLowerCase().includes(term.toLowerCase()))))?.url
  const info={mapping,outlinePlan:'H1 · '+k+'\nH2 · Quick Picks: '+k+'\nH3 · Compare Options\nH2 · '+k+' FAQs',
   inbound:(source||parent+'（待补网址）')+' | 相关选购段后 | '+k+' | '+x.url,
   cluster:parent+' → '+k+' · 承接 '+x.term+'，按'+intent+'分流\n'+k+' → 商品页 · 单款规格与另购件\n选购指南 → '+k+' · 对比后进入选购',
   placement:x.placement||'H1 下方放简要描述，商品网格后、原有长文前放导购和对比表。原有问答后补充 FAQ。'}
  if(!pdp&&x.pageType!=='内容页'){
   info.questions=x.questions+' 比较维度建议为'+intent+'。'
   if(!items.length){
    info.guide='Choosing '+k
    info.points='Check the exact version and the equipment list before comparing prices.'
    info.conclusion='Allow for any separately sold equipment.'
   }
  }
  if(x.pageType==='内容页'){
   info.outlinePlan=['H1 · '+k,...rows(x.sections).map(r=>'H2 · '+r[0])].join('\n')
   info.placement='H1 下方放简要描述，原有长文区域放正文。'
  }
  return {...x,...info,inlineLinks:true}
 }
 function compareHTML(x){
  const field=k=>richCopy.inline(x,k,x[k])
  return '<section><h2>'+field('catalogHeading')+'</h2><p>'+[field('quick'),field('reason')].filter(Boolean).join(' ')+'</p>'+richCopy.table(x)+'</section>'
 }
 const keys=['mapping','outlinePlan','quick','comparison','inbound','cluster','descriptionMode','descriptionCopy','descriptionReason','suggestedH1']
 const labels=['逐行去向','标题与版位','Quick Picks','参数对比表','建议入链','内容集群','描述动作','描述改文','判断依据','建议 H1']
 function report(x){
  return keys.flatMap((k,i)=>x[k]&&(!type(x)||[0,6,7,8,9].includes(i))?['## '+labels[i]+'\n\n'+x[k]]:[]).join('\n\n')
 }
 async function generate(x,remote,progress=()=>{}){
  infer(x)
  if(x.geoTopic&&x.prompt)x.geoTopic=lines(x.prompt)[0]
  if(!url(x.url))throw Error('请先填写完整 HTTPS 目标地址')
  if(!x.term&&!(x.geoTopic&&x.prompt))throw Error('请补充主关键词或有效目标网址')
  for(const k of ['words','prompts'])pageTags.sync(x,k,pageTags.get(x,k))
  x.guideProfile??=weeklyGuide.profile(x)
  const seed={...x,allowH1:true}
  if(pageRules.editorial(x))for(const k of ['quick','comparison','picks','catalogHeading','reason','guide','guideBody','points','conclusion'])delete seed[k]
  const base=enrich(pageRules.draft(seed))
  base.allowH1=x.allowH1
  base.suggestedH1=x.suggestions?.h1||x.old.h1||x.label||x.term||x.geoTopic
  if(!x.allowH1)base.h1=x.old.h1||''
  base.guideBody='';base.markup={};delete base.factCheck
  if(!remote){
   progress(65,'页面结构已完成，正在整理正文')
   return weeklyGuide.finish(base)
  }
  if(!model)throw Error('请先连接并验证文字模型')
  const brief=Object.fromEntries(['geoTopic','suggestions','term','secondary','prompt','pageType','url','references','old','facts','banned','skus','structure','material','related','tags','guideProfile'].map(k=>[k,x[k]]))
  if(pageRules.editorial(x))delete brief.skus
  if(x.pageType!=='内容页')delete brief.material
  progress(35,'资料已整理，模型生成中',true)
  const out=await api('page-copy',{project:scope,id:x.id,brandId:x.brandId,brandReferences:x.brandReferences,model,revision:config().revision||0,epoch:state.epoch,consent:true,brief})
  progress(75,'模型已返回，正在整理正文')
  for(const k of [...keys,'title','meta','intro','catalogHeading','reason','guide','guideBody','points','conclusion','sections','links','faq','questions','placement']){
   if(typeof out[k]==='string'&&(out[k]||!base[k]||['faq','links','descriptionCopy'].includes(k)))base[k]=out[k]
  }
  for(const k of ['words','prompts']){
   const entries=pageTags.get(base,k)
   for(const item of entries)if(!item.priority)item.priority=pageTags.rank(out.priorities?.find?.(r=>r?.text===item.text)?.priority)
   pageTags.sync(base,k,entries)
  }
  if(out.h1){base.suggestedH1=out.h1;if(x.allowH1)base.h1=out.h1}
  if(type(x)&&!['保留原文','局部替换','补充首段','重写'].includes(base.descriptionMode))throw Error('无法识别描述处理方式')
  return weeklyGuide.finish(base,out)
 }
 const checkFields=['title','meta','intro','quick','reason','comparison','points','guide','guideBody','conclusion','faq','descriptionCopy','sections','catalogHeading']
 async function verify(x){
  if(!model||!pageProfile(x)||pageProfile(x).permission==='仅限本地')throw Error('请连接文字模型并选择允许模型使用的品牌资料')
  const draft=Object.fromEntries(checkFields.filter(k=>!(k==='comparison'&&x.historySample)&&x[k]&&!(x.skipFaq&&k==='faq')&&!(x.skipCatalog&&['comparison','quick','reason','catalogHeading'].includes(k))&&!(x.skipGuide&&['points','guide','guideBody','conclusion'].includes(k))).map(k=>[k,x[k]]))
  const evidence={old:x.old,skus:pageRules.editorial(x)?undefined:x.skus,facts:x.facts,material:x.pageType==='内容页'?x.material:undefined,references:x.references}
  const out=await api('page-copy',{project:scope,id:x.id,brandId:x.brandId,brandReferences:x.brandReferences,model,revision:config().revision||0,epoch:state.epoch,consent:true,verify:true,brief:{pageType:x.pageType,url:x.url,...evidence,draft,links:x.links}})
  const changed={},pending=out.unresolved.filter(s=>typeof s==='string')
  const sources=Object.values({...evidence,...x.old,old:'',brand:pageProfile(x)?.text}).filter(s=>typeof s==='string')
  for(const item of out.changes){
   const {field:k,value,evidence:quote}=item||{}
   if(!Object.hasOwn(draft,k)||typeof value!=='string'||!value.trim()||typeof quote!=='string'||!quote.trim()||!sources.some(s=>s.includes(quote))){
    pending.push('未匹配来源，未采用 · '+String(k||'未知字段'));continue
   }
   if(value===draft[k]||changed[k])continue
   if(k==='comparison'&&JSON.stringify(rows(value).map(r=>r[1]))!==JSON.stringify(rows(x[k]).map(r=>r[1]))){pending.push('型号或顺序变化，未替换表格');continue}
   const candidate={...x,[k]:value}
   if(pageRules.validate(candidate).length){pending.push('格式或范围有误，未采用 · '+k);continue}
   changed[k]={before:draft[k],quote,markup:x.markup?.[k]}
   x[k]=value
   // Unchanged cells keep their formatting. The renderer compares each cell to the new plain text.
  }
  x.factCheck={changed,pending}
  return x
 }
 // Items with no availability can be compared without being labelled in stock.
 function extractProducts(root,base){
  const candidates=new Map()
  function visit(value){
   if(!value||typeof value!=='object')return
   if(Array.isArray(value)){value.forEach(visit);return}
   if([value['@type']].flat().some(t=>['Product','ProductModel'].includes(t))&&typeof value.name==='string'){
    const offers=[value.offers].flat().flatMap(o=>[o,...[o?.offers].flat()])
    const offer=offers.find(o=>/^(https?:\/\/schema.org\/)?InStock$/i.test(o?.availability))
    const link=offer?.url||value.url||offers.find(o=>o?.url)?.url||value['@id']
    if(link&&(offer||!offers.some(o=>o?.availability))){
     let href
     try{href=new URL(link,base).href}catch{return}
     const specs=[value.additionalProperty].flat().filter(p=>typeof p?.name==='string'&&['string','number'].includes(typeof p.value))
      .map(p=>p.name+': '+p.value+(p.unitText?' '+p.unitText:''))
     for(const [label,v] of [['Material',value.material],['Part number',value.mpn||value.sku],['Model',value.model?.name||value.model],['Color',value.color],['Size',value.size],['Compatibility',value.isAccessoryOrSparePartFor?.name]]){
      if(typeof v==='string'&&v)specs.push(label+': '+v)
     }
     const detail=[...specs,typeof value.description==='string'?value.description.split(/\. /)[0].slice(0,160):''].filter(v=>typeof v==='string'&&v).join(' · ')||value.name
     if(detail&&url(href,base)&&canonical(href)!==canonical(base))candidates.set(href,[...(offer?['在售']:[]),value.name,detail,href].map(s=>s.replace(/[\r\n\t|]/g,' ')).join(' | '))
    }
   }
   for(const key of ['@graph','itemListElement','item','mainEntity','hasVariant','mainEntityOfPage'])visit(value[key])
  }
  for(const el of root.querySelectorAll('script[type="application/ld+json"]'))try{visit(JSON.parse(el.textContent))}catch{}
  for(const el of root.querySelectorAll('[itemscope][itemtype$="/Product"]')){
   const prop=k=>{
    const n=el.querySelector('[itemprop="'+k+'"]')
    return (n?.getAttribute('content')||n?.getAttribute('href')||n?.textContent||'').trim()
   }
   visit({'@type':'Product',name:prop('name'),sku:prop('sku'),material:prop('material'),mpn:prop('mpn'),description:prop('description'),offers:{availability:prop('availability'),url:prop('url')}})
  }
  return [...candidates.values()].join('\n')
 }
 return {verify,extractProducts,infer,kind,type,productDraft,generate,compareHTML,report,keys}
})()
