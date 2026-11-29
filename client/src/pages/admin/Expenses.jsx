import { useState } from "react";
import toast from "react-hot-toast";
import { FiPlus } from "react-icons/fi";
import api, { getErrorMessage } from "../../services/api";
import useFetch from "../../hooks/useFetch";
import useDebounce from "../../hooks/useDebounce";
import { formatPrice } from "../../utils/formatPrice";
import { formatDate } from "../../utils/formatDate";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Seo from "../../components/common/Seo";
import { PageHeader, Field, TableWrap, th, td, tr, Skeleton, ErrorBox, Empty } from "../../components/admin/ui";

const today = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
const monthStart = () => `${today().slice(0, 8)}01`;
const label = (v) => v.replace("_", " ");

export default function Expenses() {
  const [filters, setFilters] = useState({ from: monthStart(), to: today(), category: "", search: "" });
  const [page, setPage] = useState(1);
  const q = useDebounce(filters.search, 350);
  const { data, loading, error, reload } = useFetch(() => api.get("/expenses", { params: { ...filters, search: q, page } }).then((r) => r.data), [filters.from, filters.to, filters.category, q, page]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const setF = (k) => (e) => { setFilters({ ...filters, [k]: e.target.value }); setPage(1); };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      if (form._id) await api.put(`/expenses/${form._id}`, form); else await api.post("/expenses", form);
      toast.success("Expense saved"); setForm(null); reload();
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); }
  };
  const remove = async (x) => {
    if (!window.confirm(`Delete "${x.title}"?`)) return;
    try { await api.delete(`/expenses/${x._id}`); toast.success("Expense deleted"); reload(); } catch (err) { toast.error(getErrorMessage(err)); }
  };

  return (
    <div className="space-y-5">
      <Seo title="Expenses" />
      <PageHeader eyebrow="Finance" title="Expenses" subtitle="Everyday costs such as rent, utilities and marketing. Salaries are tracked in Payroll.">
        <button type="button" className="btn-primary btn-sm" onClick={() => setForm({ title: "", category: data?.categories?.[0] || "other", amount: "", date: today(), paymentMethod: "cash", note: "" })}><FiPlus /> Add expense</button>
      </PageHeader>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input className="input" type="date" value={filters.from} max={filters.to} onChange={setF("from")} /></Field>
        <Field label="To"><input className="input" type="date" value={filters.to} min={filters.from} onChange={setF("to")} /></Field>
        <Field label="Category"><select className="input" value={filters.category} onChange={setF("category")}><option value="">All</option>{(data?.categories || []).map((c) => <option key={c} value={c} className="capitalize">{label(c)}</option>)}</select></Field>
        <Field label="Search"><input className="input" placeholder="Title" value={filters.search} onChange={setF("search")} /></Field>
      </div>
      {data && (
        <div className="flex flex-wrap gap-3">
          <div className="card px-4 py-3"><p className="text-xs text-gray-500">Total for this filter</p><p className="text-xl font-bold">{formatPrice(data.summary.total)}</p></div>
          {data.summary.byCategory.slice(0, 4).map((c) => <div key={c.category} className="card px-4 py-3"><p className="text-xs capitalize text-gray-500">{label(c.category)}</p><p className="text-lg font-semibold">{formatPrice(c.total)}</p></div>)}
        </div>
      )}
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : data.expenses.length === 0 ? <Empty title="No expenses in this period" text="Change the dates or add an expense." /> : (
        <TableWrap>
          <thead><tr><th className={th}>Date</th><th className={th}>Title</th><th className={th}>Category</th><th className={th}>Paid by</th><th className={th}>Amount</th><th className={th}>Recorded by</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{data.expenses.map((x) => (
            <tr key={x._id} className={tr} style={{ borderColor: "var(--line)" }}>
              <td className={`${td} whitespace-nowrap`}>{formatDate(x.date)}</td><td className={`${td} font-medium`}>{x.title}{x.note && <span className="block text-xs font-normal text-gray-500">{x.note}</span>}</td>
              <td className={`${td} capitalize`}>{label(x.category)}</td><td className={`${td} capitalize`}>{label(x.paymentMethod)}</td><td className={`${td} font-semibold`}>{formatPrice(x.amount)}</td><td className={td}>{x.createdBy?.name}</td>
              <td className={`${td} whitespace-nowrap text-right`}><button type="button" className="btn-ghost btn-sm" onClick={() => setForm({ ...x, date: x.date.slice(0, 10) })}>Edit</button><button type="button" className="btn-danger btn-sm ml-1" onClick={() => remove(x)}>Delete</button></td>
            </tr>))}</tbody>
        </TableWrap>
      )}
      <Pagination page={data?.page || 1} pages={data?.pages} onChange={setPage} />
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?._id ? "Edit expense" : "Add expense"} size="sm">
        {form && <form onSubmit={save} className="space-y-3">
          <Field label="Title"><input className="input" required maxLength={100} value={form.title} onChange={set("title")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount (₹)"><input className="input" type="number" min="0.01" step="any" required value={form.amount} onChange={set("amount")} /></Field>
            <Field label="Date"><input className="input" type="date" required max={today()} value={form.date} onChange={set("date")} /></Field>
            <Field label="Category"><select className="input capitalize" value={form.category} onChange={set("category")}>{(data?.categories || []).map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
            <Field label="Payment method"><select className="input capitalize" value={form.paymentMethod} onChange={set("paymentMethod")}>{(data?.methods || []).map((c) => <option key={c} value={c}>{label(c)}</option>)}</select></Field>
          </div>
          <Field label="Note"><input className="input" maxLength={300} value={form.note || ""} onChange={set("note")} /></Field>
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving..." : "Save expense"}</button>
        </form>}
      </Modal>
    </div>
  );
}
