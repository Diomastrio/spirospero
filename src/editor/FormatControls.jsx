import { FONT_OPTIONS, PAGE_SIZES, resolveFormat } from "../lib/format";

function Field({ label, children }) {
  return (
    <label className="form-control w-full">
      <span className="label-text text-xs mb-1">{label}</span>
      {children}
    </label>
  );
}

function NumberInput({ value, onChange, step = 0.1, min = 0, max = 100, suffix }) {
  return (
    <div className="join w-full">
      <input
        type="number"
        className="input input-bordered input-sm join-item w-full"
        value={value}
        step={step}
        min={min}
        max={max}
        onChange={(e) => {
          const n = parseFloat(e.target.value);
          if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
      />
      {suffix && <span className="join-item btn btn-sm btn-disabled no-animation">{suffix}</span>}
    </div>
  );
}

/** Editable form for every document-level format setting. */
export default function FormatControls({ value, onChange, compact = false }) {
  const f = resolveFormat(value);
  const set = (key) => (v) => onChange({ ...f, [key]: v });
  const grid = compact ? "grid grid-cols-2 gap-2" : "grid grid-cols-2 md:grid-cols-3 gap-3";

  return (
    <div className="space-y-4">
      <section>
        <h4 className="text-xs font-semibold uppercase opacity-70 mb-2">Body text</h4>
        <div className={grid}>
          <Field label="Font">
            <select className="select select-bordered select-sm" value={f.fontFamily} onChange={(e) => set("fontFamily")(e.target.value)}>
              {FONT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Size">
            <NumberInput value={f.fontSize} onChange={set("fontSize")} step={0.5} min={6} max={72} suffix="pt" />
          </Field>
          <Field label="Line spacing">
            <NumberInput value={f.lineHeight} onChange={set("lineHeight")} step={0.05} min={0.8} max={4} suffix="×" />
          </Field>
          <Field label="First-line indent">
            <NumberInput value={f.firstLineIndent} onChange={set("firstLineIndent")} step={0.25} min={0} max={10} suffix="em" />
          </Field>
          <Field label="Space after paragraph">
            <NumberInput value={f.paragraphSpacing} onChange={set("paragraphSpacing")} step={0.25} min={0} max={5} suffix="em" />
          </Field>
          <Field label="Alignment">
            <select className="select select-bordered select-sm" value={f.textAlign} onChange={(e) => set("textAlign")(e.target.value)}>
              <option value="left">Left</option>
              <option value="justify">Justified</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </Field>
          <Field label="Text color">
            <input type="color" className="w-full h-8 rounded" value={f.textColor || "#1f2328"} onChange={(e) => set("textColor")(e.target.value)} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-4 mt-2">
          <label className="label cursor-pointer gap-2">
            <input type="checkbox" className="checkbox checkbox-sm" checked={f.dropCap} onChange={(e) => set("dropCap")(e.target.checked)} />
            <span className="label-text text-sm">Drop cap on first paragraph</span>
          </label>
          <label className="label cursor-pointer gap-2">
            <input type="checkbox" className="checkbox checkbox-sm" checked={f.hyphenate} onChange={(e) => set("hyphenate")(e.target.checked)} />
            <span className="label-text text-sm">Hyphenation</span>
          </label>
        </div>
      </section>

      <section>
        <h4 className="text-xs font-semibold uppercase opacity-70 mb-2">Headings & breaks</h4>
        <div className={grid}>
          <Field label="Heading font">
            <select className="select select-bordered select-sm" value={f.headingFontFamily} onChange={(e) => set("headingFontFamily")(e.target.value)}>
              <option value="">Same as body</option>
              {FONT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Heading alignment">
            <select className="select select-bordered select-sm" value={f.headingAlign} onChange={(e) => set("headingAlign")(e.target.value)}>
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </Field>
          <Field label="Heading size">
            <NumberInput value={f.headingScale} onChange={set("headingScale")} step={0.1} min={1} max={4} suffix="×" />
          </Field>
          <Field label="Scene break symbol">
            <input className="input input-bordered input-sm" maxLength={12} value={f.sceneBreak} onChange={(e) => set("sceneBreak")(e.target.value)} />
          </Field>
        </div>
      </section>

      <section>
        <h4 className="text-xs font-semibold uppercase opacity-70 mb-2">Page setup</h4>
        <div className={grid}>
          <Field label="Page / trim size">
            <select className="select select-bordered select-sm" value={f.pageSize} onChange={(e) => set("pageSize")(e.target.value)}>
              <optgroup label="Paper">
                {Object.entries(PAGE_SIZES).filter(([, p]) => p.kind === "paper").map(([k, p]) => (
                  <option key={k} value={k}>{p.label}</option>
                ))}
              </optgroup>
              <optgroup label="Book trim sizes">
                {Object.entries(PAGE_SIZES).filter(([, p]) => p.kind === "trim").map(([k, p]) => (
                  <option key={k} value={k}>{p.label}</option>
                ))}
              </optgroup>
            </select>
          </Field>
          <Field label="Top margin">
            <NumberInput value={f.marginTop} onChange={set("marginTop")} step={0.05} min={0.2} max={3} suffix="in" />
          </Field>
          <Field label="Bottom margin">
            <NumberInput value={f.marginBottom} onChange={set("marginBottom")} step={0.05} min={0.2} max={3} suffix="in" />
          </Field>
          <Field label="Inside (gutter)">
            <NumberInput value={f.marginInside} onChange={set("marginInside")} step={0.05} min={0.2} max={3} suffix="in" />
          </Field>
          <Field label="Outside margin">
            <NumberInput value={f.marginOutside} onChange={set("marginOutside")} step={0.05} min={0.2} max={3} suffix="in" />
          </Field>
        </div>
      </section>
    </div>
  );
}
