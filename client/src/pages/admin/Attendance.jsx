import { useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { FiLogIn, FiLogOut } from "react-icons/fi";
import api, { getErrorMessage } from "../../services/api";
import useFetch from "../../hooks/useFetch";
import { formatPrice } from "../../utils/formatPrice";
import Modal from "../../components/common/Modal";
import Seo from "../../components/common/Seo";
import { PageHeader, Field, TableWrap, th, td, tr, Tabs, Skeleton, ErrorBox, Empty } from "../../components/admin/ui";

const month = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 7);
const time = (v) => (v ? new Date(v).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "—");
const hours = (a, b) => (a && b ? Math.round(((new Date(b) - new Date(a)) / 36e5) * 100) / 100 : null);
const LEAVE_STYLE = { pending: "bg-amber-100 text-amber-700", approved: "bg-green-100 text-green-700", rejected: "bg-red-100 text-red-700" };

function MyAttendance() {
  const [m, setM] = useState(month());
  const { data, loading, error, reload } = useFetch(() => api.get("/hr/attendance/me", { params: { month: m } }).then((r) => r.data), [m]);
  const leaves = useFetch(() => api.get("/hr/leaves/me").then((r) => r.data.leaves), []);
  const slips = useFetch(() => api.get("/hr/payroll/me").then((r) => r.data.records), []);
  const [busy, setBusy] = useState(false);
  const [leave, setLeave] = useState(null);

  const punch = async (kind) => {
    setBusy(true);
    try { await api.post(`/hr/attendance/${kind}`); toast.success(kind === "check-in" ? "Checked in" : "Checked out"); reload(); } catch (e) { toast.error(getErrorMessage(e)); } finally { setBusy(false); }
  };
  const submitLeave = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api.post("/hr/leaves", leave); toast.success("Leave requested"); setLeave(null); leaves.reload(); } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); }
  };
  const today = data?.today;

  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm text-gray-500">Today</p>
          <p className="text-lg font-semibold">{today ? (today.checkOut ? `Done: ${time(today.checkIn)} to ${time(today.checkOut)}` : `Checked in at ${time(today.checkIn)}`) : "You have not checked in yet"}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-primary" disabled={busy || Boolean(today)} onClick={() => punch("check-in")}><FiLogIn /> Check in</button>
          <button type="button" className="btn-dark" disabled={busy || !today || Boolean(today?.checkOut)} onClick={() => punch("check-out")}><FiLogOut /> Check out</button>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Month"><input className="input" type="month" value={m} max={month()} onChange={(e) => setM(e.target.value)} /></Field>
        {data && <p className="text-sm text-gray-500">{data.summary.days} days worked · {data.summary.hours} hours</p>}
        <button type="button" className="btn-dark btn-sm" onClick={() => setLeave({ from: "", to: "", type: "unpaid", reason: "" })}>Request leave</button>
      </div>
      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Skeleton /> : data.records.length === 0 ? <Empty title="No attendance this month" /> : (
        <TableWrap>
          <thead><tr><th className={th}>Date</th><th className={th}>In</th><th className={th}>Out</th><th className={th}>Hours</th></tr></thead>
          <tbody>{data.records.map((r) => <tr key={r._id} className={tr} style={{ borderColor: "var(--line)" }}><td className={td}>{r.date}</td><td className={td}>{time(r.checkIn)}</td><td className={td}>{time(r.checkOut)}</td><td className={td}>{hours(r.checkIn, r.checkOut) ?? "Open"}</td></tr>)}</tbody>
        </TableWrap>
      )}
      {leaves.data?.length > 0 && <div><h2 className="mb-2 font-semibold">My leave requests</h2><TableWrap><thead><tr><th className={th}>From</th><th className={th}>To</th><th className={th}>Type</th><th className={th}>Status</th></tr></thead><tbody>{leaves.data.map((l) => <tr key={l._id} className={tr} style={{ borderColor: "var(--line)" }}><td className={td}>{l.from}</td><td className={td}>{l.to}</td><td className={`${td} capitalize`}>{l.type}</td><td className={td}><span className={`badge capitalize ${LEAVE_STYLE[l.status]}`}>{l.status}</span></td></tr>)}</tbody></TableWrap></div>}
      {slips.data?.length > 0 && <div><h2 className="mb-2 font-semibold">My payslips</h2><TableWrap><thead><tr><th className={th}>Month</th><th className={th}>Base</th><th className={th}>Overtime</th><th className={th}>Bonus</th><th className={th}>Net pay</th></tr></thead><tbody>{slips.data.map((s) => <tr key={s._id} className={tr} style={{ borderColor: "var(--line)" }}><td className={td}>{s.month}</td><td className={td}>{formatPrice(s.baseSalary)}</td><td className={td}>{formatPrice(s.overtimePay)}</td><td className={td}>{formatPrice(s.bonuses)}</td><td className={`${td} font-semibold`}>{formatPrice(s.netPay)}</td></tr>)}</tbody></TableWrap></div>}
      <Modal open={Boolean(leave)} onClose={() => setLeave(null)} title="Request leave" size="sm">
        {leave && <form onSubmit={submitLeave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3"><Field label="From"><input className="input" type="date" required value={leave.from} onChange={(e) => setLeave({ ...leave, from: e.target.value })} /></Field><Field label="To"><input className="input" type="date" required min={leave.from} value={leave.to} onChange={(e) => setLeave({ ...leave, to: e.target.value })} /></Field></div>
          <Field label="Type"><select className="input" value={leave.type} onChange={(e) => setLeave({ ...leave, type: e.target.value })}><option value="unpaid">Unpaid</option><option value="paid">Paid</option><option value="sick">Sick</option></select></Field>
          <Field label="Reason"><input className="input" maxLength={200} value={leave.reason} onChange={(e) => setLeave({ ...leave, reason: e.target.value })} /></Field>
          <button className="btn-primary w-full" disabled={busy}>Send request</button>
        </form>}
      </Modal>
    </div>
  );
}

