import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, X } from "lucide-react";

export function useClickOutside(ref, onOutside, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [ref, onOutside, active]);
}

/** Toolbar button that doesn't steal focus/selection from the editor. */
export function ToolButton({ icon: Icon, label, active, disabled, onClick, children, className = "" }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active ?? undefined}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`h-8 min-w-8 px-1.5 inline-flex items-center justify-center gap-1 rounded text-sm disabled:opacity-40 hover:bg-base-300 ${
        active ? "bg-primary/20 text-primary" : ""
      } ${className}`}
    >
      {Icon && <Icon size={17} />}
      {children}
    </button>
  );
}

export function Divider() {
  return <span className="w-px h-6 bg-base-300 mx-1 shrink-0" />;
}

/** A button that opens a floating panel. */
export function Popover({ trigger, label, children, align = "left", width = "w-56", disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(false), open);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-expanded={open}
        disabled={disabled}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((o) => !o)}
        className="h-8 px-1.5 inline-flex items-center gap-1 rounded text-sm hover:bg-base-300 disabled:opacity-40"
      >
        {trigger}
      </button>
      {open && (
        <div
          className={`absolute z-50 mt-1 ${align === "right" ? "right-0" : "left-0"} ${width} bg-base-100 text-base-content border border-base-300 rounded-lg shadow-xl p-1`}
          onMouseDown={(e) => {
            if (!["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) e.preventDefault();
          }}
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  );
}

/**
 * Menu list. Items: { label, onClick, shortcut, disabled, checked, icon,
 * submenu: [...] } or "divider".
 */
export function MenuList({ items, close }) {
  return (
    <ul className="py-1 text-sm">
      {items.filter(Boolean).map((item, i) => {
        if (item === "divider") return <li key={i} className="my-1 border-t border-base-300" />;
        const Icon = item.icon;
        if (item.submenu) {
          return (
            <li key={i} className="relative group">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded hover:bg-base-200 cursor-default">
                <span className="w-4">{Icon && <Icon size={15} />}</span>
                <span className="flex-1">{item.label}</span>
                <ChevronRight size={14} />
              </div>
              <div className="hidden group-hover:block absolute left-full top-0 -ml-1 w-56 bg-base-100 border border-base-300 rounded-lg shadow-xl p-1 z-50">
                <MenuList items={item.submenu} close={close} />
              </div>
            </li>
          );
        }
        return (
          <li key={i}>
            <button
              type="button"
              disabled={item.disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                close?.();
                item.onClick?.();
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 rounded text-left hover:bg-base-200 disabled:opacity-40"
            >
              <span className="w-4">
                {item.checked ? <Check size={15} /> : Icon ? <Icon size={15} /> : null}
              </span>
              <span className="flex-1">{item.label}</span>
              {item.shortcut && <span className="text-xs opacity-60">{item.shortcut}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const PALETTE = [
  "#000000", "#434343", "#666666", "#999999", "#b7b7b7", "#cccccc", "#d9d9d9", "#ffffff",
  "#980000", "#ff0000", "#ff9900", "#ffff00", "#00ff00", "#00ffff", "#4a86e8", "#0000ff", "#9900ff", "#ff00ff",
  "#e6b8af", "#f4cccc", "#fce5cd", "#fff2cc", "#d9ead3", "#d0e0e3", "#c9daf8", "#cfe2f3", "#d9d2e9", "#ead1dc",
  "#cc4125", "#e06666", "#f6b26b", "#ffd966", "#93c47d", "#76a5af", "#6d9eeb", "#6fa8dc", "#8e7cc3", "#c27ba0",
  "#85200c", "#990000", "#b45f06", "#bf9000", "#38761d", "#134f5c", "#1155cc", "#0b5394", "#351c75", "#741b47",
];

export function ColorGrid({ onPick, onReset, resetLabel = "Reset" }) {
  return (
    <div className="p-2 w-64">
      <button
        type="button"
        className="btn btn-xs btn-ghost w-full mb-2"
        onClick={onReset}
      >
        {resetLabel}
      </button>
      <div className="grid grid-cols-10 gap-1">
        {PALETTE.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={c}
            onClick={() => onPick(c)}
            className="w-5 h-5 rounded-sm border border-base-300"
            style={{ background: c }}
          />
        ))}
      </div>
      <label className="flex items-center gap-2 mt-2 text-xs">
        Custom
        <input type="color" onChange={(e) => onPick(e.target.value)} className="w-8 h-6" />
      </label>
    </div>
  );
}

export function Modal({ title, onClose, children, width = "max-w-lg", footer }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`bg-base-100 text-base-content rounded-xl shadow-2xl w-full ${width} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-base-300">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm btn-square" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-base-300 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function initials(name) {
  return String(name ?? "?")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
