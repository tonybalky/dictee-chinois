const assert = require("node:assert/strict");
const pw = require("playwright");
async function test() {
  const browser = await pw[process.env.BROWSER || "chromium"].launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 320, height: 650 },
      isMobile: true,
    });
    await p.goto(process.argv[2] + "#cards");
    await p.waitForSelector("#listen");
    const stats = await p.evaluate(async () => {
      const ctx = new AudioContext();
      const clips = new Set();
      const dup = new Set();
      const check = (ok, info) => {
        if (!ok) throw Error(info);
      };
      for (const c of cards) {
        check(
          ["l", "z", "p", "f", "a", "x", "y", "t", "b"].every((key) =>
            c[key]?.trim(),
          ),
          "Incomplete " + c.z,
        );
        check(!dup.has(c.book + c.l + c.f), "Duplicate answer " + c.f);
        dup.add(c.book + c.l + c.f);
        for (const path of [c.a, c.b]) clips.add(path);
      }
      const checkLayout = () =>
        check(
          document.documentElement.scrollWidth <= 320,
          "Overflow: " + deck[i]?.z,
        );
      mode = "cards";
      start(cards);
      for (i = 0; i < deck.length; i++) {
        for (reverse of [true, false]) {
          back = false;
          flash();
          checkLayout();
        }
        back = true;
        flash();
        checkLayout();
      }
      // Check every fallback MP3 on the test server. No external voice service.
      const imported = [...Object.values(catalog.pavc),...Object.values(catalog.mtc)].flat();
      for (const c of imported) {
        check(c.a && c.a.startsWith("audio/"),"Missing file: "+c.z);
        clips.add(c.a);
      }
      // Stress the longest terms, translations and pinyin on small screens.
      for(const field of ["z","f","p"]){
        start([...imported].sort((a,b)=>b[field].length-a[field].length).slice(0,20));
        for(i=0;i<deck.length;i++){
          back=true;
          flash();
          checkLayout();
        }
      }
      const files = [...clips];
      for (let k = 0; k < files.length; k += 5) {
        await Promise.all(
          files.slice(k, k + 5).map(async (path) => {
            const res = await fetch(path);
            check(res.ok, path);
            const buf = await ctx.decodeAudioData(await res.arrayBuffer());
            check(
              buf.duration > 0.1 &&
                buf.getChannelData(0).some((x) => Math.abs(x) > 0.001),
              "Silent " + path,
            );
          }),
        );
      }
      await ctx.close();
      return [cards.length+imported.length, clips.size];
    });
    assert(stats[0] >= 5629);
    assert(stats[1] >= 5000);
    console.log(stats, "words and decodable audio clips");
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
