"use strict";
const $ = (id) => document.getElementById(id),
  stage = $("stage"),
  sel = $("lessons"),
  player = new Audio();
const modes = {
  dictation: ["Dictation", "M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"],
  cards: ["Flashcards", "M7 4h14v13H7zM3 8v13h14"],
  learn: ["Learn", "M2 9l10-5 10 5-10 5zM6 12v5q6 4 12 0v-5m4-3v7"],
  write: ["Write", "M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"],
  test: ["Test", "M5 4h14v18H5zM9 2h6v4H9zM8 14l3 3 5-6"],
  match: ["Match", "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
};
const icon = (d) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
const sound = icon("M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 4q8 8 0 16");
const btn = (id, text, cls = "") =>
  '<button type="button" id="' +
  id +
  '" class="' +
  cls +
  '">' +
  text +
  "</button>";
const on = (id, fn) => ($(id).onclick = fn);
const shuffle = (list) => {
  let a = [...list];
  for (let j = a.length - 1; j > 0; j--) {
    let k = Math.floor(Math.random() * (j + 1));
    [a[j], a[k]] = [a[k], a[j]];
  }
  return a;
};
const key = "mandarin-v1",
  legacy = (l) =>
    l.replace("Lesson", "Leçon").replace("December 23", "23 décembre"),
  id = (c) => c.uid || (c.book === 2 ? "" : "book" + c.book + "-") + legacy(c.l) + c.z;
let prefs = {};
try {
  prefs = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
const bookMenu = $("book"), courseMenu = $("course");
const params = new URLSearchParams(location.search);
const names = {class:"Our class",pavc:"NTU Manual",mtc:"NTNU"};
const requestedBook = params.get("book");
const requestedCourse = params.get("course") || (requestedBook ? "class" : prefs.course);
let course = Object.hasOwn(names,requestedCourse) ? requestedCourse : "class";
let book = Number(requestedBook || (course===(prefs.course||"class") && prefs.book) || (course==="class"?2:1));
const catalog = {class:{}};
cards.forEach((c,i)=>{
  c.wordType=cardData.labels[i];
  (catalog.class[c.book] ||= []).push(c);
});
for (const [src,books] of Object.entries(courses)) {
  catalog[src]={};
  for(const [b,units] of Object.entries(books)){
    catalog[src][b]=Object.entries(units).flatMap(([n,m])=>m.words.map(([z,p,f],i)=>({
      source:src,book:Number(b),l:"Lesson "+n,z,p,f,unit:n,wordIndex:i,
      a:pronunciationFiles[z+"|"+p]?.[0],recording:pronunciationFiles[z+"|"+p]?.[1],
      uid:[src,b,n,z,p,i].join(":")
    })));
  }
}
function selectBooks(){
  courseMenu.value=course;
  const books=Object.keys(catalog[course]);
  if(!books.includes(String(book)))book=Number(books[0]);
  bookMenu.replaceChildren(...books.map(b=>new Option("Book "+b,b)));
  bookMenu.value=String(book);
}
selectBooks();
const vocabulary = () => catalog[course][book];
const isRange=l=>/^\d+-\d+$/.test(l);
const lessonNumber = l => isRange(l)?l:l==="December 23"?"6":l.split(" ")[1]||"all";
const displayLesson = l => l==="December 23"?"Lesson 6":l;
let flags =
    prefs.flags &&
    typeof prefs.flags === "object" &&
    !Array.isArray(prefs.flags)
      ? prefs.flags
      : {},
  reverse = !!prefs.reverse,
  scope =
    [...new Set(vocabulary().map((c) => c.l))].find(
      (l) => (prefs.course||"class")===course && (!requestedBook || prefs.book===book) && legacy(l) === prefs.scope,
    ) || "All";
const lessonStops=()=>[...new Set(vocabulary().map(c=>Number(lessonNumber(c.l))))].sort((a,b)=>a-b);
const requestedLesson = params.get("lesson") || (!requestedBook && (prefs.course||"class")===course && isRange(prefs.scope)?prefs.scope:null);
if (requestedLesson==="all") scope="All";
else if(LessonRange.valid(requestedLesson,lessonStops())) scope=requestedLesson;
else if (requestedLesson) {
  const target = course==="class" && book===2 && requestedLesson==="6" ? "December 23" : "Lesson "+requestedLesson;
  scope=vocabulary().some(c=>c.l===target)?target:"All";
}
const inRange=c=>!isRange(scope)||LessonRange.contains(scope,Number(lessonNumber(c.l)));
const reviewPool=()=>vocabulary().filter(inRange);
const marked = () => reviewPool().filter((c) => flags[id(c)]);
const notebook = $("notebook");
const missedBefore = new Set([
  ...Object.keys(flags).filter(k => flags[k]),
  ...(Array.isArray(prefs.missed) ? prefs.missed : []),
]);
function refreshNotebook() {
  const pending = marked();
  for (const c of pending) missedBefore.add(id(c));
  const learned = reviewPool().filter(c => missedBefore.has(id(c)) && !flags[id(c)]);
  $("reviewCount").textContent = pending.length + (pending.length === 1 ? " word" : " words");
  $("reviewHint").textContent = pending.length
    ? names[course] + " · Book " + book + (isRange(scope)?" · Lessons "+scope.replace("-","–"):" · Missed or skipped across all lessons")
    : names[course] + " · Book " + book + " · Missed and skipped words appear here";
  $("practiceMissed").hidden = !pending.length;
  if (!notebook.open) { $("reviewWords").replaceChildren(); return; }
  const list = $("reviewWords");
  list.replaceChildren();
  for (const [name, words] of [["Needs practice", pending], ["Got it", learned]]) {
    if (!words.length) continue;
    const heading = document.createElement("h3");
    heading.textContent = name + " · " + words.length;
    list.append(heading);
    for (const c of words) {
      const row = document.createElement("div");
      row.className = "savedWord";
      row.innerHTML = '<button type="button" class="pronounce">' + sound +
        '</button><div><b lang="zh-TW">' + c.z + '</b> ' + c.p +
        '<small>' + c.f + '</small></div><small>' + displayLesson(c.l) + '</small>';
      row.firstChild.setAttribute("aria-label", "Play " + c.z);
      row.firstChild.onclick = () => play(c);
      list.append(row);
    }
  }
}
notebook.ontoggle = refreshNotebook;
on("practiceMissed", () => {
  if (!marked().length) return;
  review = true;
  notebook.open = false;
  if (mode !== "cards") location.hash = "cards";
  else {
    setup();
    window.scrollTo(0, 0);
  }
});
function save() {
  for (const k of Object.keys(flags)) if (flags[k]) missedBefore.add(k);
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        book,course,
        flags,
        missed: [...missedBefore],
        reverse,
        scope: scope === "All" ? "Tout" : legacy(scope),
      }),
    );
  } catch {}
}
function flag(c, ok) {
  if (ok) delete flags[id(c)];
  else flags[id(c)] = true;
  save();
  updateReview();
}
function updateReview() {
  refreshNotebook();
  $("review").textContent = review
    ? (isRange(scope)?"Back to range":"All lessons")
    : "Review · " + marked().length;
  $("review").disabled = !review && !marked().length;
  $("review").title = "Words to review in Book " + book + " on this browser";
}
const source = () =>
  review
    ? marked()
    : vocabulary().filter((c) => scope === "All" || c.l === scope || (isRange(scope)&&inRange(c)));
