export const trevoBrandName = "Trevo";
const TREVO_LOGO_VERSION = "v=3";

export function getTrevoLogoUrl() {
  return `/trevo-logo.png?${TREVO_LOGO_VERSION}`;
}

export function applyTrevoFavicon() {
  if (typeof document === "undefined") {
    return;
  }

  const faviconHref = getTrevoLogoUrl();
  const selectors = ['link[rel="icon"]', 'link[rel="shortcut icon"]'];
  let link = selectors
    .map((selector) => document.querySelector<HTMLLinkElement>(selector))
    .find(Boolean);

  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }

  link.type = "image/png";
  link.href = faviconHref;
}
