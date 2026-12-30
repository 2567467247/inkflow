// Run on a disposable server only. Creates a local source version, no model connection.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const port=Number(process.env.INKFLOW_TEST_PORT)
assert(port && ![8765,8766].includes(port),'Use an isolated test service')
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1366,height:880}})
  p.setDefaultTimeout(4500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
  const cmd=async k=>{
   const root=await p.locator('#modal').isVisible()?p.locator('#modal'):p
   await root.locator('[data-cmd="'+k+'"]:visible').first().click()
   await p.waitForFunction(()=>!sending)
  }
  const shot=async name=>{if(process.env.SNAP)await p.screenshot({path:'output/playwright/'+name+'.png'})}
  const fit=async (page,width)=>{
   await p.setViewportSize({width,height:840})
   const overflow=await p.evaluate(()=>{
    const root=document.querySelector('dialog[open]')||document.documentElement
    return root.scrollWidth-root.clientWidth
   })
   if(overflow>1)errors.push({page,width,overflow})
  }
  await p.goto('http://127.0.0.1:'+port)
  await p.waitForSelector('#prompt')
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('.homeTool')).filter(i=>i.querySelector('svg')&&!i.querySelector('img')).length===6);await shot('home')
  await cmd('settings')
  await shot('settings')
  await cmd('settings:workspace')
  await cmd('x:sources')
  await cmd('x:manualSource')
  await p.fill('#sourceName','Desk '+Date.now())
  await p.fill('#sourceText','Local example')
  await cmd('x:saveSource')
  await cmd('settings')
  await cmd('settings:files')
  assert.equal(await p.innerText('#storedPages'),'0')
  await p.fill('#localQuery','xxx nonexistent')
  assert.equal(await p.locator('.localFile').count(),0)
  await p.fill('#localQuery','Desk')
  const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('.localFile .icon').first().click()])
  assert.equal(require('node:fs').readFileSync(await dl.path(),'utf8'),'Local example')
  await fit('files',360)
  await shot('files')
  await p.keyboard.press('Escape')
  for(const k of ['home','list','batch','queue','model','x:routing','x:billing','x:sources','x:claims','x:reports','x:seo','x:projects','x:brands','x:skills','collections']){
   await p.evaluate(async k=>command(k),k)
   for(const width of [1366,1024,981,810,720,390,360,320]){
    await fit(k,width)
    if(width===1366||width===360)await shot(k.replace(':','-')+width)
   }
   if(k==='x:billing')await cmd('theme')
  }
  await cmd('settings')
  await fit('settings',320)
  await cmd('settings:models')
  await cmd('x:routing')
  await p.locator('#preset').waitFor()
  assert.deepEqual(errors,[])
  console.log('Local files, settings and 15 responsive views passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})