let mode,
  review = false,
  deck,
  i,
  results,
  timer,
  back,
  autoPlay = false,
  question,
  mastered,
  initial,
  queue;
const descriptions = {
  dictation: "Listen & write by hand",
  cards: "Flip & review words",
  learn: "Practice in small steps",
  write: "Type or draw answers",
  test: "Check your progress",
  match: "Race against the clock",
};
const menu = document.querySelector("nav");
menu.innerHTML = Object.entries(modes)
  .map(
    ([m, [label, d]], j) =>
      '<a href="#' +
      m +
      '" style="--delay:' +
      j * 45 +
      'ms"><span class="tileIcon">' +
      icon(d) +
      "</span><span>" +
      label +
      "<small>" +
      descriptions[m] +
      '</small></span></a>',
  )
  .join("");
const tutorTile = $("meetJade");
$("artwork").onclick = () => $("credit").showModal();
function setup() {
  const selected=lessonNumber(scope);
  const current=new URL(location.href);
  const tutorURL=new URL(tutorTile.href);
  for(const url of [current,tutorURL]){
    url.searchParams.set("course",course);
    url.searchParams.set("book",book);
    url.searchParams.set("lesson",selected);
  }
  history.replaceState(null,"",current);
  tutorTile.href=tutorURL.href;
  const study=new URL(course==="mtc"?"/mtc/":"/library/",tutorURL);
  study.searchParams.set("book",book);
  const related=course==="class" && book===2 ? ({"1":"3","3":"4"}[selected] || selected) : selected;
  let libraryLesson=related;
  if(course==="class" && isRange(scope)){
    const mapped=lessonStops().filter(n=>LessonRange.contains(scope,n)).map(n=>book===2?({1:3,3:4}[n]||n):n);
    libraryLesson=mapped[0]+"-"+mapped.at(-1);
  }
  study.searchParams.set("lesson",libraryLesson);
  $("library").href=study.href;
  $("library").querySelector("small").textContent=course==="mtc"?"Grammar, vocabulary & audio":
    "NTU Manual"+(course==="class"?" · Related material":"")+(libraryLesson!=="all"?(isRange(libraryLesson)?" · Lessons ":" · Lesson ")+libraryLesson.replace("-","–"):"");
  const lessons=[...new Set(vocabulary().map(c=>c.l))];
  const hash = location.hash.slice(1);
  mode = Object.hasOwn(modes, hash) ? hash : "home";
  const home = mode === "home";
  notebook.hidden = !home && mode !== "cards";
  notebook.open = false;
  if (home) menu.after(notebook);
  else $("status").after(notebook);
  document.body.dataset.mode = mode;
  document.title = home
    ? "Mandarin · Study modes"
    : modes[mode][0] + " · Mandarin";
  $("brand").textContent = home ? "Mandarin" : "Home";
  $("welcome").querySelector("h1").textContent = home
    ? "Practice"
    : modes[mode][0];
  const hasWords = !!vocabulary().length;
  menu.hidden = !home || !hasWords;
  $("progress").hidden = home || !hasWords;
  stage.hidden = home && hasWords;
  $("status").hidden = home;
  if (!marked().length) review = false;
  const wordCount=source().length;
  $("sourceInfo").textContent=wordCount+(wordCount===1?" word":" words")+
    (review?" to review":scope==="All"?" in this book":isRange(scope)?" in this range":" in this lesson");
  sel.replaceChildren();
  const empty = !vocabulary().length;
  sel.parentElement.hidden = empty;
  $("bar").parentElement.hidden = empty;
  $("label").parentElement.hidden = empty;
  if (empty) {
    clear();
    $("settings").replaceChildren();
    updateReview();
    stage.innerHTML =
      '<div class="paper scenic"><span class="eyebrow">Book ' +
      book +
      '</span><h2>No lessons yet</h2><p class="muted">Your vocabulary sheets will appear here.</p>' +
      btn("openBook", "Practice Book 2", "primary") +
      "</div>";
    on("openBook", () => {
      bookMenu.value = "2";
      bookMenu.onchange();
    });
    return;
  }
  for(const l of ["All",...lessons]){
    const label=l==="All"?"All "+lessons.length+(course==="class"?" worksheets":" lessons"):displayLesson(l);
    const title=course!=="class" && l!=="All"?courses[course][book][lessonNumber(l)].title:"";
    sel.add(new Option(title?label+" · "+title:label,l));
  }
  if(isRange(scope))sel.add(new Option("Lessons "+scope.replace("-","–"),scope));
  LessonRange.mount($("rangePicker"),lessonStops(),selected,next=>{
    scope=next==="all"?"All":isRange(next)?next:lessons.find(l=>lessonNumber(l)===next);
    review=false;
    save();
    setup();
  });
  if (review) sel.add(new Option("Review list", "review"));
  sel.value = review ? "review" : scope;
  if (home) {
    clear();
    $("settings").replaceChildren();
    updateReview();
    return;
  }
  $("settings").innerHTML =
    (mode === "cards"
      ? btn("direction", reverse ? "EN → 中文" : "中文 → EN")
      : "") +
    (["cards", "dictation", "write"].includes(mode)
      ? btn(
          "mix",
          icon(
            "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3",
          ),
        )
      : "");
  if ($("mix")) {
    $("mix").setAttribute("aria-label", "Shuffle and restart");
    $("mix").title = "Shuffle and restart";
    on("mix", () => start(shuffle(initial)));
  }
  if (mode === "cards")
    on("direction", () => {
      reverse = !reverse;
      save();
      $("direction").textContent = reverse ? "EN → 中文" : "中文 → EN";
      back = false;
      if (i < deck.length) flash();
    });
  start(mode === "cards" ? source() : shuffle(source()));
}
const bookScopes = {};
const lastBook = {};
courseMenu.onchange = () => {
  lastBook[course]=book;
  bookScopes[course+book]=scope;
  course=courseMenu.value;
  book=lastBook[course] || 1;
  selectBooks();
  scope=bookScopes[course+book] || "All";
  review=false;
  save();
  setup();
};
bookMenu.onchange = () => {
  bookScopes[course+book] = scope;
  book = Number(bookMenu.value);
  scope = bookScopes[course+book] || "All";
  review = false;
  if (vocabulary().length) save();
  setup();
};
sel.onchange = () => {
  if(sel.value==="review")return;
  review = false;
  scope = sel.value;
  save();
  setup();
};
on("review", () => {
  review = !review;
  if (!review && !isRange(scope)) scope = "All";
  save();
  setup();
});
window.onhashchange = () => {
  window.scrollTo(0, 0);
  setup();
  const title = document.querySelector("h1");
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
};
function clear() {
  $("wordToggle").hidden = true;
  clearInterval(timer);
  stopClip();
  $("status").textContent = "";
  stage.replaceChildren();
}
function start(list) {
  clear();
  updateReview();
  initial = [...list];
  deck = [...list];
  i = 0;
  results = [];
  back = false;
  autoPlay = false;
  mastered = new Set();
  if (mode === "match") return match();
  if (mode === "test") return testSetup();
  if (mode === "learn") {
    queue = deck.map((c) => ({ c, type: "choice" }));
    return learnNext();
  }
  show();
}
function progress(label, n, total, completed = n) {
  $("label").textContent = label;
  $("count").textContent = n + " / " + total;
  $("bar").style.width = (100 * completed) / total + "%";
}
// Keep one playback element for iOS. Warm only the upcoming word and example.
const upcoming = new Audio(),
  sample = new Audio();
