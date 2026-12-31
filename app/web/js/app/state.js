// 应用外壳：全局状态、提示、对话框与本地 API（js/app/state.js，拆分自原 app.js）
let state, page='home',tab=0,active,theme=localStorage.theme==='dark',timer,selected=new Map(),model='',rows=[],token='',pending,dirty=false,sending=false
let homeMode='标准创作',batch='',filter='',query='',promptValue='',kind=types[0]
function toast(s){clearTimeout(timer);$('toast').textContent=s;timer=setTimeout(()=>$('toast').textContent='',4200)}
function dialog(title,s){
 const parent=currentSettings()
 if(parent&&!s.includes('class="preferences"'))$('modal').dataset.parentSettings=parent
 else delete $('modal').dataset.parentSettings
 $('modal').innerHTML='<div class="group"><h2 id="dialogTitle">'+esc(title)+'</h2>'+iconButton('关闭','close','cross')+'</div><p role="alert" class="accent" id="err"></p><div class="stack">'+s+'</div>'
 $('modal').setAttribute('aria-labelledby','dialogTitle')
 $('modal').showModal();$('modal').scrollTop=0
}
function error(e){if($('modal').open){$('err').textContent=e.message;$('modal').scrollTop=0}else toast(e.message)}
// Keep error handling available even if an optional UI module fails to load.
function userMessage(message){
 if(!message)return ''
 return /JSON|choices|assistant 消息|Chat Completions/i.test(message)
  ? message+' 请检查模型和输出上限，核对用量后再重试。' : message
}
async function api(path,x){
 const post=x!==undefined
 if(document.body.dataset.legacy&&post&&(
   path==='reader'||(path==='manage'&&x.brandProfile)||
   (path==='import'&&(x.brandId||x.sources?.length||x.rows?.some(r=>r.secondary||r.questions||r.brandId)))||
   (path==='edit'&&(x.section!==undefined||x.brandId||x.secondary||x.questions||x.headings?.some(Boolean)))
 ))throw Error('旧服务不支持这项工作流。为避免丢失字段，请重启服务后再试。')
 const r=await fetch('/api/'+path,post?{method:'POST',headers:{'X-Inkflow':'local','Content-Type':'application/json'},body:x instanceof File?x:JSON.stringify(x)}:{})
 if(r.ok&&(['export','word'].includes(path)||path==='planning'&&x?.op==='excel'))return r.blob()
 const data=await r.json()
 if(!r.ok)throw Error(userMessage(data.error||'操作失败'))
 if(path==='state')for(const d of data.articles)d.error=userMessage(d.error)
 return data
}
async function refresh(){
 state=await api('state')
 scope=project().id
 if(!state.valid.includes(model))model=state.valid[0]||''
}
