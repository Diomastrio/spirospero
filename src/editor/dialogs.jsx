import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { Modal } from "./ui";
import { MANUSCRIPT } from "../lib/publishing";

export function FindReplaceBar({ editor, showReplace, onClose }) {
  const [term, setTerm] = useState(editor.storage.searchReplace.term || "");
  const [replacement, setReplacement] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [, force] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    const rerender = () => force((n) => n + 1);
    editor.on("transaction", rerender);
    return () => {
      editor.off("transaction", rerender);
      editor.commands.setSearchTerm("");
    };
  }, [editor]);

  useEffect(() => {
    editor.commands.setSearchTerm(term, caseSensitive);
  }, [editor, term, caseSensitive]);

  const { results, index } = editor.storage.searchReplace;
  return (
    <div className="absolute right-4 top-2 z-40 bg-base-100 text-base-content border border-base-300 shadow-xl rounded-lg p-3 w-80 space-y-2">
      <div className="flex items-center gap-1">
        <input
          ref={inputRef}
          className="input input-sm input-bordered flex-1"
          placeholder="Find in chapter"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (e.shiftKey) editor.commands.previousSearchResult();
              else editor.commands.nextSearchResult();
            }
            if (e.key === "Escape") onClose();
          }}
        />
        <span className="text-xs w-14 text-center opacity-70">
          {results.length ? `${index + 1} of ${results.length}` : "0 of 0"}
        </span>
        <button type="button" className="btn btn-ghost btn-xs btn-square" aria-label="Previous" onClick={() => editor.commands.previousSearchResult()}>
          <ChevronUp size={14} />
        </button>
        <button type="button" className="btn btn-ghost btn-xs btn-square" aria-label="Next" onClick={() => editor.commands.nextSearchResult()}>
          <ChevronDown size={14} />
        </button>
        <button type="button" className="btn btn-ghost btn-xs btn-square" aria-label="Close" onClick={onClose}>
          <X size={14} />
        </button>
      </div>
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" className="checkbox checkbox-xs" checked={caseSensitive} onChange={(e) => setCaseSensitive(e.target.checked)} />
        Match case
      </label>
      {showReplace && (
        <div className="space-y-2">
          <input
            className="input input-sm input-bordered w-full"
            placeholder="Replace with"
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
          />
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn btn-xs" disabled={!results.length} onClick={() => editor.commands.replaceCurrent(replacement)}>
              Replace
            </button>
            <button type="button" className="btn btn-xs btn-primary" disabled={!results.length} onClick={() => editor.commands.replaceAll(replacement)}>
              Replace all
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function WordCountDialog({ editor, wordsPerPrintPage, pageLabel, onClose }) {
  const { from, to, empty } = editor.state.selection;
  const docText = editor.state.doc.textBetween(0, editor.state.doc.content.size, "\n", " ");
  const selText = empty ? "" : editor.state.doc.textBetween(from, to, "\n", " ");
  const count = (t) => ({
    words: (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length,
    chars: t.replace(/\n/g, "").length,
    charsNoSpaces: t.replace(/\s/g, "").length,
    paragraphs: t.split(/\n+/).filter((p) => p.trim()).length,
  });
  const doc = count(docText);
  const sel = selText ? count(selText) : null;
  const rows = [
    ["Words", "words"],
    ["Characters", "chars"],
    ["Characters excluding spaces", "charsNoSpaces"],
    ["Paragraphs", "paragraphs"],
  ];
  return (
    <Modal title="Word count" onClose={onClose} width="max-w-md" footer={<button className="btn btn-primary btn-sm" onClick={onClose}>OK</button>}>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left opacity-70">
            <th />
            {sel && <th className="text-right">Selection</th>}
            <th className="text-right">Chapter</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, key]) => (
            <tr key={key} className="border-b border-base-200">
              <td className="py-1.5">{label}</td>
              {sel && <td className="text-right">{sel[key].toLocaleString()}</td>}
              <td className="text-right font-medium">{doc[key].toLocaleString()}</td>
            </tr>
          ))}
          <tr className="border-b border-base-200">
            <td className="py-1.5">Manuscript pages (Letter, double-spaced)</td>
            {sel && <td className="text-right">{Math.ceil(sel.words / MANUSCRIPT.wordsPerPage)}</td>}
            <td className="text-right font-medium">{Math.ceil(doc.words / MANUSCRIPT.wordsPerPage)}</td>
          </tr>
          <tr className="border-b border-base-200">
            <td className="py-1.5">Print pages ({pageLabel})</td>
            {sel && <td className="text-right">{Math.ceil(sel.words / wordsPerPrintPage)}</td>}
            <td className="text-right font-medium">{Math.ceil(doc.words / wordsPerPrintPage)}</td>
          </tr>
          <tr>
            <td className="py-1.5">Reading time</td>
            {sel && <td className="text-right">{Math.max(1, Math.round(sel.words / 250))} min</td>}
            <td className="text-right font-medium">{Math.max(1, Math.round(doc.words / 250))} min</td>
          </tr>
        </tbody>
      </table>
    </Modal>
  );
}

