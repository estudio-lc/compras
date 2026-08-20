import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Plus, X, Link as LinkIcon, Trash2, Pencil, ChevronDown, ChevronRight,
  Calendar, AlertTriangle, CheckCircle2, Loader2, Clock, Search,
  ArrowLeft, ShoppingBag, PackageOpen, SlidersHorizontal,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { supabase } from "./lib/supabase";

/* ------------------------------------------------------------------ */
/* Tokens                                                              */
/* ------------------------------------------------------------------ */

const COLORS = {
  bg: "#F7F5EF",
  panel: "#FFFFFF",
  ink: "#181713",
  inkSoft: "#8A836F",
  inkFaint: "#B7B09C",
  line: "#E9E4D6",
  chipBg: "#F1EEE3",
  dotGray: "#A39C8C",
  dotAmber: "#C99A3E",
  dotBlue: "#5B7FDB",
  dotGreen: "#4E9B6B",
};

const FONT_DISPLAY = "'Fraunces', ui-serif, Georgia, serif";
const FONT_BODY = "'Inter', ui-sans-serif, system-ui, sans-serif";
const NUM = { fontVariantNumeric: "tabular-nums" };

const DEFAULT_SPACES = [
  "Living", "Comedor", "Cocina", "Habitación principal", "Habitación 2",
  "Baño", "Baño 2", "Entrada", "Terraza / Exterior", "Oficina", "General",
];

const CATEGORIES = [
  { id: "mobiliario", label: "Mobiliario", color: "#C97B4A" },
  { id: "iluminacion", label: "Iluminación", color: "#C99A3E" },
  { id: "textil", label: "Textil y cortinas", color: "#7E8B63" },
  { id: "electro", label: "Electrodomésticos", color: "#5B7FDB" },
  { id: "sanitarios", label: "Sanitarios y grifería", color: "#8B95A3" },
  { id: "revestimientos", label: "Revestimientos", color: "#9C8563" },
  { id: "decoracion", label: "Decoración", color: "#B98670" },
  { id: "otros", label: "Otros", color: "#A39C8C" },
];

const STATUSES = [
  { id: "por_pedir", label: "Por pedir", dot: COLORS.dotGray },
  { id: "pedido", label: "Pedido", dot: COLORS.dotAmber },
  { id: "pagado", label: "Pagado", dot: COLORS.dotBlue },
  { id: "entregado", label: "Entregado", dot: COLORS.dotGreen },
];

const COVER_PALETTES = [
  ["#F3D9C4", "#E3AE84"],
  ["#DCE5D5", "#B4C5A4"],
  ["#E8DCCB", "#CDB894"],
  ["#D8E1E8", "#AEC2D5"],
  ["#EAD9E0", "#D1AEC0"],
];

const catById = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[CATEGORIES.length - 1];
const statusById = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0];

function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}
function hashCode(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) { h = (h << 5) - h + s.charCodeAt(i); h |= 0; }
  return h;
}
function coverGradient(id) {
  const idx = Math.abs(hashCode(id)) % COVER_PALETTES.length;
  const [a, b] = COVER_PALETTES[idx];
  return `linear-gradient(135deg, ${a}, ${b})`;
}
function fmtEUR(n) {
  return new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n || 0);
}
function fmtDate(d) {
  if (!d) return "—";
  try {
    return new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(d + "T00:00:00"));
  } catch { return "—"; }
}
function addDays(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d;
}
function todayStr() { return new Date().toISOString().slice(0, 10); }
function daysBetween(a, b) { return Math.round((a.getTime() - b.getTime()) / 86400000); }

/* ------------------------------------------------------------------ */
/* Storage (Supabase)                                                  */
/* ------------------------------------------------------------------ */

async function storageGet(key, fallback) {
  try {
    const { data, error } = await supabase.from("kv_store").select("value").eq("key", key).maybeSingle();
    if (error || !data) return fallback;
    return data.value ?? fallback;
  } catch (e) {
    console.error("storage get failed", key, e);
    return fallback;
  }
}
async function storageSet(key, value) {
  try {
    const { error } = await supabase.from("kv_store").upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) console.error("storage set failed", key, error);
  } catch (e) { console.error("storage set failed", key, e); }
}

async function tryFetchMetadata(url) {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("bad response");
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const meta = (prop) =>
      doc.querySelector(`meta[property="${prop}"]`)?.getAttribute("content") ||
      doc.querySelector(`meta[name="${prop}"]`)?.getAttribute("content");
    const name = meta("og:title") || doc.querySelector("title")?.textContent?.trim() || "";
    const imageUrl = meta("og:image") || "";
    const priceRaw = meta("product:price:amount") || meta("og:price:amount");
    const price = priceRaw ? parseFloat(String(priceRaw).replace(",", ".")) : null;
    if (!name && !imageUrl && !price) throw new Error("empty");
    return { name, imageUrl, price, ok: true };
  } catch { return { ok: false }; }
}

/* ------------------------------------------------------------------ */
/* Atoms                                                                */
/* ------------------------------------------------------------------ */