function TeamAttendance() {
  const [m, setM] = useState(month());
  const att = useFetch(() => api.get("/hr/attendance/team", { params: { month: m } }).then((r) => r.data.records), [m]);
  const leaves = useFetch(() => api.get("/hr/leaves").then((r) => r.data.leaves), []);
  const decide = async (id, decision) => {
    try { await api.put(`/hr/leaves/${id}/decision`, { decision }); toast.success(`Leave ${decision}d`); leaves.reload(); } catch (e) { toast.error(getErrorMessage(e)); }
  };
  return (
    <div className="space-y-5">
      <h2 className="font-semibold">Leave requests</h2>
      {leaves.error ? <ErrorBox message={leaves.error} onRetry={leaves.reload} /> : leaves.loading && !leaves.data ? <Skeleton rows={2} /> : leaves.data.length === 0 ? <Empty title="No leave requests" /> : (
        <TableWrap><thead><tr><th className={th}>Employee</th><th className={th}>From</th><th className={th}>To</th><th className={th}>Type</th><th className={th}>Reason</th><th className={th}>Status</th></tr></thead>
          <tbody>{leaves.data.map((l) => <tr key={l._id} className={tr} style={{ borderColor: "var(--line)" }}><td className={`${td} font-medium`}>{l.user?.name}</td><td className={td}>{l.from}</td><td className={td}>{l.to}</td><td className={`${td} capitalize`}>{l.type}</td><td className={td}>{l.reason || "—"}</td>
            <td className={td}>{l.status === "pending" ? <span className="whitespace-nowrap"><button type="button" className="btn-primary btn-sm" onClick={() => decide(l._id, "approve")}>Approve</button> <button type="button" className="btn-danger btn-sm" onClick={() => decide(l._id, "reject")}>Reject</button></span> : <span className={`badge capitalize ${LEAVE_STYLE[l.status]}`}>{l.status}</span>}</td></tr>)}</tbody></TableWrap>
      )}
      <div className="flex items-end justify-between gap-3"><h2 className="font-semibold">Team attendance</h2><Field label="Month"><input className="input" type="month" value={m} max={month()} onChange={(e) => setM(e.target.value)} /></Field></div>
      {att.error ? <ErrorBox message={att.error} onRetry={att.reload} /> : att.loading && !att.data ? <Skeleton /> : att.data.length === 0 ? <Empty title="No attendance recorded" /> : (
        <TableWrap><thead><tr><th className={th}>Date</th><th className={th}>Employee</th><th className={th}>In</th><th className={th}>Out</th><th className={th}>Hours</th></tr></thead>
          <tbody>{att.data.map((r) => <tr key={r._id} className={tr} style={{ borderColor: "var(--line)" }}><td className={td}>{r.date}</td><td className={`${td} font-medium`}>{r.user?.name}</td><td className={td}>{time(r.checkIn)}</td><td className={td}>{time(r.checkOut)}</td><td className={td}>{hours(r.checkIn, r.checkOut) ?? "Open"}</td></tr>)}</tbody></TableWrap>
      )}
    </div>
  );
}

export default function Attendance() {
  const role = useSelector((state) => state.auth.user.role);
  const [tab, setTab] = useState("me");
  const isLead = ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(role);
  return (
    <div className="space-y-5">
      <Seo title="Attendance" />
      <PageHeader eyebrow="Team" title="Attendance and leave" subtitle="Check in and out, request leave and see your payslips." />
      {isLead && <Tabs value={tab} onChange={setTab} tabs={[{ value: "me", label: "My attendance" }, { value: "team", label: "My team" }]} />}
      {tab === "me" ? <MyAttendance /> : <TeamAttendance />}
    </div>
  );
}
