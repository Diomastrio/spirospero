import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "react-hot-toast";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Book,
  BookOpen,
  Copy,
  Edit,
  Eye,
  FileUp,
  ListPlus,
  Loader,
  Plus,
  Settings,
  Share2,
  Trash2,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useUser } from "../authentication/authHooks";
import { errorMessage } from "../lib/errors";
import { BUILTIN_PRESETS, cleanFormat, resolveFormat } from "../lib/format";
import { guessGenre, manuscriptPages } from "../lib/publishing";
import FormatControls from "../editor/FormatControls";
import { Modal } from "../editor/ui";
import ShareProjectDialog from "../components/ShareProjectDialog";
import PublishingReport from "../components/PublishingReport";

const STATUSES = [
  { value: "outline", label: "Outline", cls: "badge-ghost" },
  { value: "draft", label: "Draft", cls: "badge-info" },
  { value: "revising", label: "Revising", cls: "badge-warning" },
  { value: "final", label: "Final", cls: "badge-success" },
];

function useRun() {
  return async (fn, ok) => {
    try {
      const r = await fn();
      if (ok) toast.success(ok);
      return r;
    } catch (err) {
      toast.error(errorMessage(err, "Something went wrong"));
      return undefined;
    }
  };
}

export default function ProjectWorkspace() {
  const { novelId } = useParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const novel = useQuery(api.novels.getById, { id: novelId });
  const chapters = useQuery(api.chapters.getByNovel, { novel_id: novelId });
  const [tab, setTab] = useState("chapters");
  const [dialog, setDialog] = useState(null);

  if (novel === undefined || chapters === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="animate-spin mr-2" /> Loading project…
      </div>
    );
  }
  if (!novel || !novel.myRole) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <p>This project doesn't exist or hasn't been shared with you.</p>
        <Link to="/dashboard" className="btn btn-primary">Back to dashboard</Link>
      </div>
    );
  }

  const canEdit = novel.myRole === "owner" || novel.myRole === "editor";
  const isOwner = novel.myRole === "owner";
  const totalWords = chapters.reduce((s, c) => s + (c.word_count ?? 0), 0);

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <Link to="/dashboard" className="flex items-center text-primary hover:underline mb-6 w-fit">
          <ArrowLeft size={18} className="mr-2" /> Dashboard
        </Link>

        <div className="flex flex-col md:flex-row gap-6 mb-6">
          <div className="h-36 w-24 rounded-lg overflow-hidden bg-base-300 shrink-0 flex items-center justify-center">
            {novel.cover_image_url ? (
              <img src={novel.cover_image_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <Book size={32} className="opacity-40" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-bold">{novel.title}</h1>
              <span className={`badge ${novel.published ? "badge-success" : "badge-ghost"}`}>
                {novel.published ? "Published" : "Private draft"}
              </span>
              {!isOwner && <span className="badge badge-outline capitalize">{novel.myRole}</span>}
            </div>
            <p className="opacity-70 text-sm mt-1">
              {[novel.genre, novel.status].filter(Boolean).join(" · ")} · by {novel.profiles?.nickname}
            </p>
            <div className="flex flex-wrap gap-6 mt-3 text-sm">
              <div><span className="text-xl font-bold">{chapters.length}</span> chapters</div>
              <div><span className="text-xl font-bold">{totalWords.toLocaleString()}</span> words</div>
              <div><span className="text-xl font-bold">{manuscriptPages(totalWords)}</span> manuscript pages</div>
              {novel.target_words ? (
                <div className="flex items-center gap-2">
                  <progress className="progress progress-primary w-32" value={Math.min(totalWords, novel.target_words)} max={novel.target_words} />
                  {Math.round((totalWords / novel.target_words) * 100)}% of {novel.target_words.toLocaleString()}
                </div>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap md:flex-col gap-2 md:items-end">
            <button className="btn btn-sm btn-primary" onClick={() => setDialog("share")}>
              <Share2 size={16} /> Share & co-authors
            </button>
            {canEdit && (
              <Link to={`/novel/${novel._id}/edit`} className="btn btn-sm">
                <Settings size={16} /> Project details
              </Link>
            )}
            <Link to={`/novel/${novel._id}`} className="btn btn-sm btn-ghost">
              <Eye size={16} /> Reader view
            </Link>
          </div>
        </div>

        <div role="tablist" className="tabs tabs-bordered mb-6">
          {[
            ["chapters", "Chapters"],
            ["format", "Formatting"],
            ["publishing", "Publishing readiness"],
          ].map(([id, label]) => (
            <button key={id} role="tab" className={`tab ${tab === id ? "tab-active" : ""}`} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>

        {tab === "chapters" && (
          <ChaptersTab novel={novel} chapters={chapters} canEdit={canEdit} navigate={navigate} openOutline={() => setDialog("outline")} />
        )}
        {tab === "format" && <ProjectFormatTab novel={novel} chapters={chapters} canEdit={canEdit} />}
        {tab === "publishing" && <PublishingTab novel={novel} chapters={chapters} canEdit={canEdit} />}
      </div>

      {dialog === "share" && <ShareProjectDialog novel={novel} myRole={novel.myRole} me={user} onClose={() => setDialog(null)} />}
      {dialog === "outline" && <OutlineDialog novelId={novel._id} onClose={() => setDialog(null)} />}
    </div>
  );
}

function ChaptersTab({ novel, chapters, canEdit, navigate, openOutline }) {
  const create = useMutation(api.chapters.create);
  const update = useMutation(api.chapters.update);
  const reorder = useMutation(api.chapters.reorder);
  const duplicate = useMutation(api.chapters.duplicate);
  const remove = useMutation(api.chapters.remove);
  const run = useRun();
  const [editingTitle, setEditingTitle] = useState(null);

  const move = (index, dir) => {
    const ids = chapters.map((c) => c._id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    run(() => reorder({ novel_id: novel._id, ordered_ids: ids }));
  };

  return (
    <div>
      {canEdit && (
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            className="btn btn-primary btn-sm"
            onClick={async () => {
              const id = await run(() => create({ novel_id: novel._id }));
              if (id) navigate(`/novel/${novel._id}/chapter/${id}/edit`);
            }}
          >
            <Plus size={16} /> New chapter
          </button>
          <button className="btn btn-sm" onClick={openOutline}>
            <ListPlus size={16} /> Outline mode (add many)
          </button>
          <Link to={`/import-doc?novel=${novel._id}`} className="btn btn-sm">
            <FileUp size={16} /> Import manuscript
          </Link>
        </div>
      )}

      {chapters.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-base-300 rounded-xl">
          <BookOpen size={40} className="mx-auto mb-3 opacity-50" />
          <h3 className="text-lg font-medium mb-1">No chapters yet</h3>
          <p className="opacity-70 text-sm">Start writing, sketch an outline, or import a .docx manuscript.</p>
        </div>
      ) : (
        <div className="overflow-x-auto bg-base-200 rounded-xl">
          <table className="table">
            <thead>
              <tr>
                <th className="w-16">#</th>
                <th>Title</th>
                <th>Status</th>
                <th className="text-right">Words</th>
                <th>Updated</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {chapters.map((c, i) => (
                <tr key={c._id} className="hover">
                  <td>
                    <div className="flex items-center gap-1">
                      <span className="w-5 text-right">{c.chapter_number}</span>
                      {canEdit && (
                        <span className="flex flex-col">
                          <button className="opacity-50 hover:opacity-100 disabled:opacity-10" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                            <ArrowUp size={12} />
                          </button>
                          <button className="opacity-50 hover:opacity-100 disabled:opacity-10" disabled={i === chapters.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                            <ArrowDown size={12} />
                          </button>
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    {editingTitle === c._id ? (
                      <input
                        autoFocus
                        className="input input-bordered input-sm w-full"
                        defaultValue={c.title}
                        onBlur={(e) => {
                          setEditingTitle(null);
                          if (e.target.value.trim() && e.target.value !== c.title) {
                            run(() => update({ id: c._id, title: e.target.value }));
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                          if (e.key === "Escape") setEditingTitle(null);
                        }}
                      />
                    ) : (
                      <Link to={`/novel/${novel._id}/chapter/${c._id}/edit`} className="font-medium hover:text-primary" onDoubleClick={(e) => { if (canEdit) { e.preventDefault(); setEditingTitle(c._id); } }}>
                        {c.title}
                      </Link>
                    )}
                    {c.has_custom_format && <span className="badge badge-xs badge-outline ml-2">custom format</span>}
                  </td>
                  <td>
                    {canEdit ? (
                      <select
                        className="select select-bordered select-xs"
                        value={c.status}
                        onChange={(e) => run(() => update({ id: c._id, status: e.target.value }))}
                      >
                        {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    ) : (
                      <span className={`badge badge-sm ${STATUSES.find((s) => s.value === c.status)?.cls}`}>{c.status}</span>
                    )}
                  </td>
                  <td className="text-right tabular-nums">{c.word_count.toLocaleString()}</td>
                  <td className="text-sm opacity-70 whitespace-nowrap">{formatDistanceToNow(c.updated_at, { addSuffix: true })}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Link to={`/novel/${novel._id}/chapter/${c._id}/edit`} className="btn btn-ghost btn-xs" title={canEdit ? "Edit" : "Open"}>
                        <Edit size={14} />
                      </Link>
                      <Link to={`/novel/${novel._id}/chapter/${c._id}`} className="btn btn-ghost btn-xs" title="Read">
                        <Eye size={14} />
                      </Link>
                      {canEdit && (
                        <>
                          <button className="btn btn-ghost btn-xs" title="Duplicate" onClick={() => run(() => duplicate({ id: c._id }), "Chapter duplicated")}>
                            <Copy size={14} />
                          </button>
                          <button
                            className="btn btn-ghost btn-xs text-error"
                            title="Delete"
                            onClick={() => {
                              if (confirm(`Delete “${c.title}”? Its version history and comments are deleted too.`)) {
                                run(() => remove({ id: c._id }), "Chapter deleted");
                              }
                            }}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canEdit && chapters.length > 0 && (
        <p className="text-xs opacity-60 mt-2">Tip: double-click a title to rename it. Use the arrows to reorder; chapters renumber automatically.</p>
      )}
    </div>
  );
}

function OutlineDialog({ novelId, onClose }) {
  const createMany = useMutation(api.chapters.createMany);
  const run = useRun();
  const [text, setText] = useState("");
  const titles = text.split("\n").map((t) => t.trim()).filter(Boolean);
  return (
    <Modal
      title="Outline mode"
      onClose={onClose}
      footer={
        <button
          className="btn btn-primary btn-sm"
          disabled={!titles.length || titles.length > 50}
          onClick={async () => {
            const ids = await run(
              () => createMany({ novel_id: novelId, chapters: titles.map((title) => ({ title })), status: "outline" }),
              `${titles.length} chapters added`,
            );
            if (ids) onClose();
          }}
        >
          Add {titles.length || ""} chapters
        </button>
      }
    >
      <p className="text-sm opacity-70 mb-2">One chapter title per line (up to 50). They're created as outline placeholders you can fill in later.</p>
      <textarea
        className="textarea textarea-bordered w-full font-mono text-sm"
        rows={12}
        placeholder={"The Letter\nA Stranger in Town\nThe Storm"}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </Modal>
  );
}

function ProjectFormatTab({ novel, chapters, canEdit }) {
  const presets = useQuery(api.presets.listAvailable) ?? [];
  const setDefault = useMutation(api.novels.setDefaultFormat);
  const applyFormat = useMutation(api.chapters.applyFormat);
  const createPreset = useMutation(api.presets.create);
  const run = useRun();
  const [format, setFormat] = useState(() => resolveFormat(novel.default_format));
  const [selected, setSelected] = useState(() => new Set());
  const all = [...BUILTIN_PRESETS, ...presets];

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-base-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <h2 className="font-semibold flex-1">Project default format</h2>
          <select
            className="select select-bordered select-sm"
            value=""
            onChange={(e) => {
              const p = all.find((x) => x._id === e.target.value);
              if (p) setFormat(resolveFormat(p.settings));
            }}
          >
            <option value="">Load a preset…</option>
            {all.map((p) => (
              <option key={p._id} value={p._id}>{p.name}{p.owner_name ? ` — ${p.owner_name}` : ""}</option>
            ))}
          </select>
        </div>
        <FormatControls value={format} onChange={setFormat} />
        {canEdit && (
          <div className="flex flex-wrap gap-2 mt-6">
            <button className="btn btn-primary btn-sm" onClick={() => run(() => setDefault({ id: novel._id, format: cleanFormat(format) }), "Default saved")}>
              Save as project default
            </button>
            <button
              className="btn btn-sm"
              disabled={!selected.size}
              onClick={() => run(() => applyFormat({ novel_id: novel._id, format: cleanFormat(format), chapter_ids: [...selected] }), `Applied to ${selected.size} chapters`)}
            >
              Apply to selected ({selected.size})
            </button>
            <button
              className="btn btn-sm"
              onClick={() => {
                if (confirm("Apply to every chapter and make it the default?")) {
                  run(() => applyFormat({ novel_id: novel._id, format: cleanFormat(format), also_set_default: true }), "Applied to all chapters");
                }
              }}
            >
              Apply to all chapters
            </button>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                const name = prompt("Preset name");
                if (name) run(() => createPreset({ name, settings: cleanFormat(format) }), "Preset saved to Formats");
              }}
            >
              Save as preset
            </button>
          </div>
        )}
      </div>
      <div className="bg-base-200 rounded-xl p-5">
        <h3 className="font-semibold mb-2">Chapters</h3>
        <p className="text-xs opacity-70 mb-3">Pick chapters to format together. Chapters marked “custom” override the project default.</p>
        <ul className="space-y-1 max-h-[480px] overflow-y-auto">
          {chapters.map((c) => (
            <li key={c._id}>
              <label className="label cursor-pointer justify-start gap-2 py-1">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={selected.has(c._id)}
                  onChange={(e) => {
                    const next = new Set(selected);
                    if (e.target.checked) next.add(c._id);
                    else next.delete(c._id);
                    setSelected(next);
                  }}
                />
                <span className="label-text truncate">{c.chapter_number}. {c.title}</span>
                {c.has_custom_format && <span className="badge badge-xs">custom</span>}
              </label>
            </li>
          ))}
        </ul>
        {canEdit && chapters.some((c) => c.has_custom_format) && (
          <button
            className="btn btn-ghost btn-xs mt-3"
            onClick={() => run(() => applyFormat({ novel_id: novel._id, format: undefined }), "Chapters now follow the project default")}
          >
            Reset all chapters to project default
          </button>
        )}
      </div>
    </div>
  );
}

function PublishingTab({ novel, chapters, canEdit }) {
  const update = useMutation(api.novels.update);
  const setDefault = useMutation(api.novels.setDefaultFormat);
  const run = useRun();
  const guess = guessGenre(novel.genre);
  const [bookType, setBookType] = useState(novel.book_type?.split("/")[0] || guess.bookType);
  const [genre, setGenre] = useState(novel.book_type?.split("/")[1] || guess.genre);

  return (
    <div className="bg-base-100 rounded-xl">
      <PublishingReport
        chapters={chapters}
        bookType={bookType}
        genre={genre}
        onChangeGenre={(t, g) => {
          setBookType(t);
          setGenre(g);
          if (canEdit) run(() => update({ id: novel._id, book_type: `${t}/${g}` }));
        }}
        onCreatePreset={
          canEdit
            ? (fmt) =>
                run(
                  () => setDefault({ id: novel._id, format: cleanFormat({ ...resolveFormat(novel.default_format), ...fmt }) }),
                  "Project page setup updated — apply it to chapters from the Formatting tab",
                )
            : undefined
        }
      />
    </div>
  );
}
