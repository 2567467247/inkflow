// SQLite is authoritative. Import old IndexedDB records only if explicitly requested.
const localArchive=(()=>{
 const pages=(op='list',data={})=>api('pages',{op,project:scope,...data})
 const format=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB'
 async function legacy(remove=false){
  const db=await collectionDesk.legacyDB()
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('pages',remove?'readwrite':'readonly')
   const store=tx.objectStore('pages'),req=store.index('project').getAll(scope)
   req.onsuccess=()=>{if(remove)for(const p of req.result)store.delete(p.id)}
   tx.oncomplete=()=>resolve(req.result)
   tx.onabort=()=>reject(Error('旧页面缓存不可用'))
  })
 }
 async function collect(){
  const disk=await pages()
  const old=await legacy().catch(()=>[])
  const byId=new Map(disk.map(r=>[r.id,r]))
  for(const r of old)if(!byId.has(r.id))byId.set(r.id,r)
  return [...byId.values()].sort((a,b)=>b.updated.localeCompare(a.updated))
 }
 async function store(item,prior){
  if(item.version>1&&prior&&!prior.onDisk)await importOne(prior)
  const saved=await pages('save',{page:{...item,onDisk:true},version:item.version-1,id:item.id})
  return saved
 }
 async function importOne(p){
  const disk=(await pages()).find(r=>r.id===p.id)
  if(disk)return
  await pages('legacy',{page:{...p,onDisk:true},id:p.id,version:0})
 }
 async function show(){
  const box=$('archiveManager')
  if(!box)return
  const [info,items,old]=await Promise.all([api('archive',{}),pages(),legacy().catch(()=>[])])
  const extra=old.filter(p=>!items.some(r=>r.id===p.id))
  const setting=info.movable?input('archiveFolder','新存档目录 · 本机绝对路径','')+btn('复制并切换存档','storage:migrate'):'<small>本次服务使用测试库或 INKFLOW_HOME 指定目录，不能在此切换。</small>'
  const cache=group(btn('清除恢复缓存','storage:clear')+(extra.length?btn('导入旧手稿 · '+extra.length,'storage:legacy'):'')+(old.length?btn('清除旧页面缓存','storage:clean'):''))
  const list=items.map(p=>'<div class="row"><div class="maintext"><b>'+esc(p.term||p.url)+'</b><p>'+esc((p.daily?'日常':p.week)+' · '+p.url)+'</p></div>'+btn('删除','storage:delete:'+p.id,'muted')+'</div>').join('')
  box.innerHTML='<h3>存档与缓存</h3><p class="prose">'+esc(info.path)+'<br>全库 '+format(info.size)+' · '+info.pages+' 个页面 · '+info.images+' 张图片</p>'+
   '<small>本标签恢复缓存 '+format(resume.bytes())+' · 当前项目旧手稿 '+old.length+' 页。清理恢复缓存不删除正式稿件。</small>'+cache+
   expand('更改存档位置',note('复制全部项目、历史、已入库的手稿及图片并切换。源库保留，未导入的浏览器数据不会迁移。')+setting)+
   (list?expand('管理当前项目页面 · '+items.length,list):'')
 }
 async function run(action,id){
  if(dirty)throw Error('请先保存或撤销当前编辑')
  if(action==='clear'){
   if(!await askAction('清除本标签页的恢复记录？正式存档不受影响。','清除缓存','清除恢复缓存'))return
   resume.clear()
  }else if(action==='legacy'){
   for(const p of await legacy())await importOne(p)
  }else if(action==='clean'){
   const stored=await pages()
   if((await legacy()).some(p=>!stored.some(r=>r.id===p.id&&r.version>=p.version)))throw Error('请先导入旧手稿再清除缓存')
   if(!await askAction('清除当前项目已入库的旧浏览器副本？','清除副本','清除旧页面缓存'))return
   await legacy(true)
  }else if(action==='delete'){
   const p=(await pages()).find(r=>r.id===id)
   if(!p)throw Error('页面不存在')
   if((await legacy()).some(r=>r.id===p.id))throw Error('请先导入并清除旧页面缓存，以免旧手稿再次出现')
   if(!await askAction('永久删除此页及审核记录？\n'+p.url,'永久删除','删除页面'))return
   await pages('delete',{id,version:p.version,confirm:true})
   if(page==='collections'){await collectionDesk.load();render()}
  }else if(action==='migrate'){
   const folder=val('archiveFolder')
   if(!folder)throw Error('请填写本机存档目录')
   if(!await askAction('将所有项目复制到 '+folder+' 并切换存档？当前项目旧手稿将先导入。原库保留。','复制并切换','更改存档位置'))return
   for(const p of await legacy())await importOne(p)
   const result=await api('migrate',{folder,confirm:true,epoch:state.epoch})
   toast('存档已迁移到 '+result.path)
  }
  await settingsDialog('files')
 }
 return {collect,store,run,show}
})()
