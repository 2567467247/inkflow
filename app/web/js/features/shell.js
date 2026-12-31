// 扩展工作区：共享状态、视图入口与通用表单辅助（js/features/shell.js，拆分自原 features.js）
// Additional workspaces share the app's command dispatcher and version checks.
let scope=localStorage.project||'default',offset=0,sourceQuery='',sourcePage=0,chosenSource='',pendingImport={},inspected=[],skillDraft='',historyRows=[]
const pages={seo:'SEO 诊断',brands:'品牌信息',brandReport:'品牌定位报告',projects:'项目与资产',sources:'知识库',reports:'SEO / GEO 研究',claims:'证据台账',billing:'用量与限额',routing:'模型调度',skills:'技能与反馈'}
const fbtn=(title,cmd,style='btn',svg=undefined)=>btn(title,'x:'+cmd,style,svg)
const localItems=k=>state[k].filter(x=>x.project===scope)
const project=()=>state.projects.find(p=>p.id===scope)||state.projects.find(p=>p.id==='default')
const pathName=p=>[p.brand,p.site,p.name].join(' / ')
const config=()=>state.settings.find(x=>x.id===scope)||{}
const byId=(key,id)=>state[key].find(v=>v.id===id)
const label=(title,html)=>'<label class="field">'+title+html+'</label>'
const check=(id,t,on)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'>'+esc(t)+'</label>'
const val=id=>$(id)?.value.trim()||''
const checked=id=>!!$(id)?.checked
const display=v=>contentView(v)
const expand=(t,s)=>'<details><summary>'+esc(t)+'</summary>'+s+'</details>'
const grid=s=>'<div class="fields">'+s+'</div>'
const block=s=>'<div class="stack section">'+s+'</div>'
const selectKey=(id,opts,v,name='')=>'<select '+(name?'aria-label="'+esc(name)+'" ':'')+'id="'+id+'">'+choiceList(opts.map(([k,t])=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(t)+'</option>').join(''))+'</select>'
const featureHead=(en,title,act='')=>heading(en,title,pathName(project()),act)
function featureView(){
 if(page==='brandReport')return brandReport.view()
 return ({seo:diagnosticsView,brands:brandsView,projects:projectsView,sources:sourcesView,reports:reportsView,claims:claimsView,billing:billingView,routing:routingView,skills:skillsView})[page]()
}
async function manage(op,data={},stay=false){
 const r=await api('manage',{...data,op,project:scope})
 await refresh()
 if(stay)return r
 $('modal').close()
 if(page==='article')openDoc(active.id)
 else render()
 toast('已保存到本机')
 return r
}
function resetScope(id){
 scope=id;localStorage.project=id;selected.clear();pendingImport={};active=null;rows=[];inspected=[];skillDraft='';promptValue='';sourcePage=offset=0;sourceQuery='';chosenSource='';$('modal').close();navigate('home')
}
function modeFields(d={}){
 return label('执行模式',select('flowMode',state.modes,d.mode||state.modes[0]))+
 '<div id="customStops" '+(d.mode==='自定义'?'':'hidden')+'>'+check('stopOutline','确认大纲后再继续',d.stops?.includes('outline'))+'</div>'+
 '<small>所有模式一次写完全文并统稿。标准与精细模式先确认大纲，高效模式自动续写。</small>'
}
const modeValues=()=>({mode:val('flowMode'),stops:val('flowMode')==='自定义'?[checked('stopOutline')?'outline':''].filter(Boolean):[]})
