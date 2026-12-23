// Compare section: three seeds under one shared slider, and the combine-the-seeds animation.
(function () {
  const NS = "http://www.w3.org/2000/svg";

  function layer(img, w, h, boxes, missed, show, weak = []) {
    const L = document.createElement("div"); L.className = "cmp-layer";
    const im = document.createElement("img"); im.src = img; im.alt = "";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.setAttribute("preserveAspectRatio", "none");
    const add = (b) => {
      const r = document.createElementNS(NS, "rect");
      r.setAttribute("x", b[0]); r.setAttribute("y", b[1]); r.setAttribute("width", b[2]); r.setAttribute("height", b[3]);
      r.setAttribute("class", "bx-" + b[4]);
      svg.appendChild(r);
    };
    if (show) { missed.forEach(add); weak.forEach(add); boxes.forEach(add); }
    L.append(im, svg);
    return L;
  }

  function initCompare() {
    const root = document.getElementById("compare");
    const C = window.COMPARE;
    if (!root || !C) return;
    const tabs = root.querySelector(".cmp-scenes");
    const sel = root.querySelector(".cmp-left");
    const rowsBox = root.querySelector(".cmp-rows");
    const inputsBox = root.querySelector(".cmp-inputs");
    const showBoxes = root.querySelector(".cmp-boxes");
    let scene = C[0], pos = 50;

    C.forEach((s, i) => {
      const b = document.createElement("button");
      b.className = "cmp-tab"; b.textContent = s.title;
      b.addEventListener("click", () => pick(i));
      tabs.appendChild(b);
    });

    function pick(i) {
      scene = C[i];
      pos = scene.split || 50;   // where the slider starts on this scene
      if (typeof resetFused === "function") resetFused();
      [...tabs.children].forEach((b, j) => b.classList.toggle("active", j === i));
      sel.textContent = scene.left[0].label;  // left side is always the degraded input (left[0])
      renderInputs();
      render();
      ["compare/" + scene.left[0].img, ...(scene.inputs || []).map((x) => "compare/" + x.img), ...scene.seeds.map((s) => "seeds/" + s.img)]
        .forEach((p) => { new Image().src = "./static/images/" + p; });
    }

    // ---- the model's inputs above the panels ----
    // With a second sensor, a lens under the cursor shows the sensor on the degraded image.
    function renderInputs() {
      const [inp, ref] = scene.inputs || [];
      inputsBox.innerHTML = "";
      if (!inp) return;
      const src = (x) => "./static/images/compare/" + x.img;
      const figure = (x) => {
        const fig = document.createElement("figure"); fig.className = "cmp-input";
        const ov = document.createElement("div"); ov.className = "cmp-ov";
        const im = new Image(); im.src = src(x); im.alt = x.label;
        const cap = document.createElement("figcaption"); cap.textContent = x.label;
        ov.append(im); fig.append(ov, cap);
        return { fig, ov };
      };
      const a = figure(inp);
      if (!ref) { inputsBox.append(a.fig); return; }
      const hide = "circle(0 at 50% 50%)";
      const top = new Image(); top.src = src(ref); top.alt = ""; top.className = "cmp-ov-top"; top.style.clipPath = hide;
      a.ov.append(top); a.ov.classList.add("lens");
      a.ov.addEventListener("pointermove", (e) => {
        const R = a.ov.getBoundingClientRect();
        top.style.clipPath = `circle(${Math.round(R.width * 0.16)}px at ${e.clientX - R.left}px ${e.clientY - R.top}px)`;
      });
      a.ov.addEventListener("pointerleave", () => { top.style.clipPath = hide; });
      inputsBox.append(a.fig, figure(ref).fig);
    }

    function render() {
      const o = scene.left[0];
      rowsBox.innerHTML = "";
      scene.seeds.forEach((sd, i) => {
        const row = document.createElement("div"); row.className = "cmp-row";
        const stage = document.createElement("div"); stage.className = "cmp-stage";
        stage.style.aspectRatio = `${scene.w} / ${scene.h}`;
        const under = layer("./static/images/seeds/" + sd.img, scene.w, scene.h, sd.boxes, sd.missed, showBoxes.checked, sd.weak);
        const over = layer("./static/images/compare/" + o.img, scene.w, scene.h, o.boxes, o.missed, showBoxes.checked);
        over.classList.add("cmp-over");
        const handle = document.createElement("div"); handle.className = "cmp-handle";
        handle.tabIndex = 0; handle.setAttribute("role", "slider"); handle.setAttribute("aria-label", "Comparison position");
        stage.append(under, over, handle);
        bindDrag(stage, handle);
        row.append(stage);
        rowsBox.appendChild(row);
      });
      setPos(pos);
    }

    function setPos(p) {
      pos = Math.max(0, Math.min(100, p));
      rowsBox.querySelectorAll(".cmp-over").forEach((e) => { e.style.clipPath = `inset(0 ${100 - pos}% 0 0)`; });
      rowsBox.querySelectorAll(".cmp-handle").forEach((e) => { e.style.left = pos + "%"; e.setAttribute("aria-valuenow", Math.round(pos)); });
    }
    function bindDrag(stage, handle) {
      let drag = false;
      const at = (e) => { const r = stage.getBoundingClientRect(); setPos(((e.clientX - r.left) / r.width) * 100); };
      stage.addEventListener("pointerdown", (e) => { drag = true; stage.setPointerCapture(e.pointerId); at(e); });
      stage.addEventListener("pointermove", (e) => { if (drag) at(e); });
      stage.addEventListener("pointerup", () => { drag = false; });
      handle.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") setPos(pos - 5);
        if (e.key === "ArrowRight") setPos(pos + 5);
      });
    }
    // ---- combine the three seeds: boxes fly onto the original frame and merge ----
    const combineBtn = root.querySelector(".cmp-combine-btn");
    const fusedBox = root.querySelector(".cmp-fused");
    const fusedHead = root.querySelector(".cmp-fused-head");
    const fusedStage = root.querySelector(".cmp-fused-stage");
    const fusedImg = fusedStage.querySelector("img");
    const fusedSvg = fusedStage.querySelector("svg");
    const layerFly = document.createElement("div"); layerFly.className = "cmp-fly-layer"; root.appendChild(layerFly);
    let combineRun = 0;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    function resetFused() {
      combineRun++;
      fusedBox.hidden = true; layerFly.innerHTML = ""; fusedSvg.innerHTML = "";
      fusedStage.querySelectorAll(".cmp-vote").forEach((e) => e.remove());
    }
    function relRect(stageEl, b) {
      const r = stageEl.getBoundingClientRect(), R = root.getBoundingClientRect();
      return { x: r.left - R.left + (b[0] / scene.w) * r.width, y: r.top - R.top + (b[1] / scene.h) * r.height,
               w: (b[2] / scene.w) * r.width, h: (b[3] / scene.h) * r.height };
    }
    const px = (r) => ({ left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    async function combine() {
      const me = ++combineRun; const alive = () => me === combineRun;
      layerFly.innerHTML = ""; fusedSvg.innerHTML = "";
      fusedStage.querySelectorAll(".cmp-vote").forEach((e) => e.remove());
      fusedImg.src = "./static/images/compare/" + scene.orig;
      fusedStage.style.aspectRatio = `${scene.w} / ${scene.h}`;
      fusedSvg.setAttribute("viewBox", `0 0 ${scene.w} ${scene.h}`);
      fusedHead.innerHTML = `<b>Fused, K = 3</b>, ${scene.origLabel}`;
      fusedBox.hidden = false;
      fusedBox.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, fill: "both" });
      fusedBox.scrollIntoView({ block: "nearest", behavior: "smooth" });
      await wait(500); if (!alive()) return;
      const stages = [...rowsBox.querySelectorAll(".cmp-stage")];
      const hasWeak = scene.seeds.some((sd) => sd.weak.length);
      const flights = [], flies = [];

      const items = [];
      scene.seeds.forEach((sd, i) => {
        if (showBoxes.checked) sd.missed.forEach((m) => items.push({ i, b: m, miss: true }));
        sd.boxes.forEach((b) => items.push({ i, b, miss: false }));
        sd.weak.forEach((b) => items.push({ i, b, miss: false, weak: true }));
      });
      // low-confidence detections that went into the fusion appear first, faint, on their seed panels
      items.forEach(({ i, b, miss, weak }) => {
        const from = relRect(stages[i], b), to = relRect(fusedStage, b);
        const f = document.createElement("div");
        f.className = "cmp-flybox" + (miss ? " miss" : weak ? " weak" : b[4] === "fp" ? " fp" : "");
        Object.assign(f.style, px(from)); layerFly.appendChild(f);
        if (weak) f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: "backwards" });
        flies.push({ f, to, g: miss ? null : b[5], miss });
        const mid = { x: (from.x + to.x) / 2 + (i - 1) * 40, y: (from.y + to.y) / 2 - 30, w: (from.w + to.w) / 2, h: (from.h + to.h) / 2 };
        flights.push(f.animate([px(from), px(mid), px(to)], { duration: 1100, delay: (hasWeak ? 900 : 0) + i * 220, easing: "cubic-bezier(.45,.05,.3,1)", fill: "forwards" }).finished);
      });
      await Promise.all(flights); if (!alive()) return;
      await wait(250); if (!alive()) return;
      await Promise.all(flies.map((x) => {
        // A missed object is not a detection, so it never merges and never counts as a vote. It waits where it landed:
        // if the fusion found the object, the fused box replaces it in place. If not, it is drawn again as missed.
        if (x.miss) return x.f.animate([{ opacity: 1 }, { opacity: .6 }], { duration: 550, fill: "forwards" }).finished;
        if (x.g == null) {   // no fused box took it: dropped
          x.f.classList.add("dropped");
          return x.f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, delay: 300, fill: "forwards" }).finished;
        }
        const t = relRect(fusedStage, scene.fusedBoxes[x.g]);
        return x.f.animate([{ ...px(x.to), opacity: 1 }, { ...px(t), opacity: .15 }], { duration: 550, easing: "ease-in-out", fill: "forwards" }).finished;
      })); if (!alive()) return;
      layerFly.innerHTML = "";
      const add = (b, cls) => {
        const r = document.createElementNS(NS, "rect");
        r.setAttribute("x", b[0]); r.setAttribute("y", b[1]); r.setAttribute("width", b[2]); r.setAttribute("height", b[3]);
        r.setAttribute("class", cls); fusedSvg.appendChild(r);
        r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: "both" });
      };
      if (showBoxes.checked) scene.fusedMissed.forEach((b) => add(b, "bx-miss"));
      scene.fusedBoxes.forEach((b) => {
        add(b, "bx-" + b[4]);
        if (b[5] > 0) {
          const v = document.createElement("div"); v.className = "cmp-vote"; v.textContent = `${b[5]}/3`;
          // kept inside the frame, so a badge on a box at the edge is not cut off
          Object.assign(v.style, { left: `clamp(16px, ${((b[0] + b[2]) / scene.w) * 100}%, calc(100% - 16px))`,
            top: `clamp(10px, ${(b[1] / scene.h) * 100}%, calc(100% - 10px))` });
          fusedStage.appendChild(v);
          v.animate([{ transform: "translate(-50%,-50%) scale(0)" }, { transform: "translate(-50%,-50%) scale(1)" }],
            { duration: 260, easing: "cubic-bezier(.3,1.6,.6,1)", fill: "forwards" });
        }
      });
    }
    combineBtn.addEventListener("click", combine);
    showBoxes.addEventListener("change", render);
    pick(0);
  }

  document.addEventListener("DOMContentLoaded", () => { initCompare(); });
})();
