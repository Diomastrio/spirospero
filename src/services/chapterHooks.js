import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export function useChapters(novel_id) {
  const data = useQuery(api.chapters.getByNovel, novel_id ? { novel_id } : "skip");
  return { chapters: data ?? [], isLoading: data === undefined };
}

export function useChapter(id) {
  const data = useQuery(api.chapters.getById, id ? { id } : "skip");
  return { chapter: data, isLoading: data === undefined };
}

/** Uploads an image to Convex storage and returns a public URL. */
export function useUploadImage() {
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const confirmImage = useMutation(api.files.confirmImage);
  return async (file) => {
    if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Images must be under 5 MB.");
    const postUrl = await generateUploadUrl();
    const res = await fetch(postUrl, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!res.ok) throw new Error("Upload failed.");
    const { storageId } = await res.json();
    return await confirmImage({ storageId });
  };
}
