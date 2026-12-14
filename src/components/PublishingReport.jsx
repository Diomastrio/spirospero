import { useState } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { PAGE_SIZES } from "../lib/format";
import {
  BOOK_TYPES,
  MANUSCRIPT,
  estimatePages,
  findGenre,
  manuscriptPages,
  printFormatFor,
  rangeStatus,
  wordsPerPage,
} from "../lib/publishing";

const fmt = (n) => n.toLocaleString();

function StatusBadge({ status }) {
  if (status === "ok") return <span className="badge badge-success badge-sm gap-1"><CheckCircle2 size={12} /> In range</span>;
  if (status === "under") return <span className="badge badge-warning badge-sm gap-1"><AlertTriangle size={12} /> Short</span>;
  if (status === "over") return <span className="badge badge-error badge-sm gap-1"><AlertTriangle size={12} /> Long</span>;
  return null;
}

/**
 * How many pages, at what trim/letter size, a book of this type and genre
 * should be — and how the actual chapters compare.
 */
export default function PublishingReport({
  chapters = [],
  bookType,
  genre,
  onChangeGenre,
  onCreatePreset,
  manualWords,
}) {
  const { type, genre: g } = findGenre(bookType, genre);
  const [trim, setTrim] = useState(g.trims[0]);
  const [fontSize, setFontSize] = useState(Math.max(g.fontSize[0], Math.min(11, g.fontSize[1])));
  const activeTrim = g.trims.includes(trim) || PAGE_SIZES[trim] ? trim : g.trims[0];

  const counts = chapters.map((c) => c.word_count ?? 0);
  const totalWords = manualWords ?? counts.reduce((a, b) => a + b, 0);
  const printFormat = printFormatFor(activeTrim, fontSize);
  const wpp = wordsPerPage(printFormat);
  const est = estimatePages(counts.length ? counts : totalWords ? [totalWords] : [], printFormat);
  const target = estimatePages([g.words[0]], printFormat).total + "–" + estimatePages([g.words[1]], printFormat).total;
  const wordStatus = rangeStatus(totalWords, g.words);
  const avgChapter = counts.length ? Math.round(totalWords / counts.length) : 0;
  const chapterless = !g.chapterWords[1];

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-3">
        <label className="form-control">
          <span className="label-text text-xs mb-1">Book type</span>
          <select
            className="select select-bordered select-sm"
            value={type.id}
            onChange={(e) => {
              const t = BOOK_TYPES.find((x) => x.id === e.target.value);
              onChangeGenre(t.id, t.genres[0].id);
              setTrim(t.genres[0].trims[0]);
            }}
          >
            {BOOK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="form-control">
          <span className="label-text text-xs mb-1">Genre</span>
          <select
            className="select select-bordered select-sm"
            value={g.id}
            onChange={(e) => {
              const ng = type.genres.find((x) => x.id === e.target.value);
              onChangeGenre(type.id, ng.id);
              setTrim(ng.trims[0]);
            }}
          >
            {type.genres.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
      </div>

      {/* Recommendation */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="stat bg-base-200 rounded-xl">
          <div className="stat-title">Typical length</div>
          <div className="stat-value text-2xl">{fmt(g.words[0])}–{fmt(g.words[1])}</div>
          <div className="stat-desc">words for {g.label.toLowerCase()}</div>
        </div>
        <div className="stat bg-base-200 rounded-xl">
          <div className="stat-title">Recommended trim size</div>
          <div className="stat-value text-2xl">{PAGE_SIZES[g.trims[0]]?.label.replace(/^.*\(|\)$/g, "") ?? g.trims[0]}</div>
          <div className="stat-desc">
            also common: {g.trims.slice(1).map((t) => PAGE_SIZES[t]?.label).join(", ") || "—"}
          </div>
        </div>
        <div className="stat bg-base-200 rounded-xl">
          <div className="stat-title">Printed length</div>
          <div className="stat-value text-2xl">{target} pp</div>
          <div className="stat-desc">
            body text {g.fontSize[0]}–{g.fontSize[1]} pt
            {!chapterless && ` · chapters ${fmt(g.chapterWords[0])}–${fmt(g.chapterWords[1])} words`}
          </div>
        </div>
      </div>
      {g.note && (
        <p className="text-sm flex gap-2 bg-info/10 rounded-lg p-3"><Info size={16} className="shrink-0 mt-0.5" /> {g.note}</p>
      )}

      {/* Your book */}
      <div className="bg-base-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <div className="text-xs opacity-70">Your word count</div>
            <div className="text-2xl font-bold flex items-center gap-2">{fmt(totalWords)} <StatusBadge status={wordStatus} /></div>
          </div>
          <label className="form-control">
            <span className="label-text text-xs">Print trim size</span>
            <select className="select select-bordered select-sm" value={activeTrim} onChange={(e) => setTrim(e.target.value)}>
              {Object.entries(PAGE_SIZES).filter(([, p]) => p.kind === "trim").map(([k, p]) => (
                <option key={k} value={k}>{p.label}{g.trims.includes(k) ? " ★" : ""}</option>
              ))}
            </select>
          </label>
          <label className="form-control">
            <span className="label-text text-xs">Body font size</span>
            <select className="select select-bordered select-sm" value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))}>
              {[9, 10, 10.5, 11, 11.5, 12, 12.5, 13, 14, 16, 18, 20, 24].map((s) => (
                <option key={s} value={s}>{s} pt</option>
              ))}
            </select>
          </label>
          {onCreatePreset && (
            <button type="button" className="btn btn-sm btn-outline" onClick={() => onCreatePreset(printFormat, `${g.label} — ${PAGE_SIZES[activeTrim].label}`)}>
              Use this as my page setup
            </button>
          )}
        </div>
        <div className="grid sm:grid-cols-3 gap-3 text-sm">
          <div className="bg-base-100 rounded-lg p-3">
            <div className="font-semibold">{fmt(est.total)} printed pages</div>
            <div className="opacity-70">
              {PAGE_SIZES[activeTrim].label} · ≈{wpp} words/page · includes ~10 pages of front matter
            </div>
          </div>
          <div className="bg-base-100 rounded-lg p-3">
            <div className="font-semibold">{fmt(manuscriptPages(totalWords))} manuscript pages</div>
            <div className="opacity-70">US Letter (8.5 × 11 in), 12 pt, double-spaced — for agents & editors</div>
          </div>
          <div className="bg-base-100 rounded-lg p-3">
            <div className="font-semibold">{wordStatus === "under" ? `${fmt(g.words[0] - totalWords)} words to go` : wordStatus === "over" ? `${fmt(totalWords - g.words[1])} words over` : "Right on target"}</div>
            <div className="opacity-70">against the typical range for this genre</div>
          </div>
        </div>
        <p className="text-xs opacity-70">{MANUSCRIPT.summary}</p>
      </div>

      {/* Chapter by chapter */}
      {chapters.length > 0 && !chapterless && (
        <div>
          <h3 className="font-semibold mb-2">
            Chapters <span className="text-sm font-normal opacity-70">· average {fmt(avgChapter)} words ({fmt(g.chapterWords[0])}–{fmt(g.chapterWords[1])} is typical)</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Chapter</th>
                  <th className="text-right">Words</th>
                  <th className="text-right">Manuscript pp</th>
                  <th className="text-right">Print pp ({PAGE_SIZES[activeTrim].label.replace(/^.*\(|\)$/g, "")})</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {chapters.map((c, i) => (
                  <tr key={c._id}>
                    <td>{c.chapter_number}</td>
                    <td className="max-w-xs truncate">{c.title}</td>
                    <td className="text-right">{fmt(c.word_count ?? 0)}</td>
                    <td className="text-right">{manuscriptPages(c.word_count ?? 0)}</td>
                    <td className="text-right">{est.perChapter[i]}</td>
                    <td><StatusBadge status={c.word_count ? rangeStatus(c.word_count, g.chapterWords) : "na"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <p className="text-xs opacity-60">
        These are typical industry ranges, not hard rules. Check your publisher's, agent's or printer's (KDP, IngramSpark, etc.) specifications before final layout.
      </p>
    </div>
  );
}
