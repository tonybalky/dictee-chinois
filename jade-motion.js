// Runtime tiles are cropped and scaled once by pack-jade.mjs.
const portrait=(()=>{
  const canvas=document.querySelector('#portrait'), ctx=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const layers=new Map();
  const view=canvas.parentElement;
  const home=!!canvas.closest('#meetJade');
  let ready=false,blink=0,blinkEnd=0,smileEnd=0,nodStart=0,last='',lastFrame=0;
  let lastSignal=0,voiceStart=0;
  let vowel='',active=false,peak=.085,level=0,previous=0;
  const retry=document.querySelector('#retryPortrait')||document.createElement('button');
  const scriptURL=new URL('jade-tiles.js',document.currentScript.src);
  function tiles(){
    if(window.jadeTiles)return Promise.resolve(window.jadeTiles);
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const timer=setTimeout(()=>{script.remove();reject(Error('Sprite request timed out'))},4500);
      script.onload=script.onerror=()=>{
        clearTimeout(timer);script.remove();
        if(window.jadeTiles)resolve(window.jadeTiles);else reject(Error('Sprite file unavailable'));
      };
      script.src=scriptURL.href+'?retry='+Date.now();
      document.head.append(script);
    });
  }
  function loadTile(key,url){
    return new Promise((resolve,reject)=>{
      const img=new Image();
      const timer=setTimeout(()=>{img.onload=img.onerror=null;reject(Error(key+' timed out'))},4000);
      img.onload=img.onerror=()=>{
        clearTimeout(timer);
        const base=key==='Base';
        if(img.naturalWidth!==(base?550:225)||img.naturalHeight!==(base?1372:240)){
          reject(Error('Bad animation tile '+key));return;
        }
        layers.set(key,{img,x:base?0:125,y:base?0:110});resolve();
      };
      img.src=url;
    });
  }
  const alternatives={
    eye:['neutral','wide','squint'],brow:['neutral','sad'],
    mouth:['smile','neutral'],speech:['speakneutral','speakhappy','AAA','Oh']
  };
  function pick(key){
    if(layers.has(key))return key;
    const part=key.split('_')[0];
    const group=part==='mouth'&&!alternatives.mouth.includes(key.slice(6))?'speech':part;
    return alternatives[group]?.map(name=>part+'_'+name).find(k=>layers.has(k));
  }
  async function load(){
    retry.hidden=true;
    for(let attempt=0;attempt<3;attempt++){
      try{
        const art=await tiles();
        const pending=Object.entries(art).filter(([key])=>!layers.has(key));
        const results=await Promise.allSettled(pending.map(([key,url])=>loadTile(key,url)));
        if(!['Base','eye_neutral','brow_neutral','mouth_smile','mouth_speakneutral'].every(pick)){
          window.jadeTiles=null;throw Error('Missing required portrait layers');
        }
        last='';
        if(!ready){
          blink=performance.now()+1300;
          paint(performance.now());
          view.classList.add('loaded');
          document.querySelector('#preview')?.removeAttribute('disabled');
          ready=true;requestAnimationFrame(frame);
        }
        if(results.every(r=>r.status==='fulfilled'))return;
      }catch(error){console.warn('Jade animation',error.message)}
      if(attempt<2)await new Promise(resolve=>setTimeout(resolve,300*(attempt+1)));
    }
    retry.hidden=ready;
  }
  retry.onclick=load;
  function draw(key){
    const {img,x,y}=layers.get(pick(key));ctx.drawImage(img,x,y);
  }
  function paint(now){
    const state=document.body.dataset.phase;
    const motion=!reduced.matches;
    if(motion&&now>=blink){blinkEnd=now+165;blink=now+2600+Math.random()*3300}
    const smiling=now<smileEnd;
    const eye=motion&&now<blinkEnd?(smiling?'closednn':'closed'):
      state==='thinking'?'squint':state==='calling'?'wide':'neutral';
    const brow=state==='thinking'?'sad':'neutral';
    // WebRTC playback can continue even if the browser suspends Web Audio.
    const audio=document.getElementById('remote');
    const speaking=state==='speaking'&&audio&&!audio.paused&&!audio.muted;
    if(!speaking)voiceStart=0;
    else if(!voiceStart)voiceStart=now;
    const fallback=speaking && now-voiceStart>120 && lastSignal<voiceStart;
    const syllables=['speakneutral','AAA','speakhappy','smile','Oh','speakneutral','smile'];
    const mouth=fallback?syllables[Math.floor((now-voiceStart)/92)%syllables.length]:
      active?vowel:(state==='thinking'?'neutral':'smile');
    const signature=eye+brow+mouth;
    if(signature!==last){
      last=signature;ctx.clearRect(0,0,550,1372);draw('Base');
      draw('eye_'+eye);draw('brow_'+brow);draw('mouth_'+mouth);
      canvas.dataset.mouth=mouth;canvas.dataset.eyes=eye;
    }
    const elapsed=now-nodStart;
    const nod=nodStart&&elapsed<680?Math.sin(elapsed/680*Math.PI)**2:0;
    const breath=Math.sin(now*.00165);
    const lean=state==='thinking'?2.5:state==='listening'?-1.3:speaking?Math.sin(now*.005)*1.15:0;
    canvas.style.transform=motion?'translateY('+(nod*1.7+level*.55)+'%) rotate('+(lean+breath*.64-nod*1.75)+'deg) scaleY('+(1.005+breath*.004)+')':'none';
  }
  function frame(now){
    if((!home || document.body.dataset.mode==="home") && now-lastFrame>=35){lastFrame=now;paint(now)}
    requestAnimationFrame(frame);
  }
  function nod(){
    nodStart=performance.now();smileEnd=nodStart+1000;
    blinkEnd=nodStart+210;
  }
  function stop(){
    active=false;level=0;peak=.085;previous=0;lastSignal=0;voiceStart=0;
    document.querySelector('#meter')?.classList.remove('talk');
  }
  function sample(analyser,buffer){
    analyser.getFloatTimeDomainData(buffer);
    let energy=0,crossings=0;
    for(let i=0;i<buffer.length;i++){
      energy+=buffer[i]*buffer[i];
      if(i&&buffer[i-1]<0&&buffer[i]>=0)crossings++;
    }
    const rms=Math.sqrt(energy/buffer.length);
    peak=Math.max(.018,rms,peak*.968);
    level=.65*Math.min(1,rms/peak)+.35*level;
    const now=performance.now();
    if(rms>.0035){previous=now;lastSignal=now}
    active=previous>0&&now-previous<72;
    vowel=level>.79?'AAA':crossings<5&&level>.32?'Oh':level>.38?'speakhappy':'speakneutral';
    document.querySelector('#meter')?.classList.toggle('talk',active);
  }
  function connect(context,source,enabled){
    const analyser=context.createAnalyser();analyser.fftSize=1024;source.connect(analyser);
    const buffer=new Float32Array(analyser.fftSize);
    const interval=setInterval(()=>{if(enabled()&&context.state==='running')sample(analyser,buffer);else if(active)stop()},45);
    return ()=>{clearInterval(interval);source.disconnect(analyser);stop()};
  }
  load();
  return {connect,stop,nod};
})();
