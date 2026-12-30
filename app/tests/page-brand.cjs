// Only for disposable local browser runs. Never contact an external website.
module.exports=async function selectBrand(p){
 const site=new URL(p.url())
 if(site.hostname!=='127.0.0.1'||!site.port||['8765','8766'].includes(site.port))throw Error('Use an isolated test port')
 let id=await p.locator('#pageBrand option').nth(1).getAttribute('value',{timeout:300}).catch(()=>null)
 if(!id){
  const response=await p.request.post(site.origin+'/api/manage',{headers:{'X-Inkflow':'local'},
   data:{op:'source',brandProfile:true,confirm:true,website:'https://example.org',
    name:'Studio',text:'For readers',permission:'仅限本地',use:'手动指定'}})
  if(!response.ok())throw Error(await response.text())
  id=(await response.json()).id
  await p.reload()
 }
 await p.selectOption('#pageBrand',id)
}
