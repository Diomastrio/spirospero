import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import { useMutation, useQuery } from "convex/react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import { formatDistanceToNow } from "date-fns";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  FileText,
  History,
  ListTree,
  Loader,
  Maximize2,
  MessageSquare,
  Minimize2,
  Mic,
  PanelLeft,
  Plus,
  Ruler,
  Share2,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { errorMessage } from "../lib/errors";
import { chapterHtml, formatToStyle, pageGeometry, PAGE_SIZES, resolveFormat, sanitizeHtml } from "../lib/format";
import { wordsPerPage, MANUSCRIPT } from "../lib/publishing";
import { fileToHtml } from "../lib/importers";
import { useUploadImage } from "../services/chapterHooks";
import AIAssistant from "../components/AIAssistant";
import ShareProjectDialog from "../components/ShareProjectDialog";
import { buildExtensions } from "./extensions";
import Toolbar, { applyBlockStyle } from "./Toolbar";
import MenuBar from "./MenuBar";
import { CommentsPanel, FormatPanel, HistoryPanel, OutlinePanel } from "./panels";
import {
  FindReplaceBar,
  ImageDialog,
  LinkDialog,
  ShortcutsDialog,
  SpecialCharsDialog,
  TableGrid,
  WordCountDialog,
} from "./dialogs";
import { exportHtml, exportText, exportWord, printDocument } from "./exporters";
import { Modal, initials } from "./ui";

const AUTOSAVE_MS = 1500;
const STATUS_LABELS = ["outline", "draft", "revising", "final"];

