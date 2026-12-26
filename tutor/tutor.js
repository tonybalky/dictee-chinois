'use strict';
const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const book=$('practiceBook'), lesson=$('practiceLesson'), audio=$('remote');
const number=c=>c.l==='December 23'?6:Number(c.l.split(' ')[1]);
const books=[...new Set(cards.map(c=>c.book))].sort();
book.replaceChildren(...books.map(n=>new Option('Book '+n,n)));
book.value=books.includes(Number(params.get('book')))?params.get('book'):String(books.at(-1));
let deck=[],index=0,ctx,disconnect;
function selectBook(initial){
  const ids=[...new Set(cards.filter(c=>c.book===+book.value).map(number))].sort((a,b)=>a-b);
  lesson.replaceChildren(new Option('All lessons','all'),...ids.map(n=>new Option('Lesson '+n,n)));
  if(ids.includes(Number(initial)))lesson.value=initial;
  selectLesson();
}
function selectLesson(){
  deck=cards.filter(c=>c.book===+book.value&&(lesson.value==='all'||number(c)===+lesson.value));
  const q='?book='+book.value+'&lesson='+lesson.value;
  history.replaceState(null,'',q);
  document.querySelector('header a').href=$('all').href='../'+q+'#home';
  for(const link of document.querySelectorAll('[data-mode]'))link.href='../'+q+'#'+link.dataset.mode;
  $('context').textContent=deck.length+' words';
  show(0);
}
function reset(){
  delete document.body.dataset.phase;
  $('preview').textContent='▶ Listen';
  portrait.stop();
}
function show(i){
  audio.pause();reset();index=(i+deck.length)%deck.length;
  const item=deck[index];
  $('zh').textContent=item.x;$('py').textContent=item.y;$('en').textContent=item.t;
  $('progress').textContent='Lesson '+number(item)+' · '+(index+1)+' / '+deck.length;
  $('message').textContent='';audio.src='../'+item.b;
}
function listen(){
  if(!audio.paused){audio.pause();reset();return}
  if(!ctx&&window.AudioContext){
    try{
      ctx=new AudioContext();
      const source=ctx.createMediaElementSource(audio);
      source.connect(ctx.destination);
      disconnect=portrait.connect(ctx,source,()=>!audio.paused);
    }catch{ /* Native playback also drives the timed mouth shapes. */ }
  }
  ctx?.resume().catch(()=>{});
  $('message').textContent='';
  audio.play().catch(err=>{
    if(err.name!=='AbortError'){reset();$('message').textContent='Audio unavailable. Tap Listen to retry.'}
  });
}
audio.onplaying=()=>{document.body.dataset.phase='speaking';$('preview').textContent='Ⅱ Pause'};
audio.onended=()=>{reset();portrait.nod()};
audio.onpause=reset;
$('previous').onclick=()=>show(index-1);
$('next').onclick=()=>show(index+1);
$('jade').onclick=$('preview').onclick=listen;
$('credits').onclick=()=>$('about').showModal();
$('close').onclick=()=>$('about').close();
book.onchange=()=>selectBook();
lesson.onchange=selectLesson;
window.addEventListener('pagehide',()=>{audio.pause();reset()});
selectBook(params.get('lesson'));
