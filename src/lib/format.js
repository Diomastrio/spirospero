import DOMPurify from "dompurify";
import { marked } from "marked";

/** Page sizes in inches. "Trim" sizes are the common print-on-demand sizes. */
export const PAGE_SIZES = {
  letter: { label: "US Letter (8.5 × 11 in)", width: 8.5, height: 11, kind: "paper" },
  a4: { label: "A4 (8.27 × 11.69 in)", width: 8.27, height: 11.69, kind: "paper" },
  "4.25x6.87": { label: "Mass-market paperback (4.25 × 6.87 in)", width: 4.25, height: 6.87, kind: "trim" },
  "5x8": { label: "5 × 8 in", width: 5, height: 8, kind: "trim" },
  "5.06x7.81": { label: "5.06 × 7.81 in", width: 5.06, height: 7.81, kind: "trim" },
  "5.25x8": { label: "5.25 × 8 in", width: 5.25, height: 8, kind: "trim" },
  "5.5x8.25": { label: "5.5 × 8.25 in", width: 5.5, height: 8.25, kind: "trim" },
  "5.5x8.5": { label: "Digest (5.5 × 8.5 in)", width: 5.5, height: 8.5, kind: "trim" },
  "6x9": { label: "US Trade (6 × 9 in)", width: 6, height: 9, kind: "trim" },
  "7x10": { label: "7 × 10 in", width: 7, height: 10, kind: "trim" },
  "8x10": { label: "8 × 10 in", width: 8, height: 10, kind: "trim" },
  "8.5x8.5": { label: "Square (8.5 × 8.5 in)", width: 8.5, height: 8.5, kind: "trim" },
};