export default function DocEditor({ chapter: initial, live, novel, chapters, me }) {
  const navigate = useNavigate();
  const role = initial.myRole;
  const canEdit = role === "owner" || role === "editor";
  const canComment = canEdit || role === "commenter";

  const save = useMutation(api.chapters.save);
  const updateMeta = useMutation(api.chapters.update);
  const createChapter = useMutation(api.chapters.create);
  const duplicate = useMutation(api.chapters.duplicate);
  const heartbeat = useMutation(api.presence.heartbeat);
  const leave = useMutation(api.presence.leave);
  const uploadImage = useUploadImage();

  const [title, setTitle] = useState(initial.title);
  const [format, setFormat] = useState(() => resolveFormat(initial.effective_format));
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem("editor-zoom")) || 100);
  const [pageless, setPageless] = useState(() => localStorage.getItem("editor-pageless") === "1");
  const [spellcheck, setSpellcheck] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [showChapters, setShowChapters] = useState(() => window.innerWidth > 1280);
  const [panel, setPanel] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [previewRev, setPreviewRev] = useState(null);
  const [pendingQuote, setPendingQuote] = useState("");
  const [painter, setPainter] = useState(null);
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("saved");
  const [lastSaved, setLastSaved] = useState(initial.updated_at ?? null);
  const [conflict, setConflict] = useState(null);
  const [baseRev, setBaseRev] = useState(initial.revision);
  const [now, setNow] = useState(() => Date.now());

  const baseRevRef = useRef(initial.revision);
  const dirtyRef = useRef(false);
  const changeRef = useRef(0);
  const savingRef = useRef(false);
  const pendingRef = useRef(false);
  const timerRef = useRef(null);
  const titleRef = useRef(initial.title);
  const recognitionRef = useRef(null);
  const importRef = useRef(null);
  // Editor callbacks are created once; route them through refs to the latest handlers.
  const markDirtyRef = useRef(() => {});
  const insertImageRef = useRef(() => {});

  const editor = useEditor({
    extensions: buildExtensions(),
    content: chapterHtml(initial),
    editable: canEdit,
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editorProps: {
      attributes: { "aria-label": "Chapter text", class: "min-h-[50vh]" },
      handlePaste: (view, event) => {
        const files = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (!files.length || !canEdit) return false;
        files.forEach((f) => insertImageRef.current(f));
        return true;
      },
      handleDrop: (view, event) => {
        const files = [...(event.dataTransfer?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (!files.length || !canEdit) return false;
        event.preventDefault();
        files.forEach((f) => insertImageRef.current(f));
        return true;
      },
    },
    onUpdate: () => markDirtyRef.current(),
  });

  /* ----------------------------------- Saving ---------------------------------- */

  const doSave = useCallback(
    async ({ snapshot = false, label, force = false } = {}) => {
      if (!canEdit || !editor) return;
      clearTimeout(timerRef.current);
      if (savingRef.current) {
        pendingRef.current = true;
        return;
      }
      const version = changeRef.current;
      savingRef.current = true;
      setStatus("saving");
      try {
        const res = await save({
          id: initial._id,
          base_revision: baseRevRef.current,
          title: titleRef.current,
          content: editor.getHTML(),
          snapshot,
          label,
          force,
        });
        if (res.status === "conflict") {
          setConflict(res);
          setStatus("conflict");
          return;
        }
        baseRevRef.current = res.revision;
        setBaseRev(res.revision);
        setConflict(null);
        setLastSaved(Date.now());
        if (changeRef.current === version) {
          dirtyRef.current = false;
          setStatus("saved");
        } else {
          setStatus("unsaved");
          pendingRef.current = true;
        }
        if (snapshot) toast.success(label ? `Version “${label}” saved` : "Version saved");
      } catch (err) {
        setStatus("error");
        toast.error(errorMessage(err, "Couldn't save. Check your connection."));
      } finally {
        savingRef.current = false;
        if (pendingRef.current) {
          pendingRef.current = false;
          timerRef.current = setTimeout(() => doSave(), AUTOSAVE_MS);
        }
      }
    },
    [canEdit, editor, initial._id, save],
  );

  const markDirty = useCallback(() => {
    if (!canEdit) return;
    dirtyRef.current = true;
    changeRef.current += 1;
    setStatus((s) => (s === "conflict" ? s : "unsaved"));
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => doSave(), AUTOSAVE_MS);
  }, [canEdit, doSave]);
  useEffect(() => {
    markDirtyRef.current = markDirty;
  }, [markDirty]);

  // Flush pending changes when leaving the page or the chapter.
  useEffect(() => {
    const beforeUnload = (e) => {
      if (dirtyRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      if (dirtyRef.current && !savingRef.current) doSave();
    };
  }, [doSave]);

  /* -------------------------- Live updates from others -------------------------- */

  const loadLive = useCallback(() => {
    if (!editor || !live) return;
    const { from, to } = editor.state.selection;
    editor.commands.setContent(chapterHtml(live), { emitUpdate: false });
    const max = editor.state.doc.content.size;
    editor.commands.setTextSelection({ from: Math.min(from, max), to: Math.min(to, max) });
    setTitle(live.title);
    titleRef.current = live.title;
    baseRevRef.current = live.revision;
    setBaseRev(live.revision);
    dirtyRef.current = false;
    setConflict(null);
    setStatus("saved");
  }, [editor, live]);

  useEffect(() => {
    if (!live || !editor || savingRef.current) return;
    if (live.revision > baseRevRef.current) {
      if (!dirtyRef.current) {
        loadLive();
        if (live.updated_by && live.updated_by !== me?._id) {
          toast(`Updated with ${live.updated_by_name ?? "a co-author"}'s changes`, { icon: "✍️" });
        }
      } else {
        setConflict({ revision: live.revision, updated_by_name: live.updated_by_name, updated_at: live.updated_at });
        setStatus("conflict");
      }
    }
  }, [live, editor, baseRev, loadLive, me?._id]);

  // When the saved format changes (e.g. a co-author applied a preset), follow it.
  const liveFormatKey = JSON.stringify(live?.effective_format ?? null);
  const [seenFormatKey, setSeenFormatKey] = useState(liveFormatKey);
  if (seenFormatKey !== liveFormatKey) {
    setSeenFormatKey(liveFormatKey);
    if (live && panel !== "format") setFormat(resolveFormat(live.effective_format));
  }

  useEffect(() => {
    if (editor) editor.setEditable(canEdit);
  }, [editor, canEdit]);

  /* ---------------------------------- Presence --------------------------------- */

  useEffect(() => {
    const beat = () => heartbeat({ chapter_id: initial._id }).catch(() => {});
    beat();
    const a = setInterval(beat, 20_000);
    const b = setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      clearInterval(a);
      clearInterval(b);
      leave({ chapter_id: initial._id }).catch(() => {});
    };
  }, [initial._id, heartbeat, leave]);
  const others = useQuery(api.presence.list, {
    chapter_id: initial._id,
    now: Math.floor(now / 15_000) * 15_000,
  }) ?? [];

  /* ------------------------------------ Actions --------------------------------- */

  async function insertUploadedImage(file) {
    const id = toast.loading("Uploading image…");
    try {
      const url = await uploadImage(file);
      editor?.chain().focus().setImage({ src: url, alt: file.name.replace(/\.[^.]+$/, "") }).run();
      toast.success("Image added", { id });
    } catch (err) {
      toast.error(errorMessage(err, err.message || "Upload failed"), { id });
    }
  }

  useEffect(() => {
    insertImageRef.current = insertUploadedImage;
  });

  const togglePainter = () => {
    if (painter) return setPainter(null);
    const { $from } = editor.state.selection;
    setPainter({
      marks: (editor.state.storedMarks ?? $from.marks()).map((m) => ({ type: m.type.name, attrs: m.attrs })),
      textAlign: $from.parent.attrs.textAlign ?? null,
    });
    toast("Select text to apply the copied formatting", { icon: "🖌️" });
  };

  const applyPainter = () => {
    if (!painter || editor.state.selection.empty) return;
    let chain = editor.chain().focus().unsetAllMarks();
    for (const m of painter.marks) chain = chain.setMark(m.type, m.attrs);
    if (painter.textAlign) chain = chain.setTextAlign(painter.textAlign);
    chain.run();
    setPainter(null);
  };

  const addComment = () => {
    const { from, to, empty } = editor.state.selection;
    setPendingQuote(empty ? "" : editor.state.doc.textBetween(from, to, " ").slice(0, 500));
    setPanel("comments");
  };

  const goToChapter = async (id) => {
    if (dirtyRef.current) await doSave();
    navigate(`/novel/${novel._id}/chapter/${id}/edit`);
  };

  const newChapter = async () => {
    try {
      if (dirtyRef.current) await doSave();
      const id = await createChapter({ novel_id: novel._id });
      navigate(`/novel/${novel._id}/chapter/${id}/edit`);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't create chapter"));
    }
  };

  const toggleVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast.error("Voice typing isn't supported in this browser (try Chrome or Edge).");
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = navigator.language || "en-US";
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          editor.chain().focus().insertContent(`${e.results[i][0].transcript.trim()} `).run();
        }
      }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };
  useEffect(() => () => recognitionRef.current?.stop(), []);

  const importFile = async (file) => {
    try {
      const html = await fileToHtml(file);
      const isEmpty = editor.state.doc.textContent.trim().length === 0;
      if (isEmpty) editor.commands.setContent(html);
      else editor.chain().focus().insertContent(html).run();
      markDirty();
      toast.success(`Imported ${file.name}`);
    } catch (err) {
      toast.error(err.message || "Import failed");
    }
  };

  const saveNamedVersion = () => {
    const label = prompt("Name this version", "");
    if (label === null) return;
    doSave({ snapshot: true, label: label.trim() || undefined });
  };

  const print = () => {
    if (!printDocument(title, editor.getHTML(), format)) {
      toast.error("Allow pop-ups to print or save as PDF.");
    }
  };

  const setStatusMeta = async (value) => {
    try {
      await updateMeta({ id: initial._id, status: value });
      toast.success(`Marked as ${value}`);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't update status"));
    }
  };

  /* -------------------------------- Keyboard shortcuts -------------------------- */

  useEffect(() => {
    if (!editor) return undefined;
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && e.key === "/") {
        e.preventDefault();
        setDialog("shortcuts");
      } else if (mod && !e.shiftKey && !e.altKey && key === "s") {
        e.preventDefault();
        doSave({ snapshot: true });
      } else if (mod && !e.shiftKey && key === "f") {
        e.preventDefault();
        setDialog("find");
      } else if (mod && !e.shiftKey && key === "h") {
        e.preventDefault();
        setDialog("replace");
      } else if (mod && !e.shiftKey && key === "k" && canEdit) {
        e.preventDefault();
        setDialog("link");
      } else if (mod && e.altKey && (key === "m" || e.code === "KeyM") && canComment) {
        e.preventDefault();
        addComment();
      } else if (mod && e.shiftKey && (key === "c" || e.code === "KeyC")) {
        e.preventDefault();
        setDialog("wordcount");
      } else if (mod && !e.shiftKey && key === "p") {
        e.preventDefault();
        print();
      } else if (mod && e.key === "\\" && canEdit) {
        e.preventDefault();
        editor.chain().focus().unsetAllMarks().run();
      } else if (e.altKey && e.shiftKey && e.code === "Digit5" && canEdit) {
        e.preventDefault();
        editor.chain().focus().toggleStrike().run();
      } else if (mod && e.shiftKey && (e.code === "Period" || e.code === "Comma") && canEdit) {
        e.preventDefault();
        const cur = parseFloat(editor.getAttributes("textStyle").fontSize) || format.fontSize;
        editor.chain().focus().setFontSize(`${Math.max(6, cur + (e.code === "Period" ? 1 : -1))}pt`).run();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ----------------------------------- Derived ---------------------------------- */

  const fmt = useMemo(() => formatToStyle(format), [format]);
  const geo = pageGeometry(format);
  const wpp = wordsPerPage(format);
  const [words, setWords] = useState(0);
  useEffect(() => {
    if (!editor) return undefined;
    const update = () => setWords(editor.storage.characterCount.words());
    update();
    editor.on("update", update);
    editor.on("create", update);
    return () => {
      editor.off("update", update);
      editor.off("create", update);
    };
  }, [editor]);

  const idx = chapters.findIndex((c) => c._id === initial._id);
  const prev = idx > 0 ? chapters[idx - 1] : null;
  const next = idx >= 0 && idx < chapters.length - 1 ? chapters[idx + 1] : null;

  if (!editor) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader className="animate-spin" />
      </div>
    );
  }

  const chain = () => editor.chain().focus();
  const inTable = editor.isActive("table");

  const menus = [
    {
      label: "File",
      items: [
        canEdit && { label: "New chapter", icon: Plus, onClick: newChapter },
        canEdit && {
          label: "Make a copy",
          onClick: async () => {
            await doSave();
            const id = await duplicate({ id: initial._id });
            navigate(`/novel/${novel._id}/chapter/${id}/edit`);
          },
        },
        canEdit && { label: "Import file into chapter (.docx, .txt, .md)", onClick: () => importRef.current?.click() },
        "divider",
        { label: "Share project", icon: Share2, onClick: () => setDialog("share") },
        {
          label: "Download",
          submenu: [
            { label: "Microsoft Word (.doc)", onClick: () => exportWord(title, editor.getHTML(), format) },
            { label: "Web page (.html)", onClick: () => exportHtml(title, editor.getHTML(), format) },
            { label: "Plain text (.txt)", onClick: () => exportText(title, editor.getHTML()) },
            { label: "PDF (via Print → Save as PDF)", onClick: print },
          ],
        },
        "divider",
        canEdit && { label: "Name current version", onClick: saveNamedVersion },
        { label: "Version history", icon: History, onClick: () => setPanel("history") },
        "divider",
        { label: "Page setup & styles", icon: Ruler, onClick: () => setPanel("format") },
        { label: "Print", shortcut: "Ctrl+P", onClick: print },
      ],
    },
    {
      label: "Edit",
      items: [
        { label: "Undo", shortcut: "Ctrl+Z", disabled: !canEdit, onClick: () => chain().undo().run() },
        { label: "Redo", shortcut: "Ctrl+Y", disabled: !canEdit, onClick: () => chain().redo().run() },
        "divider",
        { label: "Select all", shortcut: "Ctrl+A", onClick: () => chain().selectAll().run() },
        { label: "Delete", disabled: !canEdit, onClick: () => chain().deleteSelection().run() },
        "divider",
        { label: "Find", shortcut: "Ctrl+F", onClick: () => setDialog("find") },
        { label: "Find and replace", shortcut: "Ctrl+H", disabled: !canEdit, onClick: () => setDialog("replace") },
      ],
    },
    {
      label: "View",
      items: [
        { label: "Print layout", checked: !pageless, onClick: () => { setPageless(false); localStorage.setItem("editor-pageless", "0"); } },
        { label: "Pageless", checked: pageless, onClick: () => { setPageless(true); localStorage.setItem("editor-pageless", "1"); } },
        "divider",
        { label: "Chapters sidebar", checked: showChapters, onClick: () => setShowChapters((v) => !v) },
        { label: "Document outline", checked: panel === "outline", onClick: () => setPanel(panel === "outline" ? null : "outline") },
        { label: "Comments", checked: panel === "comments", onClick: () => setPanel(panel === "comments" ? null : "comments") },
        { label: "Focus mode (hide menus)", checked: focusMode, onClick: () => setFocusMode((v) => !v) },
        {
          label: "Full screen",
          onClick: () =>
            document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(),
        },
        "divider",
        {
          label: "Zoom",
          submenu: [50, 75, 90, 100, 125, 150, 200].map((z) => ({
            label: `${z}%`,
            checked: z === zoom,
            onClick: () => { setZoom(z); localStorage.setItem("editor-zoom", String(z)); },
          })),
        },
        { label: "Read as reader", icon: BookOpen, onClick: () => window.open(`/novel/${novel._id}/chapter/${initial._id}`, "_blank", "noopener") },
      ],
    },
    canEdit && {
      label: "Insert",
      items: [
        { label: "Image", onClick: () => setDialog("image") },
        { label: "Table", onClick: () => setDialog("table") },
        { label: "Link", shortcut: "Ctrl+K", onClick: () => setDialog("link") },
        { label: "Comment", shortcut: "Ctrl+Alt+M", onClick: addComment },
        "divider",
        { label: "Scene break", onClick: () => chain().setHorizontalRule().run() },
        { label: "Page break", shortcut: "Ctrl+Enter", onClick: () => chain().setPageBreak().run() },
        { label: "Special characters", onClick: () => setDialog("special") },
        { label: "Em dash —", onClick: () => chain().insertContent("—").run() },
        { label: "Today's date", onClick: () => chain().insertContent(new Date().toLocaleDateString()).run() },
        "divider",
        { label: "Chapter heading", onClick: () => chain().insertContent(`<h1>${sanitizeHtml(title)}</h1>`).run() },
      ],
    },
    canEdit && {
      label: "Format",
      items: [
        {
          label: "Text",
          submenu: [
            { label: "Bold", shortcut: "Ctrl+B", onClick: () => chain().toggleBold().run() },
            { label: "Italic", shortcut: "Ctrl+I", onClick: () => chain().toggleItalic().run() },
            { label: "Underline", shortcut: "Ctrl+U", onClick: () => chain().toggleUnderline().run() },
            { label: "Strikethrough", shortcut: "Alt+Shift+5", onClick: () => chain().toggleStrike().run() },
            { label: "Superscript", shortcut: "Ctrl+.", onClick: () => chain().toggleSuperscript().run() },
            { label: "Subscript", shortcut: "Ctrl+,", onClick: () => chain().toggleSubscript().run() },
            { label: "Inline code", onClick: () => chain().toggleCode().run() },
            "divider",
            { label: "UPPERCASE", onClick: () => transformCase(editor, "upper") },
            { label: "lowercase", onClick: () => transformCase(editor, "lower") },
            { label: "Title Case", onClick: () => transformCase(editor, "title") },
          ],
        },
        {
          label: "Paragraph styles",
          submenu: [
            { label: "Normal text", shortcut: "Ctrl+Alt+0", onClick: () => applyBlockStyle(editor, 0) },
            { label: "Heading 1", shortcut: "Ctrl+Alt+1", onClick: () => applyBlockStyle(editor, 1) },
            { label: "Heading 2", shortcut: "Ctrl+Alt+2", onClick: () => applyBlockStyle(editor, 2) },
            { label: "Heading 3", shortcut: "Ctrl+Alt+3", onClick: () => applyBlockStyle(editor, 3) },
            { label: "Quote", onClick: () => chain().toggleBlockquote().run() },
            { label: "Code block", onClick: () => chain().toggleCodeBlock().run() },
          ],
        },
        {
          label: "Align & indent",
          submenu: [
            { label: "Left", shortcut: "Ctrl+Shift+L", onClick: () => chain().setTextAlign("left").run() },
            { label: "Center", shortcut: "Ctrl+Shift+E", onClick: () => chain().setTextAlign("center").run() },
            { label: "Right", shortcut: "Ctrl+Shift+R", onClick: () => chain().setTextAlign("right").run() },
            { label: "Justified", shortcut: "Ctrl+Shift+J", onClick: () => chain().setTextAlign("justify").run() },
            "divider",
            { label: "Increase indent", shortcut: "Tab", onClick: () => chain().indent().run() },
            { label: "Decrease indent", shortcut: "Shift+Tab", onClick: () => chain().outdent().run() },
          ],
        },
        {
          label: "Line & paragraph spacing",
          submenu: [
            ...[["Single", "1"], ["1.15", "1.15"], ["1.5", "1.5"], ["Double", "2"]].map(([l, v]) => ({
              label: l,
              onClick: () => chain().setBlockLineHeight(v).run(),
            })),
            "divider",
            { label: "Add space before paragraph", onClick: () => chain().setSpaceBefore("1em").run() },
            { label: "Add space after paragraph", onClick: () => chain().setSpaceAfter("1em").run() },
          ],
        },
        {
          label: "Bullets & numbering",
          submenu: [
            { label: "Bulleted list", shortcut: "Ctrl+Shift+8", onClick: () => chain().toggleBulletList().run() },
            { label: "Numbered list", shortcut: "Ctrl+Shift+7", onClick: () => chain().toggleOrderedList().run() },
            { label: "Checklist", shortcut: "Ctrl+Shift+9", onClick: () => chain().toggleTaskList().run() },
          ],
        },
        {
          label: "Table",
          submenu: [
            { label: "Insert row above", disabled: !inTable, onClick: () => chain().addRowBefore().run() },
            { label: "Insert row below", disabled: !inTable, onClick: () => chain().addRowAfter().run() },
            { label: "Insert column left", disabled: !inTable, onClick: () => chain().addColumnBefore().run() },
            { label: "Insert column right", disabled: !inTable, onClick: () => chain().addColumnAfter().run() },
            { label: "Delete row", disabled: !inTable, onClick: () => chain().deleteRow().run() },
            { label: "Delete column", disabled: !inTable, onClick: () => chain().deleteColumn().run() },
            { label: "Merge / split cells", disabled: !inTable, onClick: () => chain().mergeOrSplit().run() },
            { label: "Toggle header row", disabled: !inTable, onClick: () => chain().toggleHeaderRow().run() },
            { label: "Delete table", disabled: !inTable, onClick: () => chain().deleteTable().run() },
          ],
        },
        "divider",
        { label: "Page setup & document styles…", icon: Ruler, onClick: () => setPanel("format") },
        { label: "Clear formatting", shortcut: "Ctrl+\\", onClick: () => chain().unsetAllMarks().run() },
      ],
    },
    {
      label: "Tools",
      items: [
        { label: "Word count", shortcut: "Ctrl+Shift+C", onClick: () => setDialog("wordcount") },
        { label: "Spelling check", checked: spellcheck, onClick: () => setSpellcheck((v) => !v) },
        canEdit && { label: listening ? "Stop voice typing" : "Voice typing", icon: Mic, onClick: toggleVoice },
        { label: "AI writing assistant", icon: Bot, onClick: () => setAiOpen(true) },
        "divider",
        canEdit && {
          label: "Chapter status",
          submenu: STATUS_LABELS.map((st) => ({
            label: st[0].toUpperCase() + st.slice(1),
            checked: (live?.status ?? initial.status) === st,
            onClick: () => setStatusMeta(st),
          })),
        },
        { label: "Publishing guide (pages & trim size)", onClick: () => window.open(`/publish?novel=${novel._id}`, "_blank", "noopener") },
        { label: "Formatting presets", onClick: () => window.open("/formats", "_blank", "noopener") },
      ],
    },
    {
      label: "Help",
      items: [{ label: "Keyboard shortcuts", shortcut: "Ctrl+/", onClick: () => setDialog("shortcuts") }],
    },
  ].filter(Boolean).map((m) => ({ ...m, items: m.items.filter(Boolean) }));

  const statusView = {
    saved: { icon: Cloud, text: lastSaved ? `Saved ${formatDistanceToNow(lastSaved, { addSuffix: true })}` : "All changes saved" },
    unsaved: { icon: Cloud, text: "Unsaved changes…" },
    saving: { icon: Loader, text: "Saving…", spin: true },
    error: { icon: CloudOff, text: "Not saved — retrying on next edit" },
    conflict: { icon: CloudOff, text: "Newer version available" },
  }[status];
  const StatusIcon = statusView.icon;

  const pageStyle = pageless
    ? { width: "min(100%, 860px)", padding: "56px 72px", minHeight: "80vh" }
    : {
        width: `${geo.width}in`,
        minHeight: `${geo.height}in`,
        padding: `${geo.marginTop}in ${geo.marginOutside}in ${geo.marginBottom}in ${geo.marginInside}in`,
        backgroundImage: `repeating-linear-gradient(to bottom, #fff 0, #fff calc(${geo.height}in - 1px), #d1d5db calc(${geo.height}in - 1px), #d1d5db ${geo.height}in)`,
      };

  return (
    <div className="h-screen flex flex-col bg-base-300 text-base-content">
      {/* Header */}
      {!focusMode && (
        <header className="bg-base-100 border-b border-base-300">
          <div className="flex items-center gap-3 px-3 pt-2">
            <Link to={`/novel/${novel._id}/chapters`} className="btn btn-ghost btn-sm btn-square" title="Back to project">
              <ArrowLeft size={18} />
            </Link>
            <FileText className="text-primary shrink-0" size={26} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs opacity-60 shrink-0">Ch. {live?.chapter_number ?? initial.chapter_number}</span>
                <input
                  className="bg-transparent text-lg font-medium px-1 rounded hover:outline hover:outline-1 hover:outline-base-300 focus:outline-primary w-full max-w-xl truncate"
                  value={title}
                  readOnly={!canEdit}
                  aria-label="Chapter title"
                  onChange={(e) => {
                    setTitle(e.target.value);
                    titleRef.current = e.target.value;
                    markDirty();
                  }}
                />
              </div>
              <MenuBar menus={menus} />
            </div>
            <div className="flex items-center gap-2">
              <span className={`hidden md:flex items-center gap-1 text-xs ${status === "error" || status === "conflict" ? "text-error" : "opacity-70"}`} aria-live="polite">
                <StatusIcon size={14} className={statusView.spin ? "animate-spin" : ""} /> {statusView.text}
              </span>
              <div className="flex -space-x-2" aria-label="Also editing">
                {others.map((o) => (
                  <span key={o._id} title={`${o.name} is here`} className="w-8 h-8 rounded-full bg-secondary text-secondary-content ring-2 ring-base-100 flex items-center justify-center text-xs font-semibold">
                    {initials(o.name)}
                  </span>
                ))}
              </div>
              <button type="button" className="btn btn-ghost btn-sm btn-square" title="Version history" onClick={() => setPanel(panel === "history" ? null : "history")}>
                <History size={18} />
              </button>
              <button type="button" className="btn btn-ghost btn-sm btn-square" title="Comments" onClick={() => setPanel(panel === "comments" ? null : "comments")}>
                <MessageSquare size={18} />
              </button>
              <button type="button" className="btn btn-primary btn-sm rounded-full" onClick={() => setDialog("share")}>
                <Share2 size={16} /> Share
              </button>
            </div>
          </div>
          <div className="flex items-center">
            <button type="button" className="btn btn-ghost btn-xs btn-square ml-2" title="Chapters" onClick={() => setShowChapters((v) => !v)}>
              <PanelLeft size={16} />
            </button>
            <div className="flex-1 overflow-x-auto">
              <Toolbar
                editor={editor}
                baseFontSize={format.fontSize}
                baseFont={format.fontFamily}
                zoom={zoom}
                setZoom={(z) => { setZoom(z); localStorage.setItem("editor-zoom", String(z)); }}
                spellcheck={spellcheck}
                setSpellcheck={setSpellcheck}
                painter={!!painter}
                onTogglePainter={togglePainter}
                onPrint={print}
                onLink={() => setDialog("link")}
                onImage={() => setDialog("image")}
                onComment={addComment}
                canComment={canComment}
                readOnly={!canEdit}
              />
            </div>
            <button type="button" className="btn btn-ghost btn-xs btn-square mr-1" title="Outline" onClick={() => setPanel(panel === "outline" ? null : "outline")}>
              <ListTree size={16} />
            </button>
            <button type="button" className="btn btn-ghost btn-xs btn-square mr-2" title="Page setup & styles" onClick={() => setPanel(panel === "format" ? null : "format")}>
              <Ruler size={16} />
            </button>
          </div>
        </header>
      )}

      {!canEdit && (
        <div className="bg-info/20 text-sm px-4 py-1.5 text-center">
          You have {role === "commenter" ? "comment" : "view"}-only access to this chapter.
        </div>
      )}
      {conflict && (
        <div className="bg-warning/30 text-sm px-4 py-2 flex flex-wrap items-center justify-center gap-3" role="alert">
          <span>
            <strong>{conflict.updated_by_name ?? "A co-author"}</strong> saved a newer version
            {conflict.updated_at ? ` ${formatDistanceToNow(conflict.updated_at, { addSuffix: true })}` : ""} while you were editing.
          </span>
          <button type="button" className="btn btn-xs" onClick={() => { if (confirm("Discard your unsaved edits and load their version?")) loadLive(); }}>
            Load their version
          </button>
          <button type="button" className="btn btn-xs btn-warning" onClick={() => doSave({ force: true, snapshot: true, label: "Kept my version" })}>
            Keep mine (their text stays in history)
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Chapters sidebar */}
        {showChapters && !focusMode && (
          <aside className="w-60 shrink-0 bg-base-100 border-r border-base-300 flex flex-col min-h-0">
            <div className="px-3 py-2 border-b border-base-300">
              <Link to={`/novel/${novel._id}/chapters`} className="font-semibold text-sm hover:text-primary line-clamp-2">
                {novel.title}
              </Link>
              <div className="text-xs opacity-60">{chapters.length} chapters</div>
            </div>
            <ul className="flex-1 overflow-y-auto py-1 text-sm">
              {chapters.map((c) => (
                <li key={c._id}>
                  <button
                    type="button"
                    onClick={() => c._id !== initial._id && goToChapter(c._id)}
                    className={`w-full text-left px-3 py-1.5 flex gap-2 hover:bg-base-200 ${c._id === initial._id ? "bg-primary/15 font-medium" : ""}`}
                  >
                    <span className="opacity-60 w-6 text-right shrink-0">{c.chapter_number}</span>
                    <span className="truncate flex-1">{c._id === initial._id ? title : c.title}</span>
                    <span className="text-[10px] opacity-50">{c.word_count >= 1000 ? `${(c.word_count / 1000).toFixed(1)}k` : c.word_count}</span>
                  </button>
                </li>
              ))}
            </ul>
            {canEdit && (
              <button type="button" className="btn btn-sm btn-ghost m-2" onClick={newChapter}>
                <Plus size={14} /> New chapter
              </button>
            )}
          </aside>
        )}

        {/* Page */}
        <main className="flex-1 overflow-auto relative" onMouseUp={applyPainter}>
          {(dialog === "find" || dialog === "replace") && (
            <FindReplaceBar editor={editor} showReplace={dialog === "replace" && canEdit} onClose={() => setDialog(null)} />
          )}
          {focusMode && (
            <button type="button" className="fixed top-3 right-3 z-30 btn btn-sm" onClick={() => setFocusMode(false)}>
              <Minimize2 size={14} /> Exit focus
            </button>
          )}
          <div className="py-8 px-4" style={{ zoom: zoom / 100 }}>
            <div className={`doc-page ${painter ? "cursor-copy" : ""}`} style={pageStyle} spellCheck={spellcheck}>
              <div className={fmt.className} style={fmt.style}>
                <EditorContent editor={editor} />
              </div>
            </div>
          </div>
        </main>

        {panel === "outline" && <OutlinePanel editor={editor} onClose={() => setPanel(null)} />}
        {panel === "comments" && (
          <CommentsPanel
            chapterId={initial._id}
            editor={editor}
            canComment={canComment}
            me={me}
            isOwner={role === "owner"}
            pendingQuote={pendingQuote}
            clearPendingQuote={() => setPendingQuote("")}
            onClose={() => setPanel(null)}
          />
        )}
        {panel === "history" && (
          <HistoryPanel chapterId={initial._id} canEdit={canEdit} onPreview={setPreviewRev} onClose={() => setPanel(null)} />
        )}
        {panel === "format" && (
          <FormatPanel chapter={initial} novelId={novel._id} format={format} setFormat={setFormat} canEdit={canEdit} onClose={() => setPanel(null)} />
        )}
      </div>

      {/* Status bar */}
      <footer className="bg-base-100 border-t border-base-300 text-xs px-3 py-1 flex items-center gap-4">
        <button type="button" className="hover:underline" onClick={() => setDialog("wordcount")}>
          {words.toLocaleString()} words
        </button>
        <span title="Standard manuscript format: US Letter, 12pt, double-spaced">
          ≈ {Math.max(1, Math.ceil(words / MANUSCRIPT.wordsPerPage))} manuscript pages
        </span>
        <span title={`At ${format.fontSize}pt, ${wpp} words per page`}>
          ≈ {Math.max(1, Math.ceil(words / wpp))} pages at {PAGE_SIZES[format.pageSize]?.label ?? format.pageSize}
        </span>
        <span className="capitalize opacity-70">Status: {live?.status ?? initial.status}</span>
        {listening && <span className="text-error flex items-center gap-1"><Mic size={12} /> Listening…</span>}
        <span className="flex-1" />
        {prev && (
          <button type="button" className="flex items-center hover:text-primary" onClick={() => goToChapter(prev._id)}>
            <ChevronLeft size={14} /> {prev.title}
          </button>
        )}
        {next ? (
          <button type="button" className="flex items-center hover:text-primary" onClick={() => goToChapter(next._id)}>
            {next.title} <ChevronRight size={14} />
          </button>
        ) : (
          canEdit && (
            <button type="button" className="flex items-center hover:text-primary" onClick={newChapter}>
              Next chapter <Plus size={14} />
            </button>
          )
        )}
        <button type="button" className="hover:text-primary" title="Focus mode" onClick={() => setFocusMode((v) => !v)}>
          <Maximize2 size={14} />
        </button>
      </footer>

      <input
        ref={importRef}
        type="file"
        hidden
        accept=".docx,.txt,.md,.markdown,.html,.htm"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importFile(f);
          e.target.value = "";
        }}
      />

      {dialog === "wordcount" && (
        <WordCountDialog editor={editor} wordsPerPrintPage={wpp} pageLabel={PAGE_SIZES[format.pageSize]?.label ?? ""} onClose={() => setDialog(null)} />
      )}
      {dialog === "link" && <LinkDialog editor={editor} onClose={() => setDialog(null)} />}
      {dialog === "special" && <SpecialCharsDialog editor={editor} onClose={() => setDialog(null)} />}
      {dialog === "shortcuts" && <ShortcutsDialog onClose={() => setDialog(null)} />}
      {dialog === "image" && (
        <ImageDialog
          onUpload={async (file) => {
            const url = await uploadImage(file);
            editor.chain().focus().setImage({ src: url, alt: file.name }).run();
          }}
          onUrl={(src) => editor.chain().focus().setImage({ src }).run()}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "table" && (
        <Modal title="Insert table" onClose={() => setDialog(null)} width="max-w-xs">
          <TableGrid
            onPick={(rows, cols) => {
              editor.chain().focus().insertTable({ rows, cols, withHeaderRow: false }).run();
              setDialog(null);
            }}
          />
        </Modal>
      )}
      {dialog === "share" && (
        <ShareProjectDialog novel={novel} myRole={role} me={me} onClose={() => setDialog(null)} />
      )}
      {previewRev && <RevisionPreview id={previewRev} format={format} onClose={() => setPreviewRev(null)} />}

      <AIAssistant
        role="author"
        open={aiOpen}
        onOpenChange={setAiOpen}
        hideLauncher
        contextData={`Novel: ${novel.title}\nGenre: ${novel.genre ?? ""}\nChapter: ${title}\n\n${editor.getText().slice(-6000)}`}
      />
    </div>
  );
}

