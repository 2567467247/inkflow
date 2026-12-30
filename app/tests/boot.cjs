const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const port=Number(process.env.INKFLOW_TEST_PORT)
assert(port&&![8765,8766].includes(port))
async function test(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1024,height:640}})
  p.setDefaultTimeout(5000)
  let release
  const gate=new Promise(ok=>release=ok)
  await p.route('**/api/state',async route=>{await gate;await route.abort('failed')})
  await p.goto('http://127.0.0.1:'+port+'/#collections',{waitUntil:'domcontentloaded'})
  await p.locator('#boot').waitFor()
  assert.match(await p.innerText('#bootStatus'),/本机稿件/)
  if(process.env.SNAP)await p.screenshot({path:'../.scratch/boot.png'})
  release()
  await p.locator('#bootRetry').waitFor()
  await p.setViewportSize({width:360,height:740})
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360)
  await p.unrouteAll()
  await p.locator('#bootRetry').click()
  await p.locator('.cpDesk').waitFor()
  assert.equal(await p.locator('#boot').count(),0)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),360)
  console.log('Loading, offline retry and narrow layout passed')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
