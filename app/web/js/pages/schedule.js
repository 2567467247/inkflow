// Dates are project records, separate from editorial approval and the import week.
const schedule=(()=>{
 let projects=[]
 const origin=id=>pathName(state.projects.find(p=>p.id===id)||project())
 let day='',kind='全部',mode='日历',pages=[],plans=[],items=[]
 const iso=d=>d.toISOString().slice(0,10)
 const shift=(v,n)=>{const d=new Date(v);d.setUTCDate(d.getUTCDate()+n);return iso(d)}
 const start=()=>day.slice(0,7)+'-01'
 const move=n=>{const d=new Date(start());d.setUTCMonth(d.getUTCMonth()+n);return iso(d)}
 const request=(op,rest={})=>api('pages',{project:scope,op,...rest})
 async function load(prev={}){
  projects=[...new Set([scope,...(prev.projects||[]).filter(id=>state.projects.some(a=>a.id===id))])]
  const loaded=await Promise.all(projects.map(project=>Promise.all([
   project===scope?localArchive.collect():api('pages',{op:'list',project}),api('pages',{op:'plans',project})])))
  pages=loaded.flatMap(pair=>pair[0]);plans=loaded.flatMap(pair=>pair[1])
  day=prev.day||pageRules.today();kind=prev.kind||'全部';mode=prev.mode||'日历'
 }
 const tab=(v,op,on)=>btn(v,'plan:'+op+':'+v,on===v?'chosen':'')
 function task(x){
  return '<button class="planTask '+x.kind+'" data-cmd="plan:edit:'+x.index+'"><b>'+x.kind+'</b><span>'+esc(x.name)+(projects.length>1?'<small class="planOrigin">'+esc(origin(x.project))+'</small>':'')+'</span><small>'+esc(x.status)+'</small></button>'
 }
 const contains=(x,v)=>x.start<=v&&x.end>=v
 function pill(hits){
  if(!hits.length)return ''
  const first=hits[0]
  return '<span class="planPill '+first.kind+'"><i>'+icon(first.kind==='Blog'?'edit':'file')+'</i><span>'+esc(first.name)+'</span>'+
   (hits.length>1?'<b>+'+(hits.length-1)+'</b>':'')+'</span>'
 }
 function calendar(list,days){
  const from=pageRules.monday(start()),cells=Math.ceil(((Date.parse(start())-Date.parse(from))/86400000+days.length)/7)*7
  const current=list.filter(x=>contains(x,day))
  return '<div class="planMonth">'+[...'一二三四五六日'].map(n=>'<b>周'+n+'</b>').join('')+
   Array.from({length:cells},(_,i)=>{
    const date=shift(from,i),hits=list.filter(x=>contains(x,date))
    const summary=hits.map(x=>(projects.length>1?origin(x.project)+' · ':'')+x.kind+' · '+x.name+' · '+x.status).join('\n')
    return '<button class="day'+(date===day?' selected':'')+(date.slice(0,7)!==day.slice(0,7)?' outside':'')+'" aria-label="'+date+'，'+hits.length+' 项安排" aria-pressed="'+(date===day)+'" title="'+esc(summary)+'" data-cmd="plan:day:'+date+'"><strong>'+Number(date.slice(-2))+'</strong>'+pill(hits)+'</button>'
   }).join('')+'</div><h3>'+day+' · '+current.length+' 项安排</h3>'+current.map(task).join('')
 }
 function gantt(list,days){
  return '<div class="planScroll"><table class="planGantt"><thead><tr><th>任务与进度</th>'+days.map(date=>'<th>'+Number(date.slice(-2))+'</th>').join('')+'</tr></thead><tbody>'+
   list.map(x=>{
    const l=days.findIndex(date=>contains(x,date)),n=days.filter(date=>contains(x,date)).length
    const pad=v=>v?'<td colspan="'+v+'"></td>':''
    return '<tr><th>'+task(x)+'<small>'+x.start+' 至 '+x.end+'</small></th>'+pad(l)+'<td colspan="'+n+'"><button class="barTask '+x.kind+'" title="'+esc(x.name+' · '+x.status)+'" data-cmd="plan:edit:'+x.index+'"><progress value="'+x.progress+'" max="100"></progress></button></td>'+pad(days.length-l-n)+'</tr>'
   }).join('')+'</tbody></table></div>'+(list.length?'':'<p>本月暂无排期</p>')
 }
 function focusTimeline(){
  const scroll=document.querySelector('.planScroll')
  if(!scroll||scroll.scrollWidth<=scroll.clientWidth)return
  const headers=scroll.querySelectorAll('thead th')
  const cell=headers[Number(day.slice(-2))]
  if(cell)scroll.scrollLeft=cell.offsetLeft-headers[0].offsetLeft-(scroll.clientWidth+headers[0].offsetWidth)/2
 }
 function view(){
  if(mode==='甘特图')requestAnimationFrame(focusTimeline)
  items=[...state.articles.filter(d=>projects.includes(d.project)),...pages.filter(p=>!p.daily)].map((d,index)=>{
   const type=d.week?'Pages':'Blog',p=plans.find(p=>p.project===d.project&&p.kind===type&&p.target===d.id)
   const progress=type==='Blog'?({draft:0,brief:15,approved:30,outline:45,writing:55,review:85,accepted:100}[d.stage]||0):d.approved?100:d.returned?50:d.title?75:25
   return {index,project:d.project,id:d.id,name:type==='Blog'?d.title||d.geoTopic||d.keyword:d.term||d.geoTopic||d.label||d.url,kind:type,progress,status:type==='Blog'?current(d):pageRules.status(d),step:d.approved?3:d.title?2:0,week:d.week,
    start:p?.start||d.week,end:p?.end||(d.week&&shift(d.week,6)),version:p?.version||0}
  })
  const filter=items.filter(x=>kind==='全部'||kind===x.kind).sort((a,b)=>(a.start||'').localeCompare(b.start||''))
  const list=filter.filter(x=>x.end>=start()&&x.start<move(1))
  const backlog=filter.filter(x=>!x.start)
  const days=Array.from({length:Number(shift(move(1),-1).slice(-2))},(_,i)=>shift(start(),i))
  return '<div class="planner">'+featureHead('Calendar','内容排期',group((projects.length>1?btn('仅当前项目','plan:single'):'')+(state.projects.length>1?btn('合并查看','plan:merge','btn','folder'):'')+'<div class="planModes">'+['日历','甘特图'].map(v=>tab(v,'mode',mode)).join('')+'</div>'))+
   '<section class="panel"><div class="group planTools">'+group(btn('上月','plan:prev','btn','back')+'<h2>'+day.slice(0,7)+'</h2>'+btn('下月','plan:next','btn','right')+btn('今天','plan:today'))+
   group(['全部','Blog','Pages'].map(v=>tab(v,'kind',kind)).join(''))+'</div>'+
   '<div class="actions planLegend"><span class="Blog">'+icon('edit')+' Blog</span><span class="Pages">'+icon('file')+' Pages</span><small>本月 '+list.length+' 项 · '+(mode==='日历'?'选择日期查看当天全部任务':'深色部分按生产阶段估算进度')+'</small></div>'+
   (mode==='日历'?calendar(filter,days):gantt(list,days))+
   (backlog.length?'<h3>未排期 · '+backlog.length+'</h3>'+backlog.map(task).join(''):'')+'</section></div>'
 }
 async function run(action,v){
  const x=items[Number(v)]
  if(action==='merge')return dialog('合并查看',state.projects.map(p=>'<label class="check"><input type="checkbox" data-scope="'+esc(p.id)+'" '+(projects.includes(p.id)?'checked':'')+(p.id===scope?' disabled':'')+'>'+esc(pathName(p))+'</label>').join('')+btn('应用视图','plan:apply','primary'))
  if(action==='apply'||action==='single'){
   const selected=action==='single'?[]:[...document.querySelectorAll('#modal [data-scope]:checked')].map(el=>el.dataset.scope)
   await load({day,mode,kind,projects:selected});$('modal').close()
  }
  if(action==='edit'&&x.project!==scope){
   if(!await askAction('切换至 '+origin(x.project)+' 查看或编辑此安排？','切换项目'))return
   const chosen=x
   resetScope(chosen.project)
   await load({day,mode,kind});navigate('schedule')
   const entry=items.find(i=>i.id===chosen.id&&i.kind===chosen.kind)
   if(!entry)throw Error('该安排已变更，请刷新后重试')
   return run('edit',entry.index)
  }
  if(action==='kind')kind=v
  if(action==='mode')mode=v
  if(action==='day')day=v
  if(action==='today')day=pageRules.today()
  if(['prev','next'].includes(action))day=move(action==='prev'?-1:1)
  if(action==='edit'){
   const date=(k,t,val)=>field(k,t,'<input type="date" id="'+k+'" value="'+val+'"><span class="invalid" id="'+k+'-error"></span>')
   return dialog('安排时间','<strong>'+esc(x.kind+' · '+x.name)+'</strong>'+grid(date('planStart','开始日期',x.start||day)+date('planEnd','结束日期',x.end||day))+
    (x.week?'<small>默认使用原排期周。调整具体日期不更改周清单归属。</small>':'')+group(btn('打开稿件','plan:open:'+v)+btn('保存排期','plan:save:'+v,'primary','save')))
  }
  if(action==='open'){
   $('modal').close()
   if(x.kind==='Blog')return openDoc(x.id)
   await collectionDesk.load({week:x.week,id:x.id,step:x.step,layout:4})
   return navigate('collections')
  }
  if(action==='save'){
   const start=val('planStart'),end=val('planEnd')
   if(!end||end<start)issue($('planEnd'),'请选择不早于开始日期的结束日期')
   if(!start)issue($('planStart'),'请选择开始日期')
   if(!start||!end||end<start)return
   const saved=await request('plan',{id:x.id,kind:x.kind,version:x.version,start,end})
   plans=[saved,...plans.filter(p=>p.id!==saved.id)]
   day=start;$('modal').close()
  }
  $('view').innerHTML=view()
  if(action==='day')document.querySelector('.planMonth+h3')?.scrollIntoView({block:'nearest'})
 }
 return {load,view,run,location:()=>({day,kind,mode,projects})}
})()
