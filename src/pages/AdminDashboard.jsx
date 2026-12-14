import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { format, formatDistanceToNow } from "date-fns";
import {
  Ban,
  Book,
  ChevronDown,
  ChevronUp,
  Loader,
  LogOut,
  MailPlus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  KeyRound,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { useUser } from "../authentication/authHooks";
import { errorMessage } from "../lib/errors";

const ROLE_BADGE = {
  superuser: ["Admin", "badge-error"],
  writer: ["Writer", "badge-primary"],
  reader: ["Reader", "badge-ghost"],
  admin: ["Writer (legacy)", "badge-primary"],
  normal: ["Writer (legacy)", "badge-primary"],
};

function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** A random temporary password: 14 characters with letters and digits. */
function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  const pw = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return /\d/.test(pw) && /[a-z]/i.test(pw) ? pw : temporaryPassword();
}

function run(fn, ok) {
  return fn()
    .then(() => ok && toast.success(ok))
    .catch((err) => toast.error(errorMessage(err, "Something went wrong")));
}

export default function AdminDashboard() {
  const { user: me } = useUser();
  const [term, setTerm] = useState("");
  const debounced = useDebounced(term.trim());
  const [limit, setLimit] = useState(50);
  const overview = useQuery(api.users.adminOverview);
  const users = useQuery(api.users.adminList, { term: debounced || undefined, limit });
  const updateUser = useMutation(api.users.updateUser);
  const revokeSessions = useMutation(api.users.revokeSessions);
  const adminSetPassword = useMutation(api.users.adminSetPassword);

  const resetPassword = async (u) => {
    const who = u.name || u.email;
    if (!confirm(`Give ${who} a new temporary password? Their current password stops working and they're signed out everywhere.`)) return;
    const password = temporaryPassword();
    try {
      await adminSetPassword({ id: u._id, password });
      window.prompt(`Temporary password for ${who}. Copy it and send it to them privately; they can change it on their Profile page.`, password);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't reset the password."));
    }
  };
  const [expanded, setExpanded] = useState(null);
  const [tab, setTab] = useState("people");

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <ShieldCheck className="text-primary" size={32} />
          <div>
            <h1 className="text-3xl font-bold">Admin dashboard</h1>
            <p className="opacity-70 text-sm">Signed in as {me?.email}. You stay signed in on this device for up to 90 days.</p>
          </div>
        </div>

        <div className="stats stats-vertical sm:stats-horizontal shadow w-full mb-6 bg-base-200">
          {[
            ["People", overview?.users, `${overview?.newThisWeek ?? "–"} new this week`],
            ["Active", overview?.activeUsers, `${overview?.disabledUsers ?? "–"} disabled`],
            ["Projects", overview?.projects, `${overview?.publishedProjects ?? "–"} published`],
            ["Pending invites", overview?.pendingInvites, "not yet signed up"],
          ].map(([title, value, desc]) => (
            <div key={title} className="stat">
              <div className="stat-title">{title}</div>
              <div className="stat-value">{value ?? <Loader className="animate-spin" />}</div>
              <div className="stat-desc">{desc}</div>
            </div>
          ))}
        </div>

        <div role="tablist" className="tabs tabs-bordered mb-6">
          <button role="tab" className={`tab ${tab === "people" ? "tab-active" : ""}`} onClick={() => setTab("people")}>People</button>
          <button role="tab" className={`tab ${tab === "invites" ? "tab-active" : ""}`} onClick={() => setTab("invites")}>Invites</button>
        </div>

        {tab === "invites" ? (
          <Invites />
        ) : (
          <>
            <label className="input input-bordered flex items-center gap-2 mb-4 max-w-xl">
              <Search size={16} className="opacity-60" />
              <input
                className="grow"
                placeholder="Search people by name or email"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                autoFocus
              />
              {users === undefined && <Loader size={16} className="animate-spin" />}
            </label>

            <div className="bg-base-200 rounded-xl overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th>Last sign-in</th>
                    <th className="text-center">Projects</th>
                    <th className="text-right">Words</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(users ?? []).map((u) => {
                    const [roleLabel, roleCls] = ROLE_BADGE[u.role] ?? ["Writer", "badge-primary"];
                    const isMe = u._id === me?._id;
                    return (
                      <Fragment key={u._id}>
                        <tr className={u.disabled ? "opacity-50" : ""}>
                          <td>
                            <div className="font-medium">{u.name || "Unnamed"} {isMe && <span className="badge badge-xs">you</span>}</div>
                            <div className="text-xs opacity-70">{u.email}</div>
                          </td>
                          <td>
                            {isMe ? (
                              <span className={`badge badge-sm ${roleCls}`}>{roleLabel}</span>
                            ) : (
                              <select
                                className="select select-bordered select-xs"
                                value={["superuser", "writer", "reader"].includes(u.role) ? u.role : "writer"}
                                onChange={(e) => {
                                  const role = e.target.value;
                                  if (role === "superuser" && !confirm(`Give ${u.name || u.email} full admin access?`)) return;
                                  run(() => updateUser({ id: u._id, role }), "Role updated");
                                }}
                              >
                                <option value="writer">Writer</option>
                                <option value="reader">Reader</option>
                                <option value="superuser">Admin</option>
                              </select>
                            )}
                            {u.disabled && <span className="badge badge-error badge-xs ml-1">disabled</span>}
                          </td>
                          <td className="text-sm whitespace-nowrap">{format(u.joinedAt, "MMM d, yyyy")}</td>
                          <td className="text-sm whitespace-nowrap">
                            {u.lastSignInAt ? formatDistanceToNow(u.lastSignInAt, { addSuffix: true }) : "—"}
                          </td>
                          <td className="text-center">{u.totalNovels}{u.sharedWithCount ? <span className="text-xs opacity-60"> +{u.sharedWithCount} shared</span> : null}</td>
                          <td className="text-right tabular-nums">{u.totalWords.toLocaleString()}</td>
                          <td>
                            <div className="flex justify-end gap-1">
                              <button className="btn btn-ghost btn-xs" onClick={() => setExpanded(expanded === u._id ? null : u._id)} aria-label="Show projects">
                                {expanded === u._id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </button>
                              {!isMe && (
                                <>
                                  <button className="btn btn-ghost btn-xs" title="Reset password" onClick={() => resetPassword(u)}>
                                    <KeyRound size={16} />
                                  </button>
                                  <button
                                    className="btn btn-ghost btn-xs"
                                    title="Sign out on all devices"
                                    onClick={() => confirm(`Sign ${u.name || u.email} out everywhere?`) && run(() => revokeSessions({ id: u._id }), "Signed out everywhere")}
                                  >
                                    <LogOut size={16} />
                                  </button>
                                  <button
                                    className={`btn btn-ghost btn-xs ${u.disabled ? "text-success" : "text-error"}`}
                                    title={u.disabled ? "Re-enable account" : "Disable account"}
                                    onClick={() => {
                                      if (!u.disabled && !confirm(`Disable ${u.name || u.email}? They're signed out and can't sign in until re-enabled.`)) return;
                                      run(() => updateUser({ id: u._id, disabled: !u.disabled }), u.disabled ? "Account re-enabled" : "Account disabled");
                                    }}
                                  >
                                    {u.disabled ? <UserCheck size={16} /> : <Ban size={16} />}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                        {expanded === u._id && (
                          <tr>
                            <td colSpan={7} className="bg-base-100">
                              {u.novels.length === 0 ? (
                                <p className="text-sm opacity-70 italic">No projects yet.</p>
                              ) : (
                                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {u.novels.map((n) => (
                                    <Link key={n._id} to={`/novel/${n._id}/chapters`} className="flex items-start gap-3 p-3 rounded border border-base-300 hover:border-primary">
                                      <Book size={18} className="text-primary mt-0.5" />
                                      <div>
                                        <div className="font-medium text-sm">{n.title}</div>
                                        <div className="text-xs opacity-70">
                                          {n.chapterCount} chapters · {n.wordCount.toLocaleString()} words {n.published && "· published"}
                                        </div>
                                      </div>
                                    </Link>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {users && users.length === 0 && (
                    <tr><td colSpan={7} className="text-center opacity-70 py-8">No one matches “{debounced}”.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {!debounced && users?.length === limit && (
              <button className="btn btn-sm mt-4" onClick={() => setLimit((l) => l + 50)}>Show more</button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Invites() {
  const invites = useQuery(api.invites.list);
  const create = useMutation(api.invites.create);
  const revoke = useMutation(api.invites.revoke);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("writer");
  const [note, setNote] = useState("");

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <form
        className="bg-base-200 rounded-xl p-5 space-y-3 h-fit"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => create({ email, role, note: note || undefined }), `${email} can now sign up`).then(() => {
            setEmail("");
            setNote("");
          });
        }}
      >
        <h2 className="font-semibold flex items-center gap-2"><MailPlus size={18} /> Invite someone</h2>
        <p className="text-xs opacity-70">
          Sign-up is invite-only. Add their email here, then send them the sign-up link yourself:{" "}
          <code className="break-all">{window.location.origin}/register</code>
        </p>
        <input type="email" required className="input input-bordered w-full" placeholder="their@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <select className="select select-bordered w-full" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="writer">Writer — can create projects</option>
          <option value="reader">Reader — can read, comment and bookmark</option>
        </select>
        <input className="input input-bordered w-full" placeholder="Note (optional)" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn btn-primary w-full" type="submit">Add invite</button>
      </form>
      <div className="lg:col-span-2 bg-base-200 rounded-xl overflow-x-auto">
        <table className="table">
          <thead>
            <tr><th>Email</th><th>Role</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {invites === undefined ? (
              <tr><td colSpan={4}><Loader className="animate-spin" /></td></tr>
            ) : invites.length === 0 ? (
              <tr><td colSpan={4} className="opacity-70">No invites yet.</td></tr>
            ) : (
              invites.map((i) => (
                <tr key={i._id}>
                  <td>
                    <div>{i.email}</div>
                    {i.note && <div className="text-xs opacity-60">{i.note}</div>}
                  </td>
                  <td className="capitalize">{i.role}</td>
                  <td>
                    {i.accepted_at ? (
                      <span className="badge badge-success badge-sm">Joined {formatDistanceToNow(i.accepted_at, { addSuffix: true })}</span>
                    ) : (
                      <span className="badge badge-warning badge-sm">Pending</span>
                    )}
                  </td>
                  <td className="text-right">
                    {!i.accepted_at && (
                      <button className="btn btn-ghost btn-xs text-error" aria-label={`Revoke invite for ${i.email}`} onClick={() => run(() => revoke({ id: i._id }), "Invite revoked")}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