export function LinkDialog({ editor, onClose }) {
  const existing = editor.getAttributes("link").href ?? "";
  const { from, to, empty } = editor.state.selection;
  const [url, setUrl] = useState(existing);
  const [text, setText] = useState(empty ? "" : editor.state.doc.textBetween(from, to, " "));
  const [error, setError] = useState("");

  const apply = () => {
    let href = url.trim();
    if (!href) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      onClose();
      return;
    }
    if (!/^(https?:|mailto:)/i.test(href)) href = `https://${href}`;
    try {
      const parsed = new URL(href);
      if (!["http:", "https:", "mailto:"].includes(parsed.protocol)) throw new Error();
    } catch {
      setError("Enter a valid web or email link.");
      return;
    }
    if (empty && !existing) {
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text: text || href, marks: [{ type: "link", attrs: { href } }] })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    onClose();
  };

  return (
    <Modal
      title={existing ? "Edit link" : "Insert link"}
      onClose={onClose}
      width="max-w-md"
      footer={
        <>
          {existing && (
            <button className="btn btn-ghost btn-sm" onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); onClose(); }}>
              Remove link
            </button>
          )}
          <button className="btn btn-primary btn-sm" onClick={apply}>Apply</button>
        </>
      }
    >
      <div className="space-y-3">
        {empty && !existing && (
          <input className="input input-bordered w-full" placeholder="Text" value={text} onChange={(e) => setText(e.target.value)} />
        )}
        <input
          className="input input-bordered w-full"
          placeholder="Paste or type a link"
          value={url}
          autoFocus
          onChange={(e) => { setUrl(e.target.value); setError(""); }}
          onKeyDown={(e) => e.key === "Enter" && apply()}
        />
        {error && <p className="text-error text-sm">{error}</p>}
      </div>
    </Modal>
  );
}

const SPECIAL_CHARS = [
  ["Punctuation", "— – … « » “ ” ‘ ’ ‚ „ ¡ ¿ · • † ‡ ¶ § ※ ‽"],
  ["Scene breaks", "* ⁂ ❧ ☙ ✦ ✧ ◆ ◇ ❦ ⸙ ~ #"],
  ["Symbols", "© ® ™ ° ± × ÷ ≈ ≠ ≤ ≥ ∞ √ ½ ¼ ¾ € £ ¥ ¢ ♥ ★ ☆ ♪ ✓ ✗ → ← ↑ ↓"],
  ["Accented", "á é í ó ú ñ ü Á É Í Ó Ú Ñ Ü à è ì ò ù â ê î ô û ç ã õ ä ë ï ö ß ø å æ œ"],
  ["Greek", "α β γ δ ε ζ η θ λ μ π σ φ ψ ω Ω Δ Σ Φ Ψ"],
];

