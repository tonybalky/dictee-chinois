// Usage: node tests/performance.cjs http://127.0.0.1:8854/
// One fresh browser session per engine, no device/network throttling.
// The first frame following a DOM update approximates visual readiness.
// Audio timings end at the browser's "playing" event, not speaker output.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");
const url = process.argv[2] || process.env.BASE_URL || "http://127.0.0.1:8854/";

async function measure(engine) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 375, height: 745 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.setDefaultTimeout(10000);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (res) => {
      if (res.status() >= 400 && !res.url().endsWith("/favicon.ico"))
        errors.push(res.status() + " " + new URL(res.url()).pathname);
    });
    await page.addInitScript(() => {
      const probe = (window.studyProbe = { ms: {}, rates: {} });
      const ready = new MutationObserver(() => {
        if (!document.getElementById("listen")) return;
        ready.disconnect();
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            probe.ms.coldReady = Math.round(performance.now());
          }),
        );
      });
      ready.observe(document, { subtree: true, childList: true });
    });
    await page.goto(url + "#dictation", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => window.studyProbe.ms.coldReady !== undefined,
    );

    async function action(name, trigger, target, speed) {
      await page.evaluate(
        ({ name, target }) => {
          const { ms, rates } = window.studyProbe;
          document.addEventListener(
            "click",
            () => {
              const start = performance.now();
              const end = () => {
                ms[name] = Math.round(performance.now() - start);
              };
              if (target === "audio") {
                player.addEventListener(
                  "playing",
                  () => {
                    rates[name] = player.playbackRate;
                    end();
                  },
                  { once: true },
                );
              } else {
                function tick() {
                  if (document.querySelector(target))
                    requestAnimationFrame(end);
                  else requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
              }
            },
            { once: true, capture: true },
          );
        },
        { name, target },
      );
      await page.locator(trigger).tap();
      try {
        await page.waitForFunction(
          (n) => window.studyProbe.ms[n] !== undefined,
          name,
        );
      } catch (error) {
        throw new Error(engine.name() + " stalled at " + name, {
          cause: error,
        });
      }
      if (speed) {
        const rate = await page.evaluate(
          (n) => window.studyProbe.rates[n],
          name,
        );
        assert.ok(
          Math.abs(rate - speed) < 0.01,
          name + " played at " + rate + "x",
        );
      }
    }

    await action("firstWord", "#listen", "audio", 1);
    await action("slowReplay", "#slow", "audio", 0.8);
    await action("reveal", "#reveal", "#example");
    await action("example", "#example", "audio", 1);
    await action("nextWord", "#yes", "audio", 1);
    const navigate = async (name) => {
      await page.tap("#home");
      await page.waitForSelector("nav");
      await action(
        name,
        'nav a[href="#' + name + '"]',
        'nav a[href="#' + name + '"][aria-current]',
      );
    };
    await navigate("cards");
    await action("flip", "#turn", "#example");
    for (const mode of ["learn", "write", "test", "match", "dictation"])
      await navigate(mode);

    const result = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const ms = window.studyProbe.ms;
      ms.firstByte = Math.round(nav.responseStart);
      const navTimes = ["cards", "learn", "write", "test", "match", "dictation"]
        .map((k) => ms[k])
        .sort((a, b) => a - b);
      ms.modeMedian = (navTimes[2] + navTimes[3]) / 2;
      return { ms, rates: window.studyProbe.rates };
    });
    console.log(JSON.stringify({ engine: engine.name(), ...result }));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

(async () => {
  const name = process.env.BROWSER || "chromium";
  assert.ok(
    ["chromium", "webkit"].includes(name),
    "Set BROWSER to chromium or webkit",
  );
  await measure({ chromium, webkit }[name]);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
