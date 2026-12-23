// One outline per button group. It slides to the selected button.
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".secnav, .cmp-scenes, .va-picker").forEach((box) => {
    const mark = document.createElement("span");
    mark.className = "mark"; mark.setAttribute("aria-hidden", "true");
    let shown = false;
    const place = () => {
      if (box.lastElementChild !== mark) box.appendChild(mark);   // always after the buttons
      const el = box.querySelector(":scope > .on, :scope > .active");
      if (!el || !el.offsetWidth) { mark.style.opacity = 0; shown = false; return; }
      if (!shown) mark.style.transition = "none";   // first placement and resizes jump, selections slide
      mark.style.transform = `translate(${el.offsetLeft}px,${el.offsetTop}px)`;
      mark.style.width = el.offsetWidth + "px";
      mark.style.height = el.offsetHeight + "px";
      mark.style.borderRadius = getComputedStyle(el).borderRadius;
      mark.style.opacity = 1;
      if (!shown) { void mark.offsetWidth; mark.style.transition = ""; shown = true; }
    };
    const snap = () => { shown = false; place(); };
    new MutationObserver(place).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    new ResizeObserver(snap).observe(box);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(snap);
    window.addEventListener("load", snap);
    place();
  });
});