function prepare(audio, path) {
  if (!path || navigator.connection?.saveData) return;
  if (audio.getAttribute("src") !== path || audio.error) {
    audio.preload = "auto";
    audio.src = path;
  }
}
player.onpause = player.onended = () =>
  document.body.classList.remove("playing");
const forms = z => {
  const base=z.replace(/[(（][^()（）]*[)）]/g,"").replace(/number|noun|\+/gi,"").trim();
  const alt=z.match(/[(（]=?([^()（）]+)[)）]/)?.[1]?.trim();
  const variants=[base,z,z.replace(/[()（）]/g,"")];
  if(base.includes("="))variants.push(...base.split("="));
  if(base==="唐朝/代")variants.push("唐朝","唐代");
  if(base==="有/無福消受")variants.push("有福消受","無福消受");
  if(base==="鍥而不舍/捨")variants.push("鍥而不舍","鍥而不捨");
  if(alt && ["故宮","公車","台灣"].includes(alt))variants.push(alt);
  return variants.filter(Boolean);
};
let playSequence=0, loadingTimer;
function stopClip(){
  playSequence++;
  clearTimeout(loadingTimer);
  player.onplaying=()=>document.body.classList.add("playing");
  player.pause();
}
window.addEventListener("pagehide",stopClip);
function play(c, rate = 1, example = false) {
  stopClip();
  const local=example?c.b:c.a;
  const recording=example?null:c.recording;
  $("status").textContent =
    !c.uid && c.book === 2 && c.z === "行" && !example && !!$("example")
      ? "Audio: 第一行 · first line"
      : "";
  function load(path){
    const seq=++playSequence;
    const fallback=()=>{
      if(seq!==playSequence)return;
      clearTimeout(loadingTimer);
      if(path!==local)return load(local);
      $("status").textContent="Tap to play again or check your sound.";
    };
    if(!path)return fallback();
    if(player.getAttribute("src")!==path || player.error)player.src=path;
    else if(player.readyState>0)player.currentTime=0;
    player.playbackRate=rate;
    player.onplaying=()=>{
      if(seq!==playSequence)return;
      clearTimeout(loadingTimer);
      document.body.classList.add("playing");
    };
    if(path!==local)loadingTimer=setTimeout(fallback,1800);
    player.play().catch(e=>{if(e.name!=="AbortError")fallback()});
  }
  load(recording||local);
}
const answer = (c) =>
  '<span class="answer"><span class="zh" lang="zh-TW">' +
  c.z +
  '</span><span class="py">' +
  c.p +
  '</span><span class="english">' +
  c.f +
  "</span></span>";
