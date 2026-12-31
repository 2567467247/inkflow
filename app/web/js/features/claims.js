// 扩展工作区：证据台账与说法核对（js/features/claims.js，拆分自原 features.js）
function claimsView(){
 const matches=localItems('articles').filter(d=>d.claims.some(c=>!chosenSource||c.sources.includes(chosenSource)))
 return featureHead('Claim ledger',pages.claims,chosenSource?fbtn('返回知识库','clearSource'):'')+
 block(label('筛选核验状态',select('evidenceStatus',['全部','待核实','部分核实','已核实','冲突']))+'<p id="evidenceCount">'+matches.length+' 篇相关稿件 · '+esc(byId('sources',chosenSource)?.name||'全部来源')+'</p>'+matches.map(d=>panel('<h3>'+esc(d.title||d.keyword)+'</h3>'+d.claims.filter(c=>!chosenSource||c.sources.includes(chosenSource)).map(c=>'<div data-evidence="'+esc(c.status)+'">'+fbtn(esc(c.place+' · '+c.claim+' / '+c.status),'locate:'+d.id+':'+c.place,'accent')+display(c.sources.map(k=>byId('sources',k)?.name+' · v'+byId('sources',k)?.version+'　'+c.quotes[k]).join('\n'))+'</div>').join(''))).join(''))
}
function claimDialog(id,loc){
 const c=active.claims.find(c=>c.id===id)||{}
 const place=c.place||loc||'标题'
 dialog('核对说法',label('位置',select('place',['标题',...active.parts.map((_,i)=>String(i+1))],place))+
 (place!=='标题'?expand('查看本节与模块',contentView([active.headings?.[+place-1],active.parts[+place-1],active.blocks?.[+place-1]])):'')+
 area('claim','原文中的准确片段',c.claim||(place==='标题'?active.title:active.parts[+place-1]),2)+
 grid(label('状态',select('claimStatus',['待核实','部分核实','已核实','冲突'],c.status))+label('风险',select('risk',['普通','高风险'],c.risk)))+
 '<p>从已绑定版本中复制原文。每份资料填写一段摘录，留空表示不引用。</p>'+
 active.sources.map(k=>{const s=byId('sources',k);return expand(s.name+' · v'+s.version,display(s.text))+area('q'+k,'支持片段',c.quotes?.[k],2)}).join('')+
 fbtn('记录核验','saveClaim:'+(id||''),'primary'))
}
