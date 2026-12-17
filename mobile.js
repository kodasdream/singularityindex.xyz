(() => {
  const nav = document.querySelector("header nav");
  const more = document.createElement("button");
  more.type = "button";
  more.id = "morePages";
  more.textContent = "More";
  nav.id = "siteNav";
  more.setAttribute("aria-controls", nav.id);
  const setOpen = open => more.setAttribute("aria-expanded", String(open));
  setOpen(false);
  nav.before(more);
  more.onclick = () => setOpen(more.getAttribute("aria-expanded") !== "true");
  document.addEventListener("click", event => {
    if (!more.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && more.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      more.focus();
    }
  });
  window.addEventListener("hashchange", () => setOpen(false));
})();
