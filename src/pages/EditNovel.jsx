import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Loader } from "lucide-react";
import { useNovel, useUpdateNovel } from "../services/novelHooks";
import NovelForm from "../components/NovelForm";
import { guessGenre } from "../lib/publishing";

export default function EditNovel() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { novel, isLoading } = useNovel(id);
  const { updateNovel, isLoading: isUpdating } = useUpdateNovel();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="animate-spin mr-2" /> Loading project…
      </div>
    );
  }
  if (!novel || !["owner", "editor"].includes(novel.myRole)) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <p>You can't edit this project.</p>
        <Link to="/dashboard" className="btn btn-primary">Back to dashboard</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <Link to={`/novel/${id}/chapters`} className="flex items-center text-primary hover:underline mb-8 w-fit">
          <ArrowLeft size={18} className="mr-2" /> Back to project
        </Link>
        <div className="bg-base-200 rounded-xl p-8 shadow-lg">
          <div className="flex items-center mb-6">
            <BookOpen className="mr-3 text-primary" size={24} />
            <h1 className="text-2xl font-bold">Project details</h1>
          </div>
          <NovelForm
            initial={{
              title: novel.title,
              description: novel.description ?? "",
              cover_image_url: novel.cover_image_url ?? "",
              genre: novel.genre ?? "",
              book_type:
                novel.book_type ??
                `${guessGenre(novel.genre).bookType}/${guessGenre(novel.genre).genre}`,
              target_words: novel.target_words ?? 0,
              status: novel.status ?? "ongoing",
            }}
            submitLabel="Save changes"
            busy={isUpdating}
            onSubmit={async (data) => {
              const ok = await updateNovel({ id, ...data });
              if (ok) navigate(`/novel/${id}/chapters`);
            }}
          />
        </div>
      </div>
    </div>
  );
}
