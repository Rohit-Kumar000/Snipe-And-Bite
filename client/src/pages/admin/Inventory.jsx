import { useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { FiPlus, FiSliders, FiAlertTriangle } from "react-icons/fi";
import api, { getErrorMessage } from "../../services/api";
import useFetch from "../../hooks/useFetch";
import useDebounce from "../../hooks/useDebounce";
import { formatPrice } from "../../utils/formatPrice";
import { formatDateTime } from "../../utils/formatDate";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Seo from "../../components/common/Seo";
import { PageHeader, Field, TableWrap, th, td, tr, Tabs, Skeleton, ErrorBox, Empty } from "../../components/admin/ui";

const UNITS = ["kg", "g", "l", "ml", "pcs", "pack", "box", "dozen"];
const blank = { name: "", sku: "", category: "General", unit: "pcs", reorderLevel: 0, unitCost: 0, openingQuantity: 0, supplier: "" };
const round = (n) => Math.round(n * 100) / 100;

function StockTab({ canManage }) {
  const [search, setSearch] = useState("");
  const [low, setLow] = useState(false);
  const [page, setPage] = useState(1);
  const q = useDebounce(search, 350);
  const { data, loading, error, reload } = useFetch(() => api.get("/inventory/stock", { params: { search: q, low: low || undefined, page } }).then((r) => r.data), [q, low, page]);
  const suppliers = useFetch(() => api.get("/inventory/suppliers").then((r) => r.data.suppliers), []);
  const [form, setForm] = useState(null);
  const [adjust, setAdjust] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event, run) => {
    event.preventDefault();
    setBusy(true);
    try { await run(); reload(); } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); }
  };
  const saveItem = (e) => submit(e, async () => {
    const body = { ...form, supplier: form.supplier || null };
    if (form._id) await api.put(`/inventory/stock/${form._id}`, body); else await api.post("/inventory/stock", body);
    toast.success("Saved");
    setForm(null);
  });
  const saveAdjust = (e) => submit(e, async () => {
    await api.post(`/inventory/stock/${adjust._id}/adjust`, { mode: adjust.mode, quantity: adjust.quantity, reason: adjust.reason, type: adjust.type });
    toast.success("Stock updated");
    setAdjust(null);
  });
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="space-y-4">
      {data && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card p-4"><p className="text-xs text-gray-500">Items tracked</p><p className="text-2xl font-bold">{data.summary.itemCount}</p></div>
          <div className="card p-4"><p className="text-xs text-gray-500">Low stock</p><p className={`text-2xl font-bold ${data.summary.lowStockCount ? "text-red-500" : ""}`}>{data.summary.lowStockCount}</p></div>
          <div className="card p-4"><p className="text-xs text-gray-500">Inventory value</p><p className="text-2xl font-bold">{formatPrice(data.summary.valuation)}</p></div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input className="input max-w-xs" placeholder="Search items" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} aria-label="Search stock" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={low} onChange={(e) => { setLow(e.target.checked); setPage(1); }} /> Low stock only</label>
        {canManage && <button type="button" className="btn-primary btn-sm ml-auto" onClick={() => setForm({ ...blank })}><FiPlus /> Add item</button>}
      </div>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : data.items.length === 0 ? <Empty title="No stock items" text={canManage ? "Add your first ingredient or packaging item." : "Nothing matches your search."} /> : (
        <TableWrap>
          <thead><tr><th className={th}>Item</th><th className={th}>Category</th><th className={th}>Quantity</th><th className={th}>Reorder at</th><th className={th}>Unit cost</th><th className={th}>Supplier</th>{canManage && <th className={th}><span className="sr-only">Actions</span></th>}</tr></thead>
          <tbody>{data.items.map((i) => (
            <tr key={i._id} className={tr} style={{ borderColor: "var(--line)" }}>
              <td className={`${td} font-medium`}>{i.name}{!i.isActive && <span className="badge ml-2 bg-gray-200 text-gray-700">Inactive</span>}</td>
              <td className={td}>{i.category}</td>
              <td className={td}><span className={i.isLow ? "font-semibold text-red-500" : ""}>{i.isLow && <FiAlertTriangle className="mr-1 inline" />}{round(i.quantity)} {i.unit}</span></td>
              <td className={td}>{i.reorderLevel} {i.unit}</td>
              <td className={td}>{formatPrice(i.unitCost)}</td>
              <td className={td}>{i.supplier?.name || "—"}</td>
              {canManage && <td className={`${td} whitespace-nowrap text-right`}>
                <button type="button" className="btn-dark btn-sm mr-1" onClick={() => setAdjust({ _id: i._id, name: i.name, unit: i.unit, mode: "add", quantity: "", reason: "", type: "adjustment" })}><FiSliders /> Adjust</button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ ...i, supplier: i.supplier?._id || "" })}>Edit</button>
              </td>}
            </tr>))}</tbody>
        </TableWrap>
      )}
      <Pagination page={data?.page || 1} pages={data?.pages} onChange={setPage} />

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? "Edit item" : "Add stock item"}>
        {form && <form onSubmit={saveItem} className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" className="sm:col-span-2"><input className="input" required value={form.name} onChange={set("name")} /></Field>
          <Field label="SKU (optional)"><input className="input" value={form.sku} onChange={set("sku")} /></Field>
          <Field label="Category"><input className="input" value={form.category} onChange={set("category")} /></Field>
          <Field label="Unit"><select className="input" value={form.unit} onChange={set("unit")}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
          <Field label="Reorder level" hint="You are alerted at or below this quantity"><input className="input" type="number" min="0" step="any" value={form.reorderLevel} onChange={set("reorderLevel")} /></Field>
          {!form._id && <Field label="Unit cost (₹)"><input className="input" type="number" min="0" step="any" value={form.unitCost} onChange={set("unitCost")} /></Field>}
          {!form._id && <Field label="Opening quantity"><input className="input" type="number" min="0" step="any" value={form.openingQuantity} onChange={set("openingQuantity")} /></Field>}
          <Field label="Supplier" className="sm:col-span-2"><select className="input" value={form.supplier} onChange={set("supplier")}><option value="">None</option>{(suppliers.data || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select></Field>
          {form._id && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>}
          <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? "Saving..." : "Save"}</button>
        </form>}
      </Modal>

      <Modal open={Boolean(adjust)} onClose={() => setAdjust(null)} title={`Adjust stock: ${adjust?.name || ""}`} size="sm">
        {adjust && <form onSubmit={saveAdjust} className="space-y-3">
          <div className="flex gap-2">{[["add", "Add"], ["remove", "Remove"], ["set", "Set to"]].map(([v, l]) => <button key={v} type="button" onClick={() => setAdjust({ ...adjust, mode: v })} className={`flex-1 rounded-full border py-2 text-sm font-semibold ${adjust.mode === v ? "border-brand bg-brand text-white" : ""}`} style={adjust.mode === v ? undefined : { borderColor: "var(--line-strong)" }}>{l}</button>)}</div>
          <Field label={`Quantity (${adjust.unit})`}><input className="input" type="number" min="0" step="any" required value={adjust.quantity} onChange={(e) => setAdjust({ ...adjust, quantity: e.target.value })} /></Field>
          {adjust.mode === "remove" && <Field label="Reason type"><select className="input" value={adjust.type} onChange={(e) => setAdjust({ ...adjust, type: e.target.value })}><option value="adjustment">Correction</option><option value="waste">Waste or spoilage</option></select></Field>}
          <Field label="Reason (required)"><input className="input" required maxLength={200} value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} /></Field>
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving..." : "Update stock"}</button>
        </form>}
      </Modal>
    </div>
  );
}

