// Test-only counterpart of a user's click on an in-app decision.
module.exports=async function settle(page,answer=true){
 await page.waitForFunction(()=>!sending||document.querySelector('dialog.decision[open]'))
 if(await page.locator('dialog.decision[open]').count()){
  await page.locator(answer?'dialog.decision .primary':'dialog.decision [data-cancel]').click()
  await page.waitForSelector('dialog.decision',{state:'detached'})
  await page.waitForFunction(()=>!sending)
 }
}
