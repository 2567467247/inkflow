// 扩展工作区：工作区菜单、首页工具卡与 SEO 诊断（js/features/home.js，拆分自原 features.js）
function menu(){
 dialog('工作区', '<p>'+esc(pathName(project()))+'</p>'+group(Object.entries(pages).map(([k,t])=>fbtn(t,k)).join('')+btn('模型连接','model')))
}
const diagnosable=()=>localItems('articles').filter(d=>d.parts.some(p=>p.trim()))
function homeTools(){
 const cards=[['sources','x:sources','知识库',localItems('sources').length+' 个资料版本'],
  ['seo','x:seo','SEO 诊断',diagnosable().length+' 篇可检查'],
  ['collections','collections','页面生产','日常自确认或按周排期'],
  ['schedule','schedule','内容排期','日历与甘特图'],
  ['projects','x:projects','内容资产与查重','管理站点与已收录页面'],
  ['skills','x:skills','反馈中心','复盘写作规则与修订记录']]
 return '<section class="homeTools" aria-label="内容工具">'+cards.map(([image,cmd,title,caption])=>
  btn(icon(({sources:'book',seo:'chart',collections:'table',schedule:'clock',projects:'folder',skills:'edit'})[image])+'<span><strong>'+title+'</strong><small'+(image==='seo'?' id="seoCount"':'')+'>'+caption+'</small></span>'+icon('right'),cmd,'homeTool','')).join('')+'</section>'
}
function diagnosticsView(){
 const articles=diagnosable().sort((a,b)=>b.updated.localeCompare(a.updated))
 offset=Math.min(offset,Math.floor(Math.max(0,articles.length-1)/12)*12)
 const head=heading('On-page SEO','SEO 诊断','仅检查当前项目已保存的正文。规则建议需人工判断。')
 const controls=group((offset?btn('上一页','seoPrev'):'')+(offset+12<articles.length?btn('下一页','seoNext'):''))
 return head+'<section class="diagnostics stack"><div class="group"><h2>本地稿件 · '+articles.length+'</h2>'+controls+'</div>'+
  (articles.slice(offset,offset+12).map(d=>{
   const {flags,duplicates}=checkFindings(d)
   const items=[...d.quality.issues,...flags]
   if(!d.quality.keywords)items.push('正文未匹配主关键词')
   if(duplicates.length)items.push('复核相同规格 · '+duplicates.join('、'))
   return '<article class="diagnostic"><div class="group"><h3>'+esc(d.title||d.keyword)+'</h3>'+
    iconButton('打开稿件','open:'+d.id,'right')+'</div>'+seoSummary(d,true)+
    (items.length?expand('查看提示 · '+items.length,'<ul>'+items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'):
      '<p class="ok">未发现规则提示</p>')+'</article>'
  }).join('')||'<div class="empty"><p>保存第一节正文后，即可检查稿件。</p>'+btn('打开文章库','list')+'</div>')+'</section>'
}
