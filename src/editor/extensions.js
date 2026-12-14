import { Extension, Node } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import Typography from "@tiptap/extension-typography";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { Placeholder, CharacterCount } from "@tiptap/extensions";

const BLOCK_TYPES = ["paragraph", "heading", "blockquote"];

/** Paragraph indent (Tab / Shift+Tab outside lists and tables, like Docs). */
export const Indent = Extension.create({
  name: "indent",
  addOptions() {
    return { types: ["paragraph", "heading"], stepEm: 2, max: 10 };
  },
  addGlobalAttributes() {
    const step = this.options.stepEm;
    return [
      {
        types: this.options.types,
        attributes: {
          indent: {
            default: 0,
            parseHTML: (el) => {
              const ml = parseFloat(el.style.marginLeft || "0");
              return ml > 0 ? Math.round(ml / step) : 0;
            },
            renderHTML: (attrs) =>
              attrs.indent ? { style: `margin-left: ${attrs.indent * step}em` } : {},
          },
        },
      },
    ];
  },
  addCommands() {
    const { types, max } = this.options;
    const shift =
      (delta) =>
      ({ state, tr, dispatch }) => {
        const { from, to } = state.selection;
        let changed = false;
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (!types.includes(node.type.name)) return true;
          const indent = Math.max(0, Math.min(max, (node.attrs.indent || 0) + delta));
          if (indent !== node.attrs.indent) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent });
            changed = true;
          }
          return false;
        });
        if (changed && dispatch) dispatch(tr);
        return changed;
      };
    return { indent: () => shift(1), outdent: () => shift(-1) };
  },
  addKeyboardShortcuts() {
    const inStructure = () =>
      this.editor.isActive("listItem") ||
      this.editor.isActive("taskItem") ||
      this.editor.isActive("table");
    return {
      Tab: () => (inStructure() ? false : this.editor.commands.indent()),
      "Shift-Tab": () => (inStructure() ? false : this.editor.commands.outdent()),
    };
  },
});

