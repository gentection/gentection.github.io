// Animated "Restorations Vote", two cases picked with buttons:
// inputs -> generator -> 3 seeds denoised together -> detections -> boxes fly to the original frame and fuse.
(function () {
  const A = window.ANIM;
  const IMG = "./static/images/anim/";
  const W = 1000, H = 490;                        // logical stage, scaled to the page width
  const SEEDS = [0, 1, 2];

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const el = (tag, cls, parent, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  };
  const place = (e, r) => Object.assign(e.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
  // moves and resizes an element placed at rectangle a so that it covers rectangle b, using only a transform
  const morph = (a, b) => `translate(${b.x - a.x}px,${b.y - a.y}px) scale(${b.w / a.w},${b.h / a.h})`;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const boxRect = (b, p) => {
    const x0 = clamp01(b.x0), y0 = clamp01(b.y0), x1 = clamp01(b.x1), y1 = clamp01(b.y1);
    return { x: p.x + x0 * p.w, y: p.y + y0 * p.h, w: Math.max(2, (x1 - x0) * p.w), h: Math.max(2, (y1 - y0) * p.h) };
  };
  // each restoration starts from its own random noise: fine grey grain over a few soft light and dark patches,
  // so the three seeds look like noise and still differ from each other at a glance
  const noise = (c) => {
    const w = c.width, h = c.height, g = c.getContext("2d"), d = g.createImageData(w, h);
    const gw = 6, gh = 4, grid = Array.from({ length: gw * gh }, () => Math.random());
    const ease = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const fx = x / (w - 1) * (gw - 1), fy = y / (h - 1) * (gh - 1);
        const x0 = Math.min(gw - 2, Math.floor(fx)), y0 = Math.min(gh - 2, Math.floor(fy));
        const tx = ease(fx - x0), ty = ease(fy - y0), at = (i, j) => grid[j * gw + i];
        const low = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
        const v = 100 + low * 105 + (Math.random() - .5) * 64, i = (y * w + x) * 4;
        d.data[i] = v - 8; d.data[i + 1] = v; d.data[i + 2] = v + 12; d.data[i + 3] = 255;
      }
    }
    g.putImageData(d, 0, 0);
    return c;
  };
  const fade = (e, from, to, ms, delay = 0) => e.animate([{ opacity: from }, { opacity: to }], { duration: ms, delay, fill: "both" });
  const fit = (aspect, cx, cy, cw, ch) => {
    let w = cw, h = cw / aspect;
    if (h > ch) { h = ch; w = ch * aspect; }
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  };

  function layout(sc) {
    const L = {};
    L.input = fit(sc.inAspect, 105, sc.ref ? 170 : 250, 200, 120);
    if (sc.ref) L.ref = fit(sc.inAspect, 105, 330, 200, 120);
    L.gen = { x: 245, y: 164, w: 150, h: 172 };
    // three seeds in a column
    L.seeds = [85, 250, 415].map((cy) => fit(sc.aspect, 565, cy, 260, 125));
    L.fused = fit(sc.aspect, 875, 250, 250, 170);
    return L;
  }

  function init() {
    const host = document.getElementById("vote-anim");
    if (!host || !A) return;
    const picker = el("div", "va-picker", host);
    if (A.scenes.length < 2) picker.style.display = "none";
    const fitBox = el("div", "va-fit", host);
    const stage = el("div", "va-stage", fitBox);
    stage.style.width = W + "px"; stage.style.height = H + "px";
    // Replay sits below the legend (index.html #vote-replay)
    const controls = document.getElementById("vote-replay") || el("div", "va-controls", host);
    const replay = el("button", "va-replay", controls, '<i class="fas fa-redo"></i>Replay');

    let cur = 0, run = 0;
    // one button per case
    const pbtns = A.scenes.map((sc, i) => {
      const b = el("button", "va-tab", picker, sc.tab || sc.title);
      b.addEventListener("click", () => { cur = i; play(); });
      return b;
    });

    function rescale() {
      const s = Math.min(1, fitBox.clientWidth / W);
      // zoom lays the stage out at its real size, so text and lines stay sharp. Scaling is the fallback.
      if ("zoom" in stage.style) stage.style.zoom = s; else stage.style.transform = `scale(${s})`;
      fitBox.style.height = H * s + "px";
    }
    window.addEventListener("resize", rescale);
    rescale();

    async function play() {
      const me = ++run;
      const alive = () => me === run;
      const sc = A.scenes[cur];
      pbtns.forEach((b, i) => b.classList.toggle("active", i === cur));
      const L = layout(sc);
      stage.innerHTML = "";
      [sc.input, sc.ref, sc.fusedBg, ...sc.seeds].filter(Boolean).forEach((n) => { new Image().src = IMG + n; });

      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "va-arrows"); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.innerHTML = '<defs><marker id="va-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>';
      stage.appendChild(svg);
      const arrow = (d) => {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("d", d);
        svg.appendChild(p);
        const len = p.getTotalLength();
        p.style.strokeDasharray = len; p.style.strokeDashoffset = len; p.style.opacity = 0;
        // the head appears only once the line has reached it
        const start = () => {
          p.style.opacity = 1;
          p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 200, fill: "forwards", easing: "ease-out" })
            .onfinish = () => { p.style.strokeDasharray = "none"; p.setAttribute("marker-end", "url(#va-head)"); };
        };
        start.path = p;
        return start;
      };
      // S-curve that ends in a short straight run, so the head sits on a horizontal line
      const curve = (x1, y1, x2, y2) => { const xe = x2 - 12, mx = (x1 + xe) / 2; return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${xe},${y2} L${x2},${y2}`; };

      const panel = (r, img, label) => {
        const wrap = el("div", "va-panel", stage); place(wrap, r);
        const im = el("img", "", wrap); im.src = IMG + img; im.alt = label;
        const lab = el("div", "va-label", stage, label);
        Object.assign(lab.style, { left: r.x - 30 + "px", top: r.y - 21 + "px", width: r.w + 60 + "px" });
        wrap.style.opacity = 0; lab.style.opacity = 0;
        return { wrap, lab, r, im };
      };
      const show = (pp, ms = 450) => [pp.wrap, pp.lab].forEach((e) => fade(e, 0, 1, ms));
      const pIn = panel(L.input, sc.input, sc.inputLabel);
      const pRef = sc.ref ? panel(L.ref, sc.ref, sc.refLabel) : null;
      const pSeeds = SEEDS.map((i) => panel(L.seeds[i], sc.seeds[i], "Seed " + (i + 1)));
      const pFused = panel(L.fused, sc.fusedBg, sc.fusedLabel);

      const gen = el("div", "va-gen", stage,
        '<div class="va-gen-title">Generative prior</div>' +
        '<div class="va-layers">' + '<div class="va-layer"><span class="va-w"></span><span class="va-a"></span></div>'.repeat(5) + "</div>" +
        '<div class="va-gen-key"><i></i>LoRA adapter</div>');
      place(gen, L.gen); gen.style.opacity = 0;

      const gx = L.gen.x + L.gen.w + 6, gy = L.gen.y + L.gen.h / 2;
      const aIns = [arrow(curve(L.input.x + L.input.w + 6, L.input.y + L.input.h / 2, L.gen.x - 6, L.gen.y + L.gen.h * (pRef ? .34 : .5)))];
      if (pRef) aIns.push(arrow(curve(L.ref.x + L.ref.w + 6, L.ref.y + L.ref.h / 2, L.gen.x - 6, L.gen.y + L.gen.h * .66)));
      const aOut = SEEDS.map((i) => arrow(curve(gx, gy, L.seeds[i].x - 6, L.seeds[i].y + L.seeds[i].h / 2)));
      const aFuse = SEEDS.map((i) => arrow(curve(L.seeds[i].x + L.seeds[i].w + 6, L.seeds[i].y + L.seeds[i].h / 2, L.fused.x - 6, L.fused.y + L.fused.h / 2)));

      const drawBox = (b, r, cls) => { const bx = el("div", "va-box " + cls, stage); place(bx, boxRect(b, r)); return bx; };

      // ---- 1. inputs ----
      show(pIn); if (pRef) show(pRef);
      await wait(500); if (!alive()) return;
      const inBoxes = [...(sc.inputMissed || []), ...sc.inputBoxes].map((b) => {
        const bx = drawBox(b, L.input, "va-" + b.kind);
        bx.animate([{ opacity: 0, transform: "scale(1.3)" }, { opacity: 1, transform: "scale(1)" }], { duration: 350, fill: "forwards" });
        return bx;
      });
      await wait(1300); if (!alive()) return;
      // the boxes are the detector's view of the input, not part of it: clear them before the input goes in
      await Promise.all(inBoxes.map((bx) => fade(bx, 1, 0, 300).finished)); if (!alive()) return;
      await wait(150); if (!alive()) return;

      // ---- 2. into the generator ----
      gen.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
        { duration: 450, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
      aIns.forEach((f) => f());
      await wait(800); if (!alive()) return;

      // ---- 3. the prior runs once per seed, and the three seeds leave it together while it runs ----
      // one pass of the prior: its layers light up from top to bottom
      const layers = [...gen.querySelectorAll(".va-layer")];
      const pass = () => Promise.all(layers.map((ly, j) => {
        const o = { duration: 210, delay: j * 26, easing: "ease-in-out", pseudoElement: "::after" };
        const glow = [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }];
        ly.children[1].animate(glow, o);
        return ly.children[0].animate(glow, o).finished;
      }));

      // each seed has its own noise
      const grains = SEEDS.map((i) => {
        const c = document.createElement("canvas");
        c.width = Math.round(L.seeds[i].w * 1.5); c.height = Math.round(L.seeds[i].h * 1.5); c.className = "va-noise";
        pSeeds[i].wrap.appendChild(noise(c));
        return c;
      });
      // a small copy of the noise rides the tip of its arrow, then opens into the panel
      const flowOut = (i, ms) => new Promise((done) => {
        const p = aOut[i].path, len = p.getTotalLength(), r = L.seeds[i], tw = 46, th = tw / sc.aspect;
        const t = document.createElement("canvas");
        t.width = grains[i].width; t.height = grains[i].height; t.className = "va-seedtile";
        t.getContext("2d").drawImage(grains[i], 0, 0);
        const home = { x: 0, y: 0, w: tw, h: th };
        place(t, home); t.style.opacity = 0;
        stage.appendChild(t);
        p.style.opacity = 1;
        const t0 = performance.now();
        const step = (now) => {
          if (!alive()) { done(); return; }
          const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k);
          const pt = p.getPointAtLength(len * e), at = { x: pt.x - tw / 2, y: pt.y - th / 2, w: tw, h: th };
          p.style.strokeDashoffset = len * (1 - e);
          t.style.transform = morph(home, at);
          t.style.opacity = Math.min(1, k * 6);
          if (k < 1) { requestAnimationFrame(step); return; }
          p.style.strokeDasharray = "none"; p.setAttribute("marker-end", "url(#va-head)");
          t.animate([{ transform: morph(home, at) }, { transform: morph(home, r) }],
            { duration: 340, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }).finished.then(() => {
            pSeeds[i].wrap.style.opacity = 1; t.remove();
            fade(pSeeds[i].lab, 0, 1, 300);
            done();
          });
        };
        requestAnimationFrame(step);
      });
      // the seeds travel during the three passes and arrive as the last one ends
      const flows = Promise.all(SEEDS.map((i) => flowOut(i, 600)));
      for (let n = 0; n < SEEDS.length; n++) { await pass(); if (!alive()) return; }
      await flows; if (!alive()) return;
      // as soon as a seed has opened to full size, its restoration comes out of the noise, quickly
      await Promise.all(SEEDS.map((i) =>
        grains[i].animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: "ease-in-out", fill: "forwards" }).finished));
      if (!alive()) return;
      grains.forEach((c) => c.remove());
      await wait(350); if (!alive()) return;

      // ---- 4. detection on each seed ----
      const seedEls = SEEDS.map(() => []);
      SEEDS.forEach((i) => {
        const r = L.seeds[i];
        const scan = el("div", "va-scan", stage);
        place(scan, { x: r.x, y: r.y, w: 3, h: r.h });
        scan.animate([{ transform: "translateX(0)", opacity: 1 }, { transform: `translateX(${r.w}px)`, opacity: .2 }],
          { duration: 650, easing: "ease-in-out", fill: "forwards" }).finished.then(() => scan.remove());
        // missed objects (yellow) stay on their panel: they are not detections, so they never fly or vote
        for (const b of (sc.seedMissed || [])[i] || []) {
          const bx = drawBox(b, r, "va-miss");
          bx.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: Math.max(0, clamp01((b.x0 + b.x1) / 2) * 650), fill: "both" });
        }
        for (const b of sc.seedBoxes[i]) {
          const bx = drawBox(b, r, "va-" + b.kind);
          const delay = Math.max(0, clamp01((b.x0 + b.x1) / 2) * 650 - 40);
          bx.animate([{ opacity: 0, transform: "scale(1.2)" }, { opacity: 1, transform: "scale(1)" }],
            { duration: 280, delay, easing: "ease-out", fill: "both" });
          seedEls[i].push({ b, bx });
          if (b.kind === "fp") {
            const tag = el("div", "va-tag va-tag-red", stage, sc.fpTag || "hallucinated");
            const br = boxRect(b, r);
            Object.assign(tag.style, { left: br.x + br.w / 2 + "px", top: br.y - 3 + "px" });
            fade(tag, 0, 1, 250, delay + 200);
          }
        }
      });
      await wait(2200); if (!alive()) return;

      // ---- 5. boxes fly to the original frame and merge ----
      show(pFused);
      aFuse.forEach((f) => f());
      await wait(450); if (!alive()) return;
      const flights = [], flyEls = [];
      SEEDS.forEach((i) => {
        for (const sb of seedEls[i]) {
          const from = boxRect(sb.b, L.seeds[i]), to = boxRect(sb.b, L.fused);
          const f = el("div", "va-box va-fly va-" + sb.b.kind, stage); place(f, from);
          flyEls.push({ f, from, to, g: sb.b.g });
          const lift = (i - 1) * 30;
          const half = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + lift, w: (from.w + to.w) / 2, h: (from.h + to.h) / 2 };
          flights.push(f.animate([{ transform: morph(from, from) }, { transform: morph(from, half) }, { transform: morph(from, to) }],
            { duration: 1100, delay: i * 200, easing: "cubic-bezier(.45,.05,.3,1)", fill: "forwards" }).finished);
        }
      });
      await Promise.all(flights); if (!alive()) return;
      await wait(250); if (!alive()) return;
      await Promise.all(flyEls.filter((x) => x.g != null).map((x) => {
        const t = boxRect(sc.fused[x.g], L.fused);
        return x.f.animate([{ transform: morph(x.from, x.to), opacity: 1 }, { transform: morph(x.from, t), opacity: .15 }],
          { duration: 550, easing: "ease-in-out", fill: "forwards" }).finished;
      })); if (!alive()) return;
      flyEls.forEach((x) => x.f.remove());

      (sc.fusedMissed || []).forEach((b) => fade(drawBox(b, L.fused, "va-miss"), 0, 1, 300));
      const fusedEls = sc.fused.map((fb) => {
        const dropped = fb.kind === "dropped";
        const e = drawBox(fb, L.fused, dropped ? "va-fp" : fb.kind === "fp" ? "va-fp va-merged-fp" : "va-merged");
        e.animate([{ transform: "scale(1.25)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], { duration: 300, fill: "forwards" });
        const r = boxRect(fb, L.fused);
        let badge = null;
        if (fb.votes > 0) {
          badge = el("div", "va-badge" + (dropped ? " va-badge-red" : ""), stage, `${fb.votes}/3`);
          Object.assign(badge.style, { left: r.x + r.w - 2 + "px", top: r.y - 2 + "px" });
          badge.animate([{ transform: "translate(-50%,-50%) scale(0)" }, { transform: "translate(-50%,-50%) scale(1)" }],
            { duration: 260, easing: "cubic-bezier(.3,1.6,.6,1)", fill: "forwards" });
        }
        return { e, badge, dropped, r, promoted: !!fb.promoted };
      });
      await wait(1500); if (!alive()) return;

      // ---- 6. drop the hallucinated object ----
      for (const x of fusedEls) {
        if (x.dropped) {
          x.e.classList.add("va-dropped");
          const tag = el("div", "va-tag va-tag-green", stage, "dropped");
          Object.assign(tag.style, { left: x.r.x + x.r.w / 2 + "px", top: x.r.y - 3 + "px" });
          fade(tag, 0, 1, 300);
          fade(x.e, 1, .55, 700, 400);
          if (x.badge) fade(x.badge, 1, 0, 500, 200);   // its 1/3 vote goes with it
        } else {
          if (x.promoted) {
            x.e.classList.add("va-promoted");
            const tag = el("div", "va-tag va-tag-green", stage, "promoted");
            Object.assign(tag.style, { left: x.r.x + x.r.w / 2 + "px", top: x.r.y - 3 + "px" });
            fade(tag, 0, 1, 300);
          }
          if (x.badge) fade(x.badge, 1, 0, 600, x.promoted ? 2200 : 1100);
        }
      }
    }

    replay.addEventListener("click", play);
    const io = new IntersectionObserver((ents) => {
      if (ents.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
    }, { threshold: 0.35 });
    io.observe(host);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
