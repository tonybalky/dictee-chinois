"use strict";
const CardContext = (() => {
  const esc = text => String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const cache = new Map();
  async function book(n) {
    if (!cache.has(n)) cache.set(n,fetch("context/mtc-"+n+".json?v=1").then(r=>{
      if(!r.ok)throw Error("Missing examples");
      return r.json();
    }).catch(e=>{cache.delete(n);throw e}));
    return cache.get(n);
  }
  function usage(z,tag,text) {
    if(z==="感冒")return "Here 感冒 is a verb. 了 marks a change of state.";
    if(z==="往"&&text.includes("往右轉"))return "往 introduces the direction 右 (right). 轉 is the main verb.";
    if(z==="幹嘛"&&text.includes("笑"))return "Here 幹嘛 means “why” in casual speech.";
    if(z==="過"&&tag==="Experience particle")return "After a verb, 過 marks a past experience.";
    if(z==="把"&&tag==="Coverb")return "把 introduces the object before the action.";
    if(z==="比"&&tag==="Coverb")return "比 introduces the person or thing used for comparison.";
    if(z==="著"&&tag==="Aspect particle")return "After a verb, 著 marks an ongoing action or state.";
    if(z==="醫生"&&text.includes("是有名的醫生"))return "醫生 is the noun after 是. 他爸爸 is the subject.";
    if(z==="不必"&&text.includes("坐公車"))return "不必 comes before 坐 and means there is no need to take the bus.";
    if(z==="打算"&&text.includes("打算去"))return "打算 + verb expresses a plan.";
    if(z==="要是"&&text.includes("就"))return "要是 introduces the condition. 就 introduces the result.";
    if(z==="比較"&&text.includes("比較冷"))return "Here 比較 modifies 冷 and means “relatively”.";
    if(z==="對"&&tag==="Coverb")return "對 introduces the person an attitude or action is directed toward.";
    if(z==="次"&&text.includes("第一次"))return "第一次 means “the first time”.";
    if(z==="歲"&&text.includes("六歲"))return "歲 follows a number to express age.";
    if(z==="接"&&text.includes("接朋友"))return "Here 接 means “pick up” and 朋友 is its object.";
    if(z==="碗"&&text.includes("兩碗飯"))return "碗 counts servings here. 兩碗飯 means “two bowls of rice”.";
    if(z==="青菜"&&text.includes("吃青菜"))return "青菜 is the object of 吃 (eat).";
    if(z==="出去"&&text.includes("剛出去"))return "出 means “out” and 去 indicates movement away from the speaker.";
    if(z==="我"&&text.startsWith("我是"))return "我 is the subject of this sentence.";
    if(z==="可以"&&text.includes("可以坐"))return "The auxiliary 可以 comes before 坐 to ask permission.";
    if(z==="決定"&&text.includes("弟弟決定"))return "弟弟 is the subject. 決定 is the main verb.";
    return "";
  }
  function citation(z,source) {
    if(!source)return "";
    const link=(href,name)=>'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>';
    if(source==="w")return link("https://en.wiktionary.org/wiki/"+encodeURIComponent(z)+"#Chinese","Wiktionary contributors · CC BY-SA 4.0");
    if(source==="d")return link("https://dict.concised.moe.edu.tw/","Taiwan MOE · 國語辭典簡編本");
    if(source==="c")return "Class example";
    if(source.startsWith("g"))return "NTNU MTC · Grammar slide "+esc(source.split("#")[1]);
    if(source.startsWith("tatoeba"))return link("https://tatoeba.org/en/sentences/show/"+source.match(/#(\d+)/)[1],source+" · CC BY 2.0 FR");
    return "";
  }
  function mark(text,z) {
    const word=z.split(/[（(=]/)[0].replace(/[\s…]/g,"");
    if(!word||!text.includes(word))return esc(text);
    return text.split(word).map(esc).join("<mark>"+esc(word)+"</mark>");
  }
  function render(z,entry,audio="",ref="") {
    const [tag,x,y,t,src]=entry;
    const hint=usage(z,tag,x);
    const line=(zh,py,en)=>'<span lang="zh-TW" class="cx-zh">'+mark(zh,z)+'</span><span class="cx-py">'+esc(py)+'</span>'+(en?'<span class="cx-en">'+esc(en)+'</span>':"");
    const credit=ref||citation(z,src);
    const first=line(x,y,t);
    return '<div class="cx"><div class="cx-header"><span>'+esc(tag)+'</span><span>In context</span></div>'+
      (audio?'<button type="button" id="example" class="cx-line" aria-label="Play example">'+first+audio+'</button>':'<div class="cx-line">'+first+'</div>')+
      (hint?'<div class="cx-hint">'+esc(hint)+'</div>':"")+
      (z==="感冒"?'<div class="cx-line cx-alt"><b>As a noun</b>'+line("我的感冒好了。","Wǒ de gǎnmào hǎo le.","My cold is gone.")+'</div>':"")+
      (credit?'<div class="cx-source">'+credit+'</div>':"")+'</div>';
  }
  return {book,render};
})();
