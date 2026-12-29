// Use available lesson numbers as stops, including gaps in class worksheets.
const LessonRange = (() => {
  function valid(key, numbers) {
    if(!/^\d{1,2}-\d{1,2}$/.test(key))return false;
    const [a,b]=key.split("-").map(Number);
    return a<b && numbers.includes(a) && numbers.includes(b);
  }
  function contains(key,n){
    const [a,b]=key.split("-").map(Number);
    return n>=a && n<=b;
  }
  function mount(host,numbers,key,commit){
    const nums=[...numbers].sort((a,b)=>a-b);
    host.hidden=nums.length<2;
    if(host.hidden)return;
    if(!host.firstElementChild)host.innerHTML=
      '<div class="limits"><span>Lesson range</span><strong></strong></div>'+
      '<div class="rail"><div class="line"></div><input aria-label="First lesson" type="range"><input aria-label="Last lesson" type="range"></div>'+
      '<div class="ticks" aria-hidden="true"></div>';
    const rail=host.querySelector(".rail"), ticks=host.querySelector(".ticks");
    const [lo,hi]=rail.querySelectorAll("input");
    const last=nums.length-1;
    for(const el of [lo,hi]){el.min=0;el.max=last;el.step=1}
    const [a,b=a]=String(key).split("-").map(Number);
    lo.value=nums.includes(a)?nums.indexOf(a):0;
    hi.value=nums.includes(b)?nums.indexOf(b):last;
    ticks.replaceChildren(...nums.map(n=>{
      const tick=document.createElement("span");tick.textContent=n;return tick;
    }));
    function draw(){
      const i=+lo.value,j=+hi.value;
      const list=nums.slice(i,j+1);
      const label=list.length===1?"Lesson "+nums[i]:list.length===nums[j]-nums[i]+1?
        "Lessons "+nums[i]+"–"+nums[j]:"Lessons "+list.join(", ");
      host.querySelector("strong").textContent=label;
      rail.style.setProperty("--from",100*i/last+"%");
      rail.style.setProperty("--to",100*j/last+"%");
      for(const el of [lo,hi])el.setAttribute("aria-valuetext","Lesson "+nums[el.value]);
      [...ticks.children].forEach((t,k)=>t.classList.toggle("included",k>=i&&k<=j));
    }
    draw();
    function apply(){
      const i=+lo.value,j=+hi.value;
      const next=i===j?String(nums[i]):!i&&j===last?"all":nums[i]+"-"+nums[j];
      if(next!==String(key))commit(next);
    }
    for(const el of [lo,hi]){
      el.oninput=()=>{
        if(+lo.value>+hi.value)el.value=el===lo?hi.value:lo.value;
        draw();
      };
      el.onchange=apply;
    }
    // Resolve coincident thumbs by drag direction, so a single lesson can expand either way.
    let drag;
    function position(e){
      const rect=rail.querySelector(".line").getBoundingClientRect();
      return Math.max(0,Math.min(last,Math.round((e.clientX-rect.left)*last/rect.width)));
    }
    function move(e){
      if(!drag||drag.pointer!==e.pointerId)return;
      const k=position(e);
      if(!drag.el){
        if(k===+lo.value)return;
        drag.el=k<+lo.value?lo:hi;
      }
      drag.el.value=k;drag.el.oninput();
    }
    rail.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      const k=position(e),i=+lo.value,j=+hi.value;
      drag={pointer:e.pointerId,el:i===j?null:Math.abs(k-i)<Math.abs(k-j)?lo:hi};
      rail.setPointerCapture(e.pointerId);
      move(e);
    };
    rail.onpointermove=move;
    rail.onpointerup=e=>{
      if(drag?.pointer!==e.pointerId)return;
      move(e);drag=null;apply();
    };
    rail.onpointercancel=()=>{drag=null;mount(host,nums,key,commit)};
  }
  return {valid,contains,mount};
})();
