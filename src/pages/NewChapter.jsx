import { useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation } from "convex/react";
import { Loader } from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { errorMessage } from "../lib/errors";

/** /novel/:id/chapter/new → creates the next chapter and opens it. */
export default function NewChapter() {
  const { novelId } = useParams();
  const navigate = useNavigate();
  const create = useMutation(api.chapters.create);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    create({ novel_id: novelId })
      .then((id) => navigate(`/novel/${novelId}/chapter/${id}/edit`, { replace: true }))
      .catch((err) => {
        toast.error(errorMessage(err, "Couldn't create chapter"));
        navigate(`/novel/${novelId}/chapters`, { replace: true });
      });
  }, [create, navigate, novelId]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Loader className="animate-spin mr-2" /> Creating chapter…
    </div>
  );
}
