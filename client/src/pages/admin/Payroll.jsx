import { useState } from "react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../../services/api";
import useFetch from "../../hooks/useFetch";
import { formatPrice } from "../../utils/formatPrice";
import { ROLE_LABELS } from "../../utils/roles";
import { downloadReport } from "../../utils/download";
import Modal from "../../components/common/Modal";
import Seo from "../../components/common/Seo";
import { PageHeader, Field, TableWrap, th, td, tr, Tabs, Skeleton, ErrorBox, Empty } from "../../components/admin/ui";

const month = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 7);

function Structures() {
  const { data, loading, error, reload } = useFetch(() => api.get("/hr/payroll/structures").then((r) => r.data.employees), []);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.put(`/hr/payroll/structures/${edit._id}`, edit.form); toast.success("Salary terms saved"); setEdit(null); reload(); } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setEdit({ ...edit, form: { ...edit.form, [k]: e.target.value } });
  return (
    <>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : (
        <TableWrap><thead><tr><th className={th}>Employee</th><th className={th}>Role</th><th className={th}>Monthly salary</th><th className={th}>Days / hours</th><th className={th}>Overtime</th><th className={th}><span className="sr-only">Edit</span></th></tr></thead>
          <tbody>{data.map((e) => <tr key={e._id} className={tr} style={{ borderColor: "var(--line)" }}>
            <td className={`${td} font-medium`}>{e.name}</td><td className={td}>{ROLE_LABELS[e.role]}</td>
            <td className={td}>{e.structure ? formatPrice(e.structure.monthlyBase) : <span className="text-gray-500">Not set</span>}</td>
            <td className={td}>{e.structure ? `${e.structure.workingDays} days · ${e.structure.dailyHours} h` : "—"}</td><td className={td}>{e.structure ? `${e.structure.overtimeMultiplier}x` : "—"}</td>
            <td className={`${td} text-right`}><button type="button" className="btn-dark btn-sm" onClick={() => setEdit({ _id: e._id, name: e.name, form: { monthlyBase: e.structure?.monthlyBase ?? "", workingDays: e.structure?.workingDays ?? 26, dailyHours: e.structure?.dailyHours ?? 8, overtimeMultiplier: e.structure?.overtimeMultiplier ?? 1.5 } })}>{e.structure ? "Edit" : "Set salary"}</button></td></tr>)}</tbody></TableWrap>
      )}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Salary: ${edit?.name || ""}`} size="sm">
        {edit && <form onSubmit={save} className="space-y-3">
          <Field label="Monthly salary (₹)"><input className="input" type="number" min="0" step="any" required value={edit.form.monthlyBase} onChange={set("monthlyBase")} /></Field>
          <div className="grid grid-cols-3 gap-3"><Field label="Work days"><input className="input" type="number" min="1" max="31" value={edit.form.workingDays} onChange={set("workingDays")} /></Field><Field label="Hours/day"><input className="input" type="number" min="1" max="24" step="any" value={edit.form.dailyHours} onChange={set("dailyHours")} /></Field><Field label="OT rate"><input className="input" type="number" min="1" max="5" step="any" value={edit.form.overtimeMultiplier} onChange={set("overtimeMultiplier")} /></Field></div>
          <p className="text-xs text-gray-500">Overtime is paid for hours beyond the daily hours, at the hourly rate times the OT rate.</p>
          <button className="btn-primary w-full" disabled={busy}>Save</button>
        </form>}
      </Modal>
    </>
  );
}

function Runs() {
  const [m, setM] = useState(month());
  const { data, loading, error, reload } = useFetch(() => api.get("/hr/payroll", { params: { month: m } }).then((r) => r.data), [m]);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn, ok) => { setBusy(true); try { await fn(); toast.success(ok); setEdit(null); reload(); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); } };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Month"><input className="input" type="month" value={m} max={month()} onChange={(e) => setM(e.target.value)} /></Field>
        <button type="button" className="btn-primary btn-sm mb-1" disabled={busy} onClick={() => run(async () => { const { data: r } = await api.post("/hr/payroll/generate", { month: m }); toast(`${r.created} created, ${r.refreshed} refreshed`); }, "Payroll calculated")}>Calculate payroll</button>
        <button type="button" className="btn-dark btn-sm mb-1" onClick={() => downloadReport("payroll", { from: `${m}-01`, to: `${m}-28` }, "csv")}>Download CSV</button>
      </div>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : data.records.length === 0 ? <Empty title="No payroll for this month" text="Set salary terms first, then calculate payroll." /> : (
        <>
          <p className="text-sm text-gray-500">Total net pay {formatPrice(data.totals.netPay)} · overtime {formatPrice(data.totals.overtimePay)} · bonuses {formatPrice(data.totals.bonuses)}</p>
          <TableWrap><thead><tr><th className={th}>Employee</th><th className={th}>Days</th><th className={th}>Hours</th><th className={th}>Overtime</th><th className={th}>Bonus</th><th className={th}>Deductions</th><th className={th}>Net pay</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{data.records.map((r) => <tr key={r._id} className={tr} style={{ borderColor: "var(--line)" }}>
              <td className={`${td} font-medium`}>{r.user?.name}</td><td className={td}>{r.daysWorked}</td><td className={td}>{r.totalHours}</td><td className={td}>{formatPrice(r.overtimePay)}</td><td className={td}>{formatPrice(r.bonuses)}</td>
              <td className={td}>{formatPrice((r.unpaidLeaveDeduction || 0) + (r.otherDeductions || 0))}</td><td className={`${td} font-semibold`}>{formatPrice(r.netPay)}</td>
              <td className={td}><span className={`badge capitalize ${r.status === "paid" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>{r.status}</span></td>
              <td className={`${td} whitespace-nowrap text-right`}>{r.status === "draft" && <><button type="button" className="btn-ghost btn-sm" onClick={() => setEdit({ id: r._id, name: r.user?.name, bonuses: r.bonuses, otherDeductions: r.otherDeductions, note: r.note })}>Adjust</button><button type="button" className="btn-primary btn-sm ml-1" disabled={busy} onClick={() => window.confirm(`Mark ${r.user?.name}'s salary as paid?`) && run(() => api.put(`/hr/payroll/${r._id}/pay`), "Marked as paid")}>Pay</button></>}</td></tr>)}</tbody></TableWrap>
        </>
      )}
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Adjust: ${edit?.name || ""}`} size="sm">
        {edit && <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => api.put(`/hr/payroll/${edit.id}`, edit), "Payroll updated"); }}>
          <Field label="Bonus (₹)"><input className="input" type="number" min="0" step="any" value={edit.bonuses} onChange={(e) => setEdit({ ...edit, bonuses: e.target.value })} /></Field>
          <Field label="Other deductions (₹)"><input className="input" type="number" min="0" step="any" value={edit.otherDeductions} onChange={(e) => setEdit({ ...edit, otherDeductions: e.target.value })} /></Field>
          <Field label="Note"><input className="input" maxLength={200} value={edit.note || ""} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          <button className="btn-primary w-full" disabled={busy}>Save</button>
        </form>}
      </Modal>
    </div>
  );
}

export default function Payroll() {
  const [tab, setTab] = useState("runs");
  return (
    <div className="space-y-5">
      <Seo title="Payroll" />
      <PageHeader eyebrow="Team" title="Payroll" subtitle="Visible to the Super Admin only. Employees see their own paid payslips." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "runs", label: "Monthly payroll" }, { value: "structures", label: "Salary terms" }]} />
      {tab === "runs" ? <Runs /> : <Structures />}
    </div>
  );
}
