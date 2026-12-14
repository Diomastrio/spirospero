import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "react-hot-toast";
import { errorMessage } from "../lib/errors";

export function useAddRating() {
  const add = useMutation(api.ratings.add);
  const addRating = async ({ novel_id, rating }) => {
    try {
      await add({ novel_id, rating });
      toast.success("Rating submitted!");
    } catch (err) {
      toast.error(errorMessage(err, "Failed to submit rating"));
    }
  };
  return { addRating };
}

export function useUserRating(novel_id, enabled = true) {
  const data = useQuery(api.ratings.getByUser, novel_id && enabled ? { novel_id } : "skip");
  return { userRating: data?.rating ?? 0 };
}
