// Custom dropdowns. Every native <select> stays in the DOM (and keeps its
// value, selectedIndex and onchange contract), but it is visually replaced by
// a button and a GameFeel-style listbox panel.
(() => {
  const esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const CHEV =
    '<svg class="dd-c" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let open = null;
  let panelSeq = 0;
  let lastPointerSelect = null;
  let lastPointerTime = 0;

  const isBusy = (sel) =>
    sel && sel.tagName === "SELECT" && !sel.multiple && sel.size <= 1;
  const triggerOf = (sel) => sel && sel.closest(".dd")?.querySelector(".dd-b");
  const selectOf = (el) =>
    el instanceof Element
      ? el.closest("select") ||
        el.closest(".dd")?.querySelector("select") ||
        el.closest("label")?.querySelector("select")
      : null;

  function sync(select) {
    if (!select || !isBusy(select)) return;
    const btn = triggerOf(select);
    if (!btn) return;
    const opt = select.options[select.selectedIndex];
    const label = btn.querySelector(".dd-v");
    if (label) label.textContent = opt ? opt.textContent.trim() : "";
    btn.disabled = select.disabled;
    btn.setAttribute("aria-expanded", String(open && open.select === select));
    btn.classList.toggle("ph", !opt);
  }
  window.ddSync = sync;

  function enhance(select) {
    if (!isBusy(select) || select.closest(".dd")) return;
    const wrap = document.createElement("span");
    wrap.className = "dd";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dd-b";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", select.getAttribute("aria-label") || "Options");
    btn.innerHTML =
      '<span class="dd-t"><span class="dd-v"></span></span>' + CHEV;
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    wrap.appendChild(btn);
    select.classList.add("dd-native");
    select.setAttribute("tabindex", "-1");
    select.setAttribute("aria-hidden", "true");
    sync(select);
  }

  function enhanceAll(root = document) {
    root.querySelectorAll?.("select").forEach(enhance);
  }

  function close(refocus = false) {
    if (!open) return;
    const { select, panel, btn } = open;
    panel.remove();
    select.classList.remove("dd-open");
    if (btn) {
      btn.setAttribute("aria-expanded", "false");
      btn.removeAttribute("aria-controls");
      btn.removeAttribute("aria-activedescendant");
    }
    select.removeAttribute("aria-expanded");
    select.removeAttribute("aria-controls");
    select.removeAttribute("aria-activedescendant");
    open = null;
    if (refocus) {
      const target = triggerOf(select) || select;
      if (target.isConnected) target.focus({ preventScroll: true });
    }
  }

  function hostFor(select) {
    return select.closest("dialog") || document.body;
  }

  function optionsHtml(sel) {
    const selected = sel.selectedIndex;
    let index = -1;
    let html = "";
    const addOption = (opt) => {
      if (opt.tagName !== "OPTION") return;
      index++;
      html += optionHtml(opt, index === selected, index);
    };
    for (const child of sel.children) {
      if (child.tagName === "OPTGROUP") {
        html +=
          '<div class="dd-g" role="presentation">' +
          esc(child.label) +
          "</div>";
        for (const opt of child.children) addOption(opt);
      } else addOption(child);
    }
    return { html, count: index + 1 };
  }

  function optionHtml(opt, on, index) {
    return (
      '<div class="dd-o' +
      (on ? " on" : "") +
      '" role="option" id="ddopt' +
      panelSeq +
      "-" +
      index +
      '" data-value="' +
      esc(opt.value) +
      '" data-index="' +
      index +
      '" aria-selected="' +
      on +
      '"' +
      (opt.disabled ? ' aria-disabled="true"' : "") +
      '><span class="dd-o-t"><span class="dd-o-l">' +
      esc(opt.textContent.trim()) +
      '</span></span><span class="dd-o-c" aria-hidden="true">' +
      (on ? "✓" : "") +
      "</span></div>"
    );
  }

  function mark(o, scroll = true) {
    if (!open || !o) return;
    open.list
      .querySelectorAll(".dd-o.act")
      .forEach((x) => x.classList.remove("act"));
    o.classList.add("act");
    if (open.btn) open.btn.setAttribute("aria-activedescendant", o.id);
    if (scroll) o.scrollIntoView({ block: "nearest" });
  }

  function position() {
    if (!open) return;
    const { select, panel, list } = open;
    const r = (triggerOf(select) || select).getBoundingClientRect();
    panel.hidden = false;
    panel.classList.remove("up", "end");
    panel.style.minWidth = "0";
    panel.style.maxWidth = Math.min(420, innerWidth - 16) + "px";
    list.style.maxHeight = "320px";
    const chars = open.maxChars || 12;
    panel.style.minWidth =
      Math.round(Math.min(360, Math.max(r.width, 28 + chars * 7.6))) + "px";
    const pr = panel.getBoundingClientRect();
    let left = r.left;
    if (left + pr.width > innerWidth - 8) {
      left = Math.max(8, innerWidth - 8 - pr.width);
      panel.classList.add("end");
    }
    const below = innerHeight - r.bottom - 14;
    const above = r.top - 14;
    let up = false;
    if (pr.height > below && above > below) {
      up = true;
      panel.classList.add("up");
    }
    const room = up ? above : below;
    const chrome = pr.height - list.getBoundingClientRect().height;
    list.style.maxHeight =
      Math.max(112, Math.min(340, room - chrome)) + "px";
    const height = panel.getBoundingClientRect().height;
    let top = up ? r.top - 6 - height : r.bottom + 6;
    top = Math.max(8, Math.min(top, innerHeight - 8 - height));
    panel.style.left = Math.round(Math.max(8, left)) + "px";
    panel.style.top = Math.round(top) + "px";
  }

  function focusOption(index, dir = 0) {
    if (!open) return;
    const items = [...open.list.querySelectorAll(".dd-o")].filter(
      (x) => x.getAttribute("aria-disabled") !== "true",
    );
    if (!items.length) return;
    let i = items.findIndex((x) => x.classList.contains("act"));
    if (i < 0) i = items.findIndex((x) => x.classList.contains("on"));
    if (i < 0) i = 0;
    if (dir) i = (i + dir + items.length) % items.length;
    else if (index != null) i = Math.max(0, Math.min(items.length - 1, index));
    mark(items[i]);
  }

  function pick(opt) {
    if (!open || !opt || opt.getAttribute("aria-disabled") === "true") return;
    const select = open.select;
    const value = opt.dataset.value;
    close(true);
    select.value = value;
    sync(select);
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function openSelect(select) {
    if (!isBusy(select) || select.disabled) return;
    close();
    const { html, count } = optionsHtml(select);
    const panel = document.createElement("div");
    panel.className = "dd-p";
    panel.hidden = true;
    const id = "ddlist" + ++panelSeq;
    panel.innerHTML =
      '<div class="dd-l" role="listbox" id="' +
      id +
      '" aria-label="' +
      esc(select.getAttribute("aria-label") || "Options") +
      '">' +
      html +
      "</div>";
    hostFor(select).appendChild(panel);
    const list = panel.querySelector(".dd-l");
    const btn = triggerOf(select);
    let maxChars = 8;
    for (const opt of select.options)
      maxChars = Math.max(maxChars, opt.textContent.trim().length);
    const active = list.querySelector(".dd-o.on");
    if (active) active.classList.add("act");
    select.classList.add("dd-open");
    if (btn) {
      btn.setAttribute("aria-expanded", "true");
      btn.setAttribute("aria-controls", id);
    }
    select.setAttribute("aria-controls", id);
    open = { select, panel, list, btn, maxChars, count };
    position();
    if (btn) btn.focus({ preventScroll: true });
    if (active) mark(active, false);
    else focusOption(0);
  }

  function toggle(select) {
    if (open && open.select === select) close(true);
    else openSelect(select);
  }

  const optionFromEvent = (e) => {
    const o = e.target.closest && e.target.closest(".dd-o");
    return o && o.closest(".dd-p") === open?.panel ? o : null;
  };

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button != null && e.button !== 0) return;
      const el = e.target;
      if (!(el instanceof Element)) return;
      const select = selectOf(el);
      if (select && isBusy(select)) {
        e.preventDefault();
        lastPointerSelect = select;
        lastPointerTime = performance.now();
        toggle(select);
        return;
      }
      if (optionFromEvent(e)) return;
      if (open && !el.closest(".dd-p")) close();
    },
    true,
  );

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (optionFromEvent(e)) e.preventDefault();
    },
    true,
  );

  document.addEventListener(
    "click",
    (e) => {
      const el = e.target;
      if (!(el instanceof Element)) return;
      if (el.closest(".dd-b") || el.closest("select")) {
        e.preventDefault();
        const select = selectOf(el);
        if (select) {
          if (lastPointerSelect && performance.now() - lastPointerTime < 500) {
            lastPointerSelect = null;
            return;
          }
          openSelect(select);
        }
        return;
      }
      const o = optionFromEvent(e);
      if (o) {
        e.preventDefault();
        pick(o);
      }
    },
    true,
  );

  document.addEventListener(
    "keydown",
    (e) => {
      const el = e.target;
      if (!open) {
        const select = el instanceof Element ? selectOf(el) : null;
        const isTrigger =
          el instanceof Element &&
          (el.closest(".dd-b") || el.closest("select"));
        if (
          select &&
          isTrigger &&
          ["ArrowDown", "ArrowUp", "Enter", " ", "Spacebar"].includes(e.key)
        ) {
          e.preventDefault();
          openSelect(select);
          if (e.key === "ArrowUp") focusOption(null, -1);
        }
        return;
      }
      const inside =
        el === open.select ||
        el === open.btn ||
        (el instanceof Element && open.panel.contains(el));
      if (!inside) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close(true);
        return;
      }
      if (e.key === "Tab") {
        close(false);
        return;
      }
      if (
        ["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Spacebar"].includes(
          e.key,
        )
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "ArrowDown") focusOption(null, 1);
        else if (e.key === "ArrowUp") focusOption(null, -1);
        else if (e.key === "Home") focusOption(0);
        else if (e.key === "End") focusOption(9999);
        else pick(open.list.querySelector(".dd-o.act"));
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const ch = e.key.toLowerCase();
        const items = [...open.list.querySelectorAll(".dd-o")];
        const cur = items.findIndex((x) => x.classList.contains("act"));
        for (let k = 1; k <= items.length; k++) {
          const o = items[(cur + k) % items.length];
          if (
            o
              .querySelector(".dd-o-l")
              .textContent.trim()
              .toLowerCase()
              .startsWith(ch)
          ) {
            e.preventDefault();
            e.stopPropagation();
            mark(o);
            break;
          }
        }
      }
    },
    true,
  );

  for (const ev of ["scroll", "resize"]) {
    window.addEventListener(
      ev,
      (e) => {
        if (!open) return;
        if (
          ev === "scroll" &&
          e.target instanceof Element &&
          open.panel.contains(e.target)
        )
          return;
        close(false);
      },
      true,
    );
  }

  document.addEventListener(
    "change",
    (e) => {
      const select = e.target;
      if (select && select.tagName === "SELECT") sync(select);
    },
    true,
  );
  document.addEventListener(
    "click",
    (e) => {
      if (open && !(e.target instanceof Element && e.target.closest(".dd, .dd-p")))
        close();
    },
  );
  document.addEventListener(
    "close",
    (e) => {
      if (open && e.target instanceof Element && open.select.closest("dialog") === e.target)
        close();
    },
    true,
  );

  const observer = new MutationObserver((mutations) => {
    if (open && !open.select.isConnected) close();
    let added = false;
    for (const m of mutations) if (m.addedNodes.length) added = true;
    if (added) {
      for (const node of document.querySelectorAll("select:not(.dd-native)"))
        enhance(node);
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", () => enhanceAll());
  else enhanceAll();
})();
