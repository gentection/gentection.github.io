// Agreement charts, KITTI test set with one detector (YOLO26x).
// Left: share of fused boxes that match a ground-truth object, by how many of the seven restorations contain the box.
// Right: mAP50-95 by the number of restorations fused, mean over subsets of the seven seeds.
(function () {
  const SERIES = [
    { label: "RGB + depth adapter", cls: "ag-a",
      real: [.201, .437, .621, .699, .802, .848, .961],
      map: [.415, .439, .448, .454, .458, .460, .462] },
    { label: "RGB-only adapter", cls: "ag-b",
      real: [.094, .342, .591, .641, .764, .805, .964],
      map: [.395, .412, .420, .423, .426, .427, .429] },
  ];
  const N = 7, DEFAULT_K = 3;
  const f3 = (v) => v.toFixed(3).replace(/^0/, "");
  const f2 = (v) => v.toFixed(2).replace(/^0/, "");
  const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ks = [...Array(N).keys()];

  function axis(min, max, step, digits) {
    let gl = "", yt = "";
    for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) {
      const b = ((v - min) / (max - min)) * 100;
      gl += `<div class="rs-gl" style="bottom:${b}%"></div>`;
      yt += `<span style="bottom:${b}%">${v.toFixed(digits)}</span>`;
    }
    return { gl, yt };
  }

  function bars(panel) {
    const max = 1.06, a = axis(0, max, 0.2, 1);
    const cols = ks.map((i) => `<div class="rs-group">` + SERIES.map((s) =>
      `<div class="rs-bar ${s.cls}" style="height:${(s.real[i] / max) * 100}%" data-v="${s.real[i]}" ` +
      `data-tip="<b>In ${i + 1} of ${N} restorations</b><br>${s.label}<br>${f3(s.real[i])} are real objects">` +
      `<em>${f2(s.real[i])}</em></div>`).join("") + `</div>`).join("");
    panel.innerHTML = `<div class="rs-ptitle">Share of fused boxes that are real objects, <i>p</i>(real | <i>k</i>)</div>` +
      `<div class="rs-body"><div class="rs-yaxis">${a.yt}</div><div class="rs-plot">${a.gl}${cols}</div></div>` +
      `<div class="rs-xaxis">${ks.map((i) => `<div>${i + 1}</div>`).join("")}</div>` +
      `<div class="ag-xtitle"><i>k</i>, restorations containing the box (of ${N})</div>`;
  }

  function line(panel) {
    const min = 0.39, max = 0.47, a = axis(min, max, 0.02, 2);
    const x = (i) => 7 + (i / (N - 1)) * 86, y = (v) => ((v - min) / (max - min)) * 100;
    const lines = SERIES.map((s) =>
      `<polyline class="${s.cls}" points="${s.map.map((v, i) => `${x(i)},${100 - y(v)}`).join(" ")}"/>`).join("");
    const pts = SERIES.map((s) => s.map.map((v, i) =>
      `<div class="ag-pt ${s.cls}${i + 1 === DEFAULT_K ? " ag-def" : ""}" style="left:${x(i)}%;bottom:${y(v)}%" ` +
      `data-tip="<b>${i + 1} restoration${i ? "s" : ""} fused</b><br>${s.label}<br>mAP<sub>50-95</sub> ${f3(v)}"></div>`).join("")).join("");
    const mid = (SERIES[0].map[DEFAULT_K - 1] + SERIES[1].map[DEFAULT_K - 1]) / 2;
    panel.innerHTML = `<div class="rs-ptitle">mAP<sub>50-95</sub></div>` +
      `<div class="rs-body"><div class="rs-yaxis">${a.yt}</div><div class="rs-plot ag-plot">${a.gl}` +
      `<svg class="ag-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${pts}` +
      `<div class="ag-note" style="left:${x(DEFAULT_K - 1)}%;bottom:${y(mid)}%"><i>K</i> = ${DEFAULT_K}, default</div></div></div>` +
      `<div class="ag-xticks">${ks.map((i) => `<span style="left:${x(i)}%">${i + 1}</span>`).join("")}</div>` +
      `<div class="ag-xtitle"><i>K</i>, restorations fused</div>`;
  }

  // bars grow from zero, then the lines draw from left to right
  function grow(root, dur) {
    if (still) return;
    [...root.querySelectorAll(".ag-bars .rs-bar")].forEach((b, i) => {
      const delay = Math.floor(i / 2) * (dur / 12) + (i % 2) * (dur / 22);
      b.animate([{ height: "0%" }, { height: b.style.height }], { duration: dur, delay, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      const em = b.querySelector("em"), v = parseFloat(b.dataset.v), t0 = performance.now() + delay;
      em.textContent = f2(0);
      const tick = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / dur));
        em.textContent = f2(v * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    root.querySelector(".ag-svg").animate([{ clipPath: "inset(-10% 100% -10% 0)" }, { clipPath: "inset(-10% -5% -10% 0)" }],
      { duration: dur * 1.3, easing: "ease-out", fill: "backwards" });
    [...root.querySelectorAll(".ag-pt")].forEach((p, i) =>
      p.animate([{ opacity: 0, transform: "scale(0)" }, { opacity: 1, transform: "scale(1)" }],
        { duration: 260, delay: ((i % N) / (N - 1)) * dur * 1.1, fill: "backwards" }));
    root.querySelector(".ag-note").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: dur * 1.2, fill: "backwards" });
  }

  function init() {
    const root = document.getElementById("agreement");
    const charts = root && root.querySelector(".ag-charts");
    if (!charts) return;
    const legend = root.querySelector(".ag-legend");
    SERIES.forEach((s) => { legend.insertAdjacentHTML("beforeend", `<span><i class="rs-sw ${s.cls}"></i>${s.label}</span>`); });
    bars(root.querySelector(".ag-bars"));
    line(root.querySelector(".ag-line"));

    const io = new IntersectionObserver((es) => {
      if (!es[0].isIntersecting) return;
      io.disconnect(); grow(root, 900);
    }, { threshold: 0.35 });
    io.observe(charts);

    const tip = document.createElement("div"); tip.className = "rs-tip"; tip.hidden = true; root.appendChild(tip);
    charts.addEventListener("mousemove", (e) => {
      const m = e.target.closest("[data-tip]");
      if (!m) { tip.hidden = true; return; }
      const R = root.getBoundingClientRect();
      tip.innerHTML = m.dataset.tip;
      tip.hidden = false;
      const left = Math.min(e.clientX - R.left + 14, R.width - tip.offsetWidth - 4);
      tip.style.left = Math.max(0, left) + "px"; tip.style.top = (e.clientY - R.top + 14) + "px";
    });
    charts.addEventListener("mouseleave", () => { tip.hidden = true; });
  }
  document.addEventListener("DOMContentLoaded", init);
})();
