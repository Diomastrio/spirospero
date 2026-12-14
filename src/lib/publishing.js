import { PAGE_SIZES, resolveFormat } from "./format";

/**
 * Typical industry ranges for traditionally published and indie print books.
 * They are guidance, not rules: always confirm with your publisher, agent or
 * printer (KDP, IngramSpark, etc.).
 *
 * words / chapterWords: [min, max]
 * trims: keys of PAGE_SIZES, most common first
 * fontSize: [min, max] body text in points for print
 */
export const BOOK_TYPES = [
  {
    id: "novel",
    label: "Novel (adult fiction)",
    genres: [
      { id: "literary", label: "Literary fiction", words: [70000, 110000], chapterWords: [3000, 6000], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12], note: "Longer chapters and denser prose are accepted. Debuts above 110k are a harder sell." },
      { id: "commercial", label: "Commercial / general fiction", words: [80000, 100000], chapterWords: [2500, 4500], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12] },
      { id: "womens", label: "Women's / book-club fiction", words: [80000, 100000], chapterWords: [2500, 4000], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12] },
      { id: "romance", label: "Romance (single title)", words: [70000, 100000], chapterWords: [2500, 4000], trims: ["5.5x8.5", "5x8"], fontSize: [10.5, 12], note: "Category romance (e.g. Harlequin lines) runs shorter, about 50–75k." },
      { id: "romance-category", label: "Romance (category / series)", words: [50000, 75000], chapterWords: [2000, 3500], trims: ["4.25x6.87", "5x8"], fontSize: [10, 11.5] },
      { id: "romantasy", label: "Romantasy", words: [90000, 120000], chapterWords: [2500, 4500], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12] },
      { id: "mystery", label: "Mystery", words: [70000, 90000], chapterWords: [2000, 4000], trims: ["5.5x8.5", "5x8"], fontSize: [10.5, 12] },
      { id: "cozy", label: "Cozy mystery", words: [60000, 80000], chapterWords: [2000, 3500], trims: ["5x8", "5.5x8.5"], fontSize: [10.5, 12] },
      { id: "thriller", label: "Thriller / suspense", words: [80000, 100000], chapterWords: [1500, 3000], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12], note: "Short, punchy chapters keep the pace up." },
      { id: "horror", label: "Horror", words: [70000, 100000], chapterWords: [2000, 4000], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12] },
      { id: "fantasy", label: "Fantasy", words: [90000, 120000], chapterWords: [3000, 5000], trims: ["6x9", "5.5x8.5"], fontSize: [10, 11.5], note: "Epic fantasy can run to 150k+, but debuts over 120k are harder to place." },
      { id: "scifi", label: "Science fiction", words: [90000, 120000], chapterWords: [3000, 5000], trims: ["6x9", "5.5x8.5"], fontSize: [10, 11.5] },
      { id: "historical", label: "Historical fiction", words: [90000, 110000], chapterWords: [3000, 5000], trims: ["6x9", "5.5x8.5"], fontSize: [10.5, 12] },
      { id: "western", label: "Western", words: [50000, 80000], chapterWords: [2000, 4000], trims: ["5.5x8.5", "5x8"], fontSize: [10.5, 12] },
      { id: "litrpg", label: "LitRPG / progression fantasy", words: [80000, 150000], chapterWords: [2500, 5000], trims: ["6x9"], fontSize: [10, 11.5], note: "Web-first genres often run long; print editions use 6 × 9 to control page count." },
    ],
  },
  {
    id: "ya",
    label: "Young adult (YA) novel",
    genres: [
      { id: "ya-contemporary", label: "YA contemporary", words: [50000, 80000], chapterWords: [2000, 3500], trims: ["5.5x8.25", "6x9"], fontSize: [11, 12] },
      { id: "ya-fantasy", label: "YA fantasy / sci-fi", words: [70000, 100000], chapterWords: [2500, 4000], trims: ["5.5x8.25", "6x9"], fontSize: [11, 12] },
      { id: "ya-romance", label: "YA romance", words: [50000, 80000], chapterWords: [2000, 3500], trims: ["5.5x8.25", "5.5x8.5"], fontSize: [11, 12] },
      { id: "ya-thriller", label: "YA thriller / mystery", words: [60000, 85000], chapterWords: [1500, 3000], trims: ["5.5x8.25", "6x9"], fontSize: [11, 12] },
    ],
  },
  {
    id: "mg",
    label: "Middle grade novel (ages 8–12)",
    genres: [
      { id: "mg-contemporary", label: "MG contemporary", words: [30000, 55000], chapterWords: [1200, 2500], trims: ["5.25x8", "5.5x8.25"], fontSize: [12, 13] },
      { id: "mg-fantasy", label: "MG fantasy / adventure", words: [45000, 75000], chapterWords: [1500, 3000], trims: ["5.5x8.25", "6x9"], fontSize: [12, 13] },
      { id: "chapter-book", label: "Chapter book (ages 6–9)", words: [4000, 15000], chapterWords: [500, 1500], trims: ["5.25x8", "5.5x8.5"], fontSize: [14, 16], note: "Usually illustrated; check spacing for artwork." },
    ],
  },
  {
    id: "novella",
    label: "Novella",
    genres: [
      { id: "novella", label: "Novella (any genre)", words: [17500, 40000], chapterWords: [1500, 4000], trims: ["5x8", "5.5x8.5"], fontSize: [11, 12] },
    ],
  },
  {
    id: "short",
    label: "Short story collection / anthology",
    genres: [
      { id: "collection", label: "Short story collection", words: [40000, 80000], chapterWords: [1000, 7500], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12], note: "Each story is usually one chapter; stories over 7,500 words are novelettes." },
    ],
  },
  {
    id: "nonfiction",
    label: "Nonfiction book",
    genres: [
      { id: "memoir", label: "Memoir", words: [70000, 90000], chapterWords: [3000, 6000], trims: ["5.5x8.5", "6x9"], fontSize: [10.5, 12] },
      { id: "biography", label: "Biography", words: [80000, 100000], chapterWords: [4000, 7000], trims: ["6x9"], fontSize: [10.5, 12] },
      { id: "self-help", label: "Self-help / personal development", words: [40000, 60000], chapterWords: [3000, 5000], trims: ["5.5x8.5", "6x9"], fontSize: [11, 12] },
      { id: "business", label: "Business / leadership", words: [50000, 70000], chapterWords: [3000, 6000], trims: ["6x9"], fontSize: [11, 12] },
      { id: "history", label: "History / narrative nonfiction", words: [90000, 120000], chapterWords: [5000, 8000], trims: ["6x9"], fontSize: [10.5, 12] },
      { id: "popsci", label: "Popular science", words: [70000, 100000], chapterWords: [4000, 7000], trims: ["6x9"], fontSize: [10.5, 12] },
      { id: "true-crime", label: "True crime", words: [80000, 100000], chapterWords: [3000, 6000], trims: ["6x9", "5.5x8.5"], fontSize: [10.5, 12] },
      { id: "spiritual", label: "Religion / spirituality", words: [40000, 70000], chapterWords: [2500, 5000], trims: ["5.5x8.5", "6x9"], fontSize: [11, 12.5] },
      { id: "textbook", label: "Workbook / how-to", words: [30000, 70000], chapterWords: [2000, 5000], trims: ["7x10", "8x10"], fontSize: [11, 12], note: "Larger trims leave room for exercises, tables and images." },
    ],
  },
  {
    id: "children",
    label: "Children's picture book",
    genres: [
      { id: "picture-book", label: "Picture book (ages 3–8)", words: [300, 800], chapterWords: [0, 0], trims: ["8.5x8.5", "8x10"], fontSize: [16, 24], note: "Standard length is 32 printed pages; text is laid out spread by spread, not in chapters." },
      { id: "board-book", label: "Board book (ages 0–3)", words: [50, 300], chapterWords: [0, 0], trims: ["8.5x8.5"], fontSize: [20, 32] },
    ],
  },
  {
    id: "poetry",
    label: "Poetry collection",
    genres: [
      { id: "poetry", label: "Poetry", words: [8000, 20000], chapterWords: [0, 0], trims: ["6x9", "5.5x8.5"], fontSize: [11, 12], note: "Measured in pages (48–96 is typical) rather than words; each poem usually starts a new page." },
    ],
  },
];

