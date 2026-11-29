import { useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import api, { getErrorMessage } from "../../services/api";
import useFetch from "../../hooks/useFetch";
import { formatPrice } from "../../utils/formatPrice";
import Modal from "../../components/common/Modal";
import Seo from "../../components/common/Seo";
import { PageHeader, Field, TableWrap, th, td, tr, Skeleton, ErrorBox, Empty } from "../../components/admin/ui";

export default function ProductCosting() {
  const { data, loading, error, reload } = useFetch(() => api.get("/inventory/costing").then((r) => r.data.products), []);
  const stock = useFetch(() => api.get("/inventory/stock", { params: { limit: 100 } }).then((r) => r.data.items), []);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);

  const open = (p) => setEdit({ _id: p._id, name: p.name, purchaseCost: p.costing?.purchaseCost || 0, packagingCost: p.costing?.packagingCost || 0, extraCost: p.costing?.extraCost || 0, ingredients: (p.costing?.ingredients || []).map((i) => ({ stockItem: i.stockItem?._id || i.stockItem, qty: i.qty })) });
  const setLine = (i, k, v) => setEdit({ ...edit, ingredients: edit.ingredients.map((l, n) => (n === i ? { ...l, [k]: v } : l)) });
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.put(`/inventory/costing/${edit._id}`, edit); toast.success("Costing saved"); setEdit(null); reload(); } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); }
  };
  const totals = data ? { revenue: data.reduce((s, p) => s + p.sellingPrice, 0), profit: data.reduce((s, p) => s + p.grossProfit, 0) } : null;

  return (
    <div className="space-y-5">
      <Seo title="Product costing" />
      <PageHeader eyebrow="Finance" title="Product costing and profit" subtitle="Cost per unit comes from ingredient quantities, current stock cost, packaging and extra costs." />
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton rows={6} /> : data.length === 0 ? <Empty title="No products" text="Add menu items first." /> : (
        <>
          <p className="text-sm text-gray-500">{data.length} products · average margin {totals.revenue ? Math.round((totals.profit / totals.revenue) * 1000) / 10 : 0}%. Products with no cost entered show a 100% margin until you add their costs.</p>
          <TableWrap>
            <thead><tr><th className={th}>Product</th><th className={th}>Category</th><th className={th}>Price</th><th className={th}>Cost</th><th className={th}>Profit</th><th className={th}>Margin</th><th className={th}><span className="sr-only">Edit</span></th></tr></thead>
            <tbody>{data.map((p) => (
              <tr key={p._id} className={tr} style={{ borderColor: "var(--line)" }}>
                <td className={`${td} font-medium`}>{p.name}</td><td className={td}>{p.category}</td><td className={td}>{formatPrice(p.sellingPrice)}</td><td className={td}>{formatPrice(p.totalCost)}</td>
                <td className={`${td} font-semibold ${p.grossProfit < 0 ? "text-red-500" : "text-green-600"}`}>{formatPrice(p.grossProfit)}</td><td className={td}>{p.marginPct}%</td>
                <td className={`${td} text-right`}><button type="button" className="btn-dark btn-sm" onClick={() => open(p)}>Edit costs</button></td>
              </tr>))}</tbody>
          </TableWrap>
        </>
      )}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Costs: ${edit?.name || ""}`} size="lg">
        {edit && <form onSubmit={save} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Purchase cost (₹)" hint="For items you buy ready made"><input className="input" type="number" min="0" step="any" value={edit.purchaseCost} onChange={(e) => setEdit({ ...edit, purchaseCost: e.target.value })} /></Field>
            <Field label="Packaging (₹)"><input className="input" type="number" min="0" step="any" value={edit.packagingCost} onChange={(e) => setEdit({ ...edit, packagingCost: e.target.value })} /></Field>
            <Field label="Other costs (₹)"><input className="input" type="number" min="0" step="any" value={edit.extraCost} onChange={(e) => setEdit({ ...edit, extraCost: e.target.value })} /></Field>
          </div>
          <p className="text-sm font-semibold">Ingredients per unit</p>
          <p className="text-xs text-gray-500">These are also deducted from stock each time an order for this product is confirmed.</p>
          {edit.ingredients.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
              <select className="input" required value={l.stockItem} onChange={(e) => setLine(i, "stockItem", e.target.value)} aria-label="Ingredient"><option value="">Choose ingredient</option>{(stock.data || []).map((s) => <option key={s._id} value={s._id}>{s.name} ({s.unit}) · {formatPrice(s.unitCost)}</option>)}</select>
              <input className="input" type="number" min="0" step="any" required value={l.qty} onChange={(e) => setLine(i, "qty", e.target.value)} aria-label="Quantity" />
              <button type="button" className="btn-ghost btn-sm" onClick={() => setEdit({ ...edit, ingredients: edit.ingredients.filter((_, n) => n !== i) })} aria-label="Remove"><FiTrash2 /></button>
            </div>))}
          <button type="button" className="btn-dark btn-sm" onClick={() => setEdit({ ...edit, ingredients: [...edit.ingredients, { stockItem: "", qty: "" }] })}><FiPlus /> Add ingredient</button>
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving..." : "Save costing"}</button>
        </form>}
      </Modal>
    </div>
  );
}
