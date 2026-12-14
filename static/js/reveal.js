// Fade-up on first view for the Method cards.
document.addEventListener("DOMContentLoaded", () => {
  const els = [...document.querySelectorAll(".pill")];
  if (!els.length || !("IntersectionObserver" in window)) return;
  els.forEach((e) => e.classList.add("reveal"));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    setTimeout(() => e.target.classList.add("in"), els.indexOf(e.target) * 150);
    io.unobserve(e.target);
  }), { threshold: 0.3 });
  els.forEach((e) => io.observe(e));
});
