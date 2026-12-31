// 应用外壳：导航、渲染与路由切换（js/app/shell.js，拆分自原 app.js）
const navGroups={
 content:['内容管理',[['list','文章库','book'],['collections','页面生产','table'],['x:brands','品牌信息','brand'],['schedule','内容排期','clock'],['batch','批量审阅','stack'],['x:projects','内容资产与查重','folder'],['x:skills','反馈中心','edit']]],
 research:['资料与研究',[['x:sources','知识库','book'],['planning','关键词规划','list'],['x:seo','SEO 诊断','chart'],['x:reports','SEO / GEO 研究','search'],['x:claims','证据台账','shield']]],
 models:['模型与费用',[['model','模型连接','model'],['x:routing','模型调度','mode'],['x:billing','用量与费用','chart'],['access','外发授权','shield']]]
}
function nav(){
 document.documentElement.classList.toggle('dark',theme)
 const current=page==='article'?'list':page==='brandReport'?'x:brands':pages[page]?'x:'+page:page
 const groupButton=k=>{
  const [name,rows]=navGroups[k]
  const active=rows.some(([p])=>p===current)
  return '<div class="navGroup"><button type="button" data-group="'+k+'" aria-expanded="false" aria-label="'+name+'" class="'+(active?'active ':'')+'">'+name+icon('down')+'</button><div class="navFly" hidden>'+rows.map(([p,t,pic])=>btn(t,p,current===p?'active':'',pic)).join('')+'</div></div>'
 }
 $('nav').innerHTML='<button class="brand" data-cmd="home"><svg viewBox="0 0 36 36"><path d="M1 30 12 6h7L8 30Zm10 0L22 6h7L18 30Zm10 0 8-17h6l-8 17Z"/></svg>Inkflow</button><nav aria-label="工作区">'+
 btn('工作台','home',page==='home'?'active':'','')+groupButton('content')+groupButton('research')+btn('生产队列','queue',page==='queue'?'active':'','')+groupButton('models')+'</nav><div class="end">'+iconButton('切换主题','theme',theme?'sun':'moon')+'<span class="divider"></span>'+btn('批量导入','import','primary','upload')+iconButton('设置','settings','settings')+'</div>'+btn('','menu','mobile icon','menu')
 $('nav').querySelector('[data-cmd="settings"]').setAttribute('aria-haspopup','dialog')
 $('nav').querySelector('[data-cmd="menu"]').setAttribute('aria-label','主菜单')
}
function closeNavigation(restore=false){
 const b=document.querySelector('[data-group][aria-expanded=true]')
 if(b){b.setAttribute('aria-expanded','false');b.nextElementSibling.hidden=true;if(restore)b.focus()}
}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-group]')
 const show=trigger?.getAttribute('aria-expanded')==='false'
 closeNavigation()
 if(show){trigger.setAttribute('aria-expanded','true');trigger.nextElementSibling.hidden=false}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeNavigation(true)
 if(e.key==='ArrowDown'&&e.target.matches('[data-group]')){
  e.preventDefault()
  if(e.target.nextElementSibling.hidden)e.target.click()
  e.target.nextElementSibling.firstElementChild.focus()
 }
})
document.addEventListener('focusin',e=>{
 if(!e.target.closest('.navGroup')?.querySelector('[aria-expanded=true]'))closeNavigation()
})
function mobileNavigation(){
 dialog('主菜单',group(btn('工作台','home')+btn('生产队列','queue')+btn('批量导入','import')+btn('设置','settings','btn','settings'))+
  Object.values(navGroups).map(([title,rows])=>'<h3>'+title+'</h3>'+group(rows.map(([p,t,i])=>btn(t,p,'btn',i)).join(''))).join(''))
}
function showAccess(){
 dialog('外发授权','<p>按项目查看资料用途和权限。仅限本地或已撤销的资料不会发送。</p>'+
  (localItems('sources').map(s=>'<p>'+esc(s.name)+' · '+esc(s.use)+' · '+esc(s.permission)+'</p>').join('')||'<p>当前项目尚无资料。</p>')+fbtn('管理知识库','sources'))
}
function render(){
 nav()
 $('view').innerHTML=page==='planning'?planning.view():page==='schedule'?schedule.view():page==='collections'?collectionDesk.view():page==='home'?home():page==='model'?models():page==='article'?editor():pages[page]?featureView():library()
 if(page==='article')publication.hint()
}
function navigate(next,source=''){
 trail.remember(next)
 $('modal').close()
 chosenSource=source
 clearTimeout(timer);$('toast').textContent=''
 offset=0;page=next;selected.clear();dirty=false;batch='';query='';filter='';render();scrollTo(0,0)
}
