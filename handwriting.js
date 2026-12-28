// Compare the geometry of an entire character, without consulting the answer.
const handwriting = (() => {
  const n = 8;
  function sample(stroke) {
    const lengths = [0];
    for (let j = 1; j < stroke.length; j++)
      lengths.push(
        lengths[j - 1] +
          Math.hypot(
            stroke[j][0] - stroke[j - 1][0],
            stroke[j][1] - stroke[j - 1][1],
          ),
      );
    const out = [];
    for (let k = 0, j = 1; k < n; k++) {
      const target = (lengths.at(-1) * k) / (n - 1);
      while (j < lengths.length - 1 && lengths[j] < target) j++;
      const a = stroke[j - 1],
        b = stroke[j] || a,
        t = (target - lengths[j - 1]) / (lengths[j] - lengths[j - 1] || 1);
      out.push(a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]));
    }
    return out;
  }
  function shape(lines) {
    const points = lines.flat(),
      xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const xl = Math.min(...xs),
      xr = Math.max(...xs),
      yt = Math.min(...ys),
      yb = Math.max(...ys);
    const size = Math.max(xr - xl, yb - yt, 1);
    return lines.map((line) =>
      sample(
        line.map(([x, y]) => [
          (x - (xl + xr) / 2) / size,
          (y - (yt + yb) / 2) / size,
        ]),
      ),
    );
  }
  function distance(a, b) {
    let forward = 0,
      reverse = 0;
    for (let k = 0; k < a.length; k += 2) {
      const r = a.length - 2 - k;
      forward += (a[k] - b[k]) ** 2 + (a[k + 1] - b[k + 1]) ** 2;
      reverse += (a[k] - b[r]) ** 2 + (a[k + 1] - b[r + 1]) ** 2;
    }
    return Math.min(forward, reverse + 0.08) / n;
  }
  function score(a, b) {
    const cost = a.map((line) => b.map((other) => distance(line, other)));
    let sum = 0;
    // Nearest stroke in both directions tolerates swapped strokes.
    for (const row of cost) sum += Math.min(...row);
    for (let j = 0; j < b.length; j++) {
      let best = Infinity;
      for (const row of cost) best = Math.min(best, row[j]);
      sum += best;
    }
    return (
      (sum + 0.065 * Math.abs(a.length - b.length)) / (a.length + b.length)
    );
  }
  let loading;
  function load() {
    return (loading ??= fetch("handwriting/strokes.json?v=10")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(({ strokes }) =>
        Object.entries(strokes).map(([z, lines]) => [
          z,
          shape(lines.map((s) => s.map(([x, y]) => [x, -y]))),
        ]),
      )
      .catch((e) => {
        loading = null;
        throw e;
      }));
  }
  async function recognize(lines) {
    if (!lines.length) return [];
    const model = await load(),
      input = shape(lines);
    return model
      .filter(
        ([, b]) =>
          Math.abs(b.length - input.length) <= Math.max(2, input.length * 0.4),
      )
      .map(([z, b]) => [z, score(input, b)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, 5)
      .map(([z]) => z);
  }
  function mount(parent, entry) {
    const box = document.createElement("div");
    box.className = "pad";
    box.innerHTML =
      '<button type="button" class="pen" aria-expanded="false">✎ &nbsp; Draw characters</button><div class="ink" hidden><small>Draw one character, then tap a suggestion.</small><canvas width="640" height="640" aria-label="Draw a Chinese character"></canvas><div class="suggest" aria-live="polite"></div><div class="editing"><button type="button">Undo</button><button type="button">Clear</button><button type="button">Delete last</button></div><small>On-device · limited character set · <a href="handwriting/ARPHICPL.TXT" target="_blank" rel="noopener">Stroke data license</a></small></div>';
    parent.append(box);
    const panel = box.querySelector(".ink"),
      canvas = box.querySelector("canvas"),
      ctx = canvas.getContext("2d"),
      options = box.querySelector(".suggest");
    const [toggle, undo, reset, erase] = box.querySelectorAll("button");
    let lines = [],
      pointer = null,
      version = 0;
    function paint() {
      ctx.clearRect(0, 0, 640, 640);
      ctx.lineWidth = 14;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.strokeStyle = "#193e38";
      for (const line of lines) {
        ctx.beginPath();
        ctx.moveTo(...line[0]);
        ctx.lineTo(...line[0]);
        for (const p of line) ctx.lineTo(...p);
        ctx.stroke();
      }
    }
    function state() {
      undo.disabled = reset.disabled = !lines.length;
      erase.disabled = !entry.value;
    }
    async function suggest() {
      const ticket = ++version;
      state();
      options.replaceChildren();
      if (!lines.length) return;
      try {
        const matches = await recognize(lines);
        if (ticket !== version) return;
        if (!matches.length) options.textContent = "Clear and try again.";
        for (const z of matches) {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = z;
          b.lang = "zh-TW";
          b.onclick = () => {
            entry.value += z;
            entry.dispatchEvent(new Event("input"));
            clearInk();
          };
          options.append(b);
        }
      } catch {
        if (ticket === version)
          options.textContent = "Could not load strokes. Try typing.";
      }
    }
    function clearInk() {
      lines = [];
      pointer = null;
      paint();
      suggest();
    }
    toggle.onclick = () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
      toggle.textContent = panel.hidden
        ? "✎  Draw characters"
        : "Hide drawing pad";
      parent.closest(".paper")?.classList.toggle("drawing", !panel.hidden);
      if (!panel.hidden) {
        load().catch(() => {});
        state();
        box.scrollIntoView({ block: "nearest" });
      }
    };
    function point(e) {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top].map((v, k) =>
        Math.max(0, Math.min(640, (v * 640) / (k ? r.height : r.width))),
      );
    }
    canvas.onpointerdown = (e) => {
      if (pointer !== null || e.button !== 0 || lines.length >= 40) return;
      e.preventDefault();
      pointer = e.pointerId;
      canvas.setPointerCapture(pointer);
      lines.push([point(e)]);
      version++;
      options.replaceChildren();
      paint();
    };
    canvas.onpointermove = (e) => {
      if (e.pointerId !== pointer) return;
      const p = point(e),
        line = lines.at(-1),
        prev = line.at(-1);
      if (
        Math.hypot(p[0] - prev[0], p[1] - prev[1]) >= 2 &&
        line.length < 1000
      ) {
        line.push(p);
        paint();
      }
    };
    canvas.onpointerup = (e) => {
      if (e.pointerId === pointer) {
        lines.at(-1).push(point(e));
        pointer = null;
        paint();
        suggest();
      }
    };
    canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      if (e.pointerId === pointer) {
        pointer = null;
        lines.pop();
        paint();
        suggest();
      }
    };
    undo.onclick = () => {
      pointer = null;
      lines.pop();
      paint();
      suggest();
    };
    reset.onclick = clearInk;
    erase.onclick = () => {
      entry.value = Array.from(entry.value).slice(0, -1).join("");
      entry.dispatchEvent(new Event("input"));
    };
    entry.addEventListener("input", state);
  }
  return { mount, recognize };
})();
