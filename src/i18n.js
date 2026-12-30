// The UI is German on a German Windows and English everywhere else. The HTML
// holds the English text; data-de / data-de-label carry the German one.

export const german = await window.__TAURI__.core.invoke("is_german");

export function t(de, en) {
  return german ? de : en;
}

if (german) {
  document.documentElement.lang = "de";
  for (const element of document.querySelectorAll("[data-de]")) {
    element.textContent = element.dataset.de;
  }
  for (const element of document.querySelectorAll("[data-de-label]")) {
    element.setAttribute("aria-label", element.dataset.deLabel);
  }
}