export const MANUSCRIPT = {
  wordsPerPage: 250,
  summary:
    "Submissions to agents and publishers use standard manuscript format: US Letter (8.5 × 11 in; A4 outside North America), 12 pt Times New Roman or Courier, double-spaced, 1 in margins, 0.5 in first-line indents, page numbers in the header. Industry estimate: about 250 words per page.",
};

export function findGenre(bookTypeId, genreId) {
  const type = BOOK_TYPES.find((t) => t.id === bookTypeId) ?? BOOK_TYPES[0];
  const genre = type.genres.find((g) => g.id === genreId) ?? type.genres[0];
  return { type, genre };
}

/** Best guess of book type + genre from a free-text genre on a project. */
export function guessGenre(text) {
  const t = String(text ?? "").toLowerCase();
  if (!t) return { bookType: "novel", genre: "commercial" };
  for (const type of BOOK_TYPES) {
    for (const g of type.genres) {
      if (t.includes(g.label.toLowerCase()) || t === g.id) return { bookType: type.id, genre: g.id };
    }
  }
  const keywords = [
    ["romantasy", "novel", "romantasy"],
    ["romance", "novel", "romance"],
    ["cozy", "novel", "cozy"],
    ["mystery", "novel", "mystery"],
    ["thriller", "novel", "thriller"],
    ["suspense", "novel", "thriller"],
    ["horror", "novel", "horror"],
    ["litrpg", "novel", "litrpg"],
    ["progression", "novel", "litrpg"],
    ["fantasy", "novel", "fantasy"],
    ["sci", "novel", "scifi"],
    ["historical", "novel", "historical"],
    ["literary", "novel", "literary"],
    ["memoir", "nonfiction", "memoir"],
    ["self", "nonfiction", "self-help"],
    ["business", "nonfiction", "business"],
    ["poetry", "poetry", "poetry"],
    ["young adult", "ya", "ya-contemporary"],
    ["ya", "ya", "ya-contemporary"],
    ["middle grade", "mg", "mg-contemporary"],
    ["children", "children", "picture-book"],
  ];
  const hit = keywords.find(([k]) => t.includes(k));
  return hit ? { bookType: hit[1], genre: hit[2] } : { bookType: "novel", genre: "commercial" };
}

