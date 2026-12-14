import { useRef, useState } from "react";
import { MenuList, useClickOutside } from "./ui";

/** Docs-style File / Edit / View / Insert / Format / Tools / Help menus. */
export default function MenuBar({ menus }) {
  const [open, setOpen] = useState(null);
  const ref = useRef(null);
  useClickOutside(ref, () => setOpen(null), open !== null);

  return (
    <nav ref={ref} className="flex items-center gap-0.5 text-sm px-2" aria-label="Editor menu">
      {menus.map((menu) => (
        <div key={menu.label} className="relative">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setOpen(open === menu.label ? null : menu.label)}
            onMouseEnter={() => open && setOpen(menu.label)}
            className={`px-2 py-0.5 rounded hover:bg-base-200 ${open === menu.label ? "bg-base-200" : ""}`}
            aria-expanded={open === menu.label}
          >
            {menu.label}
          </button>
          {open === menu.label && (
            <div
              className="absolute left-0 mt-1 w-72 bg-base-100 text-base-content border border-base-300 rounded-lg shadow-xl p-1 z-50"
              onMouseDown={(e) => e.preventDefault()}
            >
              <MenuList items={menu.items} close={() => setOpen(null)} />
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}
