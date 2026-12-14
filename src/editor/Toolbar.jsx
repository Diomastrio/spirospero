import { useEditorState } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  ChevronDown,
  Eraser,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  MessageSquarePlus,
  Minus,
  Paintbrush,
  Plus,
  Printer,
  Redo2,
  SpellCheck,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { FONT_OPTIONS, FONT_SIZES, LINE_HEIGHTS } from "../lib/format";
import { ColorGrid, Divider, MenuList, Popover, ToolButton } from "./ui";

const STYLES = [
  { label: "Normal text", level: 0 },
  { label: "Heading 1", level: 1 },
  { label: "Heading 2", level: 2 },
  { label: "Heading 3", level: 3 },
  { label: "Heading 4", level: 4 },
];

export function applyBlockStyle(editor, level) {
  const chain = editor.chain().focus();
  if (level === 0) chain.setParagraph().run();
  else chain.setHeading({ level }).run();
}

function parsePt(size) {
  const n = parseFloat(size);
  if (!n) return null;
  return String(size).endsWith("px") ? Math.round(n * 0.75 * 2) / 2 : n;
}

export default function Toolbar({
  editor,
  baseFontSize,
  baseFont,
  zoom,
  setZoom,
  spellcheck,
  setSpellcheck,
  painter,
  onTogglePainter,
  onPrint,
  onLink,
  onImage,
  onComment,
  canComment,
  readOnly,
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const ts = e.getAttributes("textStyle");
      const level = [1, 2, 3, 4].find((l) => e.isActive("heading", { level: l })) ?? 0;
      return {
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        link: e.isActive("link"),
        bullet: e.isActive("bulletList"),
        ordered: e.isActive("orderedList"),
        task: e.isActive("taskList"),
        align: ["center", "right", "justify"].find((a) => e.isActive({ textAlign: a })) ?? "left",
        level,
        fontFamily: ts.fontFamily ?? "",
        fontSize: parsePt(ts.fontSize),
        color: ts.color ?? null,
        lineHeight:
          e.getAttributes("paragraph").lineHeight ?? e.getAttributes("heading").lineHeight ?? null,
      };
    },
  });

  if (!s) return null;
  const chain = () => editor.chain().focus();
  const currentSize = s.fontSize ?? baseFontSize;
  const stepSize = (dir) => {
    const list = FONT_SIZES;
    const next =
      dir > 0 ? list.find((v) => v > currentSize) ?? list.at(-1) : [...list].reverse().find((v) => v < currentSize) ?? list[0];
    chain().setFontSize(`${next}pt`).run();
  };
  const fontLabel =
    FONT_OPTIONS.find((f) => f.value === (s.fontFamily || baseFont))?.label ??
    (s.fontFamily ? s.fontFamily.split(",")[0].replace(/['"]/g, "") : "Font");
  const AlignIcon = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }[s.align];

  return (
    <div
      className="flex items-center gap-0.5 flex-wrap px-2 py-1 bg-base-200 rounded-full mx-2 my-1 text-base-content"
      role="toolbar"
      aria-label="Formatting"
    >
      <ToolButton icon={Undo2} label="Undo (Ctrl+Z)" disabled={readOnly || !s.canUndo} onClick={() => chain().undo().run()} />
      <ToolButton icon={Redo2} label="Redo (Ctrl+Y)" disabled={readOnly || !s.canRedo} onClick={() => chain().redo().run()} />
      <ToolButton icon={Printer} label="Print / Save as PDF (Ctrl+P)" onClick={onPrint} />
      <ToolButton icon={SpellCheck} label="Spell check" active={spellcheck} onClick={() => setSpellcheck(!spellcheck)} />
      <ToolButton icon={Paintbrush} label="Paint format: copy formatting, then select text to apply" active={painter} disabled={readOnly} onClick={onTogglePainter} />
      <Popover label="Zoom" trigger={<span className="text-xs w-12 flex items-center gap-0.5">{zoom}%<ChevronDown size={12} /></span>} width="w-28">
        {(close) => (
          <MenuList
            close={close}
            items={[50, 75, 90, 100, 125, 150, 200].map((z) => ({
              label: `${z}%`,
              checked: z === zoom,
              onClick: () => setZoom(z),
            }))}
          />
        )}
      </Popover>
      <Divider />

      {!readOnly && (
        <>
          <Popover
            label="Styles"
            trigger={<span className="text-sm w-24 truncate flex items-center justify-between">{STYLES[s.level].label}<ChevronDown size={12} /></span>}
          >
            {(close) => (
              <MenuList
                close={close}
                items={[
                  ...STYLES.map((st) => ({
                    label: st.label,
                    checked: st.level === s.level,
                    onClick: () => applyBlockStyle(editor, st.level),
                  })),
                  "divider",
                  { label: "Quote", onClick: () => chain().toggleBlockquote().run() },
                ]}
              />
            )}
          </Popover>
          <Divider />
          <Popover
            label="Font"
            width="w-60"
            trigger={<span className="text-sm w-28 truncate flex items-center justify-between">{fontLabel}<ChevronDown size={12} /></span>}
          >
            {(close) => (
              <div className="max-h-80 overflow-y-auto">
                <MenuList
                  close={close}
                  items={[
                    { label: "Document default", onClick: () => chain().unsetFontFamily().run(), checked: !s.fontFamily },
                    "divider",
                    ...FONT_OPTIONS.map((f) => ({
                      label: <span style={{ fontFamily: f.value }}>{f.label}</span>,
                      checked: s.fontFamily === f.value,
                      onClick: () => chain().setFontFamily(f.value).run(),
                    })),
                  ]}
                />
              </div>
            )}
          </Popover>
          <Divider />
          <ToolButton icon={Minus} label="Decrease font size (Ctrl+Shift+,)" onClick={() => stepSize(-1)} />
          <input
            aria-label="Font size"
            className="w-10 h-7 text-center text-sm bg-base-100 border border-base-300 rounded"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                const n = parseFloat(e.currentTarget.value);
                if (n >= 1 && n <= 400) chain().setFontSize(`${n}pt`).run();
              }
            }}
            onBlur={(e) => {
              const n = parseFloat(e.currentTarget.value);
              if (n >= 1 && n <= 400 && n !== currentSize) chain().setFontSize(`${n}pt`).run();
            }}
            key={currentSize}
            defaultValue={currentSize}
          />
          <ToolButton icon={Plus} label="Increase font size (Ctrl+Shift+.)" onClick={() => stepSize(1)} />
          <Divider />
          <ToolButton icon={Bold} label="Bold (Ctrl+B)" active={s.bold} onClick={() => chain().toggleBold().run()} />
          <ToolButton icon={Italic} label="Italic (Ctrl+I)" active={s.italic} onClick={() => chain().toggleItalic().run()} />
          <ToolButton icon={Underline} label="Underline (Ctrl+U)" active={s.underline} onClick={() => chain().toggleUnderline().run()} />
          <ToolButton icon={Strikethrough} label="Strikethrough (Alt+Shift+5)" active={s.strike} onClick={() => chain().toggleStrike().run()} />
          <Popover
            label="Text color"
            width="w-auto"
            trigger={
              <span className="flex flex-col items-center">
                <Baseline size={16} />
                <span className="h-1 w-4 -mt-0.5" style={{ background: s.color ?? "currentColor" }} />
              </span>
            }
          >
            {(close) => (
              <ColorGrid
                onPick={(c) => {
                  chain().setColor(c).run();
                  close();
                }}
                onReset={() => {
                  chain().unsetColor().run();
                  close();
                }}
              />
            )}
          </Popover>
          <Popover label="Highlight color" width="w-auto" trigger={<Highlighter size={16} />}>
            {(close) => (
              <ColorGrid
                resetLabel="None"
                onPick={(c) => {
                  chain().setHighlight({ color: c }).run();
                  close();
                }}
                onReset={() => {
                  chain().unsetHighlight().run();
                  close();
                }}
              />
            )}
          </Popover>
          <Divider />
          <ToolButton icon={LinkIcon} label="Insert link (Ctrl+K)" active={s.link} onClick={onLink} />
          {canComment && <ToolButton icon={MessageSquarePlus} label="Add comment (Ctrl+Alt+M)" onClick={onComment} />}
          <ToolButton icon={ImagePlus} label="Insert image" onClick={onImage} />
          <Divider />
          <Popover label="Align" trigger={<span className="flex items-center"><AlignIcon size={16} /><ChevronDown size={12} /></span>} width="w-auto">
            {(close) => (
              <div className="flex gap-1 p-1">
                {[
                  ["left", AlignLeft, "Ctrl+Shift+L"],
                  ["center", AlignCenter, "Ctrl+Shift+E"],
                  ["right", AlignRight, "Ctrl+Shift+R"],
                  ["justify", AlignJustify, "Ctrl+Shift+J"],
                ].map(([a, Icon, key]) => (
                  <ToolButton
                    key={a}
                    icon={Icon}
                    label={`${a[0].toUpperCase()}${a.slice(1)} (${key})`}
                    active={s.align === a}
                    onClick={() => {
                      chain().setTextAlign(a).run();
                      close();
                    }}
                  />
                ))}
              </div>
            )}
          </Popover>
          <Popover label="Line & paragraph spacing" trigger={<span className="text-xs font-semibold px-0.5">↕</span>}>
            {(close) => (
              <MenuList
                close={close}
                items={[
                  ...LINE_HEIGHTS.slice(0, 6).map((lh) => ({
                    label: lh === 1 ? "Single" : lh === 2 ? "Double" : String(lh),
                    checked: String(s.lineHeight) === String(lh),
                    onClick: () => chain().setBlockLineHeight(String(lh)).run(),
                  })),
                  { label: "Document default", onClick: () => chain().setBlockLineHeight(null).run() },
                  "divider",
                  { label: "Add space before paragraph", onClick: () => chain().setSpaceBefore("1em").run() },
                  { label: "Add space after paragraph", onClick: () => chain().setSpaceAfter("1em").run() },
                  { label: "Remove custom spacing", onClick: () => chain().setSpaceBefore(null).setSpaceAfter(null).run() },
                ]}
              />
            )}
          </Popover>
          <ToolButton icon={ListChecks} label="Checklist (Ctrl+Shift+9)" active={s.task} onClick={() => chain().toggleTaskList().run()} />
          <ToolButton icon={List} label="Bulleted list (Ctrl+Shift+8)" active={s.bullet} onClick={() => chain().toggleBulletList().run()} />
          <ToolButton icon={ListOrdered} label="Numbered list (Ctrl+Shift+7)" active={s.ordered} onClick={() => chain().toggleOrderedList().run()} />
          <ToolButton
            icon={IndentDecrease}
            label="Decrease indent (Shift+Tab)"
            onClick={() => {
              if (s.bullet || s.ordered) chain().liftListItem("listItem").run();
              else if (s.task) chain().liftListItem("taskItem").run();
              else chain().outdent().run();
            }}
          />
          <ToolButton
            icon={IndentIncrease}
            label="Increase indent (Tab)"
            onClick={() => {
              if (s.bullet || s.ordered) chain().sinkListItem("listItem").run();
              else if (s.task) chain().sinkListItem("taskItem").run();
              else chain().indent().run();
            }}
          />
          <ToolButton
            icon={Eraser}
            label="Clear formatting (Ctrl+\)"
            onClick={() =>
              chain()
                .unsetAllMarks()
                .unsetTextAlign()
                .setBlockLineHeight(null)
                .setSpaceBefore(null)
                .setSpaceAfter(null)
                .run()
            }
          />
        </>
      )}
    </div>
  );
}