function transformCase(editor, mode) {
  const { from, to, empty } = editor.state.selection;
  if (empty) return;
  const tr = editor.state.tr;
  editor.state.doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isText) return true;
    const start = Math.max(from, pos);
    const end = Math.min(to, pos + node.nodeSize);
    const text = node.text.slice(start - pos, end - pos);
    const out =
      mode === "upper"
        ? text.toUpperCase()
        : mode === "lower"
          ? text.toLowerCase()
          : text.replace(/\b(\p{L})(\p{L}*)/gu, (_, a, b) => a.toUpperCase() + b.toLowerCase());
    tr.insertText(out, tr.mapping.map(start), tr.mapping.map(end));
    return false;
  });
  editor.view.dispatch(tr);
}

function RevisionPreview({ id, format, onClose }) {
  const rev = useQuery(api.revisions.get, { id });
  const fmt = formatToStyle(format);
  return (
    <Modal title={rev ? `Version: ${rev.title}` : "Loading version…"} onClose={onClose} width="max-w-3xl">
      {rev === undefined ? (
        <Loader className="animate-spin mx-auto" />
      ) : !rev ? (
        <p>Version not found.</p>
      ) : (
        <div className="doc-page p-8 rounded" style={{ width: "100%" }}>
          <div className={fmt.className} style={fmt.style} dangerouslySetInnerHTML={{ __html: chapterHtml(rev) }} />
        </div>
      )}
    </Modal>
  );
}
