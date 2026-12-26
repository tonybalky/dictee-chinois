const pw=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await pw[process.env.BROWSER||'chromium'].launch();
try{
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
page.setDefaultTimeout(15000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(process.argv[2]);
await page.waitForSelector('.jadeFrame.loaded');
const hero=await page.locator('#meetJade').boundingBox();
assert(hero.y<100 && hero.height>550);
assert.equal(await page.locator('nav a').count(),6);
assert.equal(await page.locator('nav .arrow').count(),0);
await page.waitForFunction(()=>document.querySelector('#portrait').dataset.eyes==='closed',null,{polling:25});
const call=new URL(await page.getAttribute('#meetJade','href'));
assert.equal(call.origin,'https://jade-voice-tonybalky.vercel.app');
assert.equal(call.hash,'#call');
assert.equal(call.searchParams.get('book'),'2');
assert.equal(await page.locator('audio').count(),0);
await page.selectOption('#book','1');
await page.tap('nav a[href="#cards"]');await page.waitForSelector('#turn');
assert.equal(await page.innerText('#count'),'1 / 350');
assert(await page.isHidden('#meetJade'));
assert.deepEqual(errors,[]);console.log('Jade portrait, blinking, call entry and practice navigation passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
