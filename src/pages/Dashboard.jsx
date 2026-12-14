import { Link } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import {
  Book,
  BookCheck,
  FileUp,
  Loader,
  Paintbrush,
  Plus,
  Ruler,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useUser } from "../authentication/authHooks";
import { useDeleteNovel, useMyProjects, usePublishNovel } from "../services/novelHooks";

function ProjectCard({ novel, owned, onDelete, onPublish }) {
  return (
    <div className="flex flex-col md:flex-row md:items-center gap-4 p-4 border border-base-300 rounded-xl hover:border-primary/60 transition-colors bg-base-100">
      <Link to={`/novel/${novel._id}/chapters`} className="flex items-center gap-4 flex-1 min-w-0">
        <div className="h-16 w-12 rounded overflow-hidden bg-base-300 shrink-0 flex items-center justify-center">
          {novel.cover_image_url ? (
            <img src={novel.cover_image_url} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
          ) : (
            <Book size={22} className="opacity-50" />
          )}
        </div>
        <div className="min-w-0">
          <h3 className="text-lg font-semibold truncate">{novel.title}</h3>
          <p className="text-sm opacity-70">
            {novel.chapterCount} chapters · {novel.wordCount.toLocaleString()} words · edited{" "}
            {formatDistanceToNow(novel.lastEditedAt, { addSuffix: true })}
          </p>
          <div className="flex gap-1 mt-1">
            {novel.published && <span className="badge badge-success badge-sm">Published</span>}
            {!owned && (
              <span className="badge badge-outline badge-sm capitalize">
                {novel.myRole} · {novel.owner_name}
              </span>
            )}
            {novel.genre && <span className="badge badge-ghost badge-sm">{novel.genre}</span>}
          </div>
        </div>
      </Link>
      {owned && (
        <div className="flex gap-1">
          <button className="btn btn-ghost btn-sm" onClick={() => onPublish(novel)}>
            <BookCheck size={16} /> {novel.published ? "Unpublish" : "Publish"}
          </button>
          <button className="btn btn-ghost btn-sm text-error" onClick={() => onDelete(novel)} aria-label={`Delete ${novel.title}`}>
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user, canWrite, isSuperuser } = useUser();
  const { owned, shared, isLoading } = useMyProjects();
  const { deleteNovel } = useDeleteNovel();
  const { publishNovel } = usePublishNovel();

  const all = [...owned, ...shared];
  const totalWords = all.reduce((s, n) => s + n.wordCount, 0);
  const totalChapters = all.reduce((s, n) => s + n.chapterCount, 0);

  const onDelete = (novel) => {
    const typed = prompt(`This permanently deletes “${novel.title}”, its chapters and history.\nType the title to confirm:`);
    if (typed !== null && typed.trim() === novel.title.trim()) deleteNovel(novel._id);
    else if (typed !== null) alert("Title didn't match — nothing was deleted.");
  };

  return (
    <main className="min-h-screen p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">Welcome back{user?.name ? `, ${user.name}` : ""}</h1>
            <p className="opacity-70">Your projects and the ones shared with you.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canWrite && (
              <>
                <Link to="/create-novel" className="btn btn-primary">
                  <Plus size={18} /> New project
                </Link>
                <Link to="/import-doc" className="btn">
                  <FileUp size={18} /> Import manuscript
                </Link>
              </>
            )}
            {isSuperuser && (
              <Link to="/admin" className="btn btn-outline">
                <ShieldCheck size={18} /> Admin
              </Link>
            )}
          </div>
        </div>

        <div className="stats stats-vertical sm:stats-horizontal shadow w-full mb-8 bg-base-200">
          <div className="stat">
            <div className="stat-title">Projects</div>
            <div className="stat-value">{all.length}</div>
            <div className="stat-desc">{shared.length} shared with you</div>
          </div>
          <div className="stat">
            <div className="stat-title">Chapters</div>
            <div className="stat-value">{totalChapters}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Words written</div>
            <div className="stat-value">{totalWords.toLocaleString()}</div>
            <div className="stat-desc">≈ {Math.ceil(totalWords / 250).toLocaleString()} manuscript pages</div>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 mb-8">
          <Link to="/formats" className="flex items-center gap-3 p-4 rounded-xl bg-base-200 hover:bg-base-300">
            <Paintbrush className="text-primary" />
            <div>
              <div className="font-semibold">Formatting presets</div>
              <div className="text-sm opacity-70">Save chapter styles, reuse them, share them</div>
            </div>
          </Link>
          <Link to="/publish" className="flex items-center gap-3 p-4 rounded-xl bg-base-200 hover:bg-base-300">
            <Ruler className="text-primary" />
            <div>
              <div className="font-semibold">Publishing guide</div>
              <div className="text-sm opacity-70">Page counts & trim sizes by book type and genre</div>
            </div>
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader className="animate-spin mr-2" /> Loading your projects…
          </div>
        ) : (
          <>
            <section className="mb-10">
              <h2 className="text-xl font-bold mb-3">My projects</h2>
              {owned.length === 0 ? (
                <div className="text-center py-10 border-2 border-dashed border-base-300 rounded-xl">
                  <Book size={36} className="mx-auto mb-3 opacity-50" />
                  <p className="mb-4">You haven't started a project yet.</p>
                  {canWrite && (
                    <Link to="/create-novel" className="btn btn-primary btn-sm">Create your first project</Link>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {owned.map((n) => (
                    <ProjectCard key={n._id} novel={n} owned onDelete={onDelete} onPublish={(x) => publishNovel({ id: x._id, published: !x.published })} />
                  ))}
                </div>
              )}
            </section>
            <section>
              <h2 className="text-xl font-bold mb-3 flex items-center gap-2"><Users size={20} /> Shared with me</h2>
              {shared.length === 0 ? (
                <p className="opacity-70 text-sm">When someone adds you as a co-author, their project shows up here.</p>
              ) : (
                <div className="space-y-3">
                  {shared.map((n) => <ProjectCard key={n._id} novel={n} />)}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
