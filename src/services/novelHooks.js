import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { errorMessage } from "../lib/errors";

function useAsync(fn, { success, failure }) {
  const [isLoading, setIsLoading] = useState(false);
  const run = async (...args) => {
    setIsLoading(true);
    try {
      const result = await fn(...args);
      if (success) toast.success(typeof success === "function" ? success(...args) : success);
      return result;
    } catch (err) {
      toast.error(errorMessage(err, failure));
      return undefined;
    } finally {
      setIsLoading(false);
    }
  };
  return [run, isLoading];
}

export function useCreateNovel() {
  const navigate = useNavigate();
  const create = useMutation(api.novels.create);
  const [createNovel, isLoading] = useAsync(
    async (data) => {
      const id = await create(data);
      navigate(`/novel/${id}/chapters`);
      return id;
    },
    { success: "Project created!", failure: "Failed to create project" },
  );
  return { createNovel, isLoading };
}

export function useMyProjects() {
  const data = useQuery(api.novels.listMine);
  return { owned: data?.owned ?? [], shared: data?.shared ?? [], isLoading: data === undefined };
}

export function useNovel(id) {
  const data = useQuery(api.novels.getById, id ? { id } : "skip");
  return { novel: data, isLoading: data === undefined };
}

export function useUpdateNovel() {
  const update = useMutation(api.novels.update);
  const [updateNovel, isLoading] = useAsync((data) => update(data), {
    success: "Project updated!",
    failure: "Failed to update project",
  });
  return { updateNovel, isLoading };
}

export function useDeleteNovel() {
  const remove = useMutation(api.novels.remove);
  const [deleteNovel, isLoading] = useAsync((id) => remove({ id }), {
    success: "Project deleted.",
    failure: "Failed to delete project",
  });
  return { deleteNovel, isLoading };
}

export function usePublishNovel() {
  const publish = useMutation(api.novels.publish);
  const [publishNovel, isPublishing] = useAsync(
    ({ id, published }) => publish({ id, published }),
    {
      success: ({ published }) => (published ? "Published!" : "Unpublished."),
      failure: "Failed to change publishing",
    },
  );
  return { publishNovel, isPublishing };
}
