import { useParams, Link } from "react-router-dom";
import { useQuery } from "convex/react";
import { Loader } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { useUser } from "../authentication/authHooks";
import DocEditor from "../editor/DocEditor";

/** Loads a chapter, then mounts the editor once (keyed by chapter id). */
export default function ChapterEditor() {
  const { novelId, chapterId } = useParams();
  const { user } = useUser();
  const chapter = useQuery(api.chapters.getById, { id: chapterId });
  const novel = useQuery(api.novels.getById, { id: novelId });
  const chapters = useQuery(api.chapters.getByNovel, { novel_id: novelId });

  if (chapter === undefined || novel === undefined || chapters === undefined) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader className="animate-spin mr-2" /> Opening chapter…
      </div>
    );
  }
  if (!chapter || !novel || chapter.novel_id !== novel._id || !chapter.myRole) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4">
        <p>This chapter doesn't exist or you don't have access to it.</p>
        <Link to="/dashboard" className="btn btn-primary">Back to dashboard</Link>
      </div>
    );
  }
  return <DocEditor key={chapter._id} chapter={chapter} live={chapter} novel={novel} chapters={chapters} me={user} />;
}