export function SpecialCharsDialog({ editor, onClose }) {
  return (
    <Modal title="Special characters" onClose={onClose} width="max-w-xl">
      {SPECIAL_CHARS.map(([group, chars]) => (
        <div key={group} className="mb-4">
          <h3 className="text-xs uppercase opacity-60 mb-1">{group}</h3>
          <div className="flex flex-wrap gap-1">
            {chars.split(" ").map((c) => (
              <button
                key={c}
                type="button"
                className="btn btn-sm btn-ghost border border-base-300 w-9 h-9 p-0 text-lg"
                onClick={() => editor.chain().focus().insertContent(c).run()}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      ))}
    </Modal>
  );
}

export function ImageDialog({ onUpload, onUrl, onClose }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Modal title="Insert image" onClose={onClose} width="max-w-md">
      <div className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Upload from computer (PNG, JPEG, GIF, WebP · max 5 MB)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            className="file-input file-input-bordered w-full mt-1"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              setError("");
              try {
                await onUpload(file);
                onClose();
              } catch (err) {
                setError(err.message || "Upload failed.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        <div className="divider text-xs">or</div>
        <div className="flex gap-2">
          <input className="input input-bordered flex-1" placeholder="https://… image link" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button
            className="btn btn-primary"
            onClick={() => {
              if (!/^https:\/\/\S+$/i.test(url.trim())) {
                setError("Use an https:// image link.");
                return;
              }
              onUrl(url.trim());
              onClose();
            }}
          >
            Insert
          </button>
        </div>
        {busy && <p className="text-sm">Uploading…</p>}
        {error && <p className="text-sm text-error">{error}</p>}
      </div>
    </Modal>
  );
}

const SHORTCUTS = [
  ["Save a named version", "Ctrl+S"],
  ["Find / Find and replace", "Ctrl+F / Ctrl+H"],
  ["Bold / Italic / Underline", "Ctrl+B / Ctrl+I / Ctrl+U"],
  ["Strikethrough", "Alt+Shift+5"],
  ["Insert link", "Ctrl+K"],
  ["Add comment", "Ctrl+Alt+M"],
  ["Page break", "Ctrl+Enter"],
  ["Normal text / Heading 1–4", "Ctrl+Alt+0 / Ctrl+Alt+1–4"],
  ["Numbered / Bulleted / Checklist", "Ctrl+Shift+7 / 8 / 9"],
  ["Align left / center / right / justify", "Ctrl+Shift+L / E / R / J"],
  ["Indent / Outdent", "Tab / Shift+Tab"],
  ["Increase / decrease font size", "Ctrl+Shift+. / Ctrl+Shift+,"],
  ["Clear formatting", "Ctrl+\\"],
  ["Word count", "Ctrl+Shift+C"],
  ["Print / Save as PDF", "Ctrl+P"],
  ["Undo / Redo", "Ctrl+Z / Ctrl+Y"],
];

export function ShortcutsDialog({ onClose }) {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose} width="max-w-lg">
      <p className="text-xs opacity-70 mb-3">On a Mac use ⌘ instead of Ctrl.</p>
      <table className="w-full text-sm">
        <tbody>
          {SHORTCUTS.map(([label, keys]) => (
            <tr key={label} className="border-b border-base-200">
              <td className="py-1.5">{label}</td>
              <td className="py-1.5 text-right font-mono text-xs">{keys}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}

export function TableGrid({ onPick }) {
  const [hover, setHover] = useState([0, 0]);
  return (
    <div className="p-2">
      <div className="grid grid-cols-8 gap-0.5" onMouseLeave={() => setHover([0, 0])}>
        {Array.from({ length: 64 }, (_, i) => {
          const r = Math.floor(i / 8) + 1;
          const c = (i % 8) + 1;
          const on = r <= hover[0] && c <= hover[1];
          return (
            <button
              key={i}
              type="button"
              aria-label={`${r} by ${c} table`}
              onMouseEnter={() => setHover([r, c])}
              onClick={() => onPick(r, c)}
              className={`w-4 h-4 border ${on ? "bg-primary/40 border-primary" : "border-base-300"}`}
            />
          );
        })}
      </div>
      <p className="text-xs text-center mt-1 opacity-70">
        {hover[0] ? `${hover[0]} × ${hover[1]}` : "Insert table"}
      </p>
    </div>
  );
}
