(() => {
  const nav = document.querySelector("header nav");
  const more = document.createElement("button");
  more.type = "button";
  more.id = "morePages";
  more.textContent = "More";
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

  // Analysis menu in the header.
  const menu = nav.querySelector(".nav-group > button"), group = menu.parentElement;
  const show = open => menu.setAttribute("aria-expanded", String(open));
  menu.onclick = () => show(menu.getAttribute("aria-expanded") !== "true");
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) show(false);
  });
  group.addEventListener("focusout", event => {
    if (event.relatedTarget && !group.contains(event.relatedTarget)) show(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      show(false);
      menu.focus();
    }
  });
})();