/** Block-level line spacing and space before/after (Format > Line spacing). */
export const BlockSpacing = Extension.create({
  name: "blockSpacing",
  addGlobalAttributes() {
    return [
      {
        types: BLOCK_TYPES,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (el) => el.style.lineHeight || null,
            renderHTML: (a) => (a.lineHeight ? { style: `line-height: ${a.lineHeight}` } : {}),
          },
          spaceBefore: {
            default: null,
            parseHTML: (el) => el.style.marginTop || null,
            renderHTML: (a) => (a.spaceBefore ? { style: `margin-top: ${a.spaceBefore}` } : {}),
          },
          spaceAfter: {
            default: null,
            parseHTML: (el) => el.style.marginBottom || null,
            renderHTML: (a) => (a.spaceAfter ? { style: `margin-bottom: ${a.spaceAfter}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    const setAttr =
      (key, value) =>
      ({ state, tr, dispatch }) => {
        const { from, to } = state.selection;
        state.doc.nodesBetween(from, to, (node, pos) => {
          if (!BLOCK_TYPES.includes(node.type.name)) return true;
          tr.setNodeMarkup(pos, undefined, { ...node.attrs, [key]: value });
          return node.type.name === "blockquote";
        });
        if (dispatch) dispatch(tr);
        return true;
      };
    return {
      setBlockLineHeight: (value) => setAttr("lineHeight", value),
      setSpaceBefore: (value) => setAttr("spaceBefore", value),
      setSpaceAfter: (value) => setAttr("spaceAfter", value),
    };
  },
});

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: "div[data-page-break]" }];
  },
  renderHTML() {
    return ["div", { "data-page-break": "true", class: "page-break" }];
  },
  addCommands() {
    return {
      setPageBreak:
        () =>
        ({ commands }) =>
          commands.insertContent([{ type: this.name }, { type: "paragraph" }]),
    };
  },
  addKeyboardShortcuts() {
    return { "Mod-Enter": () => this.editor.commands.setPageBreak() };
  },
});

/* ------------------------------ Find & replace ------------------------------ */

export const searchKey = new PluginKey("searchReplace");

function findMatches(doc, term, caseSensitive) {
  const results = [];
  if (!term) return results;
  const needle = caseSensitive ? term : term.toLowerCase();
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = "";
    const map = [];
    node.forEach((child, offset) => {
      if (child.isText) {
        for (let k = 0; k < child.text.length; k++) map.push(pos + 1 + offset + k);
        text += child.text;
      } else {
        map.push(pos + 1 + offset);
        text += "￼";
      }
    });
    const hay = caseSensitive ? text : text.toLowerCase();
    let i = hay.indexOf(needle);
    while (i !== -1) {
      results.push({ from: map[i], to: map[i + needle.length - 1] + 1 });
      i = hay.indexOf(needle, i + needle.length);
    }
    return false;
  });
  return results;
}

export const SearchReplace = Extension.create({
  name: "searchReplace",
  addStorage() {
    return { term: "", caseSensitive: false, results: [], index: 0 };
  },
  addCommands() {
    const refresh = (tr, dispatch) => {
      if (dispatch) dispatch(tr.setMeta(searchKey, { refresh: true }));
      return true;
    };
    const goTo = (editor, tr, dispatch, delta) => {
      const s = editor.storage.searchReplace;
      if (!s.results.length) return false;
      s.index = (s.index + delta + s.results.length) % s.results.length;
      const hit = s.results[s.index];
      tr.setSelection(TextSelection.create(tr.doc, hit.from, hit.to)).scrollIntoView();
      return refresh(tr, dispatch);
    };
    return {
      setSearchTerm:
        (term, caseSensitive = false) =>
        ({ editor, tr, dispatch }) => {
          const s = editor.storage.searchReplace;
          s.term = term;
          s.caseSensitive = caseSensitive;
          s.index = 0;
          return refresh(tr, dispatch);
        },
      nextSearchResult:
        () =>
        ({ editor, tr, dispatch }) =>
          goTo(editor, tr, dispatch, 1),
      previousSearchResult:
        () =>
        ({ editor, tr, dispatch }) =>
          goTo(editor, tr, dispatch, -1),
      replaceCurrent:
        (replacement) =>
        ({ editor, tr, dispatch }) => {
          const s = editor.storage.searchReplace;
          const hit = s.results[s.index];
          if (!hit) return false;
          if (replacement) tr.insertText(replacement, hit.from, hit.to);
          else tr.delete(hit.from, hit.to);
          return refresh(tr, dispatch);
        },
      replaceAll:
        (replacement) =>
        ({ editor, tr, dispatch }) => {
          const s = editor.storage.searchReplace;
          if (!s.results.length) return false;
          for (const hit of [...s.results].reverse()) {
            if (replacement) tr.insertText(replacement, hit.from, hit.to);
            else tr.delete(hit.from, hit.to);
          }
          return refresh(tr, dispatch);
        },
    };
  },
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        key: searchKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, old, _oldState, newState) {
            if (!tr.docChanged && !tr.getMeta(searchKey)) return old;
            const s = editor.storage.searchReplace;
            s.results = findMatches(newState.doc, s.term, s.caseSensitive);
            if (s.index >= s.results.length) s.index = 0;
            return DecorationSet.create(
              newState.doc,
              s.results.map((r, i) =>
                Decoration.inline(r.from, r.to, {
                  class: i === s.index ? "search-hit search-hit-current" : "search-hit",
                }),
              ),
            );
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});

/** Every extension the chapter editor uses. */
export function buildExtensions({ placeholder = "Start writing your chapter..." } = {}) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      link: {
        openOnClick: false,
        autolink: true,
        protocols: ["http", "https", "mailto"],
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
        isAllowedUri: (url, ctx) =>
          /^(https?:|mailto:)/i.test(url) && ctx.defaultValidate(url),
      },
    }),
    TextStyleKit.configure({ lineHeight: false }),
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Highlight.configure({ multicolor: true }),
    TableKit.configure({ table: { resizable: true } }),
    Image.configure({ allowBase64: false }),
    Subscript,
    Superscript,
    Typography,
    TaskList,
    TaskItem.configure({ nested: true }),
    Placeholder.configure({ placeholder }),
    CharacterCount,
    Indent,
    BlockSpacing,
    PageBreak,
    SearchReplace,
  ];
}
