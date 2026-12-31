// 扩展工作区：模型调度（模型组合与项目覆盖）（js/features/routing.js，拆分自原 features.js）
const modesList=['plan','outline','write','review'],roleLabels=['P04 方案','P08 大纲','P09 正文','P11 统稿']
const pickModel=(id,v)=>selectKey(id,[['','跟随上级'],...state.valid.map(k=>[k,k])],v)
const routesUI=(id,values={})=>grid(modesList.map((k,i)=>label(roleLabels[i],pickModel(id+k,values[k]))).join(''))
const routesValue=id=>Object.fromEntries(modesList.map(k=>[k,val(id+k)]))
function routingView(){
 const c=config()
 return featureHead('Model routing',pages.routing,fbtn('保存分工','saveRoute','primary'))+thinkingPanel()+
 '<div class="cols">'+panel('<h2>模型组合</h2>'+label('默认组合',select('preset',state.presets,c.preset||'均衡'))+'<div id="presetRoles">'+routesUI('role',c.presets?.[c.preset])+'</div>'+note('先在模型连接页逐个测试。未配置的步骤沿用当前模型，组合可分别保存。'))+
 panel('<h2>项目覆盖</h2>'+routesUI('projectRole',c.routes)+label('备用模型 · 仅限明确限流',selectKey('backup',[['','关闭自动切换'],...state.valid.map(m=>[m,m])],c.backup))+
 '<p>单次 → 文章 → 项目 → 组合 → 当前模型。备用只限同一接收方且已验证文本能力的模型，最多一次。受理未知不转发。</p>')+'</div>'
}
