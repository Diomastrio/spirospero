import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Loader, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { errorMessage } from "../lib/errors";
import { Modal } from "../editor/ui";
import UserPicker from "./UserPicker";

const ROLE_HELP = {
  editor: "Can write and edit chapters, change formatting, comment",
  commenter: "Can read drafts and leave comments",
  viewer: "Can read drafts only",
};

/** Co-authoring: add people to a project with a role. */
export default function ShareProjectDialog({ novel, myRole, me, onClose }) {
  const data = useQuery(api.collaborators.list, { novel_id: novel._id });
  const add = useMutation(api.collaborators.add);
  const remove = useMutation(api.collaborators.remove);
  const [role, setRole] = useState("editor");
  const isOwner = myRole === "owner";

  const run = async (fn, ok) => {
    try {
      await fn();
      if (ok) toast.success(ok);
    } catch (err) {
      toast.error(errorMessage(err, "Something went wrong"));
    }
  };

  return (
    <Modal title={`Share “${novel.title}”`} onClose={onClose} width="max-w-xl">
      {isOwner && (
        <div className="space-y-2 mb-6">
          <div className="flex gap-2">
            <div className="flex-1">
              <UserPicker
                excludeIds={[data?.owner?._id, ...(data?.members ?? []).map((m) => m.user._id)].filter(Boolean)}
                onPick={(u) => run(() => add({ novel_id: novel._id, user_id: u._id, role }), `${u.name} added as ${role}`)}
              />
            </div>
            <select className="select select-bordered select-sm" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="editor">Co-author (editor)</option>
              <option value="commenter">Commenter</option>
              <option value="viewer">Viewer</option>
            </select>
          </div>
          <p className="text-xs opacity-70">{ROLE_HELP[role]}.</p>
        </div>
      )}

      <h3 className="text-xs font-semibold uppercase opacity-70 mb-2">People with access</h3>
      {data === undefined ? (
        <Loader className="animate-spin" />
      ) : (
        <ul className="divide-y divide-base-300">
          <li className="py-2 flex items-center gap-3">
            <div className="flex-1">
              <div className="font-medium">{data.owner?.name}</div>
              <div className="text-xs opacity-60">{data.owner?.email}</div>
            </div>
            <span className="badge badge-primary badge-sm">Owner</span>
          </li>
          {data.members.map((m) => (
            <li key={m._id} className="py-2 flex items-center gap-3">
              <div className="flex-1">
                <div className="font-medium">{m.user.name}</div>
                <div className="text-xs opacity-60">{m.user.email}</div>
              </div>
              {isOwner ? (
                <select
                  className="select select-bordered select-xs"
                  value={m.role}
                  onChange={(e) =>
                    run(() => add({ novel_id: novel._id, user_id: m.user._id, role: e.target.value }), "Role updated")
                  }
                >
                  <option value="editor">Editor</option>
                  <option value="commenter">Commenter</option>
                  <option value="viewer">Viewer</option>
                </select>
              ) : (
                <span className="badge badge-ghost badge-sm capitalize">{m.role}</span>
              )}
              {(isOwner || m.user._id === me?._id) && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs btn-square"
                  aria-label={m.user._id === me?._id ? "Leave project" : `Remove ${m.user.name}`}
                  title={m.user._id === me?._id ? "Leave project" : "Remove access"}
                  onClick={() => {
                    if (confirm(m.user._id === me?._id ? "Leave this project?" : `Remove ${m.user.name}?`)) {
                      run(() => remove({ id: m._id }), "Access removed");
                    }
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
