import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { Ruler } from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { errorMessage } from "../lib/errors";
import { DEFAULT_FORMAT, cleanFormat } from "../lib/format";
import { BOOK_TYPES, guessGenre } from "../lib/publishing";
import PublishingReport from "../components/PublishingReport";

/** Page counts and trim sizes by book type & genre, for any project or a word count. */
export default function PublishingGuide() {
  const [params, setParams] = useSearchParams();
  const projects = useQuery(api.novels.listMine);
  const novelId = params.get("novel") ?? "";
  const chapters = useQuery(api.chapters.getByNovel, novelId ? { novel_id: novelId } : "skip");
  const createPreset = useMutation(api.presets.create);
  const all = [...(projects?.owned ?? []), ...(projects?.shared ?? [])];
  const project = all.find((p) => p._id === novelId);

  const initial = project?.book_type
    ? { bookType: project.book_type.split("/")[0], genre: project.book_type.split("/")[1] }
    : guessGenre(project?.genre);
  const [choice, setChoice] = useState(null);
  const bookType = choice?.bookType ?? initial.bookType;
  const genre = choice?.genre ?? initial.genre;
  const [manualWords, setManualWords] = useState(80000);

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold flex items-center gap-2 mb-2"><Ruler /> Publishing guide</h1>
        <p className="opacity-70 mb-6">
          How long your book should be, which page (trim) size and font size fit its genre, and how many pages your chapters will take in print and in manuscript format.
        </p>

        <div className="flex flex-wrap items-end gap-4 mb-6 bg-base-200 p-4 rounded-xl">
          <label className="form-control">
            <span className="label-text text-xs">Check a project</span>
            <select
              className="select select-bordered select-sm"
              value={novelId}
              onChange={(e) => {
                setChoice(null);
                setParams(e.target.value ? { novel: e.target.value } : {});
              }}
            >
              <option value="">— Just a word count —</option>
              {all.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
            </select>
          </label>
          {!novelId && (
            <label className="form-control">
              <span className="label-text text-xs">Word count</span>
              <input
                type="number"
                min={0}
                step={1000}
                className="input input-bordered input-sm w-36"
                value={manualWords}
                onChange={(e) => setManualWords(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
          )}
        </div>

        <PublishingReport
          key={`${novelId}-${bookType}-${genre}`}
          chapters={novelId ? chapters ?? [] : []}
          manualWords={novelId ? undefined : manualWords}
          bookType={bookType}
          genre={genre}
          onChangeGenre={(t, g) => setChoice({ bookType: t, genre: g })}
          onCreatePreset={async (fmt, name) => {
            try {
              await createPreset({ name, settings: cleanFormat({ ...DEFAULT_FORMAT, ...fmt }) });
              toast.success("Saved as a formatting preset — apply it from any chapter's Page setup.");
            } catch (err) {
              toast.error(errorMessage(err, "Couldn't save preset"));
            }
          }}
        />

        <details className="mt-10 bg-base-200 rounded-xl p-4">
          <summary className="font-semibold cursor-pointer">All genres at a glance</summary>
          <div className="overflow-x-auto mt-4">
            <table className="table table-sm">
              <thead>
                <tr><th>Type</th><th>Genre</th><th>Words</th><th>Chapter length</th><th>Common trim</th><th>Body size</th></tr>
              </thead>
              <tbody>
                {BOOK_TYPES.flatMap((t) =>
                  t.genres.map((g) => (
                    <tr key={g.id}>
                      <td className="opacity-70">{t.label}</td>
                      <td>{g.label}</td>
                      <td>{g.words[0].toLocaleString()}–{g.words[1].toLocaleString()}</td>
                      <td>{g.chapterWords[1] ? `${g.chapterWords[0].toLocaleString()}–${g.chapterWords[1].toLocaleString()}` : "—"}</td>
                      <td>{g.trims.join(", ").replaceAll("x", " × ")} in</td>
                      <td>{g.fontSize[0]}–{g.fontSize[1]} pt</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
}
