import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Copy, Globe, Loader, Lock, Paintbrush, Plus, Trash2, Users, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { useUser } from "../authentication/authHooks";
import { errorMessage } from "../lib/errors";
import { BUILTIN_PRESETS, DEFAULT_FORMAT, cleanFormat, formatToStyle, resolveFormat } from "../lib/format";
import FormatControls from "../editor/FormatControls";
import UserPicker from "../components/UserPicker";

const VIS = {
  private: { label: "Only me", icon: Lock },
  shared: { label: "Specific people", icon: Users },
  public: { label: "Everyone on the app", icon: Globe },
};

const SAMPLE = `<h1>Chapter One</h1><p>The letter arrived on a Tuesday, which was unusual, because nothing in Marrow Hill ever happened on a Tuesday.</p><p>Elena turned it over twice before she noticed the seal — a black wax spiral she had not seen since her grandmother's funeral.</p><hr><p>By nightfall, the whole town knew.</p>`;

function Preview({ settings }) {
  const fmt = formatToStyle(settings);
  return (
    <div className="doc-page rounded p-6 text-sm overflow-hidden">
      <div className={fmt.className} style={fmt.style} dangerouslySetInnerHTML={{ __html: SAMPLE }} />
    </div>
  );
}

function ShareManager({ preset }) {
  const shares = useQuery(api.presets.listShares, { id: preset._id });
  const share = useMutation(api.presets.share);
  const unshare = useMutation(api.presets.unshare);
  return (
    <div className="space-y-2">
      <UserPicker
        excludeIds={(shares ?? []).map((s) => s.user?._id)}
        placeholder="Share with… (name or email)"
        onPick={(u) =>
          share({ id: preset._id, user_id: u._id })
            .then(() => toast.success(`Shared with ${u.name}`))
            .catch((err) => toast.error(errorMessage(err, "Couldn't share")))
        }
      />
      <div className="flex flex-wrap gap-1">
        {(shares ?? []).map((s) => (
          <span key={s._id} className="badge badge-outline gap-1">
            {s.user?.name}
            <button type="button" aria-label={`Stop sharing with ${s.user?.name}`} onClick={() => unshare({ share_id: s._id })}>
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function FormatPresets() {
  const { canWrite } = useUser();
  const presets = useQuery(api.presets.listAvailable);
  const create = useMutation(api.presets.create);
  const update = useMutation(api.presets.update);
  const remove = useMutation(api.presets.remove);
  const duplicate = useMutation(api.presets.duplicate);
  const [editing, setEditing] = useState(null); // { _id?, name, description, settings, visibility }

  const run = async (fn, ok) => {
    try {
      const r = await fn();
      toast.success(ok);
      return r;
    } catch (err) {
      toast.error(errorMessage(err, "Something went wrong"));
      return undefined;
    }
  };

  const save = async () => {
    const payload = {
      name: editing.name,
      description: editing.description,
      settings: cleanFormat(editing.settings),
      visibility: editing.visibility,
    };
    if (editing._id) await run(() => update({ id: editing._id, ...payload }), "Preset updated");
    else {
      const id = await run(() => create(payload), "Preset created");
      if (id) setEditing((e) => ({ ...e, _id: id }));
    }
  };

  const groups = [
    ["mine", "My presets"],
    ["shared", "Shared with me"],
    ["public", "Community presets"],
  ];

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2"><Paintbrush /> Formatting presets</h1>
            <p className="opacity-70">Save a chapter's look once, apply it anywhere, and share it with other writers.</p>
          </div>
          {canWrite && (
            <button
              className="btn btn-primary"
              onClick={() => setEditing({ name: "", description: "", settings: { ...DEFAULT_FORMAT }, visibility: "private" })}
            >
              <Plus size={18} /> New preset
            </button>
          )}
        </div>

        {editing && (
          <div className="bg-base-200 rounded-xl p-5 mb-8 grid lg:grid-cols-5 gap-6">
            <div className="lg:col-span-3 space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <input className="input input-bordered" placeholder="Preset name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                <select className="select select-bordered" value={editing.visibility} onChange={(e) => setEditing({ ...editing, visibility: e.target.value })}>
                  {Object.entries(VIS).map(([k, v]) => <option key={k} value={k}>Visible to: {v.label}</option>)}
                </select>
              </div>
              <input className="input input-bordered w-full" placeholder="Short description (optional)" value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              <FormatControls value={editing.settings} onChange={(settings) => setEditing({ ...editing, settings })} />
              {editing._id && editing.visibility === "shared" && <ShareManager preset={editing} />}
              <div className="flex gap-2">
                <button className="btn btn-primary btn-sm" disabled={!editing.name.trim()} onClick={save}>Save preset</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>Close</button>
              </div>
            </div>
            <div className="lg:col-span-2">
              <div className="text-xs uppercase opacity-60 mb-2">Preview</div>
              <Preview settings={editing.settings} />
            </div>
          </div>
        )}

        {presets === undefined ? (
          <Loader className="animate-spin" />
        ) : (
          <>
            {groups.map(([src, label]) => {
              const list = presets.filter((p) => p.source === src);
              if (src !== "mine" && !list.length) return null;
              return (
                <section key={src} className="mb-8">
                  <h2 className="text-xl font-bold mb-3">{label}</h2>
                  {list.length === 0 ? (
                    <p className="opacity-70 text-sm">No presets yet — create one here, or from the editor's Page setup & styles panel.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {list.map((p) => {
                        const V = VIS[p.visibility];
                        return (
                          <div key={p._id} className="bg-base-200 rounded-xl p-4 flex flex-col gap-3">
                            <div className="flex items-start gap-2">
                              <div className="flex-1">
                                <h3 className="font-semibold">{p.name}</h3>
                                <p className="text-xs opacity-70">
                                  {p.owner_name ? `by ${p.owner_name}` : <span className="inline-flex items-center gap-1"><V.icon size={12} /> {V.label}</span>}
                                </p>
                              </div>
                            </div>
                            {p.description && <p className="text-sm opacity-80">{p.description}</p>}
                            <div className="h-40 overflow-hidden rounded"><Preview settings={p.settings} /></div>
                            <div className="flex gap-1 mt-auto">
                              {src === "mine" ? (
                                <>
                                  <button className="btn btn-sm flex-1" onClick={() => setEditing({ ...p, settings: resolveFormat(p.settings) })}>Edit & share</button>
                                  <button
                                    className="btn btn-sm btn-ghost text-error"
                                    aria-label={`Delete ${p.name}`}
                                    onClick={() => confirm(`Delete “${p.name}”? People you shared it with lose access.`) && run(() => remove({ id: p._id }), "Preset deleted")}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              ) : (
                                canWrite && (
                                  <button className="btn btn-sm flex-1" onClick={() => run(() => duplicate({ id: p._id }), "Copied to My presets")}>
                                    <Copy size={14} /> Copy to my presets
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
            <section>
              <h2 className="text-xl font-bold mb-3">Built-in starting points</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {BUILTIN_PRESETS.map((p) => (
                  <div key={p._id} className="bg-base-200 rounded-xl p-4 flex flex-col gap-2">
                    <h3 className="font-semibold text-sm">{p.name}</h3>
                    <p className="text-xs opacity-70">{p.description}</p>
                    {canWrite && (
                      <button
                        className="btn btn-sm mt-auto"
                        onClick={() => setEditing({ name: `My ${p.name}`, description: p.description, settings: { ...p.settings }, visibility: "private" })}
                      >
                        Customize
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
