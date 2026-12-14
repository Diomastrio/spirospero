import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, FileUp, Loader, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { errorMessage } from "../lib/errors";
import { countWords, textFromHtml } from "../lib/format";
import { fileToHtml, splitIntoChapters, textToHtml } from "../lib/importers";

/**
 * Import a whole manuscript (.docx / .txt / .md / .html or pasted text),
 * split it into chapters automatically, review, then save to a project.
 */
export default function ImportDoc() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const projects = useQuery(api.novels.listMine);
  const createNovel = useMutation(api.novels.create);
  const createMany = useMutation(api.chapters.createMany);

  const [html, setHtml] = useState("");
  const [fileName, setFileName] = useState("");
  const [splitMode, setSplitMode] = useState("auto");
  const [target, setTarget] = useState(params.get("novel") ?? "new");
  const [newTitle, setNewTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [edits, setEdits] = useState({});
  const [removed, setRemoved] = useState(new Set());

  const chapters = useMemo(() => (html ? splitIntoChapters(html, { level: splitMode }) : []), [html, splitMode]);
  const finalChapters = chapters
    .map((c, i) => ({ ...c, title: edits[i] ?? c.title, i }))
    .filter((c) => !removed.has(c.i));
  const writable = [...(projects?.owned ?? []), ...(projects?.shared ?? []).filter((p) => p.myRole === "editor")];

  const loadFile = async (file) => {
    try {
      setBusy(true);
      setHtml(await fileToHtml(file));
      setFileName(file.name);
      setEdits({});
      setRemoved(new Set());
      if (!newTitle) setNewTitle(file.name.replace(/\.[^.]+$/, ""));
    } catch (err) {
      toast.error(err.message || "Couldn't read that file");
    } finally {
      setBusy(false);
    }
  };

  const doImport = async () => {
    if (!finalChapters.length) return;
    setBusy(true);
    try {
      let novelId = target;
      if (target === "new") {
        novelId = await createNovel({ title: newTitle.trim() || "Imported manuscript" });
      }
      // Send in small batches to stay within request limits.
      for (let i = 0; i < finalChapters.length; i += 10) {
        await createMany({
          novel_id: novelId,
          chapters: finalChapters.slice(i, i + 10).map((c) => ({ title: c.title, content: c.content })),
          status: "draft",
        });
      }
      toast.success(`Imported ${finalChapters.length} chapters`);
      navigate(`/novel/${novelId}/chapters`);
    } catch (err) {
      toast.error(errorMessage(err, "Import failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <Link to="/dashboard" className="flex items-center text-primary hover:underline mb-6 w-fit">
          <ArrowLeft size={18} className="mr-2" /> Dashboard
        </Link>
        <h1 className="text-3xl font-bold mb-2">Import a manuscript</h1>
        <p className="opacity-70 mb-6">
          Upload a Word document, text or Markdown file. It's split into chapters at each heading or “Chapter …” line, keeping bold, italics and headings.
        </p>

        <div className="grid md:grid-cols-2 gap-4 mb-6">
          <label className="border-2 border-dashed border-base-300 rounded-xl p-6 text-center cursor-pointer hover:border-primary">
            <FileUp className="mx-auto mb-2 opacity-60" />
            <span className="font-medium">{fileName || "Choose a file"}</span>
            <span className="block text-xs opacity-60">.docx, .txt, .md, .html — up to 15 MB</span>
            <input
              type="file"
              hidden
              accept=".docx,.txt,.md,.markdown,.html,.htm"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadFile(f);
                e.target.value = "";
              }}
            />
          </label>
          <textarea
            className="textarea textarea-bordered h-full min-h-32"
            placeholder="…or paste your text here"
            onBlur={(e) => {
              if (e.target.value.trim()) {
                setHtml(textToHtml(e.target.value));
                setFileName("Pasted text");
              }
            }}
          />
        </div>

        {busy && !chapters.length && <Loader className="animate-spin" />}

        {chapters.length > 0 && (
          <>
            <div className="flex flex-wrap items-end gap-4 mb-4 bg-base-200 p-4 rounded-xl">
              <label className="form-control">
                <span className="label-text text-xs">Split chapters at</span>
                <select className="select select-bordered select-sm" value={splitMode} onChange={(e) => setSplitMode(e.target.value)}>
                  <option value="auto">Automatic</option>
                  <option value="h1">Heading 1</option>
                  <option value="h2">Heading 2</option>
                  <option value="lines">“Chapter …” lines</option>
                  <option value="none">Don't split (one chapter)</option>
                </select>
              </label>
              <label className="form-control">
                <span className="label-text text-xs">Add to</span>
                <select className="select select-bordered select-sm" value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option value="new">A new project</option>
                  {writable.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
                </select>
              </label>
              {target === "new" && (
                <label className="form-control flex-1">
                  <span className="label-text text-xs">Project title</span>
                  <input className="input input-bordered input-sm" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
                </label>
              )}
              <button className="btn btn-primary btn-sm" disabled={busy || !finalChapters.length} onClick={doImport}>
                {busy ? "Importing…" : `Import ${finalChapters.length} chapters`}
              </button>
            </div>

            <ul className="space-y-2">
              {chapters.map((c, i) =>
                removed.has(i) ? null : (
                  <li key={i} className="border border-base-300 rounded-lg p-3">
                    <div className="flex items-center gap-2">
                      <span className="opacity-60 w-8">{i + 1}.</span>
                      <input
                        className="input input-bordered input-sm flex-1"
                        value={edits[i] ?? c.title}
                        onChange={(e) => setEdits({ ...edits, [i]: e.target.value })}
                      />
                      <span className="text-xs opacity-70 w-24 text-right">{countWords(textFromHtml(c.content)).toLocaleString()} words</span>
                      <button className="btn btn-ghost btn-xs" aria-label="Skip this chapter" onClick={() => setRemoved(new Set([...removed, i]))}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <p className="text-xs opacity-60 mt-1 line-clamp-2 pl-10">{textFromHtml(c.content).slice(0, 240)}</p>
                  </li>
                ),
              )}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
