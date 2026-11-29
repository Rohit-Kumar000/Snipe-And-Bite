import { useState } from "react";
import { useSelector } from "react-redux";
import { FiDownload } from "react-icons/fi";
import api from "../../services/api";
import useFetch from "../../hooks/useFetch";
import { formatPrice } from "../../utils/formatPrice";
import { downloadReport } from "../../utils/download";
import Seo from "../../components/common/Seo";
import { PageHeader, Field, TableWrap, th, td, tr, Tabs, Skeleton, ErrorBox, Empty } from "../../components/admin/ui";

const today = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
const TYPES = [
  { value: "summary", label: "Overview" }, { value: "revenue", label: "Revenue" }, { value: "expenses", label: "Expenses" },
  { value: "profit-loss", label: "Profit and loss" }, { value: "products", label: "Product profit" }, { value: "inventory", label: "Inventory value" }, { value: "payroll", label: "Payroll", superOnly: true },
];

export default function Reports() {
  const role = useSelector((state) => state.auth.user.role);
  const [range, setRange] = useState({ from: `${today().slice(0, 8)}01`, to: today() });
  const [type, setType] = useState("summary");
  const tabs = TYPES.filter((t) => !t.superOnly || role === "SUPER_ADMIN");
  const { data, loading, error, reload } = useFetch(() => api.get(`/reports/${type}`, { params: range }).then((r) => r.data.report), [type, range.from, range.to]);

  const money = (col, v, row) => (col.label.includes("₹") && typeof v === "number" && !String(row.line || "").includes("(%)") ? formatPrice(v) : v);

  return (
    <div className="space-y-5">
      <Seo title="Reports" />
      <PageHeader eyebrow="Finance" title="Reports" subtitle="Every figure is calculated from your orders, expenses, stock and payroll records.">
        {type !== "summary" && ["csv", "pdf"].map((f) => <button key={f} type="button" className="btn-dark btn-sm uppercase" onClick={() => downloadReport(type, range, f)}><FiDownload /> {f}</button>)}
      </PageHeader>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="From"><input className="input" type="date" value={range.from} max={range.to} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
        <Field label="To"><input className="input" type="date" value={range.to} min={range.from} max={today()} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
      </div>
      <Tabs value={type} onChange={setType} tabs={tabs} />
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading || !data ? <Skeleton rows={5} /> : data.type === "summary" ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[["Net revenue", data.pnl.netRevenue], ["Cost of goods", data.pnl.cogs], ["Gross profit", data.pnl.grossProfit], ["Operating expenses", data.pnl.expenses], ...(data.payrollIncluded ? [["Payroll paid", data.pnl.payroll]] : []), ["Net profit", data.pnl.netProfit], ["Inventory value", data.inventoryValue]].map(([l, v]) => (
              <div key={l} className="card p-4"><p className="text-xs text-gray-500">{l}</p><p className={`text-2xl font-bold ${l === "Net profit" && v < 0 ? "text-red-500" : ""}`}>{formatPrice(v)}</p></div>))}
          </div>
          <p className="text-sm text-gray-500">{data.orders} orders · net margin {data.pnl.netMarginPct}%. Cost of goods uses the product costing you entered; products without costing count as zero cost.{!data.payrollIncluded && " Payroll is visible to the Super Admin only."}</p>
        </div>
      ) : data.rows.length === 0 ? <Empty title="No records for this period" text="Try a wider date range." /> : (
        <TableWrap>
          <thead><tr>{data.columns.map((c) => <th key={c.key} className={th}>{c.label}</th>)}</tr></thead>
          <tbody>{data.rows.map((r, i) => <tr key={i} className={tr} style={{ borderColor: "var(--line)" }}>{data.columns.map((c) => <td key={c.key} className={td}>{money(c, r[c.key], r)}</td>)}</tr>)}</tbody>
        </TableWrap>
      )}
    </div>
  );
}
