// Sticky section menu: highlights the section in view.
document.addEventListener("DOMContentLoaded", () => {
  const nav = document.querySelector(".secnav");
  if (!nav) return;
  const links = [...nav.querySelectorAll("a")];
  const secs = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  const set = (id) => links.forEach((a) => {
    const on = a.getAttribute("href") === "#" + id;
    a.classList.toggle("on", on);
    if (on && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2 });
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) set(e.target.id); }),
    { rootMargin: "-45% 0px -50% 0px" });
  if (secs[0]) set(secs[0].id);   // the first link is lit at the top of the page
  secs.forEach((s) => io.observe(s));
  // The first link goes to the very top of the page, title included.
  links[0].addEventListener("click", (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0 });
    history.replaceState(null, "", location.pathname + location.search);
  });
});
