const pageRules=(()=>{
 const steps=['页面资料','品牌资料','内容生成','人工确认']
 const modules={title:'SEO Title',meta:'Meta description',h1:'H1',intro:'H1 下介绍',post:'正文板块',faq:'FAQ 与结构化数据'}
 const baseline=['title','meta','h1','intro','post','faq']
 const lines=s=>(s||'').split(/\r?\n/).map(t=>t.trim()).filter(Boolean)
 const rows=s=>lines(s).map(t=>t.split(/\s*(?:\||\t)\s*/).map(x=>x.trim()))
 const count=s=>[...s||''].length
 const dateText=t=>new Date(t-t.getTimezoneOffset()*60000).toISOString().slice(0,10)
 const today=()=>dateText(new Date())
 const monday=t=>{const d=new Date(t+'T12:00');d.setDate(d.getDate()-(d.getDay()+6)%7);return dateText(d)}
 const status=d=>d.archived?'已归档':d.issue|| (d.approved?'已确认':d.returned?'待修改':d.title?(d.daily?'待自确认':'待审稿'):'选页中')
 function ensure(condition,message){if(!condition)throw Error(message)}
 function url(s,origin){
  try{
   const u=new URL(s)
   return u.protocol==='https:'&&!u.username&&!u.password&&(!origin||u.origin===new URL(origin).origin)&&u.href
  }catch{return false}
 }
 const canonical=s=>url(s)?url(s).split(/[?#]/)[0].replace(/\/+$/,''):''
 // One table can contain several keyword and question blocks with different column orders.
 function weeklyPages(tabs){
  const groups=new Map(),skipped=[]
  const aliases={url:['targeturls','targeturl','目标url','目标网址','url'],term:['keyword','关键词','主关键词','主词'],prompt:['prompt','提示词','追踪问题','问题'],priority:['优先级','priority'],volume:['searchvolume','搜索量'],current:['现网url','currenturl'],page:['targetpages','targetpage','目标页面','页面名称'],secondary:['辅助词','次词','secondary'],period:['week','周次'],rank:['organic排名','排名'],mention:['品牌出现','品牌提及','brandmention']}
  for(const tab of tabs){
   let cols={}
   tab.rows.forEach((row,i)=>{
    const values=row.map(s=>String(s??'').trim())
    const header=values.map(v=>v.toLowerCase().replace(/\s/g,''))
    const map=Object.fromEntries(Object.entries(aliases).map(([k,v])=>[k,header.findIndex(t=>v.includes(t))]))
    if(map.url>=0&&(map.term>=0||map.prompt>=0)){
     cols=map
     if(cols.mention<0)cols.mention=header.findIndex(t=>t.endsWith('出现')&&!t.startsWith('竞对'))
     return
    }
    const get=k=>values[cols[k]]||''
    const address=get('url')
    if(!address){
     if(values.filter(Boolean).length>1&&(get('term')||get('prompt')))skipped.push(tab.name+' · '+(i+1))
     return
    }
    if(!url(address)){skipped.push(tab.name+' · '+(i+1));return}
    const period=get('period')||tab.name,key=JSON.stringify([period,canonical(address)])
    if(!groups.has(key))groups.set(key,{url:address,period,label:get('page'),keywords:[],prompts:[],refs:[]})
    const g=groups.get(key)
    const priority=/^P[0-3]$/i.test(get('priority'))?get('priority').toUpperCase():''
    const add=(term,p)=>{if(term)g.keywords.push({term,priority:p,volume:Number(get('volume').replaceAll(',',''))||0})}
    add(get('term'),priority)
    get('secondary').split(/[,，\n]/).forEach(v=>add(v.trim(),'P3'))
    if(get('prompt'))g.prompts.push({text:get('prompt'),priority})
    g.refs.push([tab.name+' #'+(i+1),get('term'),get('prompt'),priority,get('volume')&&'搜索量 '+get('volume'),get('rank')&&'排名 '+get('rank'),get('mention'),get('current')&&'现网 '+get('current')].filter(Boolean).join(' · '))
   })
  }
  const pages=[...groups.values()].map(g=>{
   g.keywords.sort((a,b)=>(a.priority||'P4').localeCompare(b.priority||'P4')||b.volume-a.volume)
   const words=[...new Set(g.keywords.map(x=>x.term))]
   return {url:g.url,period:g.period,label:g.label,term:words.shift()||'',secondary:words.join(', '),tags:{words:g.keywords.map(({term:text,priority})=>({text,priority})),prompts:g.prompts},prompt:[...new Set(g.prompts.map(t=>t.text))].join('\n'),priority:g.keywords[0]?.priority||'P1',references:g.refs.join('\n')}
  })
  const number=p=>Number(/^(?:Week\s*|W|第?)(\d+)(?:周)?$/i.exec(p.period)?.[1]||0)
  pages.sort((a,b)=>number(b)-number(a))
  return {pages,skipped}
 }
 const editorial=x=>['详情页','内容页'].includes(x.pageType)
const selling=x=>products(x).length>0
const catalog=x=>!editorial(x)&&!x.skipCatalog&&!x.historySample&&(selling(x)||!!x.comparison)
const guideOn=x=>!editorial(x)&&!x.skipGuide&&!x.historySample&&!!x.guide
const brandTitle=x=>[x.term||x.geoTopic,x.brand].filter(Boolean).join(' | ')
function products(x){
 const seen=new Set(),items=[]
 for(const r of rows(x.skus)){
  if(['停售','停产','排除'].includes(r[0]))continue
  const [name,spec,href]=['在售','参考'].includes(r[0])?r.slice(1):r
  if(!name||seen.has(name.toLowerCase()))continue
  seen.add(name.toLowerCase())
  items.push([r[0]==='在售'?'在售':'资料',name,spec||'—',url(href,x.url)?href:''])
 }
 return items
}
 const tidy=s=>s.replace(/[.!?。]+$/,'')
 function draft(x){
  const k=x.term||x.geoTopic
  if(x.pageType==='详情页')return pageWorkflow.productDraft(x)
  if(editorial(x)){
   const sections=rows(x.material)
   ensure(k&&sections.length&&sections.every(r=>r.length===2&&r.every(Boolean)),'请填写关键词与已核实的标题、段落')
   return {...x,title:brandTitle(x),h1:x.allowH1?k:x.old.h1,meta:x.old.meta||[...sections.map(r=>r[1]).join(' ')].slice(0,155).join(''),
    intro:x.old.intro||k+' — '+sections.map(r=>r[0]).join(' · '),sections:x.material,links:x.related||'',faq:x.skipFaq?'':lines(x.prompt).map(q=>q+' | ').join('\n'),questions:x.questions||'请核对来源、段落顺序和引用。'}
  }
 const a=products(x),first=a[0],spec=r=>tidy(r[2]),has=a.length>0
 ensure(k&&(x.old.h1||x.allowH1),'请填写关键词与原 H1，新页面请允许创建 H1')
 const meta=has?[...('Explore '+k+' including '+a.map(r=>r[1]).join(', ')+'. Compare key details and follow the product links for more information.')].slice(0,155).join('')
  :('Explore '+k+'. Compare key details, browse the range and follow the links for more information.').slice(0,155)
 const lead=lines(x.secondary?.replace(/[,，]/g,'\n')).slice(0,2)
 const questions=has?a.slice(0,3).map(r=>'What should I know about '+r[1]+'? | '+spec(r)+'.'):[]
 return {...x,title:brandTitle(x),meta,h1:x.old.h1||k,catalogHeading:x.catalogHeading||k+' · Comparison',
  intro:(has?'Explore '+k+' and compare '+a.map(r=>r[1]).join(', ')+'.':'Explore '+k+'.')+(lead.length?' Related searches include '+lead.join(' and ')+'.':''),
  reason:has?'The first option, '+first[1]+', offers '+spec(first)+'.':'',
  picks:has?a.map(r=>r[1]).join('\n'):'',guide:x.guide||k+' · Features',
  points:has?a.map(r=>r[1]+' — '+spec(r)+'.').join('\n'):'',
  conclusion:has?'Check the details on each product page before placing an order.':'',
  faq:x.skipFaq?'':x.references?lines(x.prompt).map(q=>q+' | ').join('\n'):(has?[...questions,'What is listed first? | '+first[1]+' — '+spec(first)+'.',
   'What details can I compare? | Review the listed features for each item.',
   'Where can I check more details? | Open the page for the item you are considering.'].join('\n'):lines(x.prompt).map(q=>q+' | ').join('\n')),
  links:x.skipLinks?'':has?a.filter(r=>r[3]).map(r=>r[1]+' | '+r[3]).join('\n'):'',
  questions:x.questions||(has?'请品牌方核准在售状态、规格与随附配件。请店铺确认物流、保修和授权的可用口径。':'请核对页面来源、链接与品牌口径。')}
}
 // Working draft headings that repeat (or nearly repeat) a retained H2/H3 make
 // the export read as two competing sections. Report them before publishing.
 function headingClashes(x){
  const words=s=>clean(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(Boolean)
  const near=(a,b)=>{
   const ta=words(a),tb=new Set(words(b))
   return ta.length>0&&(ta.join(' ')===words(b).join(' ')||(ta.length>=2&&ta.every(t=>tb.has(t))))
  }
  const old=[...parse(x.old?.post).querySelectorAll('h2,h3')].map(n=>clean(n.textContent)).filter(Boolean)
  if(!old.length)return []
  const fresh=[]
  if(!editorial(x)&&!x.skipCatalog&&x.catalogHeading)fresh.push(['catalogHeading',x.catalogHeading])
  if(!editorial(x)&&!x.skipGuide&&x.guide)fresh.push(['guide',x.guide])
  if(editorial(x))for(const r of rows(x.sections))if(r[0])fresh.push(['sections',r[0].replace(/^H[2-6]\s*[:·-]\s*/i,'')])
  const out=[]
  for(const [key,title] of fresh){
   const hit=old.find(o=>near(title,o))
   if(hit)out.push({key,title:clean(title),old:hit})
  }
  return out
 }
 // Older drafts used "guide" both for the heading and for whole paragraphs.
 function splitHeadings(x){
  if(editorial(x))return x
  for(const [key,body,fallback] of [['guide','guideBody','How to choose'],['catalogHeading','quick','Quick Picks']]){
   const original=x[key]||'',parts=lines(original)
   if(!parts.length)continue
   const first=parts[0].replace(/^(?:#{1,6}\s+|H[1-6]\s*[:·-]\s*)/i,'')
   const prose=first.length>115||first.split(/\s+/).length>17||/[。！]|\.\s+[A-Z]/.test(first)
   if(!prose&&parts.length===1&&first===original)continue
   x[key]=prose?fallback:first
   const extra=parts.slice(prose?0:1).join('\n')
   if(!extra)continue
   if(!x[body]&&prose&&x.markup?.[key])x.markup[body]=x.markup[key]
   x[body]=[extra,x[body]].filter(Boolean).join('\n')
  }
  return x
 }
 function validate(x,flag=()=>{}){
  const messages=[]
  const test=(ok,t,k)=>{if(!ok){messages.push(t);flag(k,t)}}
  let a=[]
  if(!editorial(x))try{a=products(x)}catch(e){test(false,e.message,'skus')}
  const picks=lines(x.picks),faq=x.skipFaq?[]:rows(x.faq),old=rows(x.old.faq),links=x.skipLinks?[]:rows(x.links)
  test(x.term||(x.geoTopic&&x.prompt),'请添加关键词或核心问题','#add-words')
  test(url(x.url),'请填写完整的 HTTPS 网址','url')
  test(count(x.title)>0&&count(x.title)<=60,'搜索标题需为 1–60 字符','title')
  test(count(x.meta)>=50&&count(x.meta)<=160,'摘要需为 50–160 字符','meta')
  test(x.h1&&(x.allowH1||x.h1===x.old.h1),'未经允许不能修改 H1','h1')
  if(x.pageType!=='详情页')test(x.intro,'请填写简要描述','intro')
  else if(x.descriptionMode!=='保留原文')test(x.descriptionCopy&&x.placement,'请填写详情描述改文及位置','descriptionCopy')
  else test(x.old.intro||x.old.description,'需先核对原描述，才能确认保留','old.intro')
  if(x.comparison&&catalog(x))test(rows(x.comparison).length>=2&&rows(x.comparison).every(r=>r.length>=2&&r.length===rows(x.comparison)[0].length&&r.every(Boolean)),'参数表至少两行两列，需填齐各列','comparison')
  if(catalog(x)&&x.guideProfile&&a.length){
   const table=rows(x.comparison)
   const names=table.slice(1).map(r=>r[1])
   test(table[0]?.[0]==='Best for'&&table[0][1]==='Model'&&names.length===a.length&&a.every(r=>names.includes(r[1])),'保留 Best for 和 Model 列，每款在售型号需完整出现一次','comparison')
  }
  if(editorial(x)){
   if(x.pageType!=='详情页')test(rows(x.sections).length&&rows(x.sections).every(r=>r.length===2&&r.every(Boolean)),'每个段落需填写小标题与正文','sections')
  }else{
   if(catalog(x)){
    test(x.catalogHeading&&(!a.length||picks.length&&new Set(picks).size===picks.length&&picks.every(id=>a.some(r=>r[1]===id))),'请核对对比标题与型号','picks')
    test(x.reason,'请填写对比依据','reason')
   }
   if(guideOn(x))test(x.guide&&x.conclusion&&lines(x.points).length>=Math.min(a.length,3),'请填写说明标题、要点与总结','points')
  }
  if(!x.skipFaq)test(old.every(r=>r.length===2&&r.every(Boolean)),'请核对原有问答的问题和答案','old.faq')
  if(faq.length){
   test(faq.every(r=>r.length===2&&r.every(Boolean)),'请补全问答 · 每行填写问题 | 回答','faq')
   test(new Set(faq.map(r=>r[0].toLowerCase())).size===faq.length&&!faq.some(r=>old.some(o=>o[0].toLowerCase()===r[0].toLowerCase())),'FAQ 问题重复','faq')
   test(faq.every(r=>r[1]?.split(/[.!?](?:\s|$)/)[0].split(/\s+/).length<=25),'请补全问答，回答首句不超过 25 词','faq')
  }
  if(links.length)test(new Set(links.map(r=>r[1])).size===links.length&&links.every(r=>r.length===2&&r[0]&&url(r[1],x.url)),'请填写不同的同站 HTTPS 内链及锚文本','links')
  test(x.questions,'请列明待确认问题或确认结果','questions')
  const copy=[x.descriptionCopy,x.comparison,x.quick,x.title,x.meta,x.h1,x.intro,...(editorial(x)?[x.sections]:[]),...(catalog(x)?[x.catalogHeading,x.reason]:[]),...(guideOn(x)?[x.guide,x.guideBody,x.points,x.conclusion]:[]),...faq.map(r=>r[1]),...links.flat(),...a.filter(r=>catalog(x)&&picks.includes(r[1])).map(r=>r[2])].join('\n').toLowerCase()
  const excluded=(editorial(x)?[]:rows(x.skus)).filter(r=>['停售','停产','排除'].includes(r[0])&&r[1]).map(r=>r[1]).concat(lines(x.banned))
  test(!excluded.some(t=>copy.includes(t.toLowerCase())),'含清单外、停售商品或禁用名称','banned')
  return messages
 }
 function allowed(x){return baseline.filter(k=>(x.pageType!=='详情页'||(k!=='intro'&&(k!=='post'||x.descriptionMode!=='保留原文')))&&(k!=='faq'||!x.skipFaq)&&(k!=='h1'||x.allowH1)&&(!x.freeze||['title','meta','h1'].includes(k)))}
 function approve(x){
  const errors=validate(x)
  ensure(!errors.length,errors.join(' · '))
  ensure(x.reviewer&&x.reviewDate&&x.reviewDate<=today()&&x.opinion&&x.verified&&x.backed,'请完成事实和原文核对，填写确认人、有效日期和意见')
  const release=allowed(x).filter(k=>x['grant_'+k])
  ensure(release.length,'请选择允许上线的字段')
  return {...x,approved:true,returned:false,release,live:x.url,history:[...x.history,event(x,'通过',release)]}
 }
 const event=(x,action,release=[])=>({action,release,name:x.reviewer,date:x.reviewDate,note:x.opinion,version:x.version+1})
 // Escape all copy first-hand, then link only validated, same-site anchors.
 function linked(x,text,used=new Set()){
  let rest=String(text||''),out=''
  const links=x.skipLinks?[]:rows(x.links).filter(([anchor,href])=>anchor&&url(href,x.url))
  while(rest){
   const hit=links.map(([a,h])=>[a,h,rest.toLowerCase().indexOf(a.toLowerCase())]).filter(([,h,i])=>i>=0&&!used.has(h)).sort((a,b)=>a[2]-b[2]||b[0].length-a[0].length)[0]
   if(!hit)break
   const [a,h,i]=hit
   out+=esc(rest.slice(0,i))+'<a href="'+esc(h)+'" title="'+esc(h)+'">'+esc(rest.slice(i,i+a.length))+'</a>'
   used.add(h);rest=rest.slice(i+a.length)
  }
  return out+esc(rest)
 }
 function linkTail(x,used){
  if(x.skipLinks)return ''
  const extra=rows(x.links).filter(([a,h])=>a&&url(h,x.url)&&!used.has(h))
  return extra.length?'<p>For more details, see '+extra.map(([a,h])=>'<a href="'+esc(h)+'" title="'+esc(h)+'">'+esc(a)+'</a>').join(', ')+'.</p>':''
 }
 function assemble(x){
  ensure(x.approved,'待人工确认')
  const rich=typeof richCopy!=='undefined'&&!!x.guideProfile
  const render=(k,v,i=0,j=0,fallback=esc)=>rich?richCopy.inline(x,k,v,i,j):fallback(v)
  const data={},a=catalog(x)?products(x):[],faq=[...rows(x.old.faq),...rows(x.faq)]
  for(const key of x.release){
   ensure(allowed(x).includes(key),'超出确认范围')
   if(key==='intro')data.intro_html='<div class="page-intro"><p>'+render('intro',x.intro)+'</p></div>'
   else if(key==='post'){
    const blocks=[],used=new Set(),inline=t=>x.inlineLinks?linked(x,t,used):esc(t)
    if(x.pageType==='详情页'){
     data.description_action=x.descriptionMode
     data.description_placement=x.placement
     data.description_html=lines(x.descriptionCopy).map((v,i)=>'<p>'+render('descriptionCopy',v,i,0,inline)+'</p>').join('')+(x.inlineLinks&&!rich?linkTail(x,used):'')
     continue
    }
    if(editorial(x))for(const [i,[title,body]] of rows(x.sections).entries())blocks.push('<section><h2>'+render('sections',title,i,0)+'</h2><p>'+render('sections',body,i,1,inline)+'</p></section>')
    if(catalog(x)&&x.comparison)blocks.push(pageWorkflow.compareHTML(x,inline))
    else if(catalog(x)){
     const table=lines(x.picks).map(id=>{
      const r=a.find(row=>row[1]===id)
      return '<tr><th scope="row">'+esc(id)+'</th><td>'+esc(r[2])+'</td></tr>'
     }).join('')
     blocks.push('<section><h2>'+esc(x.catalogHeading||x.term)+'</h2><p>'+inline(x.reason)+'</p><table><tbody>'+table+'</tbody></table></section>')
    }
    if(guideOn(x))blocks.push('<section><h2>'+render('guide',x.guide)+'</h2>'+(x.guideBody?'<p>'+render('guideBody',x.guideBody,0,0,inline)+'</p>':'')+'<ul>'+lines(x.points).map((t,i)=>'<li>'+render('points',t,i,0,inline)+'</li>').join('')+'</ul><p>'+render('conclusion',x.conclusion,0,0,inline)+'</p></section>')
    if(x.inlineLinks){if(!rich){const tail=linkTail(x,used);if(tail)blocks.push(tail)}}
    else if(!x.skipLinks&&rows(x.links).length)blocks.push('<ul>'+rows(x.links).map(([text,href])=>'<li><a href="'+esc(href)+'">'+esc(text)+'</a></li>').join('')+'</ul>')
    if(blocks.length)data.seo_post_html='<div class="page-sections">'+blocks.join('\n')+'</div>'
   }else if(key==='faq'){
    data.faq_metaobjects=faq.map(([question,answer],i)=>({number:i+1,question,answer}))
    data.faq_html=faq.map(([q,v],i)=>'<details><summary>Q'+(i+1)+'. '+(i<rows(x.old.faq).length?esc(q):render('faq',q,i-rows(x.old.faq).length,0))+'</summary><p>'+(i<rows(x.old.faq).length?esc(v):render('faq',v,i-rows(x.old.faq).length,1))+'</p></details>').join('\n')
    data.faq_jsonld=JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))},null,2).replaceAll('<','\\u003c')
   }else data[key]=x[key]
  }
  return data
 }
 // Source inspection uses inert templates. Never mount or execute store markup.
 function parse(markup){
  const t=document.createElement('template')
  t.innerHTML=markup||''
  return t.content
 }
 const clean=t=>(t||'').replace(/\s+/g,' ').trim()
 const textOf=s=>clean(parse(s).textContent)
 function snapshot(markup){
  const root=parse(markup)
  const visible=node=>{if(!node)return node;const copy=node.cloneNode(true);copy.querySelectorAll('.visually-hidden,.sr-only,[hidden],[aria-hidden="true"]').forEach(n=>n.remove());return copy}
  const text=selector=>clean(visible(root.querySelector(selector))?.textContent)
  const all=selector=>[...root.querySelectorAll(selector)]
  const faq=all('details').filter(el=>{
   const summary=el.querySelector('summary')
   return summary&&clean(summary.textContent)&&!el.closest('nav,header,footer,aside')&&!el.querySelector('input,select,textarea,button')
  })
   .map(el=>{
    const q=el.querySelector('summary'),copy=el.cloneNode(true)
    copy.querySelector('summary').remove()
    let answer=clean(copy.textContent)
    if(!answer){
     const panel=el.closest('.faq-collapse-panel,.faq-item,.accordion-item')||el.parentElement
     const content=panel?.querySelector('.faq-collapse-panel__content,.faq-answer,.accordion-content,[class*="faq"][class*="content"]')
     answer=clean(content?.textContent)
    }
    return [clean(q.textContent).replace(/^Q\s*\d+\s*[:.、\-]\s*/i,''),answer]
   })
  if(!faq.length){
   for(const el of all('script[type="application/ld+json"]')){
    try{
     const doc=JSON.parse(el.textContent)
     for(const schema of [doc].flat().flatMap(v=>v?.['@graph']||[v])){
      if(schema?.['@type']!=='FAQPage')continue
      for(const item of [schema.mainEntity].flat()){
       const answer=[item?.acceptedAnswer].flat()[0]?.text
       if(typeof item?.name==='string'&&typeof answer==='string')faq.push([textOf(item.name),textOf(answer)])
      }
     }
    }catch{}
   }
  }
  const intro=root.querySelector('.product__description,.product-description,[itemprop="description"],.page-intro,.fms-intro,.collection-description,[data-collection-description],.block-main-collection__description,.collection__description,.collection-hero__description')
  return {root,faq,all,old:{title:text('title'),meta:root.querySelector('meta[name="description" i]')?.content||'',
   h1:text('h1'),intro:clean(visible(intro)?.textContent),description:intro?.outerHTML||'',
   faq:faq.map(r=>r.map(s=>s.replaceAll('|','｜')).join(' | ')).join('\n'),post:all('.page-sections,.fms-seo-container').map(n=>n.outerHTML).join('\n')},
   structure:all('h1,h2,h3,h4,h5,h6').filter(n=>!n.closest('nav,header,footer,aside')).map(n=>n.tagName+' '+clean(n.textContent)).join('\n')}
 }
 function inspect(x,markup){
  const {root,old,faq,all}=snapshot(markup)
  const issues=[],problem=(ok,t)=>{if(!ok)issues.push(t)}
  const target=k=>x.release.includes(k)?x[k]:x.old[k]||''
  for(const [key,selector] of [['title','title'],['meta','meta[name="description" i]'],['h1','h1']]){
   problem(all(selector).length===1&&clean(old[key])===clean(target(key)),modules[key]+' 缺失、重复或与上线稿不符')
  }
  problem(count(old.title)<=60&&count(old.meta)>=50&&count(old.meta)<=160,'Title 或 Meta 长度越界')
  const expected=assemble(x)
  if(expected.description_html)problem(clean(root.textContent).includes(textOf(expected.description_html)),'详情描述改文缺失')
  const posts=all('.page-sections,.fms-seo-container')
  const original=parse(x.old.post)
  const previous=[...original.querySelectorAll('.page-sections,.fms-seo-container')]
  if(!expected.description_html)problem(clean(old.intro)===clean(target('intro'))&&all('.page-intro,.fms-intro').length<=1,'介绍缺失、重复或越权变动')
  const expectedPosts=(expected.seo_post_html?[textOf(expected.seo_post_html)]:[]).concat(previous.map(p=>clean(p.textContent)))
  if(!previous.length&&clean(x.old.post)){
   problem(clean(root.textContent).includes(textOf(x.old.post)),'原有网格下正文缺失')
  }
  problem(JSON.stringify(posts.map(n=>clean(n.textContent)))===JSON.stringify(expectedPosts),'正文重复、顺序错误或越权变动')
  if(expected.seo_post_html&&!x.skipLinks)for(const [,href] of rows(x.links)){
   problem([...posts[0]?.querySelectorAll('a')||[]].some(n=>n.getAttribute('href')===href),'未找到内链 '+href)
  }
  const questions=rows(x.old.faq).concat(expected.faq_html?rows(x.faq):[])
  if(!expected.faq_html&&!x.skipFaq){
   const added=new Set(rows(x.faq).map(r=>r[0]))
   problem(!faq.some(([q])=>added.has(q)),'检测到未放行的新增 FAQ')
  }
  const body=root.cloneNode(true)
  body.querySelectorAll('script,style,noscript,template,head,title').forEach(n=>n.remove())
  const raw=clean(body.textContent)
  const occurrences=t=>t?raw.split(clean(t)).length-1:0
  if(target('intro'))problem(occurrences(target('intro'))===1,'介绍渲染次数异常')
  if(expected.seo_post_html&&catalog(x))problem(occurrences(x.reason)===1,'商品对比渲染次数异常')
  const matched=faq.filter(([q])=>questions.some(r=>r[0]===q))
  problem(JSON.stringify(matched)===JSON.stringify(questions)&&questions.every(([q])=>occurrences(q)===1),'FAQ 非折叠、重复或内容有变动')
  if(!expected.faq_html){
   const scripts=all('script[type="application/ld+json"]').map(n=>n.textContent).join(' ')
   problem(x.skipFaq||!rows(x.faq).some(([q])=>scripts.includes(q)),'检测到未放行的 FAQPage 变动')
  }else{
   const schemas=[]
   for(const el of all('script[type="application/ld+json"]')){
    try{
     const visit=v=>{if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object'){
      if(v['@type']==='FAQPage')schemas.push(v)
      if(v['@graph'])visit(v['@graph'])
     }}
     visit(JSON.parse(el.textContent))
    }catch{issues.push('结构化数据无法解析')}
   }
   const entries=schemas[0]?.mainEntity
   problem(schemas.length===1&&Array.isArray(entries)&&JSON.stringify(entries.map(v=>[v?.name,v?.acceptedAnswer?.text]))===JSON.stringify(questions),'FAQPage 缺失、重复或问答不全')
  }
  for(const t of lines(x.notices))problem(occurrences(t)<=1,'提示语重复 '+t)
  return issues
 }
 function audit(x){
  ensure(x.approved&&x.desktop&&x.mobile,'请提供桌面与移动端两份已发布页面源代码')
  const errors=[]
  for(const [k,name] of [['desktop','桌面'],['mobile','移动']]){
   for(const t of inspect(x,x[k]))errors.push(name+' · '+t)
   const a=x[k+'Filter'],b=x[k+'Actual']
   if(!editorial(x)&&(!/^\d+$/.test(a||'')||a!==b))errors.push(name+' · 筛选数量与实际商品数不符或未填')
  }
  if(x.pageType!=='详情页'&&x.release.includes('post')&&!x.skipLinks){
   const statuses=rows(x.responses)
   for(const [,href] of rows(x.links)){
    const matches=statuses.filter(r=>r[0]===href)
    if(matches.length!==1||matches[0][1]!=='200')errors.push('请核实 HTTP 200 · '+href)
   }
  }
  if(x.manual)errors.push(x.manual)
  const issue=errors.length?'待修':x.checks.some(v=>v.errors.length)?'复验通过':'体检通过'
  return {...x,issue,checks:[...x.checks,{date:new Date().toISOString(),issue,errors,fix:x.fix}],fix:'',archived:false}
 }
 function report(x){
  return {week:x.week,来源周次:x.period,来源行:x.references,页面类型:x.pageType,辅助词:x.secondary,插入位置:x.placement,url:x.live||x.url,上线日期:x.published,主词:x.term,追踪提示词:x.prompt,优先级:x.priority,GSC:x.gsc,
   状态:status(x),人工记录:x.history,体检:x.checks,月报与GEO:x.notes}
 }
 return {splitHeadings,headingClashes,linked,linkTail,steps,modules,baseline,lines,rows,count,today,monday,status,ensure,url,canonical,weeklyPages,editorial,selling,catalog,guideOn,products,draft,validate,allowed,approve,event,assemble,snapshot,audit,report}
})()
