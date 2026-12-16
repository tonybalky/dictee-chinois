"use strict";

const byId = id => document.getElementById(id);
const lessonSelect = byId("lesson");
const audioStatus = byId("audio-status");
const synthesis = window.speechSynthesis;
const players = Array.from({ length: 2 }, () => {
  const player = new Audio();
  player.preload = "auto";
  return player;
});
const examplePlayer = new Audio();
let activePlayer;
let playback = 0;
let request = 0;
let lessons = [];
let lessonWords = [];
let round = [];
let results = [];
let revealed = false;

const currentWord = () => round[results.length];

function stopAudio() {
  playback++;
  activePlayer?.pause();
  activePlayer = undefined;
  synthesis?.cancel();
  audioStatus.textContent = "";
}

function prepare(player, src) {
  if (player.getAttribute("src") === src) return;
  player.src = src;
}

function preloadWord(word) {
  if (!word?.audio || players.some(player => player.getAttribute("src") === word.audio)) return;
  const player = players.find(candidate => candidate !== activePlayer);
  prepare(player, word.audio);
}

function speak(text, rate, token) {
  if (!synthesis || !window.SpeechSynthesisUtterance) {
    audioStatus.textContent = "Audio is unavailable on this device.";
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = synthesis.getVoices();
  utterance.voice = voices.find(voice => /^zh[-_]TW$/i.test(voice.lang))
    || voices.find(voice => /^zh(?:[-_]|$)/i.test(voice.lang))
    || null;
  utterance.lang = utterance.voice?.lang || "zh-TW";
  utterance.rate = rate;
  utterance.onstart = () => {
    if (token === playback) audioStatus.textContent = "";
  };
  utterance.onerror = () => {
    if (token === playback) audioStatus.textContent = "Audio couldn’t play. Try again or check your device’s Chinese voices.";
  };
  synthesis.speak(utterance);
}

async function playAudio(src, text, rate = 1, example = false) {
  stopAudio();
  const token = playback;
  audioStatus.textContent = "Loading audio…";
  if (!src) {
    speak(text, rate, token);
    return;
  }
  const player = example ? examplePlayer
    : players.find(candidate => candidate.getAttribute("src") === src) || players[0];
  activePlayer = player;
  prepare(player, src);
  player.currentTime = 0;
  player.playbackRate = rate;
  try {
    await player.play();
    if (token === playback) audioStatus.textContent = "";
  } catch {
    if (token !== playback) return;
    player.pause();
    speak(text, rate, token);
  }
}

function playWord(rate) {
  const word = currentWord();
  if (!word || byId("exercise").hidden) return;
  byId("slow").hidden = false;
  byId("reveal").hidden = revealed;
  void playAudio(word.audio, word.zh, rate);
  preloadWord(round[results.length + 1]);
}

function shuffle(words) {
  const order = [...words];
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

function showWord() {
  revealed = false;
  byId("exercise").classList.remove("is-revealed");
  byId("answer").hidden = true;
  byId("slow").hidden = true;
  byId("reveal").hidden = true;
  byId("instruction").textContent = "Listen and write";
  byId("progress-label").textContent = `Word ${results.length + 1} of ${round.length}`;
  byId("progress").value = results.length;
}

function startRound(words, focus = false) {
  stopAudio();
  round = shuffle(words);
  results = [];
  byId("results").hidden = true;
  byId("message").hidden = true;
  byId("exercise").hidden = false;
  byId("progress").hidden = false;
  byId("progress").max = round.length;
  showWord();
  preloadWord(currentWord());
  if (focus) byId("listen").focus();
}

function reveal() {
  const word = currentWord();
  if (!word || byId("reveal").hidden) return;
  revealed = true;
  byId("exercise").classList.add("is-revealed");
  byId("characters").textContent = word.zh;
  byId("pinyin").textContent = word.py || "";
  byId("translation").textContent = [word.en, word.tag].filter(Boolean).join(" · ");
  byId("example").hidden = !word.ex?.zh;
  if (word.ex?.zh) {
    byId("example-characters").textContent = word.ex.zh;
    byId("example-pinyin").textContent = word.ex.py || "";
    byId("example-translation").textContent = word.ex.en || "";
    if (word.exAudio) prepare(examplePlayer, word.exAudio);
  }
  byId("instruction").textContent = "Check your answer";
  byId("reveal").hidden = true;
  byId("answer").hidden = false;
  byId("characters").focus();
}

function renderList(id, words) {
  const items = words.map(word => {
    const item = document.createElement("li");
    const characters = document.createElement("span");
    characters.lang = "zh-Hant";
    characters.textContent = word.zh;
    const pinyin = document.createElement("span");
    pinyin.lang = "zh-Latn-pinyin";
    pinyin.textContent = word.py || "";
    item.append(characters, pinyin);
    return item;
  });
  if (!items.length) {
    const empty = document.createElement("li");
    empty.textContent = "None";
    items.push(empty);
  }
  byId(id).replaceChildren(...items);
}

function showResults() {
  stopAudio();
  const correct = results.filter(result => result.outcome === "correct").map(result => result.word);
  const incorrect = results.filter(result => result.outcome === "missed").map(result => result.word);
  const skipped = results.filter(result => result.outcome === "skipped").map(result => result.word);
  const graded = correct.length + incorrect.length;
  byId("exercise").hidden = true;
  byId("progress-label").textContent = "Dictation complete";
  byId("progress").value = round.length;
  byId("score").textContent = graded ? `${correct.length} of ${graded} correct` : "No words graded";
  byId("correct-title").textContent = `Correct (${correct.length})`;
  byId("incorrect-title").textContent = `Missed (${incorrect.length})`;
  renderList("correct-list", correct);
  renderList("incorrect-list", incorrect);
  byId("skipped-results").hidden = !skipped.length;
  byId("skipped-title").textContent = `Skipped (${skipped.length})`;
  renderList("skipped-list", skipped);
  byId("retry").hidden = !incorrect.length;
  byId("results").hidden = false;
  byId("result-title").focus();
}

function advance(outcome) {
  const word = currentWord();
  if (!word || byId("exercise").hidden || (outcome !== "skipped" && !revealed)) return;
  results.push({ word, outcome });
  if (!currentWord()) {
    showResults();
    return;
  }
  showWord();
  playWord();
  byId("listen").focus();
}

async function readJson(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function showMessage(text, retry = false) {
  byId("message-text").textContent = text;
  byId("reload").hidden = !retry;
  byId("message").hidden = false;
}

async function loadLesson(id) {
  const token = ++request;
  stopAudio();
  round = [];
  lessonWords = [];
  byId("progress").hidden = true;
  byId("exercise").hidden = true;
  byId("results").hidden = true;
  byId("message").hidden = true;
  byId("progress-label").textContent = "Loading lesson…";
  try {
    const ids = id === "all" ? lessons.map(lesson => lesson.id) : [id];
    const loaded = await Promise.all(ids.map(async lessonId => {
      const { words } = await readJson(`lessons/${encodeURIComponent(lessonId)}.json`);
      if (!Array.isArray(words) || words.some(word => typeof word?.zh !== "string" || !word.zh.trim())) {
        throw new Error("Invalid word list");
      }
      return words;
    }));
    if (token !== request) return;
    lessonWords = loaded.flat();
    if (lessonWords.length) {
      startRound(lessonWords);
    } else {
      byId("progress-label").textContent = "Empty lesson";
      showMessage("This lesson has no words yet.");
    }
  } catch {
    if (token !== request) return;
    byId("progress-label").textContent = "Loading failed";
    showMessage("This lesson couldn’t be loaded.", true);
  }
}

async function loadIndex() {
  byId("message").hidden = true;
  byId("progress-label").textContent = "Loading lessons…";
  try {
    const index = await readJson("lessons/index.json");
    if (!Array.isArray(index.lessons) || index.lessons.some(lesson => !lesson?.id || !lesson.title)) {
      throw new Error("Invalid lesson index");
    }
    lessons = index.lessons;
    if (!lessons.length) {
      byId("progress-label").textContent = "Lessons";
      showMessage("No lessons are available.");
      return;
    }
    lessonSelect.replaceChildren(...lessons.map(lesson =>
      new Option(lesson.count == null ? lesson.title : `${lesson.title} (${lesson.count})`, lesson.id)
    ));
    if (lessons.length > 1) lessonSelect.add(new Option("All lessons", "all"));
    lessonSelect.value = lessons.at(-1).id;
    lessonSelect.disabled = false;
    await loadLesson(lessonSelect.value);
  } catch {
    byId("progress-label").textContent = "Loading failed";
    showMessage("The lesson list couldn’t be loaded.", true);
  }
}

lessonSelect.onchange = () => loadLesson(lessonSelect.value);
byId("reload").onclick = () => lessonSelect.disabled ? loadIndex() : loadLesson(lessonSelect.value);
byId("listen").onclick = () => playWord();
byId("slow").onclick = () => playWord(0.8);
byId("reveal").onclick = reveal;
byId("example-audio").onclick = () => {
  const word = currentWord();
  if (revealed && word?.ex?.zh) void playAudio(word.exAudio, word.ex.zh, 1, true);
};
byId("correct").onclick = () => advance("correct");
byId("incorrect").onclick = () => advance("missed");
byId("skip").onclick = () => advance("skipped");
byId("retry").onclick = () => {
  const missed = results.filter(result => result.outcome === "missed").map(result => result.word);
  if (missed.length) startRound(missed, true);
};
byId("restart").onclick = () => {
  if (lessonWords.length) startRound(lessonWords, true);
};

void loadIndex();
