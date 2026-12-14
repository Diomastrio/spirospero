import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";
import { useCreateNovel } from "../services/novelHooks";
import NovelForm from "../components/NovelForm";

export default function CreateNovel() {
  const { createNovel, isLoading } = useCreateNovel();
  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <Link to="/dashboard" className="flex items-center text-primary hover:underline mb-8 w-fit">
          <ArrowLeft size={18} className="mr-2" /> Back to dashboard
        </Link>
        <div className="bg-base-200 rounded-xl p-8 shadow-lg">
          <div className="flex items-center mb-6">
            <BookOpen className="mr-3 text-primary" size={24} />
            <h1 className="text-2xl font-bold">New project</h1>
          </div>
          <NovelForm
            submitLabel="Create project"
            busy={isLoading}
            onSubmit={(data) => {
              const { target_words, ...rest } = data;
              createNovel({ ...rest, ...(target_words ? { target_words } : {}) });
            }}
          />
        </div>
      </div>
    </div>
  );
}
