// Animated "Restorations Vote", two cases picked with buttons:
// inputs -> restorer -> 3 seeds (together, in a column) -> detections -> boxes fly to the original frame and fuse.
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
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const boxRect = (b, p) => {
    const x0 = clamp01(b.x0), y0 = clamp01(b.y0), x1 = clamp01(b.x1), y1 = clamp01(b.y1);
    return { x: p.x + x0 * p.w, y: p.y + y0 * p.h, w: Math.max(2, (x1 - x0) * p.w), h: Math.max(2, (y1 - y0) * p.h) };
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
    L.gen = { x: 262, y: 140, w: 116, h: 220 };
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
    const replay = el("button", "btn light", controls, '<i class="fas fa-redo"></i> Replay');

    let cur = 0, run = 0;
    // one button per case
    const pbtns = A.scenes.map((sc, i) => {
      const b = el("button", "va-tab", picker, sc.tab || sc.title);
      b.addEventListener("click", () => { cur = i; play(); });
      return b;
    });

    function rescale() {
      const s = Math.min(1, fitBox.clientWidth / W);
      stage.style.transform = `scale(${s})`;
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
        return () => {
          p.style.opacity = 1;
          p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 450, fill: "forwards", easing: "ease-out" })
            .onfinish = () => { p.style.strokeDasharray = "none"; p.setAttribute("marker-end", "url(#va-head)"); };
        };
      };
      // S-curve that ends in a short straight run, so the head sits on a horizontal line
      const curve = (x1, y1, x2, y2) => { const xe = x2 - 12, mx = (x1 + xe) / 2; return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${xe},${y2} L${x2},${y2}`; };

      const panel = (r, img, label) => {
        const wrap = el("div", "va-panel", stage); place(wrap, r);
        const im = el("img", "", wrap); im.src = IMG + img; im.alt = label;
        const lab = el("div", "va-label", stage, label);
        Object.assign(lab.style, { left: r.x - 30 + "px", top: r.y - 21 + "px", width: r.w + 60 + "px" });
        wrap.style.opacity = 0; lab.style.opacity = 0;
        return { wrap, lab, r };
      };
      const show = (pp, ms = 450) => [pp.wrap, pp.lab].forEach((e) => fade(e, 0, 1, ms));
      const pIn = panel(L.input, sc.input, sc.inputLabel);
      const pRef = sc.ref ? panel(L.ref, sc.ref, sc.refLabel) : null;
      const pSeeds = SEEDS.map((i) => panel(L.seeds[i], sc.seeds[i], "Seed " + (i + 1)));
      const pFused = panel(L.fused, sc.fusedBg, sc.fusedLabel);

      const gen = el("div", "va-gen", stage,
        '<div class="va-gen-title">Frozen generator</div>' +
        '<div class="va-lora">LoRA adapter</div>' +
        '<div class="va-seedrow">' + SEEDS.map((i) => `<span class="va-seedicon"><i class="fas fa-seedling"></i><small>${i + 1}</small></span>`).join("") + "</div>");
      place(gen, L.gen); gen.style.opacity = 0;
      const seedRow = gen.querySelector(".va-seedrow"); seedRow.style.opacity = 0;  // seeds appear once the inputs are in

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
      gen.animate([{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "scale(1)" }], { duration: 400, fill: "forwards" });
      aIns.forEach((f) => f());
      await wait(350); if (!alive()) return;
      const flyIn = (r, img, ty) => {
        const ghost = el("img", "va-ghost", stage); ghost.src = IMG + img; place(ghost, r);
        const dx = L.gen.x + L.gen.w / 2 - (r.x + r.w / 2), dy = L.gen.y + ty - (r.y + r.h / 2);
        return ghost.animate([
          { transform: "translate(0,0) scale(1)", opacity: .9 },
          { transform: `translate(${dx}px,${dy}px) scale(.25)`, opacity: 0 },
        ], { duration: 900, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" }).finished.then(() => ghost.remove());
      };
      const ins = [flyIn(L.input, sc.input, L.gen.h * (pRef ? .34 : .5))];
      if (pRef) ins.push(flyIn(L.ref, sc.ref, L.gen.h * .66));
      await Promise.all(ins); if (!alive()) return;
      seedRow.animate([{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }],
        { duration: 400, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
      await wait(450); if (!alive()) return;
      gen.classList.add("va-busy");
      await wait(1100); if (!alive()) return;

      // ---- 3. three seeds, together ----
      const icons = [...gen.querySelectorAll(".va-seedicon")];
      const st = stage.getBoundingClientRect(), sc_ = st.width / W;
      SEEDS.forEach((i) => {
        const r = L.seeds[i];
        aOut[i]();
        const ic = icons[i].getBoundingClientRect();
        const sx = (ic.left - st.left) / sc_, sy = (ic.top - st.top) / sc_;
        const fly = el("div", "va-seedfly", stage, '<i class="fas fa-seedling"></i>');
        Object.assign(fly.style, { left: sx + "px", top: sy + "px" });
        fly.animate([
          { transform: "translate(0,0) scale(1)", opacity: 1 },
          { transform: `translate(${r.x + r.w / 2 - sx - 10}px,${r.y + r.h / 2 - sy - 10}px) scale(1.6)`, opacity: 0 },
        ], { duration: 700, easing: "cubic-bezier(.3,0,.3,1)", fill: "forwards" }).finished.then(() => fly.remove());
        pSeeds[i].wrap.animate([{ opacity: 0, transform: "scale(.15)" }, { opacity: 1, transform: "scale(1)" }],
          { duration: 650, delay: 450, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
        fade(pSeeds[i].lab, 0, 1, 400, 650);
      });
      await wait(1400);
      gen.classList.remove("va-busy");
      if (!alive()) return;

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
          bx.animate([{ opacity: 0, transform: "scale(1.6)" }, { opacity: 1, transform: "scale(1)" }],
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
          flyEls.push({ f, to, g: sb.b.g });
          const lift = (i - 1) * 30;
          flights.push(f.animate([
            { left: from.x + "px", top: from.y + "px", width: from.w + "px", height: from.h + "px" },
            { left: (from.x + to.x) / 2 + "px", top: (from.y + to.y) / 2 + lift + "px",
              width: (from.w + to.w) / 2 + "px", height: (from.h + to.h) / 2 + "px" },
            { left: to.x + "px", top: to.y + "px", width: to.w + "px", height: to.h + "px" },
          ], { duration: 1100, delay: i * 200, easing: "cubic-bezier(.45,.05,.3,1)", fill: "forwards" }).finished);
        }
      });
      await Promise.all(flights); if (!alive()) return;
      await wait(250); if (!alive()) return;
      await Promise.all(flyEls.filter((x) => x.g != null).map((x) => {
        const t = boxRect(sc.fused[x.g], L.fused);
        return x.f.animate([
          { left: x.to.x + "px", top: x.to.y + "px", width: x.to.w + "px", height: x.to.h + "px", opacity: 1 },
          { left: t.x + "px", top: t.y + "px", width: t.w + "px", height: t.h + "px", opacity: .15 },
        ], { duration: 550, easing: "ease-in-out", fill: "forwards" }).finished;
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
          const tag = el("div", "va-tag va-tag-grey", stage, "dropped");
          Object.assign(tag.style, { left: x.r.x + x.r.w / 2 + "px", top: x.r.y - 3 + "px" });
          fade(tag, 0, 1, 300);
          fade(x.e, 1, .55, 700, 400);
          if (x.badge) fade(x.badge, 1, 0, 500, 200);   // its 1/3 vote goes with it
        } else {
          if (x.promoted) {
            x.e.classList.add("va-promoted");
            const tag = el("div", "va-tag va-tag-blue", stage, "promoted");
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
