// Run only against an isolated, empty test server. No live model or store requests.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const port=Number(process.env.INKFLOW_TEST_PORT)
assert(port&&![8765,8766].includes(port))
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const p=await browser.newPage({viewport:{width:1440,height:970}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.setDefaultTimeout(5000)
 const root='http://127.0.0.1:'+port
 const post=async(path,data)=>{const r=await p.request.post(root+'/api/'+path,{headers:{'X-Inkflow':'local'},data});assert(r.ok(),await r.text());return r.json()}
 const field=k=>p.locator('[data-key="'+k+'"]')
 const click=async k=>{await p.locator('[data-desk="'+k+'"]').first().click();await require('./decision.cjs')(p)}
 const snap=async name=>{if(process.env.SNAP)await p.screenshot({path:'../.scratch/'+name+'.png'})}
 const shot=async selector=>{
  await p.locator(selector).first().evaluate(el=>el.scrollIntoView({block:'start'}))
  return p.evaluate(()=>document.documentElement.scrollWidth)
 }
 try{
  await post('manage',{op:'source',brandProfile:true,confirm:true,website:'https://www.fmshobby.com',name:'FMS',text:'Test only',permission:'允许已授权模型',use:'手动指定'})
  await p.goto(root)
  await p.waitForSelector('.cinematic')
  await snap('home17')
  if(process.env.SNAP)await p.screenshot({path:'../docs/预览图/1.7-home.png',fullPage:true})
  await p.locator('.homeTools [data-cmd="collections"]').click()
  await field('url').waitFor()
  const summary=p.locator('.cpFiles summary').first()
  const before=await summary.boundingBox()
  await summary.click()
  assert.deepEqual(await summary.boundingBox(),before)
  await snap('daily17')
  await p.keyboard.press('Escape')
  await p.click('#dailyMode')
  assert.equal(await p.locator('#cpWeek').count(),0)
  await field('url').fill('https://www.fmshobby.com/collections/1-18-rc-car')
  await click('preview')
  await field('old.h1').fill('1:18 Scale RC Cars')
  await click('step1')
  const historical=await p.evaluate(async()=>{
   const x=await pageWorkflow.generate({pageType:'集合页',url:'https://www.fmshobby.com/collections/1-18-rc-car',term:'1:18 RC Cars',old:{h1:'1:18 RC Cars'}},false)
   return {history:x.historySample,rows:pageRules.rows(x.comparison).length,html:pageRules.assemble({...x,approved:true,release:['post']}).seo_post_html}
  })
  assert.equal(historical.history,true)
  assert.equal(historical.rows,8)
  assert(!historical.html)
  await click('sample')
  await click('generate')
  const table=field('comparison')
  assert.deepEqual(await table.locator('thead th').allInnerTexts(),['Best for','Model','Licensed brand','Series'])
  assert.equal(await table.locator('a').count(),7)
  assert.equal(await field('quick').locator('a').count(),1)
  assert.equal(await field('faq').locator('[data-col="1"]').count(),3)
  await shot('#cpTable')
  await snap('picks17')
  if(process.env.SNAP){
   await p.setViewportSize({width:1440,height:1250})
   await p.mouse.move(1,1)
   await shot('.cpRegion:has(#cpTable)')
   await p.locator('.cpRegion:has(#cpTable)').screenshot({path:'../docs/预览图/1.7-quick-picks.png'})
  }
  for(const width of [360,810,1440]){
   await p.setViewportSize({width,height:970})
   assert.equal(await shot('#cpTable'),width)
   if(width===360){await snap('picks17-mobile');if(process.env.SNAP)await p.screenshot({path:'../docs/预览图/1.7-mobile.png'})}
  }
  const intro=field('intro').locator('.writeCell')
  await intro.focus()
  await p.keyboard.press('End')
  await p.waitForSelector('.inkCaret:not([hidden])')
  assert(await p.locator('.inkCaret:not([hidden])').evaluate(e=>e.getBoundingClientRect().width>=2))
  const cell=table.locator('tbody tr:first-child td:last-child .writeCell')
  await cell.click()
  await p.keyboard.press('Control+a')
  await table.locator('[data-format=italic]').click()
  assert.equal(await cell.locator('i,em').count(),1)
  await click('save')
  assert.equal(await cell.locator('i,em').count(),1)
  await p.evaluate(()=>{model='mock'})
  await p.route('**/api/page-copy',route=>route.fulfill({json:{changes:[
   {field:'intro',value:'Check the FCX18 II series for Toyota models.',evidence:'Series: FCX18 II'},
   {field:'quick',value:'No source',evidence:'Test evidence not supplied'}
  ],unresolved:[]}}))
  await click('review')
  await click('verify')
  assert.match(await p.innerText('.cpPaper'),/已修正 1 处 · 待核 1 项/)
  await click('undoCheck')
  await click('verify')
  await click('step2')
  assert.match(await field('intro').innerText(),/Check the FCX18 II/)
  await click('review')
  await click('self')
  await p.waitForSelector('[data-desk=download]')
  const saved=(await post('pages',{project:'default',op:'list'}))[0]
  assert(saved.daily&&saved.approved&&!saved.week)
  const out=await p.evaluate(x=>pageRules.assemble(x),saved)
  const anchors=await p.evaluate(html=>{
   const template=document.createElement('template')
   template.innerHTML=html
   return [...template.content.querySelectorAll('tbody tr td:nth-child(2) a')].map(a=>[a.textContent,a.getAttribute('href')])
  },out.seo_post_html)
  assert.equal(anchors.length,7)
  assert.equal(new Set(anchors.map(pair=>pair[1])).size,7)
  assert.deepEqual(anchors,saved.skus.split('\n').map(s=>s.split(' | ')).map(r=>[r[1],r[3]]))
  const again=await p.evaluate(saved=>{
   const next={...saved,id:'next',old:{},skus:saved.skus.split('\n').slice(0,2).join('\n'),prompt:'What are the best 1/18 scale RC cars for beginners?\nWhich 1/18 scale RC trucks are officially licensed Ford, Toyota or Chevrolet models?\nWhat should I look for when buying a 1/18 scale RC truck?\nIs a 1/18 scale RC crawler big enough for outdoor trails, or is it better for indoors?'}
   next.guideProfile=weeklyGuide.profile(next,[saved])
   return weeklyGuide.finish(next)
  },saved)
  assert.match(again.guideProfile.source,/最近确认稿/)
  assert.equal(again.comparison.split('\n').length,3)
  assert.equal(again.faq.split('\n').length,4)
  assert.doesNotMatch(again.faq,/Ford Bronco/)
  assert.match(out.seo_post_html,/<i>FCX18 II<\/i>/)
  assert.match(out.intro_html,/Check the FCX18 II/)
  assert.equal(JSON.parse(out.faq_jsonld).mainEntity.length,3)
  await p.evaluate(()=>command('schedule'))
  assert.equal(await p.locator('.planTask.Pages').count(),0)
  assert.deepEqual(errors,[])
  console.log('W4 linked Quick Picks, rich editing, assisted review, undo, daily release and layout passed')
 }catch(e){console.log((await p.innerText('body')).slice(-1050));throw e}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