export const FONT_OPTIONS = [
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', Times, serif" },
  { label: "EB Garamond", value: "'EB Garamond', Garamond, serif" },
  { label: "Crimson Pro", value: "'Crimson Pro', serif" },
  { label: "Libre Baskerville", value: "'Libre Baskerville', Baskerville, serif" },
  { label: "Literata", value: "Literata, serif" },
  { label: "Lora", value: "Lora, serif" },
  { label: "Merriweather", value: "Merriweather, serif" },
  { label: "Palatino", value: "'Palatino Linotype', Palatino, 'Book Antiqua', serif" },
  { label: "Cambria", value: "Cambria, serif" },
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Open Sans", value: "'Open Sans', sans-serif" },
  { label: "Roboto", value: "Roboto, sans-serif" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
  { label: "Courier New", value: "'Courier New', Courier, monospace" },
  { label: "Cinzel", value: "Cinzel, serif" },
  { label: "MedievalSharp", value: "MedievalSharp, cursive" },
  { label: "OpenDyslexic", value: "OpenDyslexic, 'Comic Sans MS', sans-serif" },
];

export const FONT_SIZES = [8, 9, 10, 10.5, 11, 11.5, 12, 13, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
export const LINE_HEIGHTS = [1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3];

export const DEFAULT_FORMAT = {
  fontFamily: "Georgia, serif",
  fontSize: 12,
  lineHeight: 1.5,
  paragraphSpacing: 0,
  firstLineIndent: 1.5,
  textAlign: "left",
  headingFontFamily: "",
  headingAlign: "center",
  headingScale: 1.8,
  dropCap: false,
  sceneBreak: "* * *",
  hyphenate: false,
  pageSize: "letter",
  marginTop: 1,
  marginBottom: 1,
  marginInside: 1,
  marginOutside: 1,
  textColor: "",
};

/** Built-in starting points shown alongside saved presets. */
export const BUILTIN_PRESETS = [
  {
    _id: "builtin-manuscript",
    name: "Standard manuscript (agents & editors)",
    description: "US Letter, 12pt Times New Roman, double-spaced, 1 in margins.",
    builtin: true,
    settings: {
      ...DEFAULT_FORMAT,
      fontFamily: "'Times New Roman', Times, serif",
      fontSize: 12,
      lineHeight: 2,
      firstLineIndent: 2.5,
      headingScale: 1.2,
      sceneBreak: "#",
      pageSize: "letter",
    },
  },
  {
    _id: "builtin-trade-6x9",
    name: "Trade paperback 6 × 9",
    description: "11pt Garamond, justified, book margins.",
    builtin: true,
    settings: {
      ...DEFAULT_FORMAT,
      fontFamily: "'EB Garamond', Garamond, serif",
      fontSize: 11,
      lineHeight: 1.3,
      firstLineIndent: 1.5,
      textAlign: "justify",
      hyphenate: true,
      dropCap: true,
      sceneBreak: "❧",
      pageSize: "6x9",
      marginTop: 0.75,
      marginBottom: 0.75,
      marginInside: 0.875,
      marginOutside: 0.625,
    },
  },
  {
    _id: "builtin-digest",
    name: "Genre fiction 5.5 × 8.5",
    description: "11pt Crimson Pro, justified, compact margins.",
    builtin: true,
    settings: {
      ...DEFAULT_FORMAT,
      fontFamily: "'Crimson Pro', serif",
      fontSize: 11,
      lineHeight: 1.3,
      textAlign: "justify",
      hyphenate: true,
      sceneBreak: "* * *",
      pageSize: "5.5x8.5",
      marginTop: 0.7,
      marginBottom: 0.7,
      marginInside: 0.8,
      marginOutside: 0.55,
    },
  },
  {
    _id: "builtin-web",
    name: "Web serial",
    description: "Readable on screens: block paragraphs, no indents.",
    builtin: true,
    settings: {
      ...DEFAULT_FORMAT,
      fontFamily: "Literata, serif",
      fontSize: 12,
      lineHeight: 1.7,
      paragraphSpacing: 1,
      firstLineIndent: 0,
      headingAlign: "left",
      sceneBreak: "~",
    },
  },
];

/** Drop empty values so a format can be sent to Convex validators. */
export function cleanFormat(format) {
  const out = {};
  for (const [k, val] of Object.entries(format ?? {})) {
    if (!(k in DEFAULT_FORMAT)) continue;
    if (val === "" || val === null || val === undefined || Number.isNaN(val)) continue;
    out[k] = val;
  }
  return out;
}

export function resolveFormat(format) {
  return { ...DEFAULT_FORMAT, ...cleanFormat(format) };
}

/** CSS variables + classes used by .doc-content (editor, reader, print). */
export function formatToStyle(format) {
  const f = resolveFormat(format);
  return {
    style: {
      "--doc-font": f.fontFamily,
      "--doc-size": `${f.fontSize}pt`,
      "--doc-line": f.lineHeight,
      "--doc-para": `${f.paragraphSpacing}em`,
      "--doc-indent": `${f.firstLineIndent}em`,
      "--doc-align": f.textAlign,
      "--doc-heading-font": f.headingFontFamily || f.fontFamily,
      "--doc-heading-align": f.headingAlign,
      "--doc-h1-scale": f.headingScale,
      "--doc-scene-break": JSON.stringify(f.sceneBreak || "* * *"),
      ...(f.textColor ? { "--doc-color": f.textColor } : {}),
    },
    className: [
      "doc-content",
      f.dropCap ? "doc-dropcap" : "",
      f.hyphenate ? "doc-hyphenate" : "",
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export function pageGeometry(format) {
  const f = resolveFormat(format);
  const size = PAGE_SIZES[f.pageSize] ?? PAGE_SIZES.letter;
  return {
    ...size,
    marginTop: f.marginTop,
    marginBottom: f.marginBottom,
    marginInside: f.marginInside,
    marginOutside: f.marginOutside,
  };
}

const SANITIZE_OPTIONS = {
  ADD_ATTR: ["target", "data-page-break", "data-type", "data-checked", "colspan", "rowspan", "colwidth"],
  FORBID_TAGS: ["style", "form", "input", "button", "iframe", "object", "embed"],
  FORBID_ATTR: ["srcset"],
  ALLOW_DATA_ATTR: false,
};

/** Every piece of chapter HTML goes through here before it is rendered. */
export function sanitizeHtml(html) {
  const clean = DOMPurify.sanitize(html ?? "", SANITIZE_OPTIONS);
  return clean;
}

// Links in chapters open in a new tab without leaking window.opener.
DOMPurify.addHook("afterSanitizeAttributes", (node) => {
  if (node.tagName === "A" && node.getAttribute("href")) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer nofollow");
  }
});

/** HTML for a chapter regardless of whether it was saved as markdown or HTML. */
export function chapterHtml(chapter) {
  if (!chapter?.content) return "";
  if (chapter.content_format === "html") return sanitizeHtml(chapter.content);
  return sanitizeHtml(marked.parse(chapter.content, { async: false, gfm: true, breaks: false }));
}

export function textFromHtml(html) {
  // DOMParser documents are inert: no image loads or scripts.
  const div = new DOMParser().parseFromString(html ?? "", "text/html").body;
  div.querySelectorAll("p, h1, h2, h3, h4, li, blockquote, br, hr").forEach((el) => {
    el.append("\n");
  });
  return div.textContent.replace(/\n{3,}/g, "\n\n").trim();
}

export function countWords(text) {
  const words = String(text ?? "").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return words ? words.length : 0;
}
