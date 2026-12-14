import { useState } from "react";
import { Upload } from "lucide-react";
import { toast } from "react-hot-toast";
import { BOOK_TYPES, findGenre } from "../lib/publishing";
import { useUploadImage } from "../services/chapterHooks";
import { errorMessage } from "../lib/errors";

export const EMPTY_NOVEL = {
  title: "",
  description: "",
  cover_image_url: "",
  genre: "",
  book_type: "novel/commercial",
  target_words: 0,
  status: "ongoing",
};

/** Shared create/edit form for a project. */
export default function NovelForm({ initial = EMPTY_NOVEL, submitLabel, busy, onSubmit }) {
  const [form, setForm] = useState({ ...EMPTY_NOVEL, ...initial });
  const [uploading, setUploading] = useState(false);
  const uploadImage = useUploadImage();
  const [typeId, genreId] = (form.book_type || "novel/commercial").split("/");
  const { type, genre } = findGenre(typeId, genreId);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          ...form,
          genre: form.genre || genre.label,
          target_words: Number(form.target_words) || 0,
        });
      }}
      className="space-y-6"
    >
      <div>
        <span className="block text-sm font-medium mb-2">Cover image</span>
        <div className="border-2 border-dashed border-base-300 rounded-lg p-4 flex gap-4 items-center">
          <div className="h-32 w-24 bg-base-300 rounded overflow-hidden flex items-center justify-center shrink-0">
            {form.cover_image_url ? (
              <img src={form.cover_image_url} alt="Cover preview" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <Upload className="opacity-40" />
            )}
          </div>
          <div className="flex-1 space-y-2">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="file-input file-input-bordered file-input-sm w-full"
              disabled={uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                try {
                  const url = await uploadImage(file);
                  setForm((f) => ({ ...f, cover_image_url: url }));
                } catch (err) {
                  toast.error(errorMessage(err, err.message || "Upload failed"));
                } finally {
                  setUploading(false);
                }
              }}
            />
            <input
              type="url"
              className="input input-bordered input-sm w-full"
              placeholder="…or paste an https:// image link"
              value={form.cover_image_url}
              onChange={set("cover_image_url")}
            />
            {form.cover_image_url && (
              <button type="button" className="btn btn-ghost btn-xs" onClick={() => setForm((f) => ({ ...f, cover_image_url: "" }))}>
                Remove cover
              </button>
            )}
          </div>
        </div>
      </div>

      <label className="form-control">
        <span className="label-text font-medium mb-1">Title *</span>
        <input className="input input-bordered" required maxLength={200} value={form.title} onChange={set("title")} />
      </label>

      <label className="form-control">
        <span className="label-text font-medium mb-1">Description</span>
        <textarea className="textarea textarea-bordered" rows={4} maxLength={5000} value={form.description} onChange={set("description")} />
      </label>

      <div className="grid sm:grid-cols-2 gap-4">
        <label className="form-control">
          <span className="label-text font-medium mb-1">Book type</span>
          <select
            className="select select-bordered"
            value={type.id}
            onChange={(e) => {
              const t = BOOK_TYPES.find((x) => x.id === e.target.value);
              setForm((f) => ({ ...f, book_type: `${t.id}/${t.genres[0].id}`, genre: t.genres[0].label }));
            }}
          >
            {BOOK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <label className="form-control">
          <span className="label-text font-medium mb-1">Genre</span>
          <select
            className="select select-bordered"
            value={genre.id}
            onChange={(e) => {
              const g = type.genres.find((x) => x.id === e.target.value);
              setForm((f) => ({ ...f, book_type: `${type.id}/${g.id}`, genre: g.label }));
            }}
          >
            {type.genres.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </label>
        <label className="form-control">
          <span className="label-text font-medium mb-1">Target word count</span>
          <input
            type="number"
            min={0}
            step={1000}
            className="input input-bordered"
            placeholder={`${genre.words[0].toLocaleString()}–${genre.words[1].toLocaleString()} is typical`}
            value={form.target_words || ""}
            onChange={set("target_words")}
          />
          <span className="label-text-alt opacity-70 mt-1">
            Typical for {genre.label}: {genre.words[0].toLocaleString()}–{genre.words[1].toLocaleString()} words
          </span>
        </label>
        <label className="form-control">
          <span className="label-text font-medium mb-1">Status</span>
          <select className="select select-bordered" value={form.status} onChange={set("status")}>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
            <option value="hiatus">On hiatus</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={busy || uploading}>
          {busy ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
