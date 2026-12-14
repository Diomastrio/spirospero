import { formatToStyle, pageGeometry, sanitizeHtml, textFromHtml } from "../lib/format";

function download(filename, mime, data) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(name) {
  return (name || "chapter").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "chapter";
}

/** Inline CSS that reproduces the chapter's format outside the app. */
function documentCss(format) {
  const { style } = formatToStyle(format);
  const g = pageGeometry(format);
  const vars = Object.entries(style)
    .map(([k, v]) => `${k}: ${v};`)
    .join(" ");
  return `
  @page { size: ${g.width}in ${g.height}in; margin: ${g.marginTop}in ${g.marginOutside}in ${g.marginBottom}in ${g.marginInside}in; }
  body { margin: 0; ${vars} }
  .doc-content { font-family: var(--doc-font); font-size: var(--doc-size); line-height: var(--doc-line); }
  .doc-content p { margin: 0 0 var(--doc-para); text-indent: var(--doc-indent); text-align: var(--doc-align); }
  .doc-content h1, .doc-content h2, .doc-content h3 { font-family: var(--doc-heading-font); text-align: var(--doc-heading-align); }
  .doc-content h1 + p, .doc-content h2 + p, .doc-content hr + p { text-indent: 0; }
  .doc-content hr { border: none; text-align: center; }
  .doc-content hr::after { content: var(--doc-scene-break); letter-spacing: .4em; }
  .doc-content img { max-width: 100%; }
  .doc-content table { border-collapse: collapse; width: 100%; }
  .doc-content td, .doc-content th { border: 1px solid #999; padding: 4px 6px; }
  .page-break { break-after: page; page-break-after: always; }
  `;
}

const FONTS_CSS =
  "https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Crimson+Pro:ital,wght@0,400;0,700;1,400&family=EB+Garamond:ital,wght@0,400;0,700;1,400&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Literata:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,400;0,700;1,400&family=MedievalSharp&family=Merriweather:ital,wght@0,400;0,700;1,400&family=Open+Sans:ital,wght@0,400;0,700;1,400&family=Roboto:ital,wght@0,400;0,700;1,400&display=swap";

function wrapHtml(title, html, format) {
  const safeTitle = String(title ?? "").replace(/[<>&]/g, "");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${safeTitle}</title><link rel="stylesheet" href="${FONTS_CSS}"><style>${documentCss(
    format,
  )}</style></head><body><div class="doc-content"><h1>${safeTitle}</h1>${sanitizeHtml(html)}</div></body></html>`;
}

export function exportHtml(title, html, format) {
  download(`${safeFilename(title)}.html`, "text/html", wrapHtml(title, html, format));
}

/** Word opens HTML saved with a .doc extension, keeping fonts and styles. */
export function exportWord(title, html, format) {
  download(`${safeFilename(title)}.doc`, "application/msword", wrapHtml(title, html, format));
}

export function exportText(title, html) {
  download(`${safeFilename(title)}.txt`, "text/plain", `${title}\n\n${textFromHtml(html)}\n`);
}

/** Opens the browser's print dialog (Save as PDF) using the page setup. */
export function printDocument(title, html, format) {
  const win = window.open("", "_blank", "width=900,height=1000");
  if (!win) return false;
  win.document.open();
  win.document.write(wrapHtml(title, html, format));
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 400);
  return true;
}
