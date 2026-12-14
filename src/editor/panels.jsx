import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { formatDistanceToNow, format as formatDate } from "date-fns";
import { CheckCircle2, CornerDownRight, History, Loader, RotateCcw, Trash2, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { errorMessage } from "../lib/errors";
import { BUILTIN_PRESETS, cleanFormat, resolveFormat } from "../lib/format";
import FormatControls from "./FormatControls";
import { initials } from "./ui";

export function PanelShell({ title, onClose, children, icon: Icon }) {
  return (
    <aside className="w-80 shrink-0 border-l border-base-300 bg-base-100 flex flex-col min-h-0">
      <div className="flex items-center justify-between px-4 py-2 border-b border-base-300">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          {Icon && <Icon size={16} />} {title}
        </h3>
        <button type="button" className="btn btn-ghost btn-xs btn-square" onClick={onClose} aria-label="Close panel">
          <X size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </aside>
  );
}

/* ---------------------------------- Outline --------------------------------- */

export function OutlinePanel({ editor, onClose }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = () => setTick((n) => n + 1);
    editor.on("update", t);
    return () => editor.off("update", t);
  }, [editor]);
  const headings = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      headings.push({ level: node.attrs.level, text: node.textContent || "(untitled)", pos });
    }
  });
  return (
    <PanelShell title="Document outline" onClose={onClose}>
      {headings.length === 0 ? (
        <p className="text-sm opacity-70">
          Headings you add (Format → Paragraph styles, or the Styles menu) appear here.
        </p>
      ) : (
        <ul className="space-y-1 text-sm">
          {headings.map((h, i) => (
            <li key={i} style={{ paddingLeft: `${(h.level - 1) * 12}px` }}>
              <button
                type="button"
                className="text-left hover:text-primary truncate w-full"
                onClick={() => {
                  editor.chain().focus().setTextSelection(h.pos + 1).scrollIntoView().run();
                }}
              >
                {h.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </PanelShell>
  );
}

/* --------------------------------- Comments --------------------------------- */

export function CommentsPanel({ chapterId, editor, canComment, me, isOwner, pendingQuote, clearPendingQuote, onClose }) {
  const comments = useQuery(api.comments.list, { chapter_id: chapterId });
  const add = useMutation(api.comments.add);
  const setResolved = useMutation(api.comments.setResolved);
  const remove = useMutation(api.comments.remove);
  const [body, setBody] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [replyBody, setReplyBody] = useState("");
  const [showResolved, setShowResolved] = useState(false);

  const roots = (comments ?? []).filter((c) => !c.parent_id && (showResolved || !c.resolved));
  const replies = (id) => (comments ?? []).filter((c) => c.parent_id === id);

  const submit = async (text, parent_id, quote) => {
    if (!text.trim()) return;
    try {
      await add({ chapter_id: chapterId, body: text, parent_id, quote });
      return true;
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't add comment"));
      return false;
    }
  };

  const jumpTo = (quote) => {
    if (!quote) return;
    editor.commands.setSearchTerm(quote);
    editor.commands.nextSearchResult();
    setTimeout(() => editor.commands.setSearchTerm(""), 1500);
  };

  return (
    <PanelShell title="Comments" onClose={onClose}>
      {canComment && (
        <div className="mb-4 space-y-2">
          {pendingQuote && (
            <div className="text-xs bg-warning/20 border-l-4 border-warning px-2 py-1 rounded flex justify-between gap-2">
              <span className="line-clamp-3">“{pendingQuote}”</span>
              <button type="button" onClick={clearPendingQuote} aria-label="Remove quote"><X size={12} /></button>
            </div>
          )}
          <textarea
            className="textarea textarea-bordered w-full text-sm"
            rows={3}
            placeholder={pendingQuote ? "Comment on the selected text…" : "Add a comment for your co-authors…"}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary btn-sm w-full"
            disabled={!body.trim()}
            onClick={async () => {
              if (await submit(body, undefined, pendingQuote || undefined)) {
                setBody("");
                clearPendingQuote();
              }
            }}
          >
            Comment
          </button>
        </div>
      )}
      <label className="label cursor-pointer justify-start gap-2 text-xs">
        <input type="checkbox" className="checkbox checkbox-xs" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} />
        Show resolved
      </label>
      {comments === undefined ? (
        <Loader className="animate-spin mx-auto" />
      ) : roots.length === 0 ? (
        <p className="text-sm opacity-70">No comments yet.</p>
      ) : (
        <ul className="space-y-3">
          {roots.map((c) => (
            <li key={c._id} className={`border border-base-300 rounded-lg p-3 text-sm ${c.resolved ? "opacity-60" : ""}`}>
              <CommentItem
                c={c}
                me={me}
                isOwner={isOwner}
                onJump={() => jumpTo(c.quote)}
                onDelete={() => remove({ id: c._id })}
              />
              {replies(c._id).map((r) => (
                <div key={r._id} className="mt-2 pl-3 border-l-2 border-base-300">
                  <CommentItem c={r} me={me} isOwner={isOwner} onDelete={() => remove({ id: r._id })} />
                </div>
              ))}
              {canComment && (
                <div className="flex gap-2 mt-2">
                  {replyTo === c._id ? (
                    <div className="w-full space-y-1">
                      <textarea className="textarea textarea-bordered textarea-sm w-full" rows={2} value={replyBody} onChange={(e) => setReplyBody(e.target.value)} />
                      <div className="flex gap-1 justify-end">
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setReplyTo(null)}>Cancel</button>
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={async () => {
                            if (await submit(replyBody, c._id)) {
                              setReplyBody("");
                              setReplyTo(null);
                            }
                          }}
                        >
                          Reply
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setReplyTo(c._id)}>
                        <CornerDownRight size={12} /> Reply
                      </button>
                      <button type="button" className="btn btn-ghost btn-xs" onClick={() => setResolved({ id: c._id, resolved: !c.resolved })}>
                        <CheckCircle2 size={12} /> {c.resolved ? "Reopen" : "Resolve"}
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </PanelShell>
  );
}

function CommentItem({ c, me, isOwner, onJump, onDelete }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="w-6 h-6 rounded-full bg-primary text-primary-content text-[10px] flex items-center justify-center">
          {initials(c.author?.name)}
        </span>
        <span className="font-medium">{c.author?.name ?? "Unknown"}</span>
        <span className="text-xs opacity-60 ml-auto">{formatDistanceToNow(c._creationTime, { addSuffix: true })}</span>
        {(c.author_id === me?._id || isOwner) && (
          <button type="button" className="opacity-50 hover:opacity-100" onClick={onDelete} aria-label="Delete comment">
            <Trash2 size={12} />
          </button>
        )}
      </div>
      {c.quote && (
        <button type="button" onClick={onJump} className="block text-left text-xs italic bg-warning/15 rounded px-2 py-1 mb-1 w-full line-clamp-2 hover:bg-warning/30">
          “{c.quote}”
        </button>
      )}
      <p className="whitespace-pre-wrap">{c.body}</p>
    </div>
  );
}

/* ------------------------------ Version history ----------------------------- */

export function HistoryPanel({ chapterId, canEdit, onPreview, onClose }) {
  const revisions = useQuery(api.revisions.list, { chapter_id: chapterId });
  const restore = useMutation(api.revisions.restore);
  return (
    <PanelShell title="Version history" icon={History} onClose={onClose}>
      <p className="text-xs opacity-70 mb-3">
        A version is kept every 10 minutes while you write, and whenever you press Ctrl+S.
      </p>
      {revisions === undefined ? (
        <Loader className="animate-spin mx-auto" />
      ) : revisions.length === 0 ? (
        <p className="text-sm opacity-70">No versions yet.</p>
      ) : (
        <ul className="space-y-2">
          {revisions.map((r) => (
            <li key={r._id} className="border border-base-300 rounded-lg p-2 text-sm">
              <div className="font-medium">{formatDate(r._creationTime, "MMM d, h:mm a")}</div>
              {r.label && <div className="badge badge-sm badge-primary my-1">{r.label}</div>}
              <div className="text-xs opacity-70">
                {r.saved_by_name} · {r.word_count.toLocaleString()} words
              </div>
              <div className="flex gap-1 mt-2">
                <button type="button" className="btn btn-xs" onClick={() => onPreview(r._id)}>Preview</button>
                {canEdit && (
                  <button
                    type="button"
                    className="btn btn-xs btn-outline"
                    onClick={async () => {
                      if (!confirm("Restore this version? Your current text is kept in history.")) return;
                      try {
                        await restore({ id: r._id });
                        toast.success("Version restored");
                      } catch (err) {
                        toast.error(errorMessage(err, "Couldn't restore"));
                      }
                    }}
                  >
                    <RotateCcw size={12} /> Restore
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </PanelShell>
  );
}

/* ------------------------- Document format + presets ------------------------ */

export function FormatPanel({ chapter, novelId, format, setFormat, canEdit, onClose }) {
  const presets = useQuery(api.presets.listAvailable) ?? [];
  const setChapterFormat = useMutation(api.chapters.setFormat);
  const applyFormat = useMutation(api.chapters.applyFormat);
  const createPreset = useMutation(api.presets.create);
  const updatePreset = useMutation(api.presets.update);
  const [presetId, setPresetId] = useState("");
  const [newName, setNewName] = useState("");
  const [visibility, setVisibility] = useState("private");
  const [setDefault, setSetDefault] = useState(true);

  const all = [...BUILTIN_PRESETS.map((p) => ({ ...p, source: "builtin" })), ...presets];
  const selected = all.find((p) => p._id === presetId);
  const clean = cleanFormat(resolveFormat(format));

  const run = async (fn, ok) => {
    try {
      await fn();
      toast.success(ok);
    } catch (err) {
      toast.error(errorMessage(err, "Something went wrong"));
    }
  };

  return (
    <PanelShell title="Page setup & styles" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase opacity-70">Formatting presets</label>
          <div className="flex gap-2">
            <select className="select select-bordered select-sm flex-1" value={presetId} onChange={(e) => setPresetId(e.target.value)}>
              <option value="">Choose a preset…</option>
              <optgroup label="Built-in">
                {BUILTIN_PRESETS.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </optgroup>
              {["mine", "shared", "public"].map((src) => {
                const list = presets.filter((p) => p.source === src);
                if (!list.length) return null;
                const label = { mine: "My presets", shared: "Shared with me", public: "Community" }[src];
                return (
                  <optgroup key={src} label={label}>
                    {list.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}{p.owner_name ? ` — ${p.owner_name}` : ""}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <button type="button" className="btn btn-sm" disabled={!selected} onClick={() => setFormat(resolveFormat(selected.settings))}>
              Apply
            </button>
          </div>
          {selected?.description && <p className="text-xs opacity-70">{selected.description}</p>}
        </div>

        <FormatControls value={format} onChange={setFormat} compact />

        {canEdit && (
          <div className="space-y-2 border-t border-base-300 pt-4">
            <button
              type="button"
              className="btn btn-primary btn-sm w-full"
              onClick={() => run(() => setChapterFormat({ id: chapter._id, format: clean }), "Saved for this chapter")}
            >
              Save for this chapter
            </button>
            <label className="label cursor-pointer justify-start gap-2">
              <input type="checkbox" className="checkbox checkbox-xs" checked={setDefault} onChange={(e) => setSetDefault(e.target.checked)} />
              <span className="label-text text-xs">Also make it the project default for new chapters</span>
            </label>
            <button
              type="button"
              className="btn btn-outline btn-sm w-full"
              onClick={() => {
                if (!confirm("Apply this formatting to every chapter in the project?")) return;
                run(
                  () => applyFormat({ novel_id: novelId, format: clean, also_set_default: setDefault }),
                  "Applied to all chapters",
                );
              }}
            >
              Apply to all chapters
            </button>
            {selected?.source === "mine" && (
              <button
                type="button"
                className="btn btn-ghost btn-sm w-full"
                onClick={() => run(() => updatePreset({ id: selected._id, settings: clean }), `Updated “${selected.name}”`)}
              >
                Update “{selected.name}” with these settings
              </button>
            )}
            <div className="border-t border-base-300 pt-3 space-y-2">
              <label className="text-xs font-semibold uppercase opacity-70">Save as a new preset</label>
              <input className="input input-bordered input-sm w-full" placeholder="Preset name" value={newName} onChange={(e) => setNewName(e.target.value)} />
              <select className="select select-bordered select-sm w-full" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
                <option value="private">Only me</option>
                <option value="shared">People I share it with</option>
                <option value="public">Everyone on this app</option>
              </select>
              <button
                type="button"
                className="btn btn-sm w-full"
                disabled={!newName.trim()}
                onClick={() =>
                  run(async () => {
                    const id = await createPreset({ name: newName, settings: clean, visibility });
                    setPresetId(id);
                    setNewName("");
                  }, "Preset saved — manage sharing under Formats")
                }
              >
                Save preset
              </button>
            </div>
          </div>
        )}
      </div>
    </PanelShell>
  );
}
