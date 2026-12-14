import { Bookmark, BookmarkCheck, Loader } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useIsBookmarked, useBookmarkNovel, useRemoveBookmark } from "../services/bookmarkHooks";
import { useUser } from "../authentication/authHooks";

function BookmarkButton({ novelId, size = 20, className = "" }) {
  const { user } = useUser();
  const navigate = useNavigate();
  const { isBookmarked, isLoading } = useIsBookmarked(novelId, !!user);
  const { bookmarkNovel } = useBookmarkNovel();
  const { removeBookmark } = useRemoveBookmark();

  const handleToggleBookmark = () => {
    if (!user) {
      navigate("/login");
      return;
    }
    if (isBookmarked) removeBookmark(novelId);
    else bookmarkNovel(novelId);
  };

  return (
    <button
      onClick={handleToggleBookmark}
      className={`p-2 hover:opacity-80 rounded-full px-5 py-2.5 transition-all duration-300 active:-translate-y-1 ${className}`}
      disabled={isLoading}
      title={isBookmarked ? "Remove from bookmarks" : "Add to bookmarks"}
    >
      {isLoading ? (
        <Loader size={size} className="animate-spin" />
      ) : isBookmarked ? (
        <BookmarkCheck size={size} className="text-primary" />
      ) : (
        <Bookmark size={size} />
      )}
    </button>
  );
}

export default BookmarkButton;
