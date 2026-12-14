import { useEffect } from "react";
import commentBox from "commentbox.io";
import { useThemeStore } from "../store/useThemeStore";

/**
 * Public reader comments (CommentBox.io). Loaded from the pinned npm package
 * instead of an unpinned CDN script, so the code that runs is the code we ship.
 */
function CommentBox({ pageId }) {
  const { theme } = useThemeStore();
  const projectId = import.meta.env.VITE_COMMENTBOX_PROJECT_ID;

  useEffect(() => {
    if (!projectId) return undefined;
    const remove = commentBox(projectId, {
      className: "commentbox",
      defaultBoxId: pageId,
      backgroundColor: "transparent",
      textColor: "inherit",
    });
    return () => remove?.();
  }, [pageId, projectId]);

  if (!projectId) return null;
  return (
    <div
      className="commentbox rounded-lg bg-base-200 p-6 shadow-lg mt-8"
      data-theme={theme}
    />
  );
}

export default CommentBox;