function MovementsTab() {
  const [page, setPage] = useState(1);
  const [type, setType] = useState("");
  const { data, loading, error, reload } = useFetch(() => api.get("/inventory/movements", { params: { type: type || undefined, page } }).then((r) => r.data), [type, page]);
  return (
    <div className="space-y-4">
      <select className="input max-w-xs" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="Filter by type">
        <option value="">All movements</option>{["purchase", "sale", "sale_reversal", "adjustment", "waste", "opening"].map((t) => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
      </select>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : data.movements.length === 0 ? <Empty title="No stock movements yet" text="Purchases, sales and adjustments appear here." /> : (
        <TableWrap>
          <thead><tr><th className={th}>When</th><th className={th}>Item</th><th className={th}>Type</th><th className={th}>Change</th><th className={th}>Balance</th><th className={th}>Note</th><th className={th}>By</th></tr></thead>
          <tbody>{data.movements.map((m) => (
            <tr key={m._id} className={tr} style={{ borderColor: "var(--line)" }}>
              <td className={`${td} whitespace-nowrap`}>{formatDateTime(m.createdAt)}</td><td className={`${td} font-medium`}>{m.stockItem?.name}</td>
              <td className={`${td} capitalize`}>{m.type.replace("_", " ")}</td>
              <td className={`${td} font-semibold ${m.quantityChange < 0 ? "text-red-500" : "text-green-600"}`}>{m.quantityChange > 0 ? "+" : ""}{round(m.quantityChange)} {m.stockItem?.unit}</td>
              <td className={td}>{round(m.balanceAfter)}</td><td className={td}>{m.note || "—"}</td><td className={td}>{m.by?.name || "System"}</td>
            </tr>))}</tbody>
        </TableWrap>
      )}
      <Pagination page={data?.page || 1} pages={data?.pages} onChange={setPage} />
    </div>
  );
}

export default function Inventory() {
  const role = useSelector((state) => state.auth.user.role);
  const [tab, setTab] = useState("stock");
  const canManage = ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(role);
  return (
    <div className="space-y-5">
      <Seo title="Inventory" />
      <PageHeader eyebrow="Operations" title="Inventory" subtitle="Stock levels update automatically from purchases and confirmed orders." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "stock", label: "Stock" }, { value: "movements", label: "Movement history" }]} />
      {tab === "stock" ? <StockTab canManage={canManage} /> : <MovementsTab />}
    </div>
  );
}