function BrandMark({ size = 18 }) {
  const s = size;
  return (
    <span className="relative inline-block shrink-0" style={{ width: s, height: s }}>
      <span className="absolute rounded-full" style={{ left: 0, top: 0, width: s * 0.58, height: s * 0.58, background: COLORS.ink }} />
      <span className="absolute rounded-full" style={{ right: 0, bottom: 0, width: s * 0.58, height: s * 0.58, background: COLORS.ink }} />
    </span>
  );
}

function TopBar({ onHome }) {
  return (
    <div className="flex items-center justify-between px-5 sm:px-10 py-4" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
      <button onClick={onHome} className="flex items-center gap-2">
        <BrandMark />
        <span className="text-[15px] font-semibold" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>Compras</span>
      </button>
    </div>
  );
}

function BtnPrimary({ children, onClick, disabled, className = "" }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium text-white transition-opacity disabled:opacity-40 ${className}`}
      style={{ background: COLORS.ink, fontFamily: FONT_BODY }}
    >
      {children}
    </button>
  );
}
function BtnSecondary({ children, onClick, className = "" }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm transition-colors ${className}`}
      style={{ background: COLORS.panel, border: `1px solid ${COLORS.line}`, color: COLORS.ink, fontFamily: FONT_BODY }}
    >
      {children}
    </button>
  );
}
function IconBtn({ onClick, title, children, danger }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="w-7 h-7 flex items-center justify-center rounded-full transition-colors shrink-0"
      style={{ color: danger ? "#B3573C" : COLORS.inkSoft }}
      onMouseEnter={(e) => (e.currentTarget.style.background = COLORS.chipBg)}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      {children}
    </button>
  );
}
function CountBadge({ n }) {
  return (
    <span className="px-2 py-0.5 rounded-full text-xs" style={{ background: COLORS.chipBg, color: COLORS.inkSoft, fontFamily: FONT_BODY }}>{n}</span>
  );
}
function CategoryTag({ id }) {
  const c = catById(id);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: c.color }} />
      {c.label}
    </span>
  );
}
function StatusPill({ item, onChange }) {
  const st = statusById(item.status);
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs whitespace-nowrap"
        style={{ background: COLORS.chipBg, color: COLORS.ink, fontFamily: FONT_BODY }}
      >
        <span className="w-1.5 h-1.5 rounded-full" style={{ background: st.dot }} />
        {st.label}
        <ChevronDown size={11} style={{ color: COLORS.inkSoft }} />
      </button>
      {open && (
        <div className="absolute right-0 mt-1 rounded-xl shadow-lg z-10 overflow-hidden py-1" style={{ background: COLORS.panel, border: `1px solid ${COLORS.line}` }}>
          {STATUSES.map((s) => (
            <button
              key={s.id}
              onClick={() => { onChange(item.id, s.id); setOpen(false); }}
              className="flex items-center gap-2 w-full text-left px-3 py-1.5 text-xs hover:opacity-70 whitespace-nowrap"
              style={{ color: COLORS.ink, fontFamily: FONT_BODY }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.dot }} />
              {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Modal({ title, onClose, children, wide }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      style={{ background: "rgba(24,23,19,0.4)" }}
      onClick={onClose}
    >
      <div
        className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} rounded-2xl shadow-xl my-6`}
        style={{ background: COLORS.panel, border: `1px solid ${COLORS.line}` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
          <h3 style={{ fontFamily: FONT_BODY, color: COLORS.ink }} className="text-base font-semibold">{title}</h3>
          <IconBtn onClick={onClose} title="Cerrar"><X size={16} /></IconBtn>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
function Field({ label, children }) {
  return (
    <label className="block mb-3">
      <span className="block text-xs mb-1" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>{label}</span>
      {children}
    </label>
  );
}
const inputStyle = { fontFamily: FONT_BODY, border: `1px solid ${COLORS.line}`, background: "#fff", color: COLORS.ink };
const inputClass = "w-full px-3 py-2 rounded-lg text-sm outline-none focus:ring-2";
const microLabel = { fontFamily: FONT_BODY, color: COLORS.inkFaint, letterSpacing: "0.04em", textTransform: "uppercase", fontSize: "10px" };

/* Columns shared between header row and item rows */
const GRID_COLS = "56px minmax(160px,2.2fr) minmax(120px,1.1fr) minmax(100px,1fr) 60px minmax(80px,0.9fr) minmax(80px,0.9fr) minmax(90px,0.9fr) minmax(120px,1fr) 64px";

/* ------------------------------------------------------------------ */
/* Project list screen                                                 */
/* ------------------------------------------------------------------ */

function ProjectListScreen({ projects, onOpen, onCreate, onDelete }) {
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [budget, setBudget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);

  const submit = () => {
    if (!name.trim()) return;
    onCreate({ name: name.trim(), targetBudget: budget ? parseFloat(budget) : null, deadlineDate: deadline || null });
    setName(""); setBudget(""); setDeadline(""); setShowNew(false);
  };

  return (
    <div className="min-h-screen" style={{ background: COLORS.bg }}>
      <TopBar onHome={() => {}} />

      <div className="max-w-5xl mx-auto px-5 sm:px-10 pt-12 pb-8">
        <h1 style={{ fontFamily: FONT_DISPLAY, color: COLORS.ink }} className="text-5xl sm:text-6xl leading-[1.05] mb-4">
          Presupuestos<br className="hidden sm:block" /> &amp; compras
        </h1>
        <p style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }} className="max-w-md text-[15px] mb-6">
          Un tablero por proyecto para cargar cada producto, organizarlo por ambiente y ver cuándo hay que pedirlo y pagarlo.
        </p>
        <BtnPrimary onClick={() => setShowNew(true)}><Plus size={16} /> Nuevo proyecto</BtnPrimary>
      </div>

      <div className="max-w-5xl mx-auto px-5 sm:px-10 pb-16">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-sm font-semibold" style={{ color: COLORS.ink, fontFamily: FONT_BODY }}>Proyectos</span>
          <CountBadge n={projects.length} />
        </div>

        {projects.length === 0 ? (
          <div className="rounded-2xl p-10 text-center" style={{ border: `1px dashed ${COLORS.line}`, background: COLORS.panel }}>
            <PackageOpen className="mx-auto mb-3" size={26} style={{ color: COLORS.inkSoft }} />
            <p className="text-base font-semibold mb-1" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>Todavía no tenés proyectos</p>
            <p style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }} className="text-sm mb-4">Creá el primero para empezar a cargar compras.</p>
            <BtnPrimary onClick={() => setShowNew(true)}>Crear proyecto</BtnPrimary>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => {
              const pct = p.targetBudget ? Math.min(100, Math.round((p.total / p.targetBudget) * 100)) : null;
              const over = p.targetBudget && p.total > p.targetBudget;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl overflow-hidden cursor-pointer relative group transition-transform hover:-translate-y-0.5"
                  style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.07)" }}
                  onClick={() => onOpen(p.id)}
                >
                  <div style={{ height: 84, background: coverGradient(p.id) }} />
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-1.5">
                      <h3 className="text-[15px] font-semibold leading-tight pr-6" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>{p.name}</h3>
                      <IconBtn danger title="Eliminar proyecto" onClick={(e) => { e.stopPropagation(); setConfirmDelete(p.id); }}><Trash2 size={13} /></IconBtn>
                    </div>
                    <div className="flex items-center gap-2 text-xs mb-3" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>
                      <span>{p.itemCount || 0} ítems</span>
                      {p.deadlineDate && <span className="flex items-center gap-1"><Calendar size={11} /> {fmtDate(p.deadlineDate)}</span>}
                    </div>
                    <div className="text-2xl font-semibold mb-2" style={{ ...NUM, fontFamily: FONT_BODY, color: COLORS.ink }}>{fmtEUR(p.total)}</div>
                    {p.targetBudget ? (
                      <div>
                        <div className="h-1.5 rounded-full overflow-hidden mb-1" style={{ background: COLORS.chipBg }}>
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: over ? "#B3573C" : COLORS.ink }} />
                        </div>
                        <div className="text-xs" style={{ color: over ? "#B3573C" : COLORS.inkSoft, fontFamily: FONT_BODY }}>
                          {over ? "Supera el " : ""}presupuesto de {fmtEUR(p.targetBudget)}
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs" style={{ color: COLORS.inkFaint, fontFamily: FONT_BODY }}>Sin presupuesto objetivo</div>
                    )}
                  </div>

                  {confirmDelete === p.id && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4" style={{ background: "rgba(255,255,255,0.97)" }} onClick={(e) => e.stopPropagation()}>
                      <p className="text-sm text-center" style={{ color: COLORS.ink, fontFamily: FONT_BODY }}>¿Eliminar "{p.name}" y todas sus compras?</p>
                      <div className="flex gap-2">
                        <BtnSecondary onClick={() => setConfirmDelete(null)}>Cancelar</BtnSecondary>
                        <BtnPrimary onClick={() => { onDelete(p.id); setConfirmDelete(null); }}>Eliminar</BtnPrimary>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showNew && (
        <Modal title="Nuevo proyecto" onClose={() => setShowNew(false)}>
          <Field label="Nombre del proyecto">
            <input autoFocus className={inputClass} style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Reforma Ático Gràcia" />
          </Field>
          <Field label="Presupuesto objetivo (opcional, EUR)">
            <input type="number" min="0" className={inputClass} style={inputStyle} value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Ej: 25000" />
          </Field>
          <Field label="Fecha objetivo de obra / entrega (opcional)">
            <input type="date" className={inputClass} style={inputStyle} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </Field>
          <p className="text-xs mb-4" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>Esta fecha se usa para calcular cuándo hay que pedir cada producto según su tiempo de entrega.</p>
          <BtnPrimary onClick={submit} className="w-full justify-center">Crear proyecto</BtnPrimary>
        </Modal>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Item modal                                                          */
/* ------------------------------------------------------------------ */

function ItemModal({ initial, spaces, onSave, onClose, onAddSpace }) {
  const [url, setUrl] = useState(initial?.url || "");
  const [fetching, setFetching] = useState(false);
  const [fetchState, setFetchState] = useState(null);
  const [name, setName] = useState(initial?.name || "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl || "");
  const [category, setCategory] = useState(initial?.category || CATEGORIES[0].id);
  const [space, setSpace] = useState(initial?.space || spaces[0]);
  const [qty, setQty] = useState(initial?.qty ?? 1);
  const [price, setPrice] = useState(initial?.price ?? "");
  const [color, setColor] = useState(initial?.color || "");
  const [dimensions, setDimensions] = useState(initial?.dimensions || "");
  const [supplier, setSupplier] = useState(initial?.supplier || "");
  const [leadTime, setLeadTime] = useState(initial?.leadTimeDays ?? "");
  const [status, setStatus] = useState(initial?.status || "por_pedir");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [newSpace, setNewSpace] = useState("");

  const detect = async () => {
    if (!url.trim()) return;
    setFetching(true); setFetchState(null);
    const meta = await tryFetchMetadata(url.trim());
    setFetching(false);
    if (meta.ok) {
      if (meta.name && !name) setName(meta.name.slice(0, 120));
      if (meta.imageUrl) setImageUrl(meta.imageUrl);
      if (meta.price != null && !price) setPrice(meta.price);
      setFetchState("ok");
    } else setFetchState("fail");
  };

  const submit = () => {
    if (!name.trim()) return;
    onSave({
      id: initial?.id || uid(), url: url.trim(), name: name.trim(), imageUrl, category, space,
      qty: parseFloat(qty) || 1, price: parseFloat(price) || 0, color, dimensions, supplier,
      leadTimeDays: leadTime === "" ? null : parseInt(leadTime, 10), status, notes,
      addedAt: initial?.addedAt || todayStr(),
    });
  };

  return (
    <Modal title={initial ? "Editar producto" : "Añadir producto"} onClose={onClose} wide>
      <div className="grid sm:grid-cols-[1fr,1fr] gap-x-5">
        <div>
          <Field label="Link del producto">
            <div className="flex gap-2">
              <input className={inputClass} style={inputStyle} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
              <button onClick={detect} disabled={fetching || !url.trim()} className="px-3 rounded-lg text-xs font-medium shrink-0 flex items-center gap-1.5 disabled:opacity-50" style={{ background: COLORS.chipBg, color: COLORS.ink, fontFamily: FONT_BODY }}>
                {fetching ? <Loader2 size={14} className="animate-spin" /> : <LinkIcon size={14} />} Detectar
              </button>
            </div>
            {fetchState === "ok" && <span className="text-xs flex items-center gap-1 mt-1" style={{ color: "#4E9B6B", fontFamily: FONT_BODY }}><CheckCircle2 size={12} /> Datos detectados, revisá y completá lo que falte.</span>}
            {fetchState === "fail" && <span className="text-xs flex items-center gap-1 mt-1" style={{ color: "#C99A3E", fontFamily: FONT_BODY }}><AlertTriangle size={12} /> No se pudo detectar en este sitio — completá a mano.</span>}
          </Field>
          <Field label="Nombre del producto">
            <input className={inputClass} style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Silla Wishbone réplica" />
          </Field>
          <Field label="Imagen (URL, opcional)">
            <input className={inputClass} style={inputStyle} value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://.../imagen.jpg" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoría">
              <select className={inputClass} style={inputStyle} value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </Field>
            <Field label="Espacio">
              <select className={inputClass} style={inputStyle} value={space} onChange={(e) => setSpace(e.target.value)}>
                {spaces.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>
          <div className="flex gap-2 -mt-2 mb-3">
            <input className="flex-1 px-2 py-1.5 rounded-md text-xs" style={inputStyle} placeholder="Añadir espacio nuevo…" value={newSpace} onChange={(e) => setNewSpace(e.target.value)} />
            <button onClick={() => { if (newSpace.trim()) { onAddSpace(newSpace.trim()); setSpace(newSpace.trim()); setNewSpace(""); } }} className="px-2.5 rounded-md text-xs" style={{ background: COLORS.chipBg, color: COLORS.ink, fontFamily: FONT_BODY }}>+ añadir</button>
          </div>
        </div>
        <div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cantidad"><input type="number" min="1" className={inputClass} style={inputStyle} value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
            <Field label="Precio unitario (€)"><input type="number" min="0" step="0.01" className={inputClass} style={inputStyle} value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Color"><input className={inputClass} style={inputStyle} value={color} onChange={(e) => setColor(e.target.value)} placeholder="Ej: Verde salvia" /></Field>
            <Field label="Dimensiones"><input className={inputClass} style={inputStyle} value={dimensions} onChange={(e) => setDimensions(e.target.value)} placeholder='Ej: 180x90x75 cm' /></Field>
          </div>
          <Field label="Proveedor / tienda"><input className={inputClass} style={inputStyle} value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Ej: Kave Home" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tiempo de entrega (días)"><input type="number" min="0" className={inputClass} style={inputStyle} value={leadTime} onChange={(e) => setLeadTime(e.target.value)} placeholder="Ej: 30" /></Field>
            <Field label="Estado">
              <select className={inputClass} style={inputStyle} value={status} onChange={(e) => setStatus(e.target.value)}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Notas (opcional)"><textarea className={inputClass} style={{ ...inputStyle, minHeight: 60 }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Referencia, alternativa, medida a confirmar…" /></Field>
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-2 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
        <BtnSecondary onClick={onClose}>Cancelar</BtnSecondary>
        <BtnPrimary onClick={submit}>{initial ? "Guardar cambios" : "Añadir producto"}</BtnPrimary>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Item row (table style)                                              */
/* ------------------------------------------------------------------ */

function ColumnHeader() {
  return (
    <div className="hidden sm:grid items-center gap-3 px-3 py-2" style={{ gridTemplateColumns: GRID_COLS, borderBottom: `1px solid ${COLORS.line}` }}>
      <span></span>
      <span style={microLabel}>Producto</span>
      <span style={microLabel}>Color / medidas</span>
      <span style={microLabel}>Proveedor</span>
      <span style={microLabel}>Cant.</span>
      <span style={microLabel}>Precio ud.</span>
      <span style={microLabel}>Entrega</span>
      <span style={microLabel}>Total</span>
      <span style={microLabel}>Estado</span>
      <span></span>
    </div>
  );
}

function ItemRow({ item, onEdit, onDelete, onStatusChange }) {
  return (
    <div className="grid items-center gap-3 px-3 py-3" style={{ gridTemplateColumns: GRID_COLS, borderBottom: `1px solid ${COLORS.line}` }}>
      <div className="w-10 h-10 rounded-lg overflow-hidden flex items-center justify-center" style={{ background: COLORS.chipBg }}>
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
        ) : <ShoppingBag size={15} style={{ color: COLORS.inkSoft }} />}
      </div>

      <div className="min-w-0">
        {item.url ? (
          <a href={item.url} target="_blank" rel="noreferrer" className="text-sm font-medium hover:underline truncate block" style={{ color: COLORS.ink, fontFamily: FONT_BODY }}>{item.name}</a>
        ) : (
          <span className="text-sm font-medium block truncate" style={{ color: COLORS.ink, fontFamily: FONT_BODY }}>{item.name}</span>
        )}
        <CategoryTag id={item.category} />
      </div>

      <div className="text-xs truncate hidden sm:block" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>
        {[item.color, item.dimensions].filter(Boolean).join(" · ") || "—"}
      </div>

      <div className="text-xs truncate hidden sm:block" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>{item.supplier || "—"}</div>

      <div className="text-sm hidden sm:block" style={{ ...NUM, fontFamily: FONT_BODY, color: COLORS.ink }}>{item.qty}</div>

      <div className="text-sm hidden sm:block" style={{ ...NUM, fontFamily: FONT_BODY, color: COLORS.ink }}>{fmtEUR(item.price)}</div>

      <div className="text-xs hidden sm:flex items-center gap-1" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>
        {item.leadTimeDays != null ? <><Clock size={11} /> {item.leadTimeDays}d</> : "—"}
      </div>

      <div className="text-sm font-semibold" style={{ ...NUM, fontFamily: FONT_BODY, color: COLORS.ink }}>{fmtEUR(item.qty * item.price)}</div>

      <StatusPill item={item} onChange={onStatusChange} />

      <div className="flex gap-0.5 justify-end">
        <IconBtn title="Editar" onClick={() => onEdit(item)}><Pencil size={13} /></IconBtn>
        <IconBtn title="Eliminar" danger onClick={() => onDelete(item.id)}><Trash2 size={13} /></IconBtn>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Compras tab                                                         */
/* ------------------------------------------------------------------ */

function ComprasTab({ items, spaces, onEdit, onDelete, onStatusChange }) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState({});

  const filtered = items.filter((it) => {
    const q = query.toLowerCase();
    return !q || it.name.toLowerCase().includes(q) || (it.supplier || "").toLowerCase().includes(q);
  });
  const grouped = spaces.map((sp) => ({ space: sp, items: filtered.filter((it) => it.space === sp) })).filter((g) => g.items.length > 0);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl p-10 text-center mt-4" style={{ border: `1px dashed ${COLORS.line}`, background: COLORS.panel }}>
        <ShoppingBag className="mx-auto mb-3" size={24} style={{ color: COLORS.inkSoft }} />
        <p className="text-base font-semibold mb-1" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>Sin compras todavía</p>
        <p style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }} className="text-sm">Añadí el primer producto con el botón de arriba.</p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      <div className="relative mb-4 max-w-xs">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: COLORS.inkSoft }} />
        <input className="w-full pl-8 pr-3 py-2 rounded-full text-sm outline-none" style={inputStyle} placeholder="Buscar producto o proveedor…" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.06)" }}>
        {grouped.map(({ space, items: its }, gi) => {
          const total = its.reduce((s, it) => s + it.qty * it.price, 0);
          const isCollapsed = collapsed[space];
          return (
            <div key={space} style={{ borderTop: gi === 0 ? "none" : `1px solid ${COLORS.line}` }}>
              <button onClick={() => setCollapsed((c) => ({ ...c, [space]: !c[space] }))} className="w-full flex items-center justify-between px-4 py-3">
                <span className="flex items-center gap-2">
                  {isCollapsed ? <ChevronRight size={14} style={{ color: COLORS.inkSoft }} /> : <ChevronDown size={14} style={{ color: COLORS.inkSoft }} />}
                  <span className="text-sm font-semibold" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>{space}</span>
                  <CountBadge n={its.length} />
                </span>
                <span className="text-xs" style={{ ...NUM, color: COLORS.inkSoft, fontFamily: FONT_BODY }}>{fmtEUR(total)} total</span>
              </button>
              {!isCollapsed && (
                <div className="overflow-x-auto">
                  <div style={{ minWidth: 760 }}>
                    <ColumnHeader />
                    {its.map((it) => <ItemRow key={it.id} item={it} onEdit={onEdit} onDelete={onDelete} onStatusChange={onStatusChange} />)}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Resumen tab                                                         */
/* ------------------------------------------------------------------ */

function ResumenTab({ items, project }) {
  const total = items.reduce((s, it) => s + it.qty * it.price, 0);
  const bySpace = useMemo(() => {
    const map = {};
    items.forEach((it) => { map[it.space] = (map[it.space] || 0) + it.qty * it.price; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
  }, [items]);
  const byCategory = useMemo(() => {
    const map = {};
    items.forEach((it) => { map[it.category] = (map[it.category] || 0) + it.qty * it.price; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).map(([id, value]) => ({ name: catById(id).label, value, color: catById(id).color }));
  }, [items]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl p-10 text-center mt-4" style={{ border: `1px dashed ${COLORS.line}`, background: COLORS.panel }}>
        <p style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }} className="text-sm">Cargá productos para ver el resumen del presupuesto.</p>
      </div>
    );
  }
  const pct = project.targetBudget ? Math.min(150, Math.round((total / project.targetBudget) * 100)) : null;

  return (
    <div className="mt-4 space-y-5">
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="rounded-2xl p-5" style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.06)" }}>
          <p style={{ ...NUM, fontFamily: FONT_BODY, color: COLORS.ink }} className="text-3xl font-semibold mb-1">{fmtEUR(total)}</p>
          <p className="text-sm" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>Total del proyecto · {items.length} ítems</p>
        </div>
        <div className="rounded-2xl p-5" style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.06)" }}>
          {project.targetBudget ? (
            <>
              <p style={{ ...NUM, fontFamily: FONT_BODY, color: COLORS.ink }} className="text-3xl font-semibold mb-1">{fmtEUR(project.targetBudget)}</p>
              <p className="text-sm mb-2" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>Presupuesto objetivo</p>
              <div className="h-1.5 rounded-full overflow-hidden mb-1" style={{ background: COLORS.chipBg }}>
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: total > project.targetBudget ? "#B3573C" : COLORS.ink }} />
              </div>
              <p className="text-xs" style={{ color: total > project.targetBudget ? "#B3573C" : COLORS.inkSoft, fontFamily: FONT_BODY }}>
                {pct}% del presupuesto {total > project.targetBudget ? `· ${fmtEUR(total - project.targetBudget)} por encima` : "utilizado"}
              </p>
            </>
          ) : (
            <p className="text-sm" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>No definiste un presupuesto objetivo para este proyecto.</p>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-2xl p-5" style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.06)" }}>
          <p className="text-sm font-semibold mb-3" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>Por espacio</p>
          <div style={{ width: "100%", height: Math.max(160, bySpace.length * 34) }}>
            <ResponsiveContainer>
              <BarChart data={bySpace} layout="vertical" margin={{ left: 8, right: 20 }}>
                <CartesianGrid horizontal={false} stroke={COLORS.line} />
                <XAxis type="number" tick={{ fontSize: 11, fill: COLORS.inkSoft }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: COLORS.ink }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => fmtEUR(v)} contentStyle={{ fontFamily: FONT_BODY, fontSize: 12, border: `1px solid ${COLORS.line}`, borderRadius: 8 }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]} fill={COLORS.ink} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl p-5" style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.06)" }}>
          <p className="text-sm font-semibold mb-3" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>Por categoría</p>
          <div style={{ width: "100%", height: Math.max(160, byCategory.length * 34) }}>
            <ResponsiveContainer>
              <BarChart data={byCategory} layout="vertical" margin={{ left: 8, right: 20 }}>
                <CartesianGrid horizontal={false} stroke={COLORS.line} />
                <XAxis type="number" tick={{ fontSize: 11, fill: COLORS.inkSoft }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: COLORS.ink }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => fmtEUR(v)} contentStyle={{ fontFamily: FONT_BODY, fontSize: 12, border: `1px solid ${COLORS.line}`, borderRadius: 8 }} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>{byCategory.map((d, i) => <Cell key={i} fill={d.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cronograma tab                                                      */
/* ------------------------------------------------------------------ */

function CronogramaTab({ items, project, onEditDeadline }) {
  const [tmpDeadline, setTmpDeadline] = useState(project.deadlineDate || "");

  if (!project.deadlineDate) {
    return (
      <div className="rounded-2xl p-8 mt-4 max-w-md" style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.06)" }}>
        <p className="text-base font-semibold mb-2" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>Definí una fecha objetivo</p>
        <p className="text-sm mb-4" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>Con la fecha de obra o mudanza, y el tiempo de entrega de cada producto, puedo calcular cuándo hay que pedir cada compra.</p>
        <div className="flex gap-2">
          <input type="date" className={inputClass} style={inputStyle} value={tmpDeadline} onChange={(e) => setTmpDeadline(e.target.value)} />
          <BtnPrimary onClick={() => onEditDeadline(tmpDeadline)} disabled={!tmpDeadline}>Guardar</BtnPrimary>
        </div>
      </div>
    );
  }

  const today = new Date(todayStr() + "T00:00:00");
  const withDates = items.filter((it) => it.leadTimeDays != null).map((it) => {
    const orderBy = addDays(project.deadlineDate, -it.leadTimeDays);
    return { ...it, orderBy, daysLeft: daysBetween(orderBy, today) * -1 };
  }).sort((a, b) => a.orderBy - b.orderBy);
  const noDate = items.filter((it) => it.leadTimeDays == null);

  const buckets = [
    { key: "atrasado", label: "Atrasado", test: (d) => d < 0, dot: "#B3573C" },
    { key: "semana", label: "Esta semana", test: (d) => d >= 0 && d <= 7, dot: COLORS.dotAmber },
    { key: "mes", label: "Este mes", test: (d) => d > 7 && d <= 30, dot: COLORS.dotBlue },
    { key: "despues", label: "Más adelante", test: (d) => d > 30, dot: COLORS.dotGreen },
  ];

  return (
    <div className="mt-4">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <p className="text-sm flex items-center gap-1.5" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>
          <Calendar size={14} /> Fecha objetivo: <strong style={{ color: COLORS.ink }}>{fmtDate(project.deadlineDate)}</strong>
        </p>
        <input type="date" className="px-2 py-1 rounded-md text-xs" style={inputStyle} value={project.deadlineDate} onChange={(e) => onEditDeadline(e.target.value)} />
      </div>

      <div className="relative pl-5">
        <div className="absolute left-[7px] top-1 bottom-1 w-px" style={{ background: COLORS.line }} />
        {buckets.map((b) => {
          const its = withDates.filter((it) => b.test(it.daysLeft));
          if (its.length === 0) return null;
          return (
            <div key={b.key} className="mb-5">
              <div className="flex items-center gap-2 mb-2 relative">
                <div className="absolute -left-5 w-3 h-3 rounded-full" style={{ background: b.dot, border: `2px solid ${COLORS.bg}` }} />
                <span className="text-xs font-semibold uppercase tracking-wide" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>{b.label}</span>
                <span className="text-xs" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>({its.length})</span>
              </div>
              <div className="rounded-2xl overflow-hidden" style={{ background: COLORS.panel, boxShadow: "0 1px 3px rgba(24,23,19,0.06)" }}>
                {its.map((it, i) => (
                  <div key={it.id} className="flex items-center gap-3 px-4 py-3" style={{ borderTop: i === 0 ? "none" : `1px solid ${COLORS.line}` }}>
                    <span className="text-xs px-2 py-1 rounded-full shrink-0" style={{ ...NUM, background: COLORS.chipBg, color: COLORS.ink, fontFamily: FONT_BODY }}>{fmtDate(it.orderBy.toISOString().slice(0, 10))}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm truncate" style={{ color: COLORS.ink, fontFamily: FONT_BODY }}>{it.name}</p>
                      <p className="text-xs" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>{it.space} · entrega {it.leadTimeDays} días</p>
                    </div>
                    <span className="text-xs shrink-0" style={{ ...NUM, color: it.daysLeft < 0 ? "#B3573C" : COLORS.inkSoft, fontFamily: FONT_BODY }}>
                      {it.daysLeft < 0 ? `${Math.abs(it.daysLeft)}d atrasado` : `en ${it.daysLeft}d`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {noDate.length > 0 && (
        <div className="mt-5 rounded-xl p-4" style={{ background: COLORS.chipBg }}>
          <p className="text-xs flex items-center gap-1.5" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>
            <AlertTriangle size={13} /> {noDate.length} producto(s) sin tiempo de entrega cargado — no aparecen en la línea de tiempo.
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Project detail screen                                               */
/* ------------------------------------------------------------------ */

function ProjectDetailScreen({ project, items, spaces, onBack, onSaveItem, onDeleteItem, onStatusChange, onAddSpace, onUpdateProject }) {
  const [tab, setTab] = useState("compras");
  const [modalItem, setModalItem] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const total = items.reduce((s, it) => s + it.qty * it.price, 0);
  const openNew = () => { setModalItem(null); setShowModal(true); };
  const openEdit = (it) => { setModalItem(it); setShowModal(true); };
  const tabs = [{ id: "compras", label: "Compras" }, { id: "resumen", label: "Resumen" }, { id: "cronograma", label: "Cronograma" }];

  return (
    <div className="min-h-screen" style={{ background: COLORS.bg }}>
      <TopBar onHome={onBack} />
      <div className="px-4 sm:px-10 pt-5 pb-3 sticky top-0 z-20" style={{ background: COLORS.bg, borderBottom: `1px solid ${COLORS.line}` }}>
        <div className="max-w-5xl mx-auto">
          <button onClick={onBack} className="flex items-center gap-1.5 text-xs mb-3" style={{ color: COLORS.inkSoft, fontFamily: FONT_BODY }}>
            <ArrowLeft size={13} /> Proyectos <ChevronRight size={11} /> <span style={{ color: COLORS.ink }}>{project.name}</span>
          </button>
          <div className="flex items-start justify-between flex-wrap gap-3 mb-4">
            <div>
              <h1 className="text-2xl font-semibold" style={{ fontFamily: FONT_BODY, color: COLORS.ink }}>{project.name}</h1>
              <p className="text-sm mt-1" style={{ ...NUM, color: COLORS.inkSoft, fontFamily: FONT_BODY }}>{fmtEUR(total)} · {items.length} ítems</p>
            </div>
            <BtnPrimary onClick={openNew}><Plus size={16} /> Añadir producto</BtnPrimary>
          </div>
          <div className="flex gap-1">
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className="px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors"
                style={{ fontFamily: FONT_BODY, background: tab === t.id ? COLORS.ink : "transparent", color: tab === t.id ? "#fff" : COLORS.inkSoft }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-10 pb-16">
        {tab === "compras" && <ComprasTab items={items} spaces={spaces} onEdit={openEdit} onDelete={onDeleteItem} onStatusChange={onStatusChange} />}
        {tab === "resumen" && <ResumenTab items={items} project={project} />}
        {tab === "cronograma" && <CronogramaTab items={items} project={project} onEditDeadline={(d) => onUpdateProject({ ...project, deadlineDate: d })} />}
      </div>

      {showModal && (
        <ItemModal initial={modalItem} spaces={spaces} onAddSpace={onAddSpace} onClose={() => setShowModal(false)} onSave={(item) => { onSaveItem(item); setShowModal(false); }} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Root                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
  const [projects, setProjects] = useState(null);
  const [currentId, setCurrentId] = useState(null);
  const [items, setItems] = useState([]);
  const [spaces, setSpaces] = useState(DEFAULT_SPACES);
  const [loadingProject, setLoadingProject] = useState(false);

  useEffect(() => { (async () => { setProjects(await storageGet("projects", [])); })(); }, []);

  const persistProjects = useCallback(async (list) => { setProjects(list); await storageSet("projects", list); }, []);

  const openProject = async (id) => {
    setLoadingProject(true); setCurrentId(id);
    setItems(await storageGet(`items:${id}`, []));
    setSpaces(await storageGet(`spaces:${id}`, DEFAULT_SPACES));
    setLoadingProject(false);
  };
  const backToList = () => { setCurrentId(null); setItems([]); };

  const createProject = async ({ name, targetBudget, deadlineDate }) => {
    const p = { id: uid(), name, targetBudget, deadlineDate, total: 0, itemCount: 0, createdAt: todayStr() };
    await persistProjects([p, ...(projects || [])]);
  };
  const deleteProject = async (id) => {
    await persistProjects((projects || []).filter((p) => p.id !== id));
    await storageSet(`items:${id}`, []);
  };

  const recalcAndPersistItems = useCallback(async (newItems) => {
    setItems(newItems);
    await storageSet(`items:${currentId}`, newItems);
    const total = newItems.reduce((s, it) => s + it.qty * it.price, 0);
    const updated = (projects || []).map((p) => p.id === currentId ? { ...p, total, itemCount: newItems.length } : p);
    await persistProjects(updated);
  }, [currentId, projects, persistProjects]);

  const saveItem = (item) => {
    const exists = items.some((it) => it.id === item.id);
    recalcAndPersistItems(exists ? items.map((it) => (it.id === item.id ? item : it)) : [...items, item]);
  };
  const deleteItem = (id) => recalcAndPersistItems(items.filter((it) => it.id !== id));
  const changeStatus = (id, status) => recalcAndPersistItems(items.map((it) => (it.id === id ? { ...it, status } : it)));

  const addSpace = async (name) => {
    if (spaces.includes(name)) return;
    const next = [...spaces, name];
    setSpaces(next);
    await storageSet(`spaces:${currentId}`, next);
  };
  const updateProject = async (updated) => {
    await persistProjects((projects || []).map((p) => (p.id === updated.id ? updated : p)));
  };

  const fontImport = (
    <style>{`
      * { box-sizing: border-box; }
      body { margin: 0; }
    `}</style>
  );

  if (projects === null) {
    return <div className="min-h-screen flex items-center justify-center" style={{ background: COLORS.bg }}>{fontImport}<Loader2 className="animate-spin" style={{ color: COLORS.inkSoft }} /></div>;
  }

  const currentProject = (projects || []).find((p) => p.id === currentId);

  return (
    <div style={{ fontFamily: FONT_BODY }}>
      {fontImport}
      {!currentProject ? (
        <ProjectListScreen projects={projects} onOpen={openProject} onCreate={createProject} onDelete={deleteProject} />
      ) : loadingProject ? (
        <div className="min-h-screen flex items-center justify-center" style={{ background: COLORS.bg }}><Loader2 className="animate-spin" style={{ color: COLORS.inkSoft }} /></div>
      ) : (
        <ProjectDetailScreen project={currentProject} items={items} spaces={spaces} onBack={backToList} onSaveItem={saveItem} onDeleteItem={deleteItem} onStatusChange={changeStatus} onAddSpace={addSpace} onUpdateProject={updateProject} />
      )}
    </div>
  );
}
