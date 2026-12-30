// Simulate a queued article completing while the user edits the next keyword.
// Read-only: model replies and job status exist only in this browser context.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
async function run(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:375,height:810},reducedMotion:'reduce'})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(6500)
  let phase=0
  await p.route('**/api/state',async route=>{
   const res=await route.fetch()
   const data=await res.json()
   const d=data.articles[0]
   assert(d,'Run manuscript.cjs first on the disposable server')
   phase++
   data.articles=[{...d,job:phase===1?'queued':'',op:'plan',stage:phase===1?'draft':'brief',title:'',
    titles:['Field notes','How to measure a page'],reason:'Example',review:'',parts:[],outline:[],claims:[],sources:[]}]
   await route.fulfill({response:res,json:data})
  })
  const port=Number(process.env.INKFLOW_TEST_PORT)
  assert(port && ![8765,8766].includes(port))
  await p.goto('http://127.0.0.1:'+port)
  await p.fill('#prompt','Keep this phrase')
  const prompt=await p.locator('#prompt').elementHandle()
  await p.waitForSelector('.activity .row')
  assert(await prompt.evaluate(el=>el===document.activeElement && el.value==='Keep this phrase'))
  await p.locator('.row .title').click()
  assert.equal(await p.innerText('#chosenTitle'),'Field notes')
  await p.locator('.direction summary').first().click()
  await p.locator('[data-pick-brief=b1]').nth(1).click()
  assert.equal(await p.inputValue('#b1'),'第一次接触的新手')
  await p.locator('.planFold > summary').last().click()
  await p.locator('[data-answer=b6]').click()
  await p.locator('[data-pick-brief=b6]').filter({hasText:'常见问题'}).click()
  assert.match(await p.inputValue('#b6'),/常见问题/)
  await p.click('#switchTitle')
  await p.locator('input[name=candidate]').first().focus()
  await p.keyboard.press('Space')
  await p.keyboard.press('ArrowDown')
  assert.equal(await p.inputValue('#title'),'How to measure a page')
  assert.equal(await p.innerText('#saved'),'未保存')
  await p.locator('#nav [data-cmd=settings]').click()
  await p.locator('[data-cmd="settings:files"]').click()
  await p.keyboard.press('Escape')
  assert.equal(await p.inputValue('#title'),'How to measure a page')
  assert.equal(await p.locator('input[name=candidate]:checked').count(),1)
  await p.fill('#title','My own headline')
  assert.equal(await p.locator('input[name=candidate]:checked').count(),0)
  assert.deepEqual(errors,[])
  console.log('Polling, keyboard selection and unsaved edits passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
