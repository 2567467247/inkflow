// 扩展工作区：模型思考模式设置（js/features/thinking.js，拆分自原 features.js）
const thinkingNames={default:'跟随服务商',disabled:'已关闭',enabled:'已开启',minimal:'最低',low:'低',medium:'中',high:'高',xhigh:'特高',max:'最高'}
const outputValue=c=>c.output===undefined?(state.unlimitedWriting?null:4096):c.output
const noBudget=c=>Object.values(c.limits||{}).every(v=>v==null)
function quotaSummary(c){
 const size=outputValue(c)
 return noBudget(c)&&size===null?'本机不限次数、费用与输出长度':
  '次数不限 · '+(noBudget(c)?'费用不限':'已设预算')+' · '+(size===null?'输出由服务商决定':'每次最多 '+size+' Token')
}
function thinkingValue(c,m){
 if(Object.hasOwn(c.thinkingByModel||{},m))return c.thinkingByModel[m]
 return state.legacyThinkingModels?.includes(m)?c.thinking||'default':'default'
}
const thinkingTargets=()=>Object.keys(state.thinkingProfiles||{})
function thinkingPanel(target){
 const c=config(),m=target||model||state.preferredModel||thinkingTargets()[0]||''
 let hint=''
 if(!state.thinkingProfiles)hint='当前后台为旧版，请在任务结束后重启工作台，重新连接模型。'
 else if(!thinkingTargets().length)hint='识别模型后，可逐个设置思考模式和强度。'
 else if(c.provider&&c.provider!==state.host)hint='请先在用量与限额中切换到当前服务商。'
 const summary=hint?'<p>'+hint+'</p>':'<div class="thinking-summary"><span>'+icon('model')+' '+esc(m)+'</span><b>思考 · '+thinkingNames[thinkingValue(c,m)]+'</b></div>'
 return '<section class="panel thinking-settings" id="thinkingPanel" data-target="'+esc(m)+'"><div class="group"><h2>模型写作设置</h2>'+
  (hint?'':fbtn('调整思考模式','openThinking','btn','mode'))+'</div>'+summary+
  (!hint&&!state.models.length?'<p>使用上次识别的模型目录，仅可调整设置。写作前请重新连接并测试模型。</p>':'')+
  '<p>'+esc(pathName(project()))+' · '+quotaSummary(c)+'</p></section>'
}
function showThinkingTarget(m){
 if($('thinkingPanel'))$('thinkingPanel').outerHTML=thinkingPanel(m)
}
function thinkingDialog(){
 const m=$('thinkingPanel')?.dataset.target||model||state.preferredModel||thinkingTargets()[0]
 dialog('模型写作设置',
  (thinkingTargets().length>10?'<div class="modelSearch">'+icon('search')+'<input id="targetQuery" type="search" aria-label="查找设置对象" placeholder="搜索模型名称"><small id="targetCount" role="status"></small></div>':'')+
  label(choiceLabel('models','设置对象'),selectKey('thinkingTarget',thinkingTargets().map(k=>[k,k]),m))+
  '<small>按项目和模型独立保存。更改设置对象不会切换写作模型。</small>'+
  '<div id="thinkingFields" class="stack"></div>'+
  '<h3>项目用量</h3><p>'+quotaSummary(config())+'</p>'+
  (noBudget(config())&&outputValue(config())===null?'':check('removeCaps','取消本项目所有模型的六项费用上限和单次写作输出上限',false))+
  note('仅影响新提交的写作任务。连接测试独立运行。思考可能增加用时和费用。')+
  group(fbtn('保存写作设置','saveThinking','primary','save')+btn('取消','close')))
 renderThinkingFields()
}
function filterThinkingTargets(){
 const box=$('thinkingTarget'),query=val('targetQuery').toLowerCase().split(/\s+/)
 const matches=thinkingTargets().filter(m=>query.every(t=>m.toLowerCase().includes(t)))
 const prior=box.value
 for(const option of box.options)option.hidden=!matches.includes(option.value)
 $('targetCount').textContent=matches.length?'匹配 '+matches.length+' 个':'无匹配'
 const empty=!matches.length
 box.disabled=empty
 $('thinkingFields').hidden=empty
 document.querySelector('[data-cmd="x:saveThinking"]').disabled=empty
 if(!empty&&!matches.includes(prior)){
  box.value=matches[0]
  renderThinkingFields()
 }
}
function renderThinkingFields(){
 const m=val('thinkingTarget'),p=state.thinkingProfiles[m],effort=thinkingValue(config(),m)
 const mode=['default','disabled'].includes(effort)?effort:'enabled'
 const modes=[['default','跟随服务商'],['enabled','开启']]
 if(p.canDisable)modes.push(['disabled','关闭'])
 const levels=p.levels.length?p.levels.map(k=>[k,thinkingNames[k]+' · '+k]):[['enabled','模型自动决定']]
 $('thinkingFields').innerHTML=grid(label(choiceLabel('thinkingMode','思考模式'),selectKey('thinkingMode',modes,mode))+
  label(choiceLabel('thinkingEffort','思考强度'),selectKey('thinkingEffort',levels,mode==='enabled'?effort:'high')))+
  '<div id="thinkingTip" role="status"></div>'
 updateThinkingHint()
}
function updateThinkingHint(){
 const p=state.thinkingProfiles[val('thinkingTarget')],mode=val('thinkingMode')
 $('thinkingEffort').disabled=mode!=='enabled'||p.levels.length<=1
 const tips=[]
 if(!p.canDisable)tips.push('该模型始终开启思考，服务商不提供关闭选项。')
 if(!p.levels.length)tips.push('该模型不提供独立的强度档位。')
 if(mode==='default')tips.push('不发送思考参数，沿用服务商的默认策略。')
 else if(mode==='disabled')tips.push('请求关闭思考。')
 else if(p.levels.length)tips.push('写作时请求使用「'+thinkingNames[val('thinkingEffort')]+'」强度。')
 if(p.uncertain)tips.push('此模型的能力尚未确认。兼容参数可能被忽略或拒绝，遇到错误可改为「跟随服务商」。')
 $('thinkingTip').textContent=tips.join('')
}
