// Reflect actual startup milestones, with no minimum delay on local launches.
const inkBoot=(()=>{
 try{document.documentElement.classList.toggle('dark',localStorage.theme==='dark')}catch{}
 let completed=false
 const panel=()=>document.getElementById('boot')
 function stage(label){
  const node=document.getElementById('bootStatus')
  if(node)node.textContent=label
 }
 function fail(reason){
  if(completed||!panel())return
  panel().dataset.failed='true'
  stage('工作台暂时无法加载')
  document.getElementById('bootReason').textContent=reason
  document.getElementById('bootRetry').hidden=false
 }
 function finish(){
  completed=true
  panel()?.remove()
  document.getElementById('view').removeAttribute('aria-busy')
 }
 document.addEventListener('click',e=>{if(e.target.id==='bootRetry')location.reload()})
 window.addEventListener('error',e=>{
  if(!completed&&(e.target?.tagName==='SCRIPT'||e.error))fail('组件未加载完整，请重新启动本机工作台后重试。')
 },true)
 setTimeout(()=>{if(!completed&&panel())document.getElementById('bootRetry').hidden=false},7500)
 return {stage,fail,finish}
})()
