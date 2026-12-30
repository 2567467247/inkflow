// Use a disposable database and run manuscript.cjs first.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
async function test(){
 const port=Number(process.env.INKFLOW_TEST_PORT)
 assert(port&&![8765,8766].includes(port))
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1366,height:850}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(4500)
  const click=async s=>{await p.locator(s).first().click();await p.waitForFunction(()=>!sending)}
  const cmd=k=>click('[data-cmd="'+k+'"]:visible')
  const shot=async name=>{if(process.env.SNAP)await p.screenshot({path:'output/playwright/'+name+'.png'})}
  await p.goto('http://127.0.0.1:'+port)
  await cmd('theme')
  await p.locator('.homeTools').scrollIntoViewIfNeeded()
  await shot('quiet')
  await cmd('create')
  await click('#brandInline summary')
  await p.setInputFiles('#brandFile',{name:'brand.txt',mimeType:'text/plain',buffer:Buffer.from('Example sources')})
  await p.waitForFunction(()=>!document.querySelector('#brandFile').disabled);console.log(await p.innerText('#fileHint'));assert.match(await p.inputValue('#brandText'),/Example sources/)
  assert.match(await p.innerText('#brandInline #fileHint'),/brand\.txt/)
  await p.locator('#brandInline').scrollIntoViewIfNeeded()
  await shot('upload')
  await p.keyboard.press('Escape')
  await click('[data-group=content]')
  await cmd('list')
  const id=await p.locator('.row:has(.status.ok) [data-cmd^="revise:"]').first().getAttribute('data-cmd')
  const key=id.split(':')[1]
  await cmd(id)
  await p.fill('#headline','A revised headline')
  await p.fill('#part0','Updated copy for the first chapter')
  await cmd('save')
  assert.equal(await p.inputValue('#title'),'A revised headline')
  await cmd('back')
  await p.setViewportSize({width:360,height:800})
  await shot('library')
  await cmd('trash:'+key)
  await click('[data-cmd^="moveTrash:"]')
  assert.equal(await p.locator('[data-cmd="'+id+'"]').count(),0)
  await p.reload()
  await p.evaluate(()=>command('list'))
  await cmd('bin')
  await cmd('untrash:'+key)
  await cmd(id)
  assert.equal(await p.inputValue('#title'),'A revised headline')
  assert.deepEqual(errors,[])
  console.log('Article revision, trash, restore and brand upload passed')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})

