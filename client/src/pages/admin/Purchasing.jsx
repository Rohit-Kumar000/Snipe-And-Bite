import { useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import api, { getErrorMessage } from "../../services/api";
import useFetch from "../../hooks/useFetch";
import { formatPrice } from "../../utils/formatPrice";
import { formatDate } from "../../utils/formatDate";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Seo from "../../components/common/Seo";
import { PageHeader, Field, TableWrap, th, td, tr, Tabs, Skeleton, ErrorBox, Empty } from "../../components/admin/ui";

const STATUS_STYLE = { draft: "bg-gray-200 text-gray-700", ordered: "bg-blue-100 text-blue-700", partially_received: "bg-amber-100 text-amber-700", received: "bg-green-100 text-green-700", cancelled: "bg-red-100 text-red-700" };
const blankSupplier = { name: "", contactName: "", phone: "", email: "", address: "", gstin: "", notes: "" };

function Suppliers() {
  const { data, loading, error, reload } = useFetch(() => api.get("/inventory/suppliers", { params: { all: true } }).then((r) => r.data.suppliers), []);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      if (form._id) await api.put(`/inventory/suppliers/${form._id}`, form); else await api.post("/inventory/suppliers", form);
      toast.success("Supplier saved"); setForm(null); reload();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); }
  };
  const remove = async (s) => {
    if (!window.confirm(`Remove ${s.name}?`)) return;
    try { const { data: res } = await api.delete(`/inventory/suppliers/${s._id}`); toast.success(res.message || "Supplier removed"); reload(); } catch (err) { toast.error(getErrorMessage(err)); }
  };
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><button type="button" className="btn-primary btn-sm" onClick={() => setForm({ ...blankSupplier })}><FiPlus /> Add supplier</button></div>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : data.length === 0 ? <Empty title="No suppliers yet" text="Add the vendors you buy ingredients and packaging from." /> : (
        <TableWrap>
          <thead><tr><th className={th}>Supplier</th><th className={th}>Contact</th><th className={th}>Phone</th><th className={th}>Email</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{data.map((s) => (
            <tr key={s._id} className={tr} style={{ borderColor: "var(--line)" }}>
              <td className={`${td} font-medium`}>{s.name}</td><td className={td}>{s.contactName || "—"}</td>
              <td className={td}>{s.phone ? <a className="hover:text-brand" href={`tel:${s.phone}`}>{s.phone}</a> : "—"}</td>
              <td className={td}>{s.email ? <a className="hover:text-brand" href={`mailto:${s.email}`}>{s.email}</a> : "—"}</td>
              <td className={td}><span className={`badge ${s.isActive ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-700"}`}>{s.isActive ? "Active" : "Inactive"}</span></td>
              <td className={`${td} whitespace-nowrap text-right`}><button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ ...blankSupplier, ...s })}>Edit</button><button type="button" className="btn-danger btn-sm ml-1" onClick={() => remove(s)}>Remove</button></td>
            </tr>))}</tbody>
        </TableWrap>
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? "Edit supplier" : "Add supplier"}>
        {form && <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <Field label="Business name" className="sm:col-span-2"><input className="input" required value={form.name} onChange={set("name")} /></Field>
          <Field label="Contact person"><input className="input" value={form.contactName} onChange={set("contactName")} /></Field>
          <Field label="Phone"><input className="input" type="tel" value={form.phone} onChange={set("phone")} /></Field>
          <Field label="Email"><input className="input" type="email" value={form.email} onChange={set("email")} /></Field>
          <Field label="GSTIN"><input className="input" value={form.gstin} onChange={set("gstin")} /></Field>
          <Field label="Address" className="sm:col-span-2"><input className="input" value={form.address} onChange={set("address")} /></Field>
          <Field label="Notes" className="sm:col-span-2"><input className="input" value={form.notes} onChange={set("notes")} /></Field>
          <button className="btn-primary sm:col-span-2" disabled={busy}>{busy ? "Saving..." : "Save supplier"}</button>
        </form>}
      </Modal>
    </div>
  );
}

