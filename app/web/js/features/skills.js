// 扩展工作区：技能版本与反馈（js/features/skills.js，拆分自原 features.js）
function skillsView(){
 const current=byId('skills',project().skill)
 return featureHead('Skills & feedback',pages.skills,group(fbtn('新增反馈','feedback')+fbtn('导入技能','skill','primary')))+
 '<div class="cols">'+panel('<h2>规则与模板</h2>'+note('当前版本 · '+esc(current?.name||'内置写作要求')+'。变更仅对本项目后续新稿生效。')+
 localItems('skills').map(k=>expand(k.name+' · '+k.updated+' · '+(k.passed?k.approved?'已批准':'待批准':'回归失败'),display(k.delta)+display(k.output)+(k.passed&&k.id!==current?.id?fbtn(k.approved?'回退到此版':'批准并启用','activate:'+k.id):''))).join('')+
 (current?fbtn('恢复内置要求','activate:'):'') )+
 panel('<h2>待改进反馈</h2><p>记录重复问题、修订规则和可验证的样例。修订差异需人工审查。</p>'+localItems('feedback').map(f=>expand(f.problem,display(f)+fbtn('用此反馈建立回归','skill:'+f.id))).join(''))+'</div>'
}