/**
 * Estimated words per printed page for a format. Calibrated so 6 × 9 at
 * 11 pt / 1.3 leading ≈ 320 words and 5 × 8 ≈ 220, matching common
 * typesetting estimates for fiction with dialogue.
 */
export function wordsPerPage(format) {
  const f = resolveFormat(format);
  const size = PAGE_SIZES[f.pageSize] ?? PAGE_SIZES["6x9"];
  const textWidthPt = (size.width - f.marginInside - f.marginOutside) * 72;
  const textHeightPt = (size.height - f.marginTop - f.marginBottom) * 72;
  if (textWidthPt <= 0 || textHeightPt <= 0) return 0;
  const wordsPerLine = textWidthPt / (f.fontSize * 2.9);
  const lines = textHeightPt / (f.fontSize * f.lineHeight * 1.0);
  const fill = 0.85; // paragraph ends, dialogue, scene breaks
  return Math.max(20, Math.round(wordsPerLine * lines * fill));
}

/** Recommended print layout for a trim size and body font size. */
export function printFormatFor(trimKey, fontSize = 11) {
  const size = PAGE_SIZES[trimKey] ?? PAGE_SIZES["6x9"];
  const small = size.width <= 5.25;
  return {
    pageSize: trimKey,
    fontSize,
    lineHeight: fontSize >= 14 ? 1.4 : 1.3,
    marginTop: small ? 0.6 : 0.75,
    marginBottom: small ? 0.6 : 0.75,
    // Gutter grows with page count; 0.75–0.875 in suits most 200–400 page books.
    marginInside: small ? 0.75 : 0.875,
    marginOutside: small ? 0.5 : 0.625,
    textAlign: "justify",
    hyphenate: true,
    firstLineIndent: 1.5,
    paragraphSpacing: 0,
  };
}

/** Page estimates for a list of chapter word counts. */
export function estimatePages(chapterWordCounts, format, { frontMatterPages = 10 } = {}) {
  const wpp = wordsPerPage(format);
  let body = 0;
  const perChapter = chapterWordCounts.map((w) => {
    // Chapters open on a new page with a ~1/3 page drop; last page is partial.
    const pages = w > 0 ? Math.ceil(w / wpp + 0.35) : 0;
    body += pages;
    return pages;
  });
  const total = body + (chapterWordCounts.length ? frontMatterPages : 0);
  return { wordsPerPage: wpp, perChapter, body, total: total + (total % 2) };
}

export function manuscriptPages(words) {
  return Math.ceil(words / MANUSCRIPT.wordsPerPage);
}

export function rangeStatus(value, [min, max]) {
  if (!max) return "na";
  if (value < min) return "under";
  if (value > max) return "over";
  return "ok";
}
