const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await ({chromium,webkit}[process.env.BROWSER||'chromium']).launch();
try{
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
page.setDefaultTimeout(15000);
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto(process.argv[2]);
await page.selectOption('#book','2');await page.selectOption('#lessons','December 23');
await page.tap('#meetJade');await page.waitForSelector('.face.loaded');
assert.equal(await page.inputValue('#practiceLesson'),'6');
assert.equal(await page.innerText('#context'),'26 words');
assert(await page.innerText('#zh'));
await page.tap('#preview');
await page.waitForFunction(()=>document.querySelector('#remote').currentTime>0 && document.querySelector('#portrait').dataset.mouth!=='smile',null,{polling:25});
if(process.env.JADE_SCREEN)await page.screenshot({path:process.env.JADE_SCREEN});
const old=await page.innerText('#zh');await page.tap('#next');assert.notEqual(old,await page.innerText('#zh'));
await page.selectOption('#practiceBook','1');
assert.equal(await page.innerText('#context'),'350 words');
await page.tap('[data-mode=cards]');await page.waitForSelector('#turn');
assert.equal(await page.innerText('#count'),'1 / 350');
assert.deepEqual(errors,[]);console.log('Jade mobile playback, captions, animation, selection and return passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
