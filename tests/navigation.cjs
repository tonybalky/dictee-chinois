const assert = require("node:assert/strict");
const playwright = require("playwright");

const browserName = process.env.BROWSER || "chromium";
const url = new URL(process.argv[2] || "http://127.0.0.1:8854/");
const storageKey = "mandarin-v1";

async function test() {
  const browser = await playwright[browserName].launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 650 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(() => {
      window.clips = [];
      const Audio = window.Audio;
      window.Audio = class extends Audio {
        constructor(...args) {
          super(...args);
          this.addEventListener("playing", () =>
            window.clips.push({
              url: this.currentSrc,
              rate: this.playbackRate,
            }),
          );
        }
      };
    });
    const tap = (selector) => page.tap(selector);
    const text = (selector) => page.innerText(selector);
    const exists = (selector) => page.waitForSelector(selector);
    const openMode = async (mode) => {
      if (await page.isHidden("nav")) await tap("#home");
      await tap('nav a[href="#' + mode + '"]');
      await exists('body[data-mode="' + mode + '"]');
    };
    const clip = async (selector, rate = 1) => {
      await page.evaluate(() => {
        window.clips.length = 0;
      });
      await tap(selector);
      await page.waitForFunction(() => window.clips.length > 0);
      const audio = await page.evaluate(() => window.clips[0]);
      assert.equal(audio.rate, rate);
      return audio.url;
    };
    const fits = async () => {
      const widths = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
      ]);
      assert.ok(widths[0] <= widths[1], "Horizontal overflow: " + widths);
    };
    const seed = async (flags) => {
      await page.evaluate(
        ([key, flags]) => {
          localStorage.setItem(
            key,
            JSON.stringify({ scope: "Leçon 3", reverse: false, flags }),
          );
        },
        [storageKey, flags],
      );
      await page.reload();
      await exists("#lessons");
    };

    await page.goto(url.href);
    await exists("nav");
    assert.equal(await page.locator("nav a").count(), 6);
    assert(await page.isHidden("#stage"));
    await openMode("dictation");
    await exists("#listen");
    assert(await page.isHidden("nav"));
    await page.goBack();
    await exists("nav");
    await page.goForward();
    await exists("#listen");
    assert.ok(await page.isDisabled("#review"));
    for (const mode of [
      "learn",
      "test",
      "match",
      "write",
      "cards",
      "dictation",
    ]) {
      await openMode(mode);
      await fits();
    }
    assert.equal(await page.inputValue("#book"), "2");
    await page.selectOption("#book", "1");
    assert(await page.evaluate(() => deck.every((c) => c.book === 1)));
    const sizes = {1:24, 2:19, 3:26, 4:33, 5:36, 6:26, 8:30, 9:44, 10:39, 11:34, 12:39};
    assert.equal(await text("#count"), "1 / 350");
    for (const [n, size] of Object.entries(sizes)) {
      await page.selectOption("#lessons", "Lesson " + n);
      assert.equal(await text("#count"), "1 / " + size);
      await fits();
    }
    assert.match(await clip("#listen"), /book1-12/);
    await tap("#reveal");
    assert.match(await clip("#example"), /book1-12.*-ex/);
    await openMode("cards");
    await page.selectOption("#lessons", "Lesson 1");
    const missedWord = await text("#turn .zh");
    await tap("#again");
    await tap("#next");
    assert.match(await text("#review"), /2$/);
    await page.reload();
    await exists("#turn");
    await tap("#home");
    await tap("#notebook summary");
    await exists(".savedWord");
    assert.equal(await page.locator(".savedWord").count(), 2);
    await tap("#practiceMissed");
    await exists("#turn");
    assert.equal(await text("#turn .zh"), missedWord);
    assert.equal(await text("#count"), "1 / 2");
    await tap("#yes");
    await page.selectOption("#book", "2");
    assert(await page.isDisabled("#review"));
    await page.selectOption("#book", "1");
    assert.match(await text("#review"), /1$/);
    await tap("#notebook summary");
    await exists(".savedWord");
    assert.match(await text("#reviewWords"), /Got it · 1/);
    await openMode("dictation");
    await page.selectOption("#book", "2");
    assert.equal(await page.inputValue("#book"), "2");
    assert(await page.evaluate(() => deck.every((c) => c.book === 2)));
    const counts = {
      "Lesson 1": 28,
      "Lesson 3": 33,
      "Lesson 5": 35,
      "December 23": 26,
      All: 122,
    };
    for (const [lesson, n] of Object.entries(counts)) {
      await page.selectOption("#lessons", lesson);
      assert.equal(await text("#count"), "1 / " + n);
    }
    console.log("Mobile navigation and lesson counts OK");

    await seed({ "23 décembre行": true });
    await tap("#review");
    assert.equal(await text("#count"), "1 / 1");
    const word = await clip("#listen");
    assert.equal(await clip("#slow", 0.8), word);
    assert.doesNotMatch(
      await text("body"),
      /行|first line/i,
      "Dictation gave away the answer",
    );
    await tap("#wordToggle");
    assert.equal(await text("#reference"), "行");
    await tap("#wordToggle");
    assert(await page.isHidden("#reference"));
    await tap("#reveal");
    assert(await page.isHidden("#wordToggle"));
    assert.equal(await text(".zh"), "行");
    assert.equal(await clip("#listen"), word);
    assert.notEqual(await clip("#example"), word);
    await tap("#again");
    await exists("#retry");
    assert.equal(await clip("#details button"), word);
    await tap("#retry");
    await tap("#skip");
    assert.match(await text("#details"), /Skipped/);
    await tap("#restart");
    await tap("#reveal");
    await tap("#yes");
    assert.equal(await page.locator("#retry").count(), 0);
    await tap("#review");
    assert.ok(await page.isDisabled("#review"));
    await tap("#skip");
    await tap("#mix");
    assert.equal(await text("#count"), "1 / 122");
    console.log(
      "Dictation grading, replay, slow audio, review, skip and restart OK",
    );

    await seed({ "Leçon 1給": true });
    await page.goto(new URL("flashcards.html", url).href);
    await exists("#turn");
    assert.equal(await page.inputValue("#lessons"), "Lesson 3");
    await tap("#review");
    assert.equal(await text("#turn .zh"), "給");
    await tap("#turn");
    await fits();
    assert.equal(await text(".py"), "gěi");
    assert.notEqual(await clip("#listen"), await clip("#example"));
    await tap("#turn");
    await tap("#direction");
    assert.match(await text("#turn"), /give/);
    await tap("#again");
    await tap("#retry");
    await tap("#yes");
    await tap("#review");
    await page.selectOption("#lessons", "Lesson 1");
    await page.reload();
    await exists("#turn");
    assert.match(await text("#turn"), /give/);
    assert.ok(await page.isDisabled("#prev"));
    await tap("#direction");
    await tap("#next");
    await tap("#prev");
    assert.equal(await text("#count"), "1 / 28");
    await tap("#mix");
    await page.keyboard.press("ArrowRight");
    assert.equal(await text("#count"), "2 / 28");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await text("#count"), "1 / 28");
    await page.focus("#yes");
    await page.keyboard.press("Space");
    assert.equal(
      await text("#count"),
      "2 / 28",
      "Space must activate the focused button",
    );
    await page.evaluate(() => {
      for (let j = 1; j < 28; j++) document.querySelector("#next").click();
    });
    await exists("#restart");
    assert.match(
      await text("#review"),
      /27/,
      "Unrated cards should match the review summary",
    );
    await page.reload();
    await tap("#review");
    assert.equal(await text("#count"), "1 / 27");
    await tap("#yes");
    await openMode("dictation");
    assert.equal(await text("#count"), "1 / 26");
    await fits();
    assert.deepEqual(errors, []);
    console.log(
      browserName + " flashcards, keyboard, saved review and legacy URL OK",
    );
  } finally {
    await browser.close();
  }
}

test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
