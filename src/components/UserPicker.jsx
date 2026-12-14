import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { Search, UserPlus } from "lucide-react";
import { api } from "../../convex/_generated/api";

function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Search people on the app by name or email and pick one. */
export default function UserPicker({ onPick, excludeIds = [], placeholder = "Search people by name or email" }) {
  const [term, setTerm] = useState("");
  const debounced = useDebounced(term.trim());
  const results = useQuery(
    api.users.searchDirectory,
    debounced.length >= 2 ? { term: debounced } : "skip",
  );
  const list = (results ?? []).filter((u) => !excludeIds.includes(u._id));

  return (
    <div className="relative">
      <label className="input input-bordered input-sm flex items-center gap-2">
        <Search size={14} className="opacity-60" />
        <input
          className="grow"
          placeholder={placeholder}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      {debounced.length >= 2 && (
        <ul className="absolute z-50 left-0 right-0 mt-1 bg-base-100 border border-base-300 rounded-lg shadow-xl max-h-60 overflow-y-auto">
          {results === undefined ? (
            <li className="px-3 py-2 text-sm opacity-70">Searching…</li>
          ) : list.length === 0 ? (
            <li className="px-3 py-2 text-sm opacity-70">
              No one found. The admin can invite new people from the Admin dashboard.
            </li>
          ) : (
            list.map((u) => (
              <li key={u._id}>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 hover:bg-base-200 flex items-center gap-2"
                  onClick={() => {
                    onPick(u);
                    setTerm("");
                  }}
                >
                  <UserPlus size={14} />
                  <span className="font-medium">{u.name}</span>
                  <span className="text-xs opacity-60 truncate">{u.email}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
