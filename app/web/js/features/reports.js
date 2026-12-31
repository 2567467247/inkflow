// 扩展工作区：SEO / GEO 研究报告（js/features/reports.js，拆分自原 features.js）
function reportView(r,collect=false){
 const pages=r.pages.map((p,i)=>expand(p.title||p.url,
   '<p>'+esc([p.type||'未分类',(p.characters??'未知')+' 字符','主词 '+(p.mentions??'未知')+' 次'].join(' · '))+'</p>'+display(p.url)+
   display(p.headings.join('\n'))+display(p.excerpt)+(collect?fbtn('将摘录存入知识库','collect:'+r.id+':'+i):''))).join('')
 return '<p>'+esc([r.mode,r.market,r.language,r.date].filter(Boolean).join(' · '))+'</p>'+
  '<p>AI 回答样本 · '+esc(r.observed)+'　检索 '+r.calls+' 次，'+r.spent+' 分</p>'+
  (r.errors.length?note(esc(r.errors.join(' / '))):'')+(r.text?display(r.text):'')+pages+
  (r.questions?.length?expand('用户问题与出处',r.questions.map(q=>display([q.question,...q.urls].join('\n'))).join('')):'')+
  (r.gaps?.length?expand('待调查的内容缺口',note('以下原问仅出现于部分样本，需核对同义表达和回答质量，再补充一手证据。')+display(r.gaps.join('\n'))):'')+
  expand('范围及引用编号',display({编号:r.id,允许外发:r.external,采集范围:r.range}))
}
function reportsView(){
 const modes=['本地','指定来源','标准研究','深度研究','导入报告','混合研究']
 return featureHead('Research',pages.reports)+
 '<div class="cols">'+panel('<h2>新研究</h2>'+grid(label('模式',select('researchMode',modes))+input('term','查询词')+input('market','市场','中国')+input('language','语言','zh-CN'))+
 area('material','本地资料或导入报告')+input('date','原报告日期（导入必填）')+
 area('urls','指定公开 HTTPS 来源，每行一条','',2)+grid(input('allow','仅允许域名，逗号分隔')+input('deny','排除域名')+input('limit','最多网页数（0–20）','5')+input('cap','搜索费用上限（分）','0'))+
 note('搜索服务 · '+esc(state.search||'未配置')+'，每次 '+esc(state.searchCost)+' 分。仅外发查询、语言和市场。指定网页按原地址读取。')+
 check('internet','本次授权联网并使用上述预算')+check('shareReport','允许在选用后随写作请求外发报告')+fbtn('生成研究记录','research','primary'))+
 panel('<h2>可复用报告</h2>'+localItems('reports').map(r=>expand(r.query+' · '+r.date,reportView(r,true))).join('')+'<p>创建或编辑文章时可按原研究日期选用。没有真实回答样本时标记为未观测。</p>')+'</div>'
}
