// 扩展工作区：用量、预算与模型价表（js/features/billing.js，拆分自原 features.js）
const limitNames={single:'单次',article:'单篇',batch:'批次',project:'项目累计',day:'项目每日',month:'项目每月'}
const priceNames={in:'输入 / 千 Token',out:'输出 / 千 Token',cache:'缓存 / 千 Token',fee:'每次固定费用'}
const yuan=v=>v==null?'待核':'¥'+Number((v/1e6).toFixed(6))
function priceForm(k){
 const prices=config().prices?.[k]||{}
 return grid(Object.entries(priceNames).map(([key,t])=>input('price'+key,t,prices[key]==null?'':prices[key]/1e6)).join(''))
}
function billingView(){
 const c=config(),list=localItems('bills')
 const total=status=>list.filter(b=>status.includes(b.status)).reduce((v,b)=>v+(b.cost||0),0)
 const metrics=[['已结及按用量估算',yuan(total(['paid','estimated']))],['执行与待核预留',yuan(total(['pending','unknown']))],['待核请求',list.filter(b=>b.status==='unknown').length+' 笔']]
 if(c.provider&&c.provider!==state.host&&!state.models.length)return featureHead('Usage & limits',pages.billing)+block(note(esc(c.provider)+' · '+quotaSummary(c)+'。连接原服务后可修改预算与价表。')+btn('前往模型连接','model','primary'))
 if(c.provider&&c.provider!==state.host)return featureHead('Usage & limits',pages.billing)+block(
  note('项目原接收方为 '+esc(c.provider)+'，当前接收方为 '+esc(state.host)+'。切换后保留预算、历史账目和原服务配置。请重新核对目标服务的价表与分工。')+
  fbtn('确认切换至当前服务','changeProvider','primary'))
 return featureHead('Usage & limits',pages.billing,fbtn('保存限额','saveBudget','primary'))+
 '<div class="grid">'+metrics.map(([t,v])=>panel('<p>'+t+'</p><div class="big">'+v+'</div>')).join('')+'</div>'+
 '<div class="cols">'+panel('<h2>预算上限 · 人民币</h2><p>留空为不限，0 只允许已知零费用。设限后，未知价格或范围内的未知账目会阻断请求。</p>'+
 grid(Object.entries(limitNames).map(([k,t])=>input('cap'+k,t,c.limits?.[k]==null?'':c.limits[k]/1e6)).join('')+input('concurrency','并发 1–8',c.concurrency||2)+input('output','单次输出 Token · 默认不限，预算预留时填写',outputValue(c)??''))+
 (state.thinkingLevels?group(fbtn('清空费用和输出上限','clearCaps')+'<small>保存限额后生效</small>')+'<p>调用次数不限。设置预算时须同时指定输出上限，以便预留费用。并发只影响同时处理的任务数。</p>':''))+
 panel('<h2>模型价表</h2>'+label('选择模型',selectKey('priced',[['','不修改价表'],...state.models.map(m=>[m,m])]))+'<div id="priceFields">'+priceForm('')+'</div>'+note('预留按输入字节加余量、最大输出与固定费用保守估算。实际账单请逐笔核对，未知受理持续占用预留。'))+'</div>'+
 block('<h2>请求明细</h2>'+list.map(b=>'<div class="row"><div class="maintext"><b>'+esc(b.model+' · '+b.step)+'</b><p>'+esc(b.date+' · '+b.batch+' · '+b.host)+'</p>'+expand('用量和预留依据',display(b))+'</div><span>'+({paid:'账单实付',estimated:'用量折算',unknown:'待核',pending:'预留',rejected:'拒绝'})[b.status]+' · '+yuan(b.cost)+'</span>'+(b.status!=='pending'?fbtn('核账','settle:'+b.id):'')+'</div>').join(''))
}
