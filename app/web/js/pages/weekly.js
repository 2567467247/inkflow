// Week 4, 1:18 collection. Historical examples only, never a stock feed.
const weeklyGuide=(()=>{
 const sample=[
  [
    "First 1:18 crawler",
    "FMS FCX18 II LC80 Toyota Land Cruiser 80 RTR Brushed",
    "Toyota",
    "FCX18 II",
    "https://www.fmshobby.com/products/fms-1-18-fcx18-ii-lc80-toyota-land-cruiser-80-rtr-brushed-160mm-wheelbase"
  ],
  [
    "Value Land Cruiser",
    "FMS FCX18S LC80 Toyota Land Cruiser 80 S V2 RTR",
    "Toyota",
    "FCX18",
    "https://www.fmshobby.com/products/fms-1-18-fcx18-lc80-toyota-land-cruiser-80-rtr"
  ],
  [
    "Compact classic pickup",
    "FMS FCX18S Chevrolet K10 S V2 RTR",
    "Chevrolet",
    "FCX18",
    "https://www.fmshobby.com/products/fms-1-18-fcx18-chevrolet-k10-rtr"
  ],
  [
    "Classic Ford pickup",
    "FMS FCX18 II Ford F-100 RTR Brushed",
    "Ford",
    "FCX18 II",
    "https://www.fmshobby.com/products/fms-1-18-fcx18ii-ford-f-100-rtr-brushed-199mm-wheelbase"
  ],
  [
    "Brushless power",
    "FMS FCX18 II Ford F-100 RTR Brushless",
    "Ford",
    "FCX18 II",
    "https://www.fmshobby.com/products/fms-1-18-fcx18-ii-ford-f-100-rtr-brushless-199mm-wheelbase"
  ],
  [
    "Modern off-road SUV",
    "FMS FCX18 II Ford Bronco 2021 RTR Brushed",
    "Ford",
    "FCX18 II",
    "https://www.fmshobby.com/products/fms-1-18-fcx18-ii-ford-bronco-2021-rtr-brushed-160mm-wheelbase"
  ],
  [
    "Short course racing",
    "FMS FSC18 Ford Bronco RTR EB Brushed/Brushless",
    "Ford",
    "FSC18",
    "https://www.fmshobby.com/products/fms-1-18-fsc18-ford-bronco-rtr-eb-brushed-brushless"
  ]
]

 const {rows,lines,canonical}=pageRules
 // Page tasks from the two weekly deliverables per week. The first two columns stay fixed.
 const cases=[
  ['rc-rock-crawlers','低速通过性、车轴与场地','Scale','Axle type','Motor'],
  ['beginner-rc-planes','经验、容错与起降空间','Skill level','Wingspan','Stabilization'],
  ['rtf-rc-planes','随附与另购设备','Package','Included','Required'],
  ['rc-edf-jet','风扇尺寸与动力配置','Fan size','Package','Battery'],
  ['scale-rc-trucks','车身风格和行驶空间','Scale','Wheelbase','Motor'],
  ['rc-cars-trucks','总类按玩法分流，具体规格留给子类','Scale','Type','Package'],
  ['1-18-rc-car','用途、授权品牌与底盘系列','Licensed brand','Series'],
  ['rc-airplane','按飞行经验分流到对应机型','Skill level','Type','Package'],
  ['rc-warbirds','起降要求与飞行经验','Wingspan','Skill level','Package'],
  ['1-24-rc-car','桌面空间、轴距与版本','Wheelbase','Series','Motor'],
  ['1-10-scale-rc-car','路线难度、底盘与配置','Series','Axle type','Motor'],
  ['part-finder','先核对整车型号，再查部件编号','Series','Part number','Compatibility'],
  ['mini-micros-rc-cars','实长、转弯空间与使用环境','Length','Wheelbase','Scale'],
  ['rc-off-road-truck','地面条件与驱动，不泛化防水等级','Drive','Suspension','Motor'],
  ['batrazzi','先核底盘兼容，再比较材料','Compatibility','Material','Part number'],
  ['fms-70mm-a-10-thunderbolt-ii-v2-edf-jet-pnp','保留完整描述，仅补套装缺项和购买问答','Package','Required']
 ]
 const is118=x=>/^https:\/\/(?:www\.)?fmshobby\.com\/collections\/1-18-rc-car$/i.test(canonical(x.url))
 const sampleSkus=(x)=>sample.map(([use,name,brand,series,href])=>['参考',name,'Best for: '+use+'; Licensed brand: '+brand+'; Series: '+series,x?new URL(href).href.replace('https://www.fmshobby.com',new URL(x.url).origin):href].join(' | ')).join('\n')
 function profile(x,list=[]){
  const slug=canonical(x.url).split('/').pop(),idx=cases.findIndex(r=>r[0]===slug)
  const [,task,...axes]=cases[idx]||['','按使用条件与具体配置比较','Key detail','Series']
  const prior=list.find(p=>p.id!==x.id&&p.project===x.project&&!p.historySample&&p.approved&&p.release?.includes('post')&&!p.skipCatalog&&p.pageType===x.pageType&&canonical(p.url)===canonical(x.url)&&p.comparison)
  const head=rows(prior?.comparison)[0]
  const reuse=head?.[0]==='Best for'&&head[1]==='Model'&&head.length>=4&&head.length<=9&&head.every(v=>v.length<=40)
  return {task,source:(idx>=0?'W'+(1+Math.floor(idx/2))+' · ':'')+(reuse?'沿用最近确认稿表头':'按页型选列'),axes:reuse?head.slice(2):axes}
 }
 function detail(row,x){
  const [,name,spec,href]=row
  const data=new Map()
  const old=is118(x)&&sample.find(r=>canonical(r[4])===canonical(href)&&r[1]===name)
  if(old)data.set('best for',old[0])
  for(const part of spec.split(/[;；·]/)){
   const hit=part.trim().match(/^([^:：=]{2,32})[:：=]\s*(.+)$/)
   if(hit)data.set(hit[1].trim().toLowerCase(),hit[2].trim())
  }
  for(const [key,alias] of [['授权品牌','licensed brand'],['系列','series'],['马达','motor'],['轴距','wheelbase'],['材质','material'],['材料','material'],['零件编号','part number'],['适配','compatibility'],['兼容性','compatibility'],['比例','scale'],['适用场景','best for']])if(data.has(key))data.set(alias,data.get(key))
  const series=name.match(/\b(?:FCX|FSC)\d+(?:\s+II)?\b/i)?.[0]
  if(series&&!data.has('series'))data.set('series',series)
  const motor=name.match(/\b(?:brushed|brushless)(?:\/(?:brushless|brushed))?\b/i)?.[0]
  if(motor&&!data.has('motor'))data.set('motor',motor)
  const use=data.get('best for')||data.get('用途')||data.get('场景')||data.get('type')||(!data.size||!spec.includes(':')?spec:motor||'Compare specifications')
  data.set('key detail',spec)
  return {name,spec,use,href,data}
 }
 function table(x,items,proposed){
  const axes=[...x.guideProfile.axes]
  if(!axes.some(k=>items.some(p=>p.data.has(k.toLowerCase()))))axes.push('Key detail')
  const [head=[],...body]=rows(proposed)
  const modelRows=head[0]==='Best for'&&head[1]==='Model'?body:[]
  return [['Best for','Model',...axes],...items.map(({name,use,data})=>{
   const ai=modelRows.find(r=>r[1]===name)
   const proof=[name,data.get('key detail'),x.facts,x.old.post,x.old.intro].join(' ').toLowerCase()
   return [data.get('best for')||ai?.[0]||use,name,...axes.map(k=>{
    const value=ai?.[head.indexOf(k)]
    return data.get(k.toLowerCase())||(value&&proof.includes(value.toLowerCase())?value:'—')
   })]
  })].map(r=>r.join(' | ')).join('\n')
 }
 function answers(x,items,remote){
  const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'')
  const seen=new Set(rows(x.old.faq).map(r=>normalize(r[0]))),result=[],pending=[]
  function add(q,a){
   if(!q||!a||seen.has(normalize(q)))return
   seen.add(normalize(q));result.push(q+' | '+a.replace(/\s*\|\s*/g,' — '))
  }
  for(const [q,a] of rows(remote))if(a)add(q,a)
  const first=items[0],name=x.old.h1||x.label||x.term
  const beginner=items.find(p=>/first|beginner|entry.level/i.test(p.use))
  const brands=[...new Set(items.map(p=>p.data.get('licensed brand')).filter(Boolean))]
  const brandAnswer='The table includes '+brands.join(', ')+'. '+brands.map(b=>b+' — '+items.filter(p=>p.data.get('licensed brand')===b).map(p=>p.name.replace(/^FMS /,'')).join(', ')+'.').join(' ')
  const recommend=p=>p===beginner&&is118(x)?'For a first crawler, start with the '+p.name+'.':'Start with the '+p.name+'. '+p.use.replace(/\.$/,'')+'.'
  const facts=rows(x.facts).concat(x.pageType==='内容页'?rows(x.material):[])
  for(const q of lines(x.prompt)){
   if(seen.has(normalize(q)))continue
   const match=facts.find(r=>normalize(r[0])===normalize(q))
   if(match?.[1])add(q,match[1])
   else if(is118(x)&&beginner&&/for beginners|best .*crawler/i.test(q))add('Which 1:18 RC crawler should I start with?',recommend(beginner))
   else if(is118(x)&&brands.length&&/officially licensed|licensed brands/i.test(q))add('Which licensed 1:18 trucks can I choose from?',brandAnswer)
   else if(is118(x)&&/outdoor|indoors|terrain/i.test(q))add(q,'Use a 1:18 crawler indoors or on a trail with small obstacles. Compare the height of roots and rocks on your route with the truck’s ground clearance.')
   else if(is118(x)&&/look for when buying|what to compare/i.test(q))add(q,'Check wheelbase, ground clearance and motor type first. Then check the box contents for a battery and charger before budgeting for accessories.')
   else if(first&&/how (?:do i |to |can i )?(?:pick|choose|select)|which .*first/i.test(q))add(q,recommend(first))
   else if(/how big|how large|what size/i.test(q)&&is118(x))add(q,'At 1:18 scale, one inch on the model represents 18 inches on the full-size vehicle. Check the overall length for your specific model.')
   else pending.push(q)
  }
  if(!result.length){
   if(first){
    add('Which model should I look at first?',recommend(first))
    if(brands.length)add('Which licensed brands are represented?',brandAnswer)
    const motors=items.filter(p=>p.data.has('motor'))
    if(motors.length)add('How do I tell the motor versions apart?','Read the motor designation at the end of the model name. For example, '+motors[0].name+' lists a '+motors[0].data.get('motor').toLowerCase()+' motor.')
   }else if(x.pageType==='内容页'){
    const [heading,body]=rows(x.sections)[0]||[]
    if(body)add(heading.endsWith('?')?heading:'What should I know about '+heading+'?',body)
   }else if(x.pageType==='详情页')add('What should I check before ordering '+name+'?','Match the exact version to the equipment list. Check which accessories come in the box and which you need to buy separately.')
   else if(is118(x))add('How big is a 1:18 scale RC car?','One inch on a 1:18 model represents 18 inches on the full-size car. Overall length varies by vehicle.')
   else add('How do I compare '+name+'?','Start with where you plan to use it. Check the dimensions against your available space, then compare the equipment included with each version.')
  }
  if(pending.length)x.questions+='\n缺少直接依据，待核后补答 · '+pending.join(' / ')
  return result.join('\n')
 }
 function checklist(x){
  const topic=x.url+' '+x.term
  if(/parts|batrazzi|upgrades/i.test(topic))return [
   'Goal | Replacement part | Upgrade',
   'Compatibility | Match the original chassis and part number | Match mounting points and clearance',
   'Material | Retain the original weight distribution | Brass adds weight lower down, aluminum can reduce flex',
   'Best for | Restoring the original setup | Tuning handling for a particular route'
  ].join('\n')
  if(/edf|jets?|warbird/i.test(topic))return [
   'Flying style | Straight wing | Swept wing',
   'Low speed | Generally more forgiving on approach | Usually needs more speed on final approach',
   'Best for | Practicing circuits and landings | Faster passes in open airspace'
  ].join('\n')
  if(/planes?|aircraft|glider/i.test(topic))return [
   'Feature | High-wing trainer | Low-wing sport plane',
   'Skill level | First flights and landing practice | Pilots comfortable with turns and approaches',
   'Wingspan | A larger span helps a pilot track the plane at a distance | A compact span makes transport easier',
   'Stabilization | Self-leveling can help a new pilot recover from a bank | Rate mode damps bumps while leaving bank control to the pilot'
  ].join('\n')
  if(/cars?|truck|crawl|buggy/i.test(topic))return [
   'Use | Compact chassis | Longer chassis',
   'Tight turns | Less space needed to change direction | Wider turning path at the same steering angle',
   'Rough ground | Short wheelbase helps over sharp crests | Longer wheelbase helps span gaps between rocks'
  ].join('\n')
  return 'Use | Starter package | Component setup\nSetup | Fewer parts to select separately | More control over each component\nBest for | A first setup | Reusing compatible equipment'
 }
 // A usable comparison can describe options or use cases without any SKU column.
 function comparisonDraft(x,proposed){
  const grid=rows(proposed).map(r=>{
   if(!r[0])r.shift()
   if(!r.at(-1))r.pop()
   return r
  }).filter(r=>!r.every(v=>/^:?-{2,}:?$/.test(v)))
  if(grid.length<2||grid[0].length<2||/what to check|verify .*specification sheet/i.test(proposed))return ''
  const excluded=rows(x.skus).filter(r=>['停售','停产','排除'].includes(r[0])).map(r=>r[1]).filter(Boolean).concat(lines(x.banned))
  const valid=grid.filter(r=>r.length===grid[0].length&&!excluded.some(s=>r.join(' ').toLowerCase().includes(s.toLowerCase())))
  return valid.length>1&&valid[0]===grid[0]?valid.map(r=>r.join(' | ')).join('\n'):''
 }
 function referenceTable(x,proposed){
  const source=[x.facts,x.old.post,x.old.intro,x.old.description].filter(Boolean).join('\n')
  const excluded=rows(x.skus).filter(r=>['停售','停产','排除'].includes(r[0])).map(r=>r[1]).filter(Boolean).concat(lines(x.banned))
  for(const grid of [rows(source),rows(proposed)]){
   const offset=grid.findIndex(r=>r.some(v=>/^(model|型号|商品型号)$/i.test(v)))
   if(offset<0)continue
   const head=grid[offset],index=head.findIndex(v=>/^(model|型号|商品型号)$/i.test(v))
   const data=[]
   for(const row of grid.slice(offset+1)){
    if(row.length!==head.length||!row[index]||!source.includes(row[index])||excluded.some(v=>row.join(' ').toLowerCase().includes(v.toLowerCase())))continue
    const evidence=lines(source).filter(s=>s.includes(row[index])).join(' ').toLowerCase()
    if(/停售|停产|out of stock|discontinued|sold out/i.test(evidence))continue
    const clean=row.map(v=>v&&evidence.includes(v.toLowerCase())?v:'—')
    if(clean.some((v,j)=>j!==index&&v!=='—'))data.push(clean)
   }
   if(data.length)return [head,...data].map(row=>row.join(' | ')).join('\n')
  }
  return ''
 }
 function cleanNotes(ai){
  // Discard model process notes, never ask a shopper to supply an inventory file.
  const internal=/\b(?:no|without|missing)\s+(?:(?:verified|in[- ]sale|in[- ]stock|on[- ]sale|active)\s+)*(?:SKU|inventory|product row)|\bSKU (?:rows?|data) (?:were |was )?not (?:supplied|provided)|未提供在售|缺少在售/i
  for(const key of ['quick','reason','intro','meta','guide','guideBody','points','conclusion','faq']){
   if(internal.test(ai[key]||'')){
    ai[key]=ai[key].split('\n').map(line=>line.split(/(?<=[.!?])\s+/).map(sentence=>{
     if(!internal.test(sentence))return sentence
     const lead=sentence.split(/;\s*/)[0]
     return internal.test(lead)?'':lead+'.'
    }).filter(Boolean).join(' ')).filter(Boolean).join('\n')
   }
  }
 }
 function finish(x,ai={}){
  cleanNotes(ai)
  cleanNotes(x)
  const items=pageRules.editorial(x)?[]:pageRules.products(x).map(r=>detail(r,x))
  const k=x.old.h1||x.label||(is118(x)?'1:18 Scale RC Cars':x.term)
  x.historySample=false
  if(!pageRules.editorial(x)){
   x.catalogHeading=ai.catalogHeading||'Best '+k+': Quick Picks'
   if(ai.outlinePlan)x.outlinePlan=ai.outlinePlan
   if(items.length){
    const first=items[0]
    x.comparison=table(x,items,ai.comparison)
    x.quick=ai.quick||(first.use==='First 1:18 crawler'?'For your first 1:18 crawler, start with the '+first.name+'.':'Start with the '+first.name+' if you need '+first.use+'.')
    x.reason=ai.reason||(is118(x)?'Use the licensed brand to find a body style, then check the series and motor version.':'Compare '+x.guideProfile.axes.join(' and ').toLowerCase()+' across the '+items.length+(items.length===1?' model below.':' models below.'))
    x.picks=items.map(p=>p.name).join('\n')
    const links=new Map(items.filter(p=>p.href).map(p=>[p.href,p.name]))
    for(const [a,h] of rows(ai.links||x.related))if(a&&pageRules.url(h,x.url)&&!links.has(h))links.set(h,a)
    x.links=[...links].map(([h,a])=>a+' | '+h).join('\n')
    x.intro=ai.intro||x.old.intro||'Compare '+k+' by '+x.guideProfile.axes.join(' and ').toLowerCase()+'. Start with the '+first.name+' in the quick picks below.'
    x.meta=ai.meta||('Compare '+k+' by use and '+x.guideProfile.axes.join(', ').toLowerCase()+'. Check the model and configuration before you order.').slice(0,158)
    x.guide=ai.guide||'How to choose '+k
    x.points=ai.points||(is118(x)?[
     'The licensed brand identifies the full-size vehicle. Use the series name when looking up compatible parts.',
     'Check the motor label separately. Two trucks with the same body can have different drive systems.',
     'A 1:18 ratio describes scale, not overall length. Compare the listed wheelbase and body length with the space on your course.'
    ].join('\n'):items.map(p=>p.spec==='—'?p.name:p.name+' — '+p.spec.replace(/[.;]+$/,'')+'.').join('\n'))
    x.conclusion=ai.conclusion||'Match the version on the product page to the one in the table before ordering.'
   }else{
    x.intro=ai.intro||x.old.intro||'When choosing '+k+', compare '+x.guideProfile.axes.join(' and ').toLowerCase()+' for the exact version you plan to buy.'
    x.meta=ai.meta||x.old.meta||('Choose '+k+' by '+x.guideProfile.axes.join(', ').toLowerCase()+'. Check the configuration and included equipment for each model.').slice(0,158)
    const reference=comparisonDraft(x,ai.comparison)||referenceTable(x,'')
    x.guide=ai.guide||x.guide||'How to choose '+k
    x.comparison=reference||checklist(x)
    if(!reference&&is118(x)&&!rows(x.skus).length){
     x.historySample=true
     x.comparison=[['Best for','Model','Licensed brand','Series'],...sample.map(r=>r.slice(0,4))].map(r=>r.join(' | ')).join('\n')
    }
    const flying=/beginner.*plane|plane.*beginner/i.test(x.url+' '+k)
    x.quick=ai.quick||(flying?'For a first flight, choose a high-wing trainer with a self-leveling mode.':'Start with how you plan to use '+k+' and where you have room to run it.')
    x.reason=ai.reason||(flying?'A trainer gives you time to correct a turn and line up for landing.':'Compare the options below by the conditions you expect most often.')
    if(flying&&!ai.points)x.points='Allow space for a straight approach and a missed landing.\nChoose a wingspan you can track clearly at the far end of a turn.'
    if(flying&&!ai.conclusion)x.conclusion='Practice steady circuits before moving to a faster sport plane.'
   }
  }
  pageRules.splitHeadings(x)
  if(!pageRules.editorial(x)&&!ai.outlinePlan)x.outlinePlan=['H1 · '+k,...(!x.skipCatalog?['H2 · '+x.catalogHeading]:[]),...(!x.skipGuide?['H2 · '+x.guide]:[]),...(!x.skipFaq?['H2 · '+k+' FAQs']:[])].join('\n')
  if(!x.skipFaq)x.faq=answers(x,items,ai.faq)
  if(x.comparison&&items.length&&rows(x.comparison).some(r=>r.includes('—')))x.questions+='\n表中 — 表示缺少参数资料，请对照对应版本补充。'
  const clashes=pageRules.headingClashes(x)
  if(clashes.length){
   const text=x.questions||''
   const notes=clashes.map(c=>'原文已有同名或近义标题「'+c.old+'」：新标题「'+c.title+'」请改名，或与原文该板块合并并保留旧表。').filter(t=>!text.includes(t))
   if(notes.length)x.questions=[text,...notes].filter(Boolean).join('\n')
  }
  return x
 }
 return {profile,is118,sampleSkus,finish,checklist,cleanNotes}
})()
