// 启动工作台与轮询刷新（js/app/start.js，拆分自原 app.js）
if(['#tokenhub','#model'].includes(location.hash))page='model'
async function startWorkbench(){
 inkBoot.stage('正在读取本机稿件与项目…')
 await refresh()
 inkBoot.stage('正在恢复工作区…')
 if(typeof trail==='undefined'||typeof brandForm!=='function')throw Error('请重启工作台，打开 http://127.0.0.1:8766/ 后刷新。')
 if(typeof workflow!=='function')throw Error('工作流组件加载失败，请重启工作台并刷新。')
 if(!state.workflowVersion){
  // Older processes read the new static files but do not implement the reader API.
  const response=await fetch('/api/reader',{method:'POST',headers:{'Content-Type':'application/json','X-Inkflow':'local'},body:'{}'})
  if(response.status===404){
   const banner=document.createElement('div')
   banner.className='wrap notice'
   banner.setAttribute('role','alert')
   banner.textContent='服务版本较旧，品牌绑定、文章模块与读者预览不可用。请等待任务结束，关闭旧服务并重新运行「启动工作台.cmd」，再刷新页面并重新连接模型。'
   $('view').before(banner)
   document.body.dataset.legacy='true'
  }
 }
 try{if(await resume.restore())return}catch(e){console.warn('恢复失败',e.message);page='home';dirty=false}
 if(location.hash==='#schedule')return command('schedule')
 if(location.hash==='#planning')return command('planning')
 if(location.hash==='#collections')return command('collections')
 const brandLink=location.hash.match(/^#brand-report\/([0-9a-f]{32})$/)
 if(brandLink){
  const profile=byId('sources',brandLink[1])
  const head=profile?.brandProfile&&brandHeads().find(s=>s.name===profile.name)
  return head?.report?navigate('brandReport',head.id):navigate('brands')
 }
 const link=location.hash.match(/^#article\/([0-9a-f]{32})$/)
 if(link){
  const article=state.articles.find(d=>d.id===link[1])
  if(article){
   scope=article.project
   openDoc(article.id)
   return
  }
  toast('本机找不到该稿件，已返回工作台')
 }
 render()
}
startWorkbench().then(()=>{resume.watch();inkBoot.finish()}).catch(e=>{
 inkBoot.fail(e instanceof TypeError?'请检查本机工作台服务是否正在运行，再重新加载。':e.message)
})
setInterval(async()=>{
 if(!state||sending||dirty||$('modal').open||!state.articles.some(busy)||['model','collections','planning','schedule'].includes(page)||pages[page])return
 if(page==='article'&&!busy(active))return
 if(document.querySelector('.navGroup [aria-expanded=true]'))return
 if(page!=='article'&&page!=='home'&&(document.activeElement?.closest('#results')||document.querySelector('details[open]')))return
 const previous=state,oldPage=page
 try{
  const value=await api('state')
  if(state!==previous||sending||dirty||$('modal').open||page!==oldPage)return
  if(document.querySelector('.navGroup [aria-expanded=true]')||document.activeElement?.closest('#results'))return
  state=value
  if(page==='article'){
   const latest=state.articles.find(d=>d.id===active.id)
   if(!latest)return
   if(latest.version===active.version&&latest.job===active.job&&latest.op===active.op)return
   active=latest;if(articleView===active.stage)articleView='';render()
  }
  else if(page==='home'){
   const focus=document.activeElement?.closest('.activity [data-cmd]')?.dataset.cmd
   $('view').querySelector('.activity').outerHTML=homeActivity()
   if(focus)$('view').querySelector('.activity [data-cmd="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true})
   const docs=localItems('articles')
   document.querySelectorAll('.homeMetrics strong').forEach((node,i)=>node.textContent=[docs.length,docs.filter(busy).length,docs.filter(d=>d.stage==='accepted').length][i])
   const total=$('seoCount')
   if(total)total.textContent=diagnosable().length+' 篇可检查'
  }
  else {
   const choices=[...document.querySelectorAll('.choice')].map(el=>[el.id,el.value])
   $('results').innerHTML=results(filtered())
   for(const [id,v] of choices)if($(id))$(id).value=v
  }
 }catch(e){error(e)}
},1800)
