import { marked } from "marked";
import { sanitizeHtml } from "./format";

const MAX_FILE_BYTES = 15 * 1024 * 1024;

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

export function textToHtml(text) {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}|\n(?=\s{2,}|\t)/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => (/^(\*\s*){3,}$|^#$|^~+$/.test(p) ? "<hr>" : `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`))
    .join("");
}

/** Converts .docx / .txt / .md / .html into sanitized HTML. */
export async function fileToHtml(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error("Files must be under 15 MB.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.convertToHtml(
      { arrayBuffer: await file.arrayBuffer() },
      {
        // Embedded images would bloat the chapter; keep text + formatting.
        convertImage: mammoth.images.imgElement(() => Promise.resolve({ src: "" })),
        styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Subtitle'] => h2:fresh"],
      },
    );
    return sanitizeHtml(value.replace(/<img[^>]*src=""[^>]*>/g, ""));
  }
  const text = await file.text();
  if (name.endsWith(".md") || name.endsWith(".markdown")) {
    return sanitizeHtml(marked.parse(text, { async: false, gfm: true }));
  }
  if (name.endsWith(".html") || name.endsWith(".htm")) {
    const body = new DOMParser().parseFromString(text, "text/html").body.innerHTML;
    return sanitizeHtml(body);
  }
  if (name.endsWith(".txt") || file.type.startsWith("text/")) return textToHtml(text);
  throw new Error("Supported files: .docx, .txt, .md, .html");
}

const CHAPTER_LINE =
  /^\s*(chapter|cap[ií]tulo|chapitre|kapitel|part|prologue|pr[oó]logo|epilogue|ep[ií]logo|interlude)\b[\s\S]{0,80}$/i;

/**
 * Splits a manuscript into chapters. Uses H1/H2 headings when present,
 * otherwise paragraphs that look like "Chapter 3: …" lines.
 */
export function splitIntoChapters(html, { level = "auto" } = {}) {
  const body = new DOMParser().parseFromString(html, "text/html").body;
  const nodes = [...body.childNodes];
  const hasH1 = body.querySelector("h1");
  const hasH2 = body.querySelector("h2");
  const isBreak = (el) => {
    if (el.nodeType !== 1) return false;
    if (level === "h1" || (level === "auto" && hasH1)) return el.tagName === "H1";
    if (level === "h2" || (level === "auto" && hasH2)) return el.tagName === "H2";
    if (level === "none") return false;
    return el.tagName === "P" && CHAPTER_LINE.test(el.textContent) && el.textContent.length < 90;
  };

  const chapters = [];
  let current = { title: "", parts: [] };
  for (const node of nodes) {
    if (isBreak(node)) {
      if (current.parts.length || current.title) chapters.push(current);
      current = { title: node.textContent.trim().slice(0, 200), parts: [] };
    } else {
      current.parts.push(node.nodeType === 1 ? node.outerHTML : escapeHtml(node.textContent ?? ""));
    }
  }
  if (current.parts.length || current.title) chapters.push(current);

  return chapters
    .map((c, i) => ({
      title: c.title || (chapters.length === 1 ? "Chapter 1" : i === 0 ? "Front matter" : `Chapter ${i + 1}`),
      content: sanitizeHtml(c.parts.join("").trim()),
    }))
    .filter((c) => c.content.replace(/<[^>]+>/g, "").trim() || c.title);
}
