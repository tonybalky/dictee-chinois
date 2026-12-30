const assert=require("node:assert/strict");
const pw=require("playwright");
const engine=process.env.BROWSER||"chromium";
const site=process.argv[2];
(async()=>{
 const browser=await pw[engine].launch();
 try{
 const p=await browser.newPage({viewport:{width:320,height:690},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(9000);
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 // Never depend on a third party to complete a local exercise.
 await p.route("https://upload.wikimedia.org/**",r=>r.abort());
 await p.goto(site+"?course=mtc&book=3&lesson=all#home");
 await p.waitForSelector("#lessons option",{state:"attached"});
 assert.equal(await p.textContent("#sourceInfo"),"851 words in this book");
 assert.equal(await p.locator("#lessons option:checked").textContent(),"All 12 lessons");
 await p.selectOption("#lessons","Lesson 1");
 assert.equal(await p.textContent("#sourceInfo"),await p.evaluate(()=>source().length+" words in this lesson"));
 await p.goto(site+"?course=mtc&book=6&lesson=10#cards");
 await p.waitForSelector("#turn");
 assert.equal(await p.inputValue("#book"),"6");
 assert.equal(await p.inputValue("#lessons"),"Lesson 10");
 await p.tap("#turn");await p.tap("#again");
 await p.reload();await p.waitForSelector("#turn");
 assert.equal(await p.textContent("#reviewCount"),"1 word");
 await p.selectOption("#course","class");
 assert.equal(await p.textContent("#reviewCount"),"0 words");
 assert.equal(await p.locator("#book option").count(),2);
 await p.selectOption("#book","2");
 await p.selectOption("#lessons","Lesson 1");
 assert.equal(new URL(await p.getAttribute("#library","href")).searchParams.get("lesson"),"3");
 assert.equal(new URL(await p.getAttribute("#meetJade","href")).searchParams.get("lesson"),"1");
 await p.selectOption("#course","pavc");
 await p.selectOption("#book","2");
 await p.selectOption("#lessons","Lesson 1");
 assert.equal(new URL(await p.getAttribute("#library","href")).searchParams.get("lesson"),"1");
 const report=await p.evaluate(async()=>{
   const strokes=(await (await fetch("handwriting/strokes.json")).json()).strokes;
   let units=0,words=0,seen=new Set();
   for(const [src,counts] of Object.entries({class:[11,4],pavc:[12,13],mtc:[15,15,12,12,10,10]})){
     for(const [i,count] of counts.entries()){
       const b=i+1,rows=catalog[src][b];
       if(new Set(rows.map(c=>c.l)).size!==count)throw Error(src+b);
       units+=count;
       for(const c of rows){
         if(!c.a || !c.p || !c.f || seen.has(id(c)))throw Error(c.z+" / "+id(c));
         seen.add(id(c));words++;
         if(!writtenAnswers(c).some(a=>norm(a)===norm(c.z)))throw Error("Missing answer: "+c.z);
         for(const ch of c.z.match(/\p{Script=Han}/gu)||[])if(!strokes[ch])throw Error("Missing "+ch);
       }
     }
   }
   return {units,words};
 });
 assert.deepEqual(report,{units:114,words:5629});
 for(const src of ["mtc","pavc","class"]){
   await p.selectOption("#course",src);
   await p.selectOption("#book","2");
   await p.selectOption("#lessons",src==="class"?"December 23":"Lesson 6");
   for(const [hash,selector] of Object.entries({home:"#library",dictation:"#reveal",cards:"#turn",learn:"#opt0",write:"#entry",test:"#begin",match:"#left0"})){
     await p.evaluate(h=>{location.hash=h},hash);
     await p.waitForSelector(selector);
     if(hash==="test"){await p.click("#begin");await p.waitForSelector("#skip")}
     const ok=await p.evaluate(([src,hash])=>{
       if(document.documentElement.scrollWidth>innerWidth)throw Error("Overflow: "+src+" "+hash+JSON.stringify([innerWidth,document.documentElement.scrollWidth,scrollX,...[...document.querySelectorAll("*")].filter(el=>el.scrollWidth>el.clientWidth&&el.clientWidth>0).map(el=>[el.id||el.tagName,el.scrollWidth,el.clientWidth]).slice(0,15)]));
       if(new URL($("meetJade").href).searchParams.get("course")!==src)throw Error("Call source");
       if(hash==="home")return true;
       return deck.length>0 && deck.every(c=>c.l===scope&&c.book===2&&(src==="class"?!c.uid:c.uid.startsWith(src+":")));
     },[src,hash]);
     assert(ok,src+hash);
   }
 }
 await p.goto(site+"?course=pavc&book=1&lesson=1#cards");
 await p.waitForSelector("#turn");await p.tap("#listen");
 await p.waitForFunction(()=>player.currentTime>0);
 await p.goto(site+"?course=mtc&book=1&lesson=1#dictation");
 await p.waitForSelector("#listen");
 await p.evaluate(()=>{start([Object.values(catalog.mtc).flat().find(c=>c.z==="一來一往")])});
 await p.tap("#slow");await p.waitForFunction(()=>player.currentTime>0);
 assert.equal(await p.evaluate(()=>player.playbackRate),.8);
 await p.tap("#reveal");assert.equal(await p.locator("#example").count(),0);
 await p.goto(site+"?course=pavc&book=2&lesson=all#home");
 const line=p.locator("#rangePicker .line");
 await line.scrollIntoViewIfNeeded();
 const rect=await line.boundingBox();
 await p.mouse.move(rect.x+rect.width,rect.y+2);
 await p.mouse.down();
 await p.mouse.move(rect.x+rect.width*5/12,rect.y+2,{steps:6});
 await p.mouse.up();
 assert.equal(await p.inputValue("#lessons"),"1-6");
 assert.equal(await p.textContent("#sourceInfo"),"46 words in this range");
 await p.reload();
 await p.waitForSelector("#rangePicker .line");
 assert.equal(await p.inputValue("#lessons"),"1-6");
 for(const name of ["cards","test","write","learn","dictation","match"]){
   await p.evaluate(m=>location.hash=m,name);
   await p.waitForFunction(m=>mode===m,name);
   assert(await p.evaluate(()=>deck.length>0 && deck.every(c=>+lessonNumber(c.l)<=6) &&
     reviewPool().every(c=>+lessonNumber(c.l)<=6)));
 }
 await p.locator('[aria-label="First lesson"]').press("ArrowRight");
 assert.equal(await p.inputValue("#lessons"),"2-6");
 await p.selectOption("#lessons","Lesson 4");
 assert.equal(await p.inputValue("#lessons"),"Lesson 4");
 await p.goto(site+"?course=pavc&book=2&lesson=1-6#cards");
 await p.click("#yes");
 await p.click("#yes");
 assert.equal(await p.locator(".cx").count(),0);
 await p.click("#turn");
 assert.match(await p.innerText(".cx-alt"),/我的感冒好了/);
 await p.evaluate(()=>{i=deck.findIndex(c=>c.z==="往");back=true;flash()});
 assert.match(await p.innerText(".cx-hint"),/direction/);
 assert.match(await p.getAttribute(".cx-source a","href"),/1gTV8Gr_Ne6USi10Rk6Da8sBgagLB2PKU/);
 assert.deepEqual(await p.evaluate(async()=>{
   const books=await Promise.all([1,2,3,4,5,6].map(CardContext.book));
   const count=b=>Object.values(b).flat().filter(([tag,x,y])=>tag&&x&&y).length;
   return [cardData.labels.filter(Boolean).length,count(cardData.manual),books.reduce((n,b)=>n+count(b),0)];
 }),[472,225,4932]);
 assert.deepEqual(errors,[]);
 console.log(engine,report,"sources, review, links, handwriting coverage, six modes and MP3 playback OK");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