const example = (c) => !c.x ? "" :
  btn(
    "example",
    '<span lang="zh-TW">' +
      c.x +
      " " +
      sound +
      "</span><small>" +
      c.y +
      "</small>" +
      c.t,
    "example",
  );
const speaker = () => btn("listen", sound, "sound");
function wire(c) {
  $("listen").setAttribute("aria-label", "Play word");
  on("listen", () => play(c));
  if ($("example")) on("example", () => play(c, 1, true));
}
const actions = (content) => '<div class="actions">' + content + "</div>";
const gradeButtons = () =>
  btn("again", "↻ Review", "warm") + btn("yes", "✓ Got it", "primary");
function grade(c, ok) {
  results[i] = { c, ok };
  flag(c, ok);
  advance();
}
function advance() {
  i++;
  back = false;
  show();
  if (mode === "dictation" && autoPlay && i < deck.length) play(deck[i]);
}
let showWord = false;
let usePad = new URLSearchParams(location.search).has("draw");
function setupPad(host, entry) {
  handwriting.mount(host, entry);
  const toggle = host.querySelector(".pen");
  toggle.addEventListener("click", () => {
    usePad = toggle.getAttribute("aria-expanded") === "true";
  });
  if (usePad) toggle.click();
}
function show() {
  clear();
  if (i >= deck.length) return finish();
  const c = deck[i];
  progress(displayLesson(c.l), i + 1, deck.length, i);
  if (mode === "cards") return flash();
  if (mode === "dictation") {
    prepare(player, c.a);
    stage.innerHTML =
      '<div class="paper scenic"><div id="prompt"><div id="waves" aria-hidden="true"><i style="--h:10%;--n:0"></i><i style="--h:20%;--n:1"></i><i style="--h:12%;--n:2"></i><i style="--h:34%;--n:3"></i><i style="--h:55%;--n:4"></i><i style="--h:28%;--n:5"></i><i style="--h:72%;--n:6"></i><i style="--h:96%;--n:7"></i><i style="--h:50%;--n:8"></i><i style="--h:31%;--n:9"></i><i style="--h:69%;--n:10"></i><i style="--h:46%;--n:11"></i><i style="--h:80%;--n:12"></i><i style="--h:37%;--n:13"></i><i style="--h:18%;--n:14"></i><i style="--h:46%;--n:15"></i><i style="--h:27%;--n:16"></i><i style="--h:16%;--n:17"></i><i style="--h:8%;--n:18"></i></div><h2>Listen and write</h2></div>' +
      btn(
        "listen",
        sound + (autoPlay ? "Replay word" : "Play word"),
        "primary listen",
      ) +
      btn("slow", "0.8× &nbsp; Play slowly", "ghost") +
      '<div class="drawingArea"><form id="inkForm"><input id="drawn" placeholder="Your characters" aria-label="Your characters" required autocomplete="off"><button class="primary">Check</button></form></div>' +
      "</div>" +
      actions(btn("skip", "Skip") + btn("reveal", "Show answer", "primary"));
    const toggle = $("wordToggle");
    toggle.hidden = false;
    const character = document.createElement("span");
    character.id = "reference";
    character.lang = "zh-TW";
    $("prompt").after(character);
    function updatePrompt() {
      toggle.textContent = showWord ? "Hide word" : "Show word";
      toggle.setAttribute("aria-pressed", String(showWord));
      $("prompt").hidden = showWord;
      character.hidden = !showWord;
      character.textContent = showWord ? c.z : "";
    }
    updatePrompt();
    toggle.onclick = () => {
      showWord = !showWord;
      updatePrompt();
    };
    const field = $("drawn");
    setupPad(field.closest(".drawingArea"), field);
    $("inkForm").onsubmit = (e) => {
      e.preventDefault();
      const typed = field.value.trim();
      if (!typed) return;
      const correct = forms(c.z).some(z=>norm(typed)===norm(z));
      $("reveal").click();
      const feedback = document.createElement("p");
      feedback.className = correct ? "good" : "bad";
      feedback.textContent = (correct ? "Correct! " : "Your answer: ") + typed;
      stage.querySelector(".paper").prepend(feedback);
    };
    function listen(rate) {
      autoPlay = true;
      play(c, rate);
    }
    on("listen", () => listen(1));
    on("slow", () => listen(0.8));
    on("skip", () => grade(c, null));
    on("reveal", () => {
      toggle.hidden = true;
      prepare(upcoming, deck[i + 1]?.a);
      prepare(sample, c.b);
      stage.innerHTML =
        '<div class="paper back">' +
        speaker() +
        answer(c) +
        example(c) +
        "</div>" +
        actions(gradeButtons());
      wire(c);
      on("again", () => grade(c, false));
      on("yes", () => grade(c, true));
    });
    return;
  }
  ask(c, mode === "write" ? "written" : deck[i].type);
}
function cardBack(c) {
  if(!c.source)return CardContext.render(c.z,[c.wordType,c.x,c.y,c.t],sound);
  if(c.source==="pavc"){
    const key=c.book+"/"+c.unit;
    const credit='<a href="https://drive.google.com/file/d/'+cardData.sources[key]+'/view" target="_blank" rel="noopener noreferrer">Word source · NTU Manual '+c.book+' · Lesson '+c.unit+' · No. '+(c.wordIndex+1)+' ↗</a>';
    return CardContext.render(c.z,cardData.manual[key][c.wordIndex],"",credit);
  }
  return '<div id="cardUsage" aria-live="polite">Loading example…</div>';
}
function loadUsage(c){
  const target=$("cardUsage");
  if(!target)return;
  CardContext.book(c.book).then(units=>{
    if(target.isConnected)target.innerHTML=CardContext.render(c.z,units[c.unit][c.wordIndex]);
  }).catch(()=>{
    if(!target.isConnected)return;
    target.innerHTML=btn("retryExample","Retry example");
    on("retryExample",()=>loadUsage(c));
  });
}
function flash() {
  clear();
  const c = deck[i];
  const front =
    '<button class="paper front scenic" id="turn"><span class="eyebrow">' +
    (reverse ? "English" : "Mandarin") +
    '</span><span class="' +
    (reverse ? "english" : "zh") +
    '">' +
    (reverse ? c.f : c.z) +
    '</span><span class="hint">↻ &nbsp; Flip card</span></button>';
  stage.innerHTML =
    '<div class="wrap">' +
    (back
      ? '<div class="paper back">' +
        btn("turn", answer(c.source==="mtc"?{...c,f:c.f.replace(/^\(\s*[A-Z][A-Za-z-]*\s*\)\s*/,"")}:c)) +
        cardBack(c) +
        "</div>"
      : front) +
    speaker() +
    "</div>" +
    actions(
      btn("prev", "←", "arrow") + gradeButtons() + btn("next", "→", "arrow"),
    );
  if(back && c.source==="mtc")loadUsage(c);
  $("prev").disabled = !i;
  if (flags[id(c)]) $("status").textContent = "Saved in Review · Book " + book;
  $("again").title = "Save this word to Review";
  $("yes").title = "Remove this word from Review";
  wire(c);
  on("turn", () => {
    back = !back;
    flash();
  });
  on("again", () => grade(c, false));
  on("yes", () => grade(c, true));
  $("prev").setAttribute("aria-label", "Previous card");
  $("next").setAttribute("aria-label", "Next card");
  on("prev", () => {
    i--;
    back = false;
    show();
  });
  on("next", () => {
    // Unrated cards already count as missed at the end of the session.
    // Keep that result if the learner leaves before reaching the last card.
    if (!results[i]) grade(c, null);
    else advance();
  });
}
let lastTest;
function testSetup() {
  progress("Practice test", 0, deck.length);
  stage.innerHTML =
    '<div class="paper"><h2>Build your test</h2><p class="muted">Get your score and corrections at the end.</p><label class="opts">Questions<input id="amount" type="number" required min="1" max="' +
    deck.length +
    '" value="' +
    Math.min(10, deck.length) +
    '" style="width:95px"></label><label class="opts">Format<select id="format"><option value="mixed">Mixed</option><option value="choice">Multiple choice</option><option value="written">Written</option><option value="tf">True / false</option></select></label>' +
    btn("begin", "Start test", "primary") +
    "</div>";
  if (lastTest) {
    $("format").value = lastTest.format;
    $("amount").value = Math.min(deck.length, lastTest.amount);
  }
  on("begin", () => {
    if (!$("amount").reportValidity()) return;
    lastTest = { format: $("format").value, amount: Number($("amount").value) };
    const types = shuffle(["choice", "written", "tf"]);
    deck = shuffle(deck)
      .slice(0, Number($("amount").value))
      .map((c, j) => ({
        ...c,
        type: $("format").value === "mixed" ? types[j % 3] : $("format").value,
      }));
    show();
  });
}
function learnNext() {
  clear();
  if (!queue.length) return finish();
  progress("Words mastered", mastered.size, deck.length);
  question = queue.shift();
  ask(question.c, question.type);
}
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/u:|v/g, "ü")
    .normalize("NFD")
    .replace(/[\u0300-\u036f\s….,'’?!。！？-]/g, "")
    .replace(/([a-z])[0-5]/g, "$1");
function writtenAnswers(c){
  const alternatives={
    "唐朝/代":["tangchao","tangdai"],
    "有/無福消受":["youfuxiaoshou","wufuxiaoshou"],
    "台北 101":["taibeiyilingyi","taibei101"],
    "奧會=奧林匹克委員會":["aohui","aolinpikeweiyuanhui"],
    "鍥而不舍/捨":["qieerbushe"],
  };
  const pinyin=alternatives[c.z] || c.p.split("/").flatMap(p=>[
    p.replace(/[（(][^）)]*[）)]/g,""),p.replace(/[（()）]/g,""),
  ]);
  return [...forms(c.z),...pinyin].filter(v=>norm(v));
}
function ask(c, type) {
  const pool = reviewPool().filter(
    (x) =>
      x.z !== c.z && x.f !== c.f &&
      ![["哪裡", "哪兒"], ["這裡", "這兒"], ["那裡", "那兒"],
        ["相片", "像片"], ["姐姐", "姊姊"], ["公車", "公共汽車"],
        ["底下", "下面"]].some(pair => pair.includes(x.z) && pair.includes(c.z)) &&
      ![c.z, x.z].every((z) => ["以後", "後來"].includes(z)) &&
      !(x.f.includes("extremely") && c.f.includes("extremely")),
  );
  const local = pool.filter((x) => x.l === c.l);
  const others = shuffle(local.length >= 3 ? local : pool),
    options = shuffle([c, ...[...new Map(others.map(o=>[o.f,o])).values()].slice(0, 3)]);
  const offered = Math.random() < 0.5 ? c : others[0];
  const written = type === "written",
    tf = type === "tf",
    test = mode === "test";
  const title = written
    ? "Write in Mandarin"
    : tf
      ? "Does this match?"
      : "Choose the meaning";
  let body = written
    ? "<h2>" +
      c.f +
      '</h2><form><input id="entry" required pattern=".*\\S.*" aria-label="Answer" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Pinyin or characters"><small>Tones are optional.</small><button class="primary">Check answer</button></form>'
    : '<span class="zh">' +
      c.z +
      "</span>" +
      (tf
        ? "<h2>" +
          offered.f +
          "</h2>" +
          actions(btn("true", "True") + btn("false", "False"))
        : '<div class="choices">' +
          options.map((o, j) => btn("opt" + j, o.f)).join("") +
          "</div>");
  stage.innerHTML =
    '<div class="paper"><span class="eyebrow">' +
    title +
    "</span>" +
    (!written ? speaker() : "") +
    body +
    btn("skip", "I don’t know", "ghost") +
    "</div>";
  if (!written) wire(c);
  else {
    const container = document.createElement("div");
    $("entry").form.before(container);
    container.className = "drawingArea";
    setupPad(container, $("entry"));
  }
  function submit(ok, text) {
    const result = { c, ok, text, prompt: tf ? offered.f : null };
    if (test) {
      results.push(result);
      advance();
      return;
    }
    if (mode === "learn") {
      if (ok && written) {
        mastered.add(id(c));
        flag(c, true);
      } else {
        if (!ok) flag(c, false);
        queue.splice(Math.min(3, queue.length), 0, {
          c,
          type: ok ? "written" : type,
        });
      }
      const j = results.findIndex((r) => id(r.c) === id(c));
      if (j < 0) results.push(result);
      else results[j] = result;
    } else {
      results.push(result);
      flag(c, ok);
    }
    clear();
    stage.innerHTML =
      '<div class="paper back">' +
      speaker() +
      '<h2 class="' +
      (ok ? "good" : "bad") +
      '">' +
      (ok ? "Correct!" : "Not quite") +
      "</h2>" +
      answer(c) +
      example(c) +
      "</div>" +
      actions(
        btn(
          "continue",
          mode === "learn" && !ok ? "Continue · retry later" : "Continue",
          "primary",
        ),
      );
    wire(c);
    on("continue", mode === "learn" ? learnNext : advance);
  }
  on("skip", () => submit(null, "Skipped"));
  if (written) {
    $("entry").form.querySelector("button").textContent = test
      ? "Submit"
      : "Check answer";
    $("entry").form.onsubmit = (e) => {
      e.preventDefault();
      const v = $("entry").value.trim();
      if (v) submit(writtenAnswers(c).some(a => norm(a) === norm(v)), v);
    };
  } else if (tf) {
    for (const value of [true, false])
      on(String(value), () =>
        submit(value === (c === offered), value ? "True" : "False"),
      );
  } else options.forEach((o, j) => on("opt" + j, () => submit(c === o, o.f)));
}
function match() {
  // A character can appear in several lessons with different meanings.
  const batch = [];
  for (const c of deck) {
    if (!batch.some(x => x.z === c.z || x.f === c.f)) batch.push(c);
    if (batch.length === 6) break;
  }
  deck = batch;
  const other = shuffle(deck),
    wrong = new Set(),
    pairs = new Set();
  let selected,
    started,
    penalty = 0,
    locked = false;
  const elapsed = () =>
    started
      ? ((performance.now() - started) / 1000 + penalty).toFixed(1)
      : "0.0";
  progress("Match the pairs", 0, deck.length);
  stage.innerHTML =
    '<div class="pairs">' +
    deck
      .map((c, j) => btn("left" + j, c.z, "cn") + btn("right" + j, other[j].f))
      .join("") +
    "</div>";
  $("status").textContent =
    "Match each word to its meaning. Tap a tile to start.";
  function choose(slot, c, button) {
    if (locked) return;
    if (!started) {
      started = performance.now();
      timer = setInterval(
        () => ($("label").textContent = elapsed() + " s"),
        100,
      );
    }
    if (selected?.slot === slot) {
      selected.button.classList.remove("chosen");
      if (selected.button === button) {
        selected = null;
        return;
      }
    }
    if (!selected || selected.slot === slot) {
      selected = { slot, c, button };
      button.classList.add("chosen");
      return;
    }
    const first = selected;
    selected = null;
    first.button.classList.remove("chosen");
    if (first.c !== c) {
      wrong.add(id(c));
      wrong.add(id(first.c));
      locked = true;
      penalty += 2;
      $("status").textContent = "Try again · +2 s";
      for (const b of [button, first.button]) b.classList.add("bad");
      setTimeout(() => {
        for (const b of [button, first.button]) b.classList.remove("bad");
        locked = false;
      }, 450);
      return;
    }
    pairs.add(id(c));
    for (const b of [first.button, button]) {
      b.disabled = true;
      b.classList.add("solved");
    }
    progress(elapsed() + " s", pairs.size, deck.length);
    if (pairs.size === deck.length) {
      results = deck.map((x) => ({ c: x, ok: !wrong.has(id(x)) }));
      finish(elapsed() + " s including penalties");
    }
    play(c);
  }
  deck.forEach((c, j) => {
    on("left" + j, (e) => choose("left", c, e.currentTarget));
    on("right" + j, (e) => choose("right", other[j], e.currentTarget));
  });
}
function finish(note = "") {
  clear();
  i = deck.length;
  if (mode === "cards")
    results = deck.map((c, j) => results[j] || { c, ok: null });
  if (["cards", "test", "match"].includes(mode)) {
    for (const { c, ok } of results) {
      if (ok) delete flags[id(c)];
      else flags[id(c)] = true;
    }
    save();
    updateReview();
  }
  const missed = results.filter((r) => !r.ok),
    n = results.length - missed.length;
  progress("Session complete", deck.length, deck.length);
  stage.innerHTML =
    '<div class="paper"><span class="eyebrow">' +
    modes[mode][0] +
    "</span><h2>" +
    n +
    " / " +
    results.length +
    (mode === "learn"
      ? " mastered"
      : mode === "match"
        ? " first try"
        : " correct") +
    '</h2><p class="muted">' +
    (note ||
      Math.round((n / results.length) * 100) +
        "% · " +
        missed.length +
        " to review") +
    "</p>" +
    (missed.length ? btn("retry", "Retry missed words", "primary") : "") +
    btn("restart", mode === "match" ? "New round" : "Start again") +
    '</div><div id="details"></div>';
  if (missed.length) on("retry", () => start(shuffle(missed.map((r) => r.c))));
  on("restart", () => start(shuffle(initial)));
  for (const [label, group] of [
    ["Review", missed],
    ["Correct", results.filter((r) => r.ok)],
  ]) {
    if (!group.length) continue;
    const list = document.createElement("details");
    list.open = label === "Review";
    list.innerHTML = "<summary>" + label + " · " + group.length + "</summary>";
    for (const { c, text, ok, prompt } of group) {
      const item = document.createElement("div");
      item.className = "item";
      item.innerHTML =
        '<button aria-label="Play word">' +
        sound +
        "</button><b>" +
        c.z +
        "</b>" +
        c.p +
        "<p>" +
        c.f +
        "</p>";
      item.querySelector("button").onclick = () => play(c);
      if (!ok || prompt) {
        const p = document.createElement("small");
        p.textContent =
          (prompt ? "Shown: " + prompt + " · " : "") +
          (text ? "Your answer: " + text : ok === null ? "Skipped" : "Review");
        item.append(p);
      }
      list.append(item);
    }
    $("details").append(list);
  }
}
document.onkeydown = (e) => {
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.closest("input,select,a") ||
    (e.key === " " && e.target.closest("button")) ||
    e.repeat
  )
    return;
  const target =
    mode === "cards"
      ? { " ": "turn", ArrowLeft: "prev", ArrowRight: "next", a: "listen" }[
          e.key
        ]
      : e.key === "a"
        ? "listen"
        : null;
  if (target && $(target)) {
    e.preventDefault();
    $(target).click();
  }
};
setup();
