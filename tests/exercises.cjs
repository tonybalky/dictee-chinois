const assert = require("node:assert/strict");
const playwright = require("playwright");

const engine = process.env.BROWSER || "chromium";
const site = process.argv[2] || "http://127.0.0.1:8854/";

async function main() {
  const browser = await playwright[engine].launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 740 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(7000);
    const tap = (selector) => page.locator(selector).tap();
    const text = (selector) => page.locator(selector).innerText();
    const wait = (selector) => page.locator(selector).first().waitFor();
    const go = async (mode) => {
      if (await page.isHidden("nav")) await tap("#home");
      await tap('nav a[href="#' + mode + '"]');
      await wait('body[data-mode="' + mode + '"]');
    };
    const enter = async (value) => {
      await page.fill("#entry", value);
      await page.press("#entry", "Enter");
    };
    const score = async (expected) => {
      await wait("#restart");
      assert.match(await text("#stage h2"), expected);
      assert.equal(
        await page.locator("#details .item").count(),
        Number((await text("#count")).split("/")[1]),
      );
    };
    await page.goto(site);
    await wait("#lessons");
    const vocab = await page.evaluate(() =>
      vocabulary().map(({ z, p, f }) => ({ z, p, f })),
    );
    assert.equal(
      new Set(vocab.map((x) => x.f)).size,
      vocab.length,
      "Ambiguous English prompts",
    );
    const word = (z) => vocab.find((x) => x.z === z);
    const translation = (f) => vocab.find((x) => x.f === f);
    const plain = (p) =>
      p
        .normalize("NFD")
        .replace(/[\u0300-\u036f…\s]/g, "")
        .toUpperCase();

    // Write accepts plain pinyin, traditional characters and accented pinyin.
    await go("write");
    await enter("   ");
    assert(await page.isVisible("#entry:invalid"));
    for (const key of ["plain", "z", "p"]) {
      const c = translation(await text("#stage h2"));
      await enter(key === "plain" ? plain(c.p) : c[key]);
      await wait("#continue");
      assert.match(await text("#stage h2"), /Correct/);
      await tap("#continue");
    }
    const missed = translation(await text("#stage h2"));
    await enter("not my answer");
    await wait("#continue");
    assert.equal(await text("#stage .zh"), missed.z);
    await tap("#continue");
    console.log(
      engine,
      "Write: blanks, no tones, characters, accents, correction",
    );

    // One missed word must cycle from missed choice through written recall.
    await go("learn");
    await tap("#review");
    await wait("#opt0");
    assert.equal(await text("#stage .zh"), missed.z);
    await tap("#skip");
    await tap("#continue");
    await wait("#opt0");
    const options = await page.locator(".choices button").allTextContents();
    assert.equal(new Set(options).size, 4);
    assert(options.includes(missed.f));
    await tap("#opt" + options.indexOf(missed.f));
    await tap("#continue");
    await enter("wrong");
    await tap("#continue");
    await enter(plain(missed.p));
    await tap("#continue");
    await score(/^1\s*\/\s*1/);
    await tap("#review");
    console.log(engine, "Learn: repeat missed, master, remove from review");

    await go("test");
    await page.selectOption("#lessons", "Lesson 1");
    const max = Number(await page.getAttribute("#amount", "max"));
    assert.equal(max, 28);
    for (const bad of ["", "0", "1.5", String(max + 1)]) {
      await page.fill("#amount", bad);
      await tap("#begin");
      assert(
        await page.isVisible("#amount:invalid"),
        "Invalid length accepted",
      );
    }
    for (const format of ["mixed", "choice", "tf", "written"]) {
      await page.selectOption("#format", format);
      await page.fill("#amount", "3");
      await tap("#begin");
      const seen = new Set();
      for (let i = 0; i < 3; i++) {
        await wait("#skip");
        assert.equal(
          await page.locator("#details, #continue, .answer").count(),
          0,
        );
        if (await page.isVisible("#entry")) {
          seen.add("written");
          await enter(translation(await text("#stage h2")).z);
        } else {
          const c = word(await text("#stage .zh"));
          if (await page.isVisible("#true")) {
            seen.add("tf");
            await tap(c.f === (await text("#stage h2")) ? "#true" : "#false");
          } else {
            seen.add("choice");
            const opts = await page
              .locator(".choices button")
              .allTextContents();
            await tap("#opt" + opts.indexOf(c.f));
          }
        }
      }
      assert.deepEqual(
        seen,
        new Set(format === "mixed" ? ["choice", "tf", "written"] : [format]),
      );
      await score(/^3\s*\/\s*3/);
      await tap("#restart");
    }
    await page.selectOption("#format", "written");
    await page.fill("#amount", "2");
    await tap("#begin");
    await enter("wrong answer");
    await tap("#skip");
    await score(/^0\s*\/\s*2/);
    assert.match(await text("#details"), /wrong answer/);
    assert.match(await text("#details"), /Skipped/i);
    await tap("#retry");
    assert.equal(await page.inputValue("#format"), "written");
    assert.equal(await page.inputValue("#amount"), "2");
    await tap("#begin");
    assert.match(await text("#count"), /\/\s*2$/);
    console.log(
      engine,
      "Test: invalid lengths, 4 formats, delayed score, retry",
    );

    await go("match");
    const left = await page.locator(".cn").allTextContents();
    const right = await page.locator('[id^="right"]').allTextContents();
    assert.equal(left.length, 6);
    const pair = (j) => "#right" + right.indexOf(word(left[j]).f);
    await tap("#left0");
    await tap("#left0");
    assert.equal(await page.locator(".chosen").count(), 0);
    await tap("#left1");
    await tap("#left0");
    await tap(pair(1));
    await page.waitForFunction(() =>
      document.querySelector("#status").textContent.includes("+2"),
    );
    await page.waitForFunction(() => !document.querySelector(".pairs .bad"));
    for (let j = 0; j < 6; j++) {
      await tap(pair(j));
      await tap("#left" + j);
      if (j < 5) assert(await page.isDisabled("#left" + j));
    }
    await score(/^4\s*\/\s*6/);
    assert(parseFloat(await text("#stage .muted")) >= 2);
    await page.waitForFunction(
      (last) =>
        player.currentTime > 0 &&
        player.src.endsWith(vocabulary().find((c) => c.z === last).a),
      left.at(-1),
    );
    await tap("#retry");
    assert.equal(await page.locator(".cn").count(), 2);
    await tap("#left0");
    await go("write");
    const label = await text("#label");
    await page.waitForTimeout(250);
    assert.equal(await text("#label"), label, "Timer survived mode switch");
    console.log(
      engine,
      "Match: deselect, swap, penalty, solved, retry, timer stopped",
    );
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
