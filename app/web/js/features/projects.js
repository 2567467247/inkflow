// 扩展工作区：项目与资产、站内查重（js/features/projects.js，拆分自原 features.js）
const normalized=x=>x.trim().toLowerCase().replace(/\s+/g,' ')
function siteInventory(){
 const siteIds=new Set(state.projects.filter(p=>p.brand===project().brand&&p.site===project().site).map(p=>p.id))
 return [...state.assets,...state.articles].filter(o=>siteIds.has(o.project))
}
function duplicates(word,items=siteInventory()){
 const matches=new Map(),term=normalized(word)
 if(!term)return []
 for(const o of items){
  const reasons=[]
  if(normalized(o.keyword)===term)reasons.push('同主词')
  if(normalized(o.title).includes(term))reasons.push('标题命中')
  if(!reasons.length)continue
  const name=o.url||'历史稿 · '+(o.title||o.keyword)+' · '+o.id.slice(0,6)
  matches.set(name,[...new Set([...(matches.get(name)||[]),...reasons])])
 }
 return [...matches].map(([k,v])=>k+'（'+v.join('、')+'）')
}
function projectRows(q){
 return state.projects.filter(p=>normalized(pathName(p)).includes(normalized(q))).map(p=>'<div class="group"><b>'+esc(pathName(p))+'</b>'+fbtn(p.id===scope?'当前项目':'切换','switch:'+p.id)+'</div>').join('')||'<p>无匹配项目</p>'
}
function projectsView(){
 return featureHead('Projects & inventory',pages.projects,group(fbtn('备份与恢复','backups')+fbtn('新增项目','newProject','primary','plus')))+
 '<div class="cols">'+panel('<h2>工作区</h2>'+input('projectFilter','按品牌、站点或项目筛选')+'<div id="projectRows" class="stack">'+projectRows('')+'</div>')+
 panel('<h2>站内查重</h2>'+input('lookup','主关键词')+fbtn('检查已有内容','lookup')+'<div id="hits" role="status"></div><p>仅本地匹配。'+(siteInventory().some(o=>o.url)?'覆盖已录入页面和本站历史稿。':'本站未录入页面，无法覆盖线上内容。')+'</p>')+'</div>'+
 block(group('<h2>内容资产</h2>'+fbtn('导入页面','asset'))+localItems('assets').map(a=>'<div class="row"><div class="maintext"><b>'+esc(a.title)+'</b><p>'+esc(a.url)+'</p></div>'+esc(a.kind+' · '+a.keyword)+'</div>').join(''))
}
