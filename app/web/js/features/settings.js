// 扩展工作区：设置面板与本地文件列表（js/features/settings.js，拆分自原 features.js）
// Settings are an overlay. Inspecting local files must not reset the open draft.
function preference(cmd,pic,name,description){
 return btn('<span><strong>'+esc(name)+'</strong><small>'+esc(description)+'</small></span>'+icon('right'),cmd,'preference',pic)
}
async function settingsDialog(section='models'){
 const sections={models:'模型使用',files:'本地文件',workspace:'工作区'}
 const tabs='<div class="preferences" role="group" aria-label="设置分类">'+Object.entries(sections).map(([id,t])=>
  '<button aria-pressed="'+(section===id)+'" data-cmd="settings:'+id+'">'+t+'</button>').join('')+'</div>'
 const c=config()
 let body
 if(section==='files'){
  body='<div class="inventory">'+[['文章',localItems('articles').length],['资料版本',localItems('sources').length],['恢复点',localItems('backups').length],['集合页','…']].map(([t,n])=>
   '<div><small>'+t+'</small><b'+(t==='集合页'?' id="storedPages"':'')+'>'+n+'</b></div>').join('')+'</div>'+
   group(fbtn('导入文件','files','btn','upload')+fbtn('恢复点','backups','btn','clock')+btn('集合页','collections','btn','table'))+
   '<label class="field">资料版本<input type="search" id="localQuery" placeholder="搜索名称或用途"></label><div id="localFiles"></div>'+
   '<section id="archiveManager" class="stack">正在读取存档…</section>'
 }else if(section==='workspace'){
  body=preference('x:projects','folder','项目与资产',project().name)+preference('x:brands','brand','品牌信息','维护品牌资料与授权')+
   preference('x:skills','edit','技能与版本','查看写作规则和反馈')+preference('x:sources','book','知识库','管理资料与引用')
 }else{
  body=preference('model','model','模型接入',model|| (state.models.length?'已识别，待测试':'未连接'))+
   preference('x:routing','mode','调度与思考模式',(c.preset||'均衡')+' · 并发 '+(c.concurrency||2))+
   preference('x:billing','chart','用量与限额',quotaSummary(c))+
   preference('access','shield','外发授权','查看当前项目资料权限')+
   expand('模型使用细则','<ol class="rules"><li>先核对接收方，再输入密钥。</li><li>按单次、文章、项目、组合、当前模型的顺序选用。排队任务沿用提交时的设置。</li><li>仅在明确限流时尝试一次同服务的备用模型。受理未知时先查账单。</li><li>写作前核对品牌和报告权限。已有正文、写作要求也可能随请求发送。</li></ol>')
 }
 dialog('设置',tabs+'<p class="muted">'+esc(pathName(project()))+'</p>'+ (dirty?note('当前编辑尚未保存，请先保存再切换工作区。'):'')+
  '<div class="preferencesBody stack">'+body+'</div>')
 $('modal').querySelector('[aria-pressed=true]').focus({preventScroll:true})
 if(section==='files'){
  renderLocalFiles(0)
  const output=$('storedPages')
  try{output.textContent=await collectionDesk.count(scope);await localArchive.show()}
  catch{output.textContent='不可用'}
 }
}
function renderLocalFiles(index){
 const query=normalized(val('localQuery'))
 const matches=localItems('sources').filter(s=>normalized(s.name+' '+s.use).includes(query))
 const size=6
 const rows=matches.slice(index*size,(index+1)*size).map(s=>'<div class="localFile"><div>'+
  fbtn(esc(s.name)+' · v'+s.version,'inspect:'+s.id,'title')+
  '<small>'+esc(s.use+' · '+s.permission)+'</small></div>'+iconButton('下载此版纯文本','fileText:'+s.id,'download')+'</div>').join('')
 $('localFiles').innerHTML=rows?rows+'<div class="group"><small>'+matches.length+' 个版本</small>'+
  group((index?btn('上一页','filePage:'+(index-1)):'')+((index+1)*size<matches.length?btn('下一页','filePage:'+(index+1)):''))
  +'</div>':'<p class="muted">'+(query?'未找到匹配资料。':'暂无资料，可导入文件或文件夹。')+'</p>'
}
function saveSourceText(id){
 const source=localItems('sources').find(s=>s.id===id)
 if(!source)throw Error('找不到此资料版本')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([source.text],{type:'text/plain;charset=utf-8'}))
 link.download=source.name.replace(/[\\/:*?"<>|]/g,'_').slice(0,100)+'-v'+source.version+'.txt'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
document.addEventListener('input',e=>{
 if(e.target.id==='localQuery')renderLocalFiles(0)
})
