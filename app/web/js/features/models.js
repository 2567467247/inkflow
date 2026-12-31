// 扩展工作区：模型连接与接收方核对（js/features/models.js，拆分自原 features.js）
function providerChoice(){
 return state.providers.find(p=>p.id===val('provider'))
}
function updateReceiver(){
 const p=providerChoice()
 const env=p?.id==='tokenhub'&&state.tokenhubAvailable
 $('key').value=''
 $('key').disabled=!p
 $('receiver').textContent=p?'仅发送到 '+p.host:'请先选择密钥所属服务商，核对接收方后再输入。'
 $('connectionIssue').textContent=''
 $('envConnect').hidden=!env
 $('connectKey').disabled=!p
}
function models(){
 if(!state.providers)return heading('OpenAI compatible','模型连接','本机服务需要重新启动')+
  block(note('请先保存正在编辑的稿件。在原启动窗口按 Ctrl+C，重新打开「启动工作台.cmd」，再刷新本页。当前版本无法选择密钥接收方，已暂停新连接。'))
 const bound=state.providers.find(o=>o.host===config().provider)
 const id=state.models.length?state.provider:location.hash==='#tokenhub'?'tokenhub':bound?.id||(thinkingTargets().length?state.provider:state.provider==='preset'?'preset':state.tokenhubAvailable?'tokenhub':'')
 const chosen=model||state.preferredModel||state.models[0]||''
 const p=state.providers.find(o=>o.id===id)
 const connected=state.models.length>0
 const mismatch=config().provider&&config().provider!==state.host
 return heading('OpenAI compatible','模型连接',connected?'当前连接 · '+state.host:'未连接 · 识别模型只读取目录，不发送文章。')+
 '<div class="cols">'+panel('<h2>服务与密钥</h2>'+
 label(choiceLabel('provider','密钥所属服务商'),selectKey('provider',[['','请选择服务商'],...state.providers.map(v=>[v.id,v.name])],id))+
 '<p class="receiver" id="receiver" role="status">'+esc(p?'仅发送到 '+p.host:'请先选择密钥所属服务商，核对接收方后再输入。')+'</p>'+
 '<p>WorkBuddy 中的腾讯云 API Key 请选择对应地域的 TokenHub。不同平台的密钥不能混用。密钥仅保留在本次服务进程。</p>'+
 '<label class="field">API Key<input type="password" id="key" autocomplete="off" spellcheck="false" placeholder="输入所选服务的 API Key" '+(!p?'disabled':'')+'></label>'+
 '<div id="connectionIssue" class="invalid" role="alert"></div>'+
 group('<button class="primary" data-cmd="connect" id="connectKey" '+(!p?'disabled':'')+'>识别模型</button>'+
 '<button class="btn" data-cmd="connectEnv" id="envConnect" '+(id==='tokenhub'&&state.tokenhubAvailable?'':'hidden')+'>使用环境密钥识别</button>'+(connected?btn('断开并清除','disconnect'):'')))+
 panel('<h2>可见模型 · '+state.models.length+'</h2>'+(connected?
 '<p>以下模型来自 '+esc(state.host)+'。更换服务商并成功识别后更新。</p>'+
 (mismatch?note('当前项目的价表与模型分工绑定至 '+esc(config().provider)+'，请到用量与限额核对并切换。')+fbtn('核对用量与限额','billing'):'')+
 modelChooser(chosen)+
   (state.preferredModel?'<p>腾讯云原厂直供 · '+fbtn('选择 DeepSeek Flash','flash','accent')+'</p>':'')+
   (state.probeLimit?group(btn('测试并选用','test','primary'))+note('仅发送连接测试样例，最多输出 '+Math.min(config().output||4096,state.probeLimit)+' Token。连接测试不套用写作思考设置。'):
    note('本机仍在运行旧版 64 Token 测试。请保存稿件并重启工作台，重新识别模型后再试。'))+
   '<div id="testResult" role="status" aria-live="polite"></div>'+'<p>当前使用　'+esc(model||'未验证')+'</p>':
 '<p>识别成功后在此选择模型。文本测试通过后才可用于写作。</p>'))+'</div>'+thinkingPanel(chosen)
}
async function changeConnection(cmd){
 if(!state.providers)throw Error('请先重新启动本机服务，核对接收方后再连接')
 const p=providerChoice()
 if(cmd==='disconnect'){
  await api('connect',{key:'',provider:state.provider})
 }else{
  const key=val('key'),useEnvironment=cmd==='connectEnv'
  if(!p||(!key&&!useEnvironment)){
   $('connectionIssue').textContent=p?'请输入 API Key':'请选择密钥所属服务商'
   $(p?'key':'provider').focus()
   return
  }
  $('key').value=''
  $('provider').disabled=true
  $('connectionIssue').textContent=''
  $('receiver').textContent='正在读取 '+p.host+' 的模型目录…'
  try{
   await api('connect',{key:useEnvironment?'':key,provider:p.id,receiver:p.host,useEnvironment})
  }catch(e){
   $('receiver').textContent='仅发送到 '+p.host
   $('connectionIssue').textContent=e.message+(state.models.length?' 当前连接未变。':'')
   return
  }finally{$('provider').disabled=false}
 }
 await refresh();render()
}
