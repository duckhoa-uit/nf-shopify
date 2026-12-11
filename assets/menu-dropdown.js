const menu = document.querySelector(".header__inline-menu");
const items = menu?.querySelectorAll("details") ?? [];

for (const item of items) {
  if (menu.hasAttribute("data-mega-menu-v2")) {
    const summary = item.querySelector("summary");
    item.addEventListener("toggle", () => summary.setAttribute("aria-expanded", String(item.open)));
    item.addEventListener("mouseenter", () => {
      item.open = true;
    });
    item.addEventListener("mouseleave", () => {
      if (!item.contains(document.activeElement)) item.open = false;
    });
    continue;
  }

  item.addEventListener("mouseover", () => {
    item.setAttribute("open", true);
    item.querySelector("ul").addEventListener("mouseleave", () => {
      item.removeAttribute("open");
    });
    item.addEventListener("mouseleave", () => {
      item.removeAttribute("open");
    });
  });
}
