// Main Results chart: one detector (YOLO26x) on the degraded input, the strongest competing method, one restoration
// (mean over three seeds) and three fused restorations, with the clean reference as a line.
// RTTS is its own chart because it uses mAP50 and has no clean reference.
// Every array is [all, small, medium, large]. COCO only appears under "All objects".
(function () {
  const SIZES = ["All objects", "Small", "Medium", "Large"];
  const TG = "TG-ECNet (trained on 466 of the 500 test frames)";
  const MAIN = [
    { ds: "KITTI", sub: "haze", input: [.125, .004, .061, .350], clean: [.524, .185, .525, .647],
      comp: [.391, .067, .360, .639], compName: ["SelfPromer", "SelfPromer", "SelfPromer", "IPC-Dehaze"], rows: [
        { name: "RGB only", k1: [.396, .053, .367, .643], k3: [.421, .072, .401, .633] },
        { name: "RGB + LiDAR depth", k1: [.425, .072, .403, .642], k3: [.454, .099, .438, .638] },
      ] },
    { ds: "M3FD", sub: "haze", input: [.107, .005, .080, .380], clean: [.602, .457, .613, .804],
      comp: [.276, .038, .265, .684], compName: ["IA-SSF", "IA-SSF", "IA-SSF", TG], rows: [
        { name: "RGB only", k1: [.288, .036, .269, .717], k3: [.305, .050, .289, .731] },
        { name: "RGB + infrared", k1: [.429, .122, .498, .791], k3: [.470, .165, .552, .796] },
      ] },
    { ds: "COCO", sub: "super-resolution", clean: [.552], compName: ["EDTR (retrained, one restoration)"], rows: [
        { name: "Real-ESRGAN", input: [.062], comp: [.208], k1: [.226], k3: [.268] },
        { name: "×8 downscale", input: [.268], comp: [.372], k1: [.429], k3: [.459] },
      ] },
  ];
  const RTTS = [{ ds: "RTTS", sub: "real haze, zero-shot", input: [.641, .337, .694, .833],
    comp: [.642, .343, .694, .834], compName: ["AdaIR", "IPC-Dehaze", "AdaIR", "AdaIR"], rows: [
      { name: "RGB + depth", k1: [.646, .340, .705, .834], k3: [.667, .363, .726, .845] },
    ] }];
  const SERIES = [
    { key: "input", label: "Degraded input", cls: "rs-input" },
    { key: "comp", label: "Strongest competitor", cls: "rs-comp" },
    { key: "k1", label: "Ours, one restoration", cls: "rs-k1" },
    { key: "k3", label: "Ours, three seeds fused", cls: "rs-k3" },
  ];
  const f3 = (v) => v.toFixed(3).replace(/^0/, "");
  const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function chart(panel, groups, j, title) {
    const gs = groups.filter((g) => g.rows[0].k3[j] != null);
    const rows = gs.flatMap((g) => g.rows.map((r) => ({
      ds: g.ds, name: r.name, compName: g.compName[j], clean: g.clean && g.clean[j],
      input: (r.input || g.input)[j], comp: (r.comp || g.comp)[j], k1: r.k1[j], k3: r.k3[j],
    })));
    // the scale fits the view: small objects score far lower than large ones
    // It follows the bars, with just enough room above the tallest one for its number. A clean ceiling far above the
    // bars (small objects on M3FD) is written at the top instead of drawn.
    const bars = Math.max(...rows.flatMap((r) => [r.input, r.comp, r.k1, r.k3]));
    const clean = Math.max(0, ...rows.map((r) => (r.clean && r.clean <= bars * 1.6 ? r.clean : 0)));
    const max = Math.max(bars * 1.08, clean * 1.03);
    const step = max < 0.3 ? 0.05 : 0.1;
    let gl = "", yt = "";
    for (let v = 0; v <= max + 1e-9; v += step) {
      gl += `<div class="rs-gl" style="bottom:${(v / max) * 100}%"></div>`;
      yt += `<span style="bottom:${(v / max) * 100}%">${v.toFixed(step < 0.1 ? 2 : 1)}</span>`;
    }
    const cols = rows.map((r) => `<div class="rs-group" data-title="${r.ds}, ${r.name}">` +
      SERIES.map((s) => `<div class="rs-bar ${s.cls}" style="height:${(r[s.key] / max) * 100}%" data-s="${s.key === "comp" ? r.compName : s.label}" ` +
        `data-v="${f3(r[s.key])}">${s.key !== "k1" ? `<em>${f3(r[s.key])}</em>` : ""}</div>`).join("") +
      (!r.clean ? "" : r.clean <= max
        ? `<div class="rs-clean" style="bottom:${(r.clean / max) * 100}%" data-s="Clean images" data-v="${f3(r.clean)}"></div>`
        : `<div class="rs-clean-off">clean ${f3(r.clean)} ↑</div>`) +
      `</div>`).join("");
    panel.innerHTML = `<div class="rs-ptitle">${title}</div>` +
      `<div class="rs-body"><div class="rs-yaxis">${yt}</div><div class="rs-plot">${gl}${cols}</div></div>` +
      `<div class="rs-xaxis">${rows.map((r) => `<div>${r.name}</div>`).join("")}</div>` +
      `<div class="rs-ds">${gs.map((g) => `<div style="flex:${g.rows.length}"><b>${g.ds}</b> · ${g.sub}</div>`).join("")}</div>`;
  }

  // bars grow from zero and their numbers count up
  function grow(root, dur) {
    if (still) return;
    root.querySelectorAll(".rs-panel").forEach((panel) => {
      [...panel.querySelectorAll(".rs-bar")].forEach((b, i) => {
        const delay = Math.floor(i / SERIES.length) * (dur / 10) + (i % SERIES.length) * (dur / 22);
        b.animate([{ height: "0%" }, { height: b.style.height }], { duration: dur, delay, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
        const em = b.querySelector("em");
        if (!em) return;
        const v = parseFloat(b.dataset.v), t0 = performance.now() + delay;
        em.textContent = f3(0);
        const tick = (t) => {
          if (!em.isConnected) return;
          const p = Math.min(1, Math.max(0, (t - t0) / dur));
          em.textContent = f3(v * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      panel.querySelectorAll(".rs-clean").forEach((c, i) =>
        c.animate([{ opacity: 0, transform: "scaleX(0)" }, { opacity: 1, transform: "scaleX(1)" }], { duration: dur * 0.55, delay: dur + i * 50, fill: "backwards" }));
    });
  }

  function init() {
    const root = document.getElementById("results");
    if (!root) return;
    const legend = root.querySelector(".rs-legend");
    SERIES.forEach((s) => { legend.insertAdjacentHTML("beforeend", `<span><i class="rs-sw ${s.cls}"></i>${s.label}</span>`); });
    legend.insertAdjacentHTML("beforeend", `<span><i class="rs-sw rs-clean-sw"></i>Clean images (ceiling)</span>`);

    const charts = root.querySelector(".rs-charts"), tabs = root.querySelector(".rs-tabs");
    let seen = false;
    function show(j) {
      [...tabs.children].forEach((b, i) => b.classList.toggle("active", i === j));
      chart(root.querySelector(".rs-main"), MAIN, j, "mAP<sub>50-95</sub>");
      chart(root.querySelector(".rs-rtts"), RTTS, j, "mAP<sub>50</sub>");
      if (seen) grow(root, 450);
    }
    SIZES.forEach((t, j) => {
      const b = document.createElement("button"); b.className = "cmp-tab"; b.textContent = t;
      b.addEventListener("click", () => show(j));
      tabs.appendChild(b);
    });
    show(0);
    // first time the charts scroll into view
    const io = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting) return;
      seen = true; io.disconnect(); grow(root, 900);
    }, { threshold: 0.35 });
    io.observe(charts);

    const tip = document.createElement("div"); tip.className = "rs-tip"; tip.hidden = true; root.appendChild(tip);
    charts.addEventListener("mousemove", (e) => {
      const m = e.target.closest(".rs-bar, .rs-clean");
      if (!m) { tip.hidden = true; return; }
      const R = root.getBoundingClientRect();
      tip.innerHTML = `<b>${m.closest(".rs-group").dataset.title}</b><br>${m.dataset.s}: ${m.dataset.v}`;
      tip.hidden = false;
      tip.style.left = (e.clientX - R.left + 14) + "px"; tip.style.top = (e.clientY - R.top + 14) + "px";
    });
    charts.addEventListener("mouseleave", () => { tip.hidden = true; });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
