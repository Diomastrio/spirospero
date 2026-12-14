import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation, matchPath } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { Loader } from "lucide-react";
import { useThemeStore } from "./store/useThemeStore";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import { RequireAuth } from "./components/RouteGuards";
import Browse from "./pages/Browse";
import LoginPage from "./pages/Login";
import Homepage from "./pages/Home";
import RegisterPage from "./pages/Register";
import NovelDetail from "./pages/NovelDetail";
import ChapterView from "./pages/ChapterView";
import About from "./pages/About";

// Heavier, signed-in-only pages are split out of the main bundle.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Bookmarks = lazy(() => import("./pages/Bookmark"));
const CreateNovel = lazy(() => import("./pages/CreateNovel"));
const EditNovel = lazy(() => import("./pages/EditNovel"));
const ProjectWorkspace = lazy(() => import("./pages/ProjectWorkspace"));
const NewChapter = lazy(() => import("./pages/NewChapter"));
const ChapterEditor = lazy(() => import("./pages/ChapterEditor"));
const ImportDoc = lazy(() => import("./pages/ImportDoc"));
const FormatPresets = lazy(() => import("./pages/FormatPresets"));
const PublishingGuide = lazy(() => import("./pages/PublishingGuide"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Loader className="animate-spin mr-2" /> Loading...
    </div>
  );
}

function App() {
  const { theme } = useThemeStore();
  const location = useLocation();
  // The chapter editor is a full-screen, Docs-style workspace.
  const isEditor = !!matchPath("/novel/:novelId/chapter/:chapterId/edit", location.pathname);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <div className="min-h-screen transition-colors duration-300" data-theme={theme}>
      {!isEditor && <Navbar />}
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<Homepage />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/about" element={<About />} />
          <Route path="/novel/:id" element={<NovelDetail />} />
          <Route path="/novel/:novelId/chapter/:chapterId" element={<ChapterView />} />

          {/* Any signed-in account */}
          <Route element={<RequireAuth />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/publish" element={<PublishingGuide />} />
            <Route path="/formats" element={<FormatPresets />} />
            {/* access to a specific project is checked on the server */}
            <Route path="/novel/:novelId/chapters" element={<ProjectWorkspace />} />
            <Route path="/novel/:novelId/chapter/:chapterId/edit" element={<ChapterEditor />} />
          </Route>

          {/* Accounts with writing access */}
          <Route element={<RequireAuth require="writer" />}>
            <Route path="/create-novel" element={<CreateNovel />} />
            <Route path="/novel/:id/edit" element={<EditNovel />} />
            <Route path="/novel/:novelId/chapter/new" element={<NewChapter />} />
            <Route path="/import-doc" element={<ImportDoc />} />
          </Route>

          {/* App owner */}
          <Route element={<RequireAuth require="superuser" />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/superuser" element={<Navigate to="/admin" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </Suspense>
      <Toaster />
      {!isEditor && <Footer />}
    </div>
  );
}

export default App;
