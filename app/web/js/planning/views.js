// Read-only views for task setup, mapping and weekly planning.
const planningView=(()=>{
 const b=(text,cmd,cls='btn',pic='')=>btn(text,'kw:'+cmd,cls,pic)
 const ic=(text,cmd,pic)=>iconButton(text,'kw:'+cmd,pic)
 const pageTypes=['集合页','详情页','Blog','内容页']
 const levels=['P0','P1','P2','P3']
 const names=['页面范围','词根建议','导入词表','映射复核','页面规划']
 const fields={seed:'来源词根',seo:'关键词',geo:'提示词',volume:'搜索量',kd:'KD',intent:'搜索意图',url:'目标 URL',label:'目标页面',rank:'排名',current:'现网 URL',priority:'优先级',placement:'用途',topic:'主题',tier:'分层',cluster:'分组',topicVolume:'主题量',visibility:'可见度',mention:'品牌提及',rivals:'竞对提及',clicks:'点击',impressions:'曝光',ctr:'CTR',date:'日期'}
 const meta={title:'Title',description:'Description',keywords:'Keywords',url:'建议 URL',h1:'H1'}
 const opt=(v,t,on)=>'<option value="'+esc(v)+'" '+(on?'selected':'')+'>'+esc(t)+'</option>'
 const line=(title,actions='')=>'<div class="group"><h2>'+esc(title)+'</h2>'+actions+'</div>'
 const empty=s=>'<div class="kwEmpty">'+esc(s)+'</div>'
 function index(tasks){
  return heading('Keyword planning','关键词规划',pathName(project()),group(b('内容排期','calendar','btn','clock')+b('新建规划','new','primary','plus')))+
   (tasks.length?'<section class="kwCard">'+tasks.map(t=>'<div class="kwTask"><button data-cmd="kw:open:'+t.id+'"><strong>'+esc(t.name)+'</strong><small>'+esc(t.mode==='site'?'从网站开始':'从表格开始')+' · '+t.count+' 个页面 · '+esc(t.updated.slice(0,10))+'</small></button><span>'+names[t.step]+'</span>'+ic('复制任务','copy:'+t.id,'duplicate')+ic('打开任务','open:'+t.id,'right')+'</div>').join('')+'</section>':
    '<section class="kwCard kwIntro"><div>'+icon('list')+'<h2>从哪里开始规划？</h2><p>选择网站页面寻找机会，或直接导入已有的关键词和提示词。</p></div>'+group(b('从网站开始','new:site','primary','globe')+b('从表格开始','new:table','btn','table'))+'</section>')
 }
 function headingBar(t,s){
  return '<div class="kwHead"><div>'+b('全部任务','tasks','kwBack','back')+'<h1>'+esc(t.name)+'</h1><small>'+esc(project().name)+' · '+t.pages.length+' 页 · '+t.items.length+' 条'+(t.method?' · '+esc(t.method):'')+'</small></div>'+
   group(ic('导出 Excel','excel','download')+ic('复制任务','copy:'+t.id,'duplicate')+ic('内容排期','calendar','clock')+b('新建规划','new','btn','plus'))+'</div>'+
   '<div class="kwSteps">'+names.map((n,i)=>t.mode==='table'&&i<2?'':'<button data-cmd="kw:step:'+i+'" aria-current="'+(i===s.step?'step':'false')+'" '+(i>t.step?'disabled':'')+'><span>'+String(i+(t.mode==='table'?-1:1)).padStart(2,'0')+'</span>'+n+'</button>').join('')+'</div>'+
   (t.stale&&s.step===4?note('上游资料已修改，请在映射复核中重新分析受影响的页面。'):'')
 }
 function action(stage,title,local){
  return group(b(local,'local:'+stage,model?'btn':'primary')+(model?b(title,'ai:'+stage,'primary','model'):stage==='mapping'?'':'<small>连接模型后可用 AI 建议</small>'))
 }
 function brandFields(t){
  const markets=['US','GB','CA','AU','DE','FR','ES','IT','JP','CN','HK','TW','KR','BR','MX','PT','NL','BE','CH','AT','NZ','SG','IN','AE','SA','IE','ZA','PL','SE','DK','NO','FI','CZ','GR','IL','MY','ID','PH','TH','VN','TR','AR','CL','CO','PE']
  const names=new Intl.DisplayNames(['zh-CN'],{type:'region'})
  return '<div class="kwBrand">'+label('品牌资料',brandOptions(t.brand))+ic('新增品牌','brand:new','plus')+ic('编辑品牌','brand:edit','edit')+'</div>'+
   grid(label('内容语言',select('kwLang',languages,t.language||'英语'))+label('目标市场',selectKey('kwMarket',[['','网站默认 · 无地区前缀'],...markets.map(m=>[m,names.of(m)+' · '+m])],t.market??'US')))
 }
 function setup(t,s){
  const cat=t.catalog||[]
  return '<section class="kwCard stack">'+line('品牌与网站',b('读取 Sitemap','discover','btn','globe'))+brandFields(t)+
   (t.partial?note('站点地图未完整读取，可手动补充页面。'):'')+
   (cat.length?'<div class="kwTypes">'+pageTypes.map((k,n)=>'<label><input type="checkbox" data-cat="'+n+'">'+k+' <small>'+cat.filter(p=>p.type===k).length+'</small></label>').join('')+'</div>'+
   '<div class="actions"><input type="search" id="kwSearchSite" placeholder="按目录或网址筛选">'+b('全选结果','all')+b('取消选择','none')+'<strong id="kwPicked"></strong></div><div id="kwSiteList"></div>':'')+
   label('自选页面 · 每行一个网址','<textarea id="kwUrls" rows="4" placeholder="https://…">'+esc(t.pages.filter(p=>p.url&&!cat.some(c=>c.url===p.url)).map(p=>p.url).join('\n'))+'</textarea>')+
   group(b('仅用网址继续','urls')+b('读取所选页面','read','primary','right'))+'</section>'
 }
 function roots(t){
  const words=(t.roots||'').split('\n').filter(Boolean),groups=t.rootGroups||[]
  const total=Math.ceil(words.length/5),batch=Math.min(t.batch||0,Math.max(0,total-1))
  const stats=[['整理前',t.rawRoots??0],['可用词根',words.length],['主题组',groups.length]]
  return '<section class="kwCard stack kwRoots">'+line('词根池',action('roots','生成词根','提取页面主题'))+
   '<details><summary>已选 '+t.pages.length+' 页 · '+t.pages.filter(p=>p.read!=='已读取').length+' 页未完整读取</summary>'+t.pages.map(p=>'<p>'+esc(p.label)+' · '+esc(p.read||'仅网址')+'</p>').join('')+'</details>'+
   '<div class="kwStats">'+stats.map(([k,n])=>'<span><b>'+n+'</b>'+k+'</span>').join('')+'</div>'+
   '<div class="kwRootGrid"><div><h3>按主题分组</h3><div class="kwTopics">'+(groups.map((g,n)=>'<details><summary>'+esc(g.topic)+' <small>'+g.terms.length+' 词</small></summary><p>'+esc(g.terms.join(' · '))+'</p>'+b('复制本组','group:'+n)+'</details>').join('')||empty('生成或整理后显示主题'))+'</div></div>'+
   '<div><h3>编辑词根</h3><textarea id="kwRoots" rows="7" placeholder="每行一个产品词或品牌词">'+esc(t.roots)+'</textarea>'+group(b('整理词根池','organize')+(model?b('AI 精简与补全别名','optimize'):'')+ic('复制全部词根','copyRoots','duplicate'))+'</div></div>'+
   (total?'<div class="kwBatch">'+line('分批拓词','<small>每批 5 个 · 第 '+(batch+1)+' 批 / 共 '+total+' 批</small>')+
   '<progress value="'+(batch+1)+'" max="'+total+'"></progress><p>'+esc(words.slice(batch*5,batch*5+5).join(' · '))+'</p>'+
   group(ic('上一批','batch:prev','back')+b('复制本批','copyBatch','btn','duplicate')+ic('下一批','batch:next','right')+'<a class="btn" href="https://www.semrush.com/analytics/keywordmagic/" target="_blank" rel="noopener noreferrer">打开 Semrush ↗</a>')+'</div>':'')+
   group(b('继续导入','next','primary','right'))+'</section>'
 }
 function imports(t){
  const table=t.mode==='table'
  return '<section class="kwCard stack">'+line('导入关键词或提示词',t.items.length?b('查看 '+t.items.length+' 条','step:3'):'')+
   (table?'<details><summary>品牌、站点与语言 · 可选</summary>'+brandFields(t)+input('kwSite','站点 · 用于补全相对路径',t.site||'')+'</details>':'')+
   '<label class="kwFile">'+icon('upload')+'<strong>选择或拖入多份拓词表</strong><small>支持 Semrush Keywords、Excel、CSV 和 TSV，跨文件自动去重</small><input id="kwFiles" type="file" multiple accept=".xlsx,.csv,.tsv,.txt"></label>'+
   '<textarea rows="6" id="kwPaste" placeholder="也可以在这里粘贴数据，第一行保留表头。支持单列提示词。"></textarea>'+
   '<details><summary>GSC 数据 · 可选'+(t.gsc?' · '+Object.keys(t.gsc).length+' 页':'')+'</summary><div class="stack">'+input('kwPeriod','数据日期范围',t.period||'')+'<input id="kwGfile" type="file" multiple accept=".xlsx,.csv,.tsv"><textarea rows="3" id="kwGpaste" placeholder="粘贴网页、点击、曝光、CTR、平均排名"></textarea>'+b('识别 GSC 表头','preview:gsc')+'</div></details>'+
   group(b('识别表头','preview:ingest','primary','right'))+'</section>'
 }
 function columns(tabs){
  return tabs.map((t,k)=>'<details '+(k?'':'open')+'><summary>'+esc(t.source.name)+' · '+esc(t.sheet)+'</summary>'+
   '<label class="check"><input id="kwUse'+k+'" type="checkbox" '+(t.use?'checked':'')+'>导入此表</label>'+
   t.headers.map((h,i)=>!h&&!t.sample[i]?'':'<label class="kwColumn"><span>'+esc(h||'列 '+(i+1))+'<small>'+esc(String(t.sample[i]||'').slice(0,50))+'</small></span><select data-col="'+i+'" data-tab="'+k+'">'+opt('','保留原列',!t.fields[i])+Object.entries(fields).map(([key,v])=>opt(key,v,t.fields[i]===key)).join('')+'</select></label>').join('')+'</details>').join('')+b('确认导入','import','primary')
 }
 function filters(t,s){
  return '<div class="kwFilters"><input type="search" id="kwSearch" placeholder="搜索关键词、主题、来源" value="'+esc(s.q)+'">'+
   selectKey('kwLevel',[['','优先级'],...levels.map(v=>[v,v])],s.level,'优先级')+
   selectKey('kwIntent',[['','搜索意图'],...[...new Set(t.items.map(i=>i.intent).filter(Boolean))].map(v=>[v,v])],s.intent,'搜索意图')+
   selectKey('kwStatus',[['','全部状态'],['conflict','待复核'],['unassigned','未分配'],['mismatch','现网错位'],['selected','已选用']],s.status,'状态')+'</div>'
 }
 function results(t,s){
  const mapping=s.step===3
  const geoOnly=mapping?!t.items.some(i=>i.kind==='seo'):s.tab==='geo'
  const metrics=geoOnly?['visibility','mention','rivals']:['volume','kd','rank']
  const pages=new Map(t.pages.map(p=>[p.id,p]))
  const rows=t.items.filter(i=>(mapping||i.page===s.pid&&i.kind===s.tab)&&(!s.level||i.priority===s.level)&&(!s.intent||i.intent===s.intent)&&
   (!s.status||(s.status==='conflict'?i.conflict||i.suggested:s.status==='unassigned'?!i.page:s.status==='mismatch'?i.current&&i.current!==pages.get(i.page)?.url:i.selected))&&
   (!s.q||[i.text,i.topic,i.cluster,i.origin,i.source,i.intent,pages.get(i.page)?.label].join(' ').toLowerCase().includes(s.q.toLowerCase())))
  const count=Math.max(1,Math.ceil(rows.length/12))
  s.n=Math.min(s.n,count-1)
  return (rows.length?'<div class="kwScroll"><table class="kwTable"><thead><tr><th>'+(mapping?'词条 / 用途':'选用')+'</th>'+(mapping?'<th>目标页面</th>':'<th>词条 / 用途</th>')+'<th>优先级</th>'+metrics.map(k=>'<th>'+fields[k]+'</th>').join('')+'</tr></thead><tbody>'+
   rows.slice(s.n*12,s.n*12+12).map(i=>{
    const id=i.id,edit='<td><button data-cmd="kw:edit:'+id+'"><strong>'+esc(i.text)+'</strong><small>'+esc([mapping?i.kind.toUpperCase():'',i.placement,i.intent,i.tier,i.topic,i.conflict||i.suggested?'待复核':''].filter(Boolean).join(' · ')||'编辑')+'</small></button></td>'
    return '<tr class="'+(i.selected?'isPicked':'')+'">'+(mapping?edit+'<td>'+b(esc(pages.get(i.page)?.label||'待分配'),'edit:'+id,'kwPlain')+'</td>':'<td><input type="checkbox" data-pick-term="'+id+'" aria-label="选用 '+esc(i.text)+'" '+(i.selected?'checked':'')+'></td>'+edit)+
    '<td><span class="kwLevel">'+esc(i.priority||'—')+'</span></td>'+metrics.map(k=>'<td>'+esc(i[k]??'—')+'</td>').join('')+'</tr>'
   }).join('')+'</tbody></table></div>':empty('没有符合条件的词条'))+
   '<div class="group kwPager"><small>'+rows.length+' 条 · 每页 12 条</small>'+group(ic('上一页','prev','back')+'<small>'+(s.n+1)+' / '+count+'</small>'+ic('下一页','more','right'))+'</div>'
 }
 function mapping(t,s){
  const pending=t.items.filter(i=>!i.page).length
  return '<section class="kwCard stack kwMapping">'+line('关键词映射',group(b('新增页面','add')+ic('补充词条','extra','plus')))+
   '<div class="group"><small>'+t.items.length+' 条 · '+pending+' 条待分配 · '+t.items.filter(i=>i.conflict||i.suggested).length+' 条待复核</small>'+action('mapping','智能匹配','本地匹配')+'</div>'+
   filters(t,s)+'<div id="kwResults">'+results(t,s)+'</div><div class="group"><small>点击词条调整归属、优先级与内链</small>'+action('plan','生成页面规划','本地规划')+'</div></section>'
 }
 function targets(t,s){
  const counts=new Map(t.pages.map(p=>[p.id,{seo:0,geo:0}]))
  for(const i of t.items)if(counts.has(i.page))counts.get(i.page)[i.kind]++
  return [...t.pages].sort((a,b)=>(a.priority||'P3').localeCompare(b.priority||'P3')).filter(p=>(p.label+' '+p.url).toLowerCase().includes(s.find.toLowerCase())).map(p=>{
   const c=counts.get(p.id)
   return '<button class="kwTarget '+(p.id===s.pid?'active':'')+'" data-cmd="kw:page:'+p.id+'"><strong>'+esc(p.label)+'</strong><small>'+esc(p.priority||'—')+' · '+[c.seo?c.seo+' SEO':'',c.geo?c.geo+' GEO':'',p.scheduled?'已排期':p.week?'草案':'',!p.url?'待建':''].filter(Boolean).join(' · ')+'</small></button>'
  }).join('')||empty('暂无页面')
 }
 function board(t,s){
  const p=t.pages.find(a=>a.id===s.pid)||t.pages[0]
  if(!p)return empty('请先在映射复核中添加页面')
  s.pid=p.id
  const items=t.items.filter(i=>i.page===p.id), chosen=items.filter(i=>i.selected).sort((a,b)=>Number(!!b.main)-Number(!!a.main))
  const seo=items.filter(i=>i.kind==='seo').length,geo=items.length-seo
  if(!seo)s.tab='geo'
  else if(!geo)s.tab='seo'
  const weekly=t.pages.filter(a=>a.week===s.week)
  const links=t.items.filter(i=>i.links?.includes(p.id)).map(i=>[i.text,t.pages.find(a=>a.id===i.page)])
  const g=t.gsc?.[p.url]
  return '<div class="kwStrip group">'+group('<strong>周排期</strong><input aria-label="选择排期周" id="kwWeek" type="date" value="'+esc(s.week)+'"><small>'+weekly.length+' 页 · '+weekly.filter(a=>a.scheduled).length+' 已确认</small>')+group(b('查看本周','weekly')+b('确认并排期','confirm','primary'))+'</div>'+
   '<div class="kwBoard"><aside class="kwCard">'+line('目标页面 '+t.pages.length,ic('新增页面','add','plus'))+'<input id="kwFind" value="'+esc(s.find)+'" type="search" placeholder="搜索页面 / URL"><div id="kwTargets">'+targets(t,s)+'</div></aside>'+
   '<section class="kwCard kwPool">'+line(p.label,ic('编辑页面','pageEdit','edit'))+'<small>'+esc(p.url||'待建页面')+'</small>'+
   '<p class="kwReason">'+esc([p.priority,p.reason,g?'点击 '+g.clicks+' · 曝光 '+g.impressions:''].filter(Boolean).join(' · '))+'</p>'+
   (seo?'<details><summary>TDKU 与 H1 建议</summary>'+Object.entries(meta).map(([k,v])=>'<p><b>'+v+'</b> '+esc(p.meta?.[k]||'—')+'</p>').join('')+b('编辑建议','pageEdit')+'</details>':'')+
   (links.length?'<details><summary>内链建议 '+links.length+'</summary>'+links.map(([a,to])=>'<p>'+esc(a)+' → '+esc(to?.url||to?.label||'待分配')+'</p>').join('')+'</details>':'')+
   '<div class="kwTabs">'+(seo?b('SEO 关键词 '+seo,'tab:seo',s.tab==='seo'?'active':''):'')+(geo?b('GEO 提示词 '+geo,'tab:geo',s.tab==='geo'?'active':''):'')+ic('补充词条','extra','plus')+'</div>'+filters(t,s)+'<div id="kwResults">'+results(t,s)+'</div></section>'+
   '<aside class="kwCard kwSelection">'+line('本页选用','<small>'+chosen.filter(i=>!i.main).length+' / 20</small>')+
   ['seo','geo'].map(k=>{
    const selected=chosen.filter(i=>i.kind===k)
    return selected.length?'<h3>'+(k==='seo'?'关键词':'提示词')+' · '+selected.length+'</h3>'+selected.map(i=>'<div class="kwPick">'+b(esc(i.main?'主词':i.priority||'—'),'edit:'+i.id,'kwPlain')+'<span>'+esc(i.text)+'</span>'+ic('移除 '+i.text,'toggle:'+i.id,'cross')+'</div>').join(''):''
   }).join('')+
   (chosen.length?'':empty('勾选本次要使用的词条'))+
   (p.scheduled?'<p>已排期 · '+esc(p.day||p.week)+'</p>':label('指定日期 · 可选','<input id="kwDay" type="date" value="'+esc(p.day||'')+'">')+b(p.week?'更新本页排期':'加入周草案','saveWeek','primary')+(p.week?b('移出周草案','unweek'):'') )+'</aside></div>'
 }
 return {index,headingBar,setup,roots,imports,columns,mapping,board,targets,results,meta,fields,b,ic,levels,pageTypes,names}
})()