function Orders() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const { data, loading, error, reload } = useFetch(() => api.get("/inventory/purchases", { params: { status: status || undefined, page } }).then((r) => r.data), [status, page]);
  const suppliers = useFetch(() => api.get("/inventory/suppliers").then((r) => r.data.suppliers), []);
  const stock = useFetch(() => api.get("/inventory/stock", { params: { limit: 100 } }).then((r) => r.data.items), []);
  const [form, setForm] = useState(null);
  const [view, setView] = useState(null);
  const [receive, setReceive] = useState({});
  const [busy, setBusy] = useState(false);

  const act = async (fn, ok) => { setBusy(true); try { await fn(); toast.success(ok); setForm(null); setView(null); reload(); } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); } };
  const lineSet = (i, k, v) => setForm({ ...form, items: form.items.map((l, n) => (n === i ? { ...l, [k]: v } : l)) });
  const total = form ? form.items.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0) : 0;
  const openView = async (id) => { const { data: res } = await api.get(`/inventory/purchases/${id}`); setView(res.purchase); setReceive({}); };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select className="input max-w-xs" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status"><option value="">All statuses</option>{Object.keys(STATUS_STYLE).map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
        <button type="button" className="btn-primary btn-sm ml-auto" onClick={() => setForm({ supplier: "", expectedDate: "", notes: "", items: [{ stockItem: "", quantity: "", unitCost: "" }] })}><FiPlus /> New purchase order</button>
      </div>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : data.purchases.length === 0 ? <Empty title="No purchase orders" text="Create one to record what you buy and add it to stock." /> : (
        <TableWrap>
          <thead><tr><th className={th}>PO number</th><th className={th}>Supplier</th><th className={th}>Date</th><th className={th}>Total</th><th className={th}>Status</th><th className={th}>Payment</th></tr></thead>
          <tbody>{data.purchases.map((p) => (
            <tr key={p._id} className={`${tr} cursor-pointer hover:bg-brand/5`} style={{ borderColor: "var(--line)" }} onClick={() => openView(p._id)}>
              <td className={`${td} font-medium text-brand`}>{p.poNumber}</td><td className={td}>{p.supplier?.name}</td><td className={td}>{formatDate(p.createdAt)}</td><td className={td}>{formatPrice(p.totalAmount)}</td>
              <td className={td}><span className={`badge capitalize ${STATUS_STYLE[p.status]}`}>{p.status.replace("_", " ")}</span></td><td className={`${td} capitalize`}>{p.paymentStatus}</td>
            </tr>))}</tbody>
        </TableWrap>
      )}
      <Pagination page={data?.page || 1} pages={data?.pages} onChange={setPage} />

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title="New purchase order" size="lg">
        {form && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act(() => api.post("/inventory/purchases", { ...form, submit: e.nativeEvent.submitter?.value === "order" }), "Purchase order saved"); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Supplier"><select className="input" required value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })}><option value="">Choose supplier</option>{(suppliers.data || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select></Field>
            <Field label="Expected delivery"><input className="input" type="date" value={form.expectedDate} onChange={(e) => setForm({ ...form, expectedDate: e.target.value })} /></Field>
          </div>
          {form.items.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_5.5rem_6.5rem_auto] items-end gap-2">
              <Field label={i === 0 ? "Item" : ""}><select className="input" required value={l.stockItem} onChange={(e) => lineSet(i, "stockItem", e.target.value)}><option value="">Choose item</option>{(stock.data || []).map((s) => <option key={s._id} value={s._id}>{s.name} ({s.unit})</option>)}</select></Field>
              <Field label={i === 0 ? "Qty" : ""}><input className="input" type="number" min="0" step="any" required value={l.quantity} onChange={(e) => lineSet(i, "quantity", e.target.value)} /></Field>
              <Field label={i === 0 ? "Cost (₹)" : ""}><input className="input" type="number" min="0" step="any" required value={l.unitCost} onChange={(e) => lineSet(i, "unitCost", e.target.value)} /></Field>
              <button type="button" className="btn-ghost btn-sm mb-1" disabled={form.items.length === 1} onClick={() => setForm({ ...form, items: form.items.filter((_, n) => n !== i) })} aria-label="Remove line"><FiTrash2 /></button>
            </div>))}
          <button type="button" className="btn-dark btn-sm" onClick={() => setForm({ ...form, items: [...form.items, { stockItem: "", quantity: "", unitCost: "" }] })}><FiPlus /> Add line</button>
          <Field label="Notes"><input className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1"><p className="font-semibold">Total: {formatPrice(total)}</p><div className="flex gap-2"><button value="draft" className="btn-dark" disabled={busy}>Save draft</button><button value="order" className="btn-primary" disabled={busy}>Place order</button></div></div>
        </form>}
      </Modal>

      <Modal open={Boolean(view)} onClose={() => setView(null)} title={view ? `${view.poNumber} · ${view.supplier?.name}` : ""} size="lg">
        {view && <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-sm"><span className={`badge capitalize ${STATUS_STYLE[view.status]}`}>{view.status.replace("_", " ")}</span><span>Payment: <b className="capitalize">{view.paymentStatus}</b></span><span className="ml-auto font-semibold">{formatPrice(view.totalAmount)}</span></div>
          <TableWrap>
            <thead><tr><th className={th}>Item</th><th className={th}>Ordered</th><th className={th}>Received</th><th className={th}>Cost</th>{["ordered", "partially_received"].includes(view.status) && <th className={th}>Receive now</th>}</tr></thead>
            <tbody>{view.items.map((l) => (
              <tr key={l._id} className={tr} style={{ borderColor: "var(--line)" }}><td className={td}>{l.name}</td><td className={td}>{l.quantity} {l.unit}</td><td className={td}>{l.receivedQuantity}</td><td className={td}>{formatPrice(l.unitCost)}</td>
                {["ordered", "partially_received"].includes(view.status) && <td className={td}><input className="input w-24" type="number" min="0" step="any" max={l.quantity - l.receivedQuantity} value={receive[l._id] ?? ""} onChange={(e) => setReceive({ ...receive, [l._id]: e.target.value })} placeholder={String(l.quantity - l.receivedQuantity)} /></td>}</tr>))}</tbody>
          </TableWrap>
          <div className="flex flex-wrap gap-2">
            {view.status === "draft" && <button type="button" className="btn-primary" disabled={busy} onClick={() => act(() => api.put(`/inventory/purchases/${view._id}/status`, { status: "ordered" }), "Order placed")}>Place order</button>}
            {["draft", "ordered"].includes(view.status) && <button type="button" className="btn-danger" disabled={busy} onClick={() => window.confirm("Cancel this purchase order?") && act(() => api.put(`/inventory/purchases/${view._id}/status`, { status: "cancelled" }), "Order cancelled")}>Cancel order</button>}
            {["ordered", "partially_received"].includes(view.status) && <button type="button" className="btn-primary" disabled={busy} onClick={() => {
              const items = view.items.filter((l) => l.quantity - l.receivedQuantity > 0).map((l) => ({ itemId: l._id, quantity: Number(receive[l._id] ?? (l.quantity - l.receivedQuantity)) })).filter((l) => l.quantity > 0);
              act(() => api.post(`/inventory/purchases/${view._id}/receive`, { items }), "Stock received and added");
            }}>Receive stock</button>}
            {["ordered", "partially_received", "received"].includes(view.status) && view.paymentStatus === "unpaid" && <button type="button" className="btn-dark" disabled={busy} onClick={() => act(() => api.put(`/inventory/purchases/${view._id}/pay`), "Marked as paid")}>Mark paid</button>}
          </div>
          {view.history?.length > 0 && <ul className="space-y-1 text-xs text-gray-500">{view.history.map((h, i) => <li key={i}>{formatDate(h.at)} · <span className="capitalize">{h.status.replace("_", " ")}</span>{h.by?.name ? ` by ${h.by.name}` : ""}</li>)}</ul>}
        </div>}
      </Modal>
    </div>
  );
}

export default function Purchasing() {
  const [tab, setTab] = useState("orders");
  return (
    <div className="space-y-5">
      <Seo title="Purchasing" />
      <PageHeader eyebrow="Operations" title="Suppliers and purchasing" subtitle="Receiving a purchase order adds stock and updates the average cost." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "orders", label: "Purchase orders" }, { value: "suppliers", label: "Suppliers" }]} />
      {tab === "orders" ? <Orders /> : <Suppliers />}
    </div>
  );
}
