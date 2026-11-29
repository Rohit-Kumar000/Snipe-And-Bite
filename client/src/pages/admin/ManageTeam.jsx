/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { FiPlus, FiCopy } from "react-icons/fi";
import api, { getErrorMessage } from "../../services/api";
import { formatDateTime, timeAgo } from "../../utils/formatDate";
import { ROLE_LABELS, ROLE_STYLES } from "../../utils/roles";
import Avatar from "../../components/common/Avatar";
import Modal from "../../components/common/Modal";
import Pagination from "../../components/common/Pagination";
import Loader from "../../components/common/Loader";
import Seo from "../../components/common/Seo";
import PasswordInput from "../../components/common/PasswordInput";
import ActionMenu from "../../components/admin/ActionMenu";
import { getSocket } from "../../services/socket";

const CREATABLE = { SUPER_ADMIN: ["MANAGER", "ADMIN", "STAFF"], MANAGER: ["ADMIN", "STAFF"], ADMIN: ["STAFF"] };
const EMPTY = { name: "", email: "", phone: "", role: "STAFF", designation: "", reportsTo: "" };

// Employee accounts: create, change role, suspend, reset password and review activity.
// Everything here is checked again on the server by role and reporting hierarchy.
export default function ManageTeam() {
  const me = useSelector((state) => state.auth.user);
  const creatable = CREATABLE[me.role] || [];
  const isSuper = me.role === "SUPER_ADMIN";

  const [data, setData] = useState(null);

  // Online and offline follow the live connection, with no page refresh.
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;
    const onPresence = ({ userId, online, lastSeenAt }) =>
      setData((current) => (current ? { ...current, members: current.members.map((m) => (m._id === userId ? { ...m, online, lastSeenAt: lastSeenAt || m.lastSeenAt } : m)) } : current));
    socket.on("presence:update", onPresence);
    return () => socket.off("presence:update", onPresence);
  }, []);
  const [filters, setFilters] = useState({ search: "", role: "" });
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [supervisors, setSupervisors] = useState([]);
  const [busy, setBusy] = useState(false);

  const [action, setAction] = useState(null); // { type, member }
  const [confirmPassword, setConfirmPassword] = useState("");
  const [extra, setExtra] = useState({ reason: "", role: "STAFF", reportsTo: "" });
  const [editForm, setEditForm] = useState({ name: "", phone: "", designation: "" });
  const [linkInfo, setLinkInfo] = useState(null);
  const [activity, setActivity] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data: res } = await api.get("/team", { params: { ...filters, page, limit: 12 } });
      setData(res);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [filters, page]);

  useEffect(() => { load(); }, [load]);

  const loadSupervisors = useCallback(async (role) => {
    if ((me.role === "SUPER_ADMIN" && role === "MANAGER") || (me.role === "MANAGER" && role === "ADMIN") || (me.role === "ADMIN" && role === "STAFF")) { setSupervisors([]); return; }
    try {
      const { data: res } = await api.get("/team/supervisors", { params: { role } });
      setSupervisors(res.supervisors);
    } catch {
      setSupervisors([]);
    }
  }, [me.role]);

  useEffect(() => {
    if (createOpen) loadSupervisors(form.role);
  }, [createOpen, form.role, loadSupervisors]);

  useEffect(() => {
    if (action?.type === "role" && extra.role !== "MANAGER") loadSupervisors(extra.role);
  }, [action, extra.role, loadSupervisors]);

  const openCreate = () => {
    setForm({ ...EMPTY, role: creatable[creatable.length - 1] || "STAFF" });
    setCreateOpen(true);
  };

  const submitCreate = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data: res } = await api.post("/team", { ...form, reportsTo: form.reportsTo || undefined });
      setCreateOpen(false);
      toast.success(res.emailed ? "Account created and invitation emailed" : "Account created");
      if (res.setupUrl) setLinkInfo({ name: res.member.name, url: res.setupUrl });
      load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const closeAction = () => { setAction(null); setConfirmPassword(""); setExtra({ reason: "", role: "STAFF", reportsTo: "" }); };

  const runAction = async (event) => {
    event.preventDefault();
    const { type, member } = action;
    setBusy(true);
    try {
      let res;
      if (type === "edit") res = await api.put(`/team/${member._id}`, { name: editForm.name, phone: editForm.phone, designation: editForm.designation });
      if (type === "suspend") res = await api.put(`/team/${member._id}/suspend`, { reason: extra.reason });
      if (type === "reactivate") res = await api.put(`/team/${member._id}/reactivate`);
      if (type === "force") res = await api.post(`/team/${member._id}/force-password-change`);
      if (type === "revoke") res = await api.post(`/team/${member._id}/revoke-sessions`);
      if (type === "reset") res = await api.post(`/team/${member._id}/reset-password`, { adminPassword: confirmPassword });
      if (type === "role") res = await api.put(`/team/${member._id}/role`, { role: extra.role, reportsTo: extra.reportsTo || undefined, adminPassword: confirmPassword });
      if (type === "reset" && res.data.setupUrl) setLinkInfo({ name: member.name, url: res.data.setupUrl });
      toast.success(type === "reset" && res.data.emailed ? "Reset link emailed" : "Done");
      closeAction();
      load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const openActivity = async (member) => {
    try {
      const { data: res } = await api.get(`/team/${member._id}/activity`);
      setActivity({ member, ...res });
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const needsPassword = action && ["reset", "role"].includes(action.type);
  const ACTION_TITLES = { edit: "Edit details", suspend: "Suspend account", reactivate: "Reactivate account", force: "Require password change", revoke: "Sign out all devices", reset: "Send password reset link", role: "Change role" };

  return (
    <div className="space-y-5">
      <Seo title="Team" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-choco">Team</h1>
          <p className="text-sm text-gray-500">
            {isSuper ? "Managers, Admins and Users across the business." : "People inside your reporting line."}
          </p>
        </div>
        {creatable.length > 0 && <button type="button" className="btn-primary" onClick={openCreate}><FiPlus /> Add team member</button>}
      </div>

      <div className="flex flex-wrap gap-3">
        <input className="input max-w-xs" placeholder="Search name, email, phone..." value={filters.search} onChange={(e) => { setFilters((f) => ({ ...f, search: e.target.value })); setPage(1); }} />
        <select className="input max-w-44" value={filters.role} onChange={(e) => { setFilters((f) => ({ ...f, role: e.target.value })); setPage(1); }}>
          <option value="">All roles</option>
          {["SUPER_ADMIN", "MANAGER", "ADMIN", "STAFF"].map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
      </div>

      {!data ? <Loader /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Person</th><th>Role</th><th>Reports to</th><th>Security</th><th>Login</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {data.members.length === 0 && <tr><td colSpan={6} className="py-10 text-center text-gray-500">No team members yet.</td></tr>}
              {data.members.map((m) => {
                const protectedAccount = m.role === "SUPER_ADMIN" || m._id === me._id;
                return (
                  <tr key={m._id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar user={m} size={36} />
                        <div className="min-w-0">
                          <p className="font-semibold text-choco">{m.name} {m.isBlocked && <span className="badge bg-red-100 text-red-700">Suspended</span>}</p>
                          <p className="truncate text-xs text-gray-500">{m.email}</p>
                          {m.designation && <p className="text-xs text-gray-400">{m.designation}</p>}
                        </div>
                      </div>
                    </td>
                    <td><span className={`badge ${ROLE_STYLES[m.role]}`}>{ROLE_LABELS[m.role]}</span></td>
                    <td className="text-sm text-gray-600">{m.reportsTo?.name || "-"}</td>
                    <td className="text-xs">
                      <span className={`badge ${m.twoFactorEnabled ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-700"}`}>2FA {m.twoFactorEnabled ? "on" : "off"}</span>
                      {m.mustChangePassword && <span className="badge ml-1 bg-amber-100 text-amber-700">Password pending</span>}
                    </td>
                    <td className="text-xs">
                      <span className="flex items-center gap-1.5 font-semibold" style={{ color: m.online ? "var(--color-leaf)" : "var(--muted)" }}><span className={`h-2 w-2 rounded-full ${m.online ? "bg-green-500" : "bg-gray-400"}`} />{m.online ? "Online" : "Offline"}</span>
                      <span className="mt-0.5 block text-gray-500">{m.lastLoginAt ? `Signed in ${timeAgo(m.lastLoginAt)}` : "Never signed in"}</span>
                    </td>
                    <td className="text-right">
                      {protectedAccount ? <span className="text-xs text-gray-400">Protected</span> : (
                        <ActionMenu label={`Actions for ${m.name}`} items={[
                          { label: "View activity", onClick: () => openActivity(m) },
                          { label: "Edit details", hidden: !isSuper, onClick: () => { setEditForm({ name: m.name || "", phone: m.phone || "", designation: m.designation || "" }); setAction({ type: "edit", member: m }); } },
                          { label: "Reactivate account", hidden: !isSuper || !m.isBlocked, onClick: () => setAction({ type: "reactivate", member: m }) },
                          { label: "Suspend account", hidden: !isSuper || m.isBlocked, danger: true, onClick: () => setAction({ type: "suspend", member: m }) },
                          { label: "Reset password", hidden: !isSuper, onClick: () => setAction({ type: "reset", member: m }) },
                          { label: "Force password change", hidden: !isSuper, onClick: () => setAction({ type: "force", member: m }) },
                          { label: "Sign out everywhere", onClick: () => setAction({ type: "revoke", member: m }) },
                          { label: "Change role", hidden: !isSuper, onClick: () => { setExtra((x) => ({ ...x, role: m.role === "STAFF" ? "ADMIN" : "STAFF" })); setAction({ type: "role", member: m }); } },
                        ]} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add team member">
        <form onSubmit={submitCreate} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Full name</label><input className="input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required /></div>
          <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required /></div>
          <div><label className="label">Mobile (optional)</label><input className="input" inputMode="numeric" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))} /></div>
          <div>
            <label className="label">Role</label>
            <select className="input" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value, reportsTo: "" }))}>
              {creatable.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </div>
          <div><label className="label">Designation</label><input className="input" value={form.designation} onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))} placeholder="e.g. Kitchen lead" /></div>
          {!((me.role === "SUPER_ADMIN" && form.role === "MANAGER") || (me.role === "MANAGER" && form.role === "ADMIN") || (me.role === "ADMIN" && form.role === "STAFF")) && (
            <div className="sm:col-span-2">
              <label className="label">Reports to</label>
              <select className="input" value={form.reportsTo} onChange={(e) => setForm((f) => ({ ...f, reportsTo: e.target.value }))} required={!(me.role === "SUPER_ADMIN" && form.role === "MANAGER") && !(me.role === "MANAGER" && form.role === "ADMIN") && !(me.role === "ADMIN" && form.role === "STAFF")}>
                <option value="">{me.role === "SUPER_ADMIN" && form.role === "MANAGER" ? "Me" : me.role === "MANAGER" && form.role === "ADMIN" ? "Me" : me.role === "ADMIN" && form.role === "STAFF" ? "Me" : "Choose a supervisor"}</option>
                {supervisors.map((s) => <option key={s._id} value={s._id}>{s.name} ({ROLE_LABELS[s.role]})</option>)}
              </select>
              <p className="mt-1 text-xs text-gray-500">{form.role === "MANAGER" ? "A manager reports to the Super Admin." : form.role === "ADMIN" ? "An Admin reports to a Manager." : "Users report to an Admin."}</p>
            </div>
          )}
          <p className="text-xs text-gray-500 sm:col-span-2">No password is created. The person receives a one-time link to choose their own password.</p>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button type="button" className="btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Creating..." : "Create account"}</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(action)} onClose={closeAction} title={action ? ACTION_TITLES[action.type] : ""} size="sm">
        {action && (
          <form onSubmit={runAction} className="space-y-4">
            <p className="text-sm text-gray-600">
              {action.type === "revoke" && `Sign ${action.member.name} out of every device now.`}
              {action.type === "force" && `${action.member.name} must set a new password at the next request.`}
              {action.type === "reactivate" && `Allow ${action.member.name} to sign in again.`}
              {action.type === "suspend" && `${action.member.name} will be signed out immediately and cannot sign in.`}
              {action.type === "reset" && `A one-time link is created for ${action.member.name}. Existing sessions are closed. You never see their password.`}
              {action.type === "role" && `Changing the role signs ${action.member.name} out of every device. Their own team must be reassigned first.`}
            </p>
            {action.type === "edit" && (
              <>
                <div><label className="label">Full name</label><input className="input" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} required /></div>
                <div><label className="label">Mobile (optional)</label><input className="input" inputMode="numeric" value={editForm.phone} onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))} /></div>
                <div><label className="label">Designation</label><input className="input" value={editForm.designation} onChange={(e) => setEditForm((f) => ({ ...f, designation: e.target.value }))} placeholder="e.g. Kitchen lead" /></div>
              </>
            )}
            {action.type === "suspend" && <input className="input" placeholder="Reason (optional)" value={extra.reason} onChange={(e) => setExtra((x) => ({ ...x, reason: e.target.value }))} />}
            {action.type === "role" && (
              <>
                <select className="input" value={extra.role} onChange={(e) => setExtra((x) => ({ ...x, role: e.target.value, reportsTo: "" }))}>
                  {["MANAGER", "ADMIN", "STAFF"].filter((r) => r !== action.member.role).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
                {extra.role !== "MANAGER" && (
                  <select className="input" value={extra.reportsTo} onChange={(e) => setExtra((x) => ({ ...x, reportsTo: e.target.value }))} required>
                    <option value="">Reports to...</option>
                    {supervisors.map((s) => <option key={s._id} value={s._id}>{s.name} ({ROLE_LABELS[s.role]})</option>)}
                  </select>
                )}
              </>
            )}
            {needsPassword && <PasswordInput placeholder="Confirm with your password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required autoComplete="current-password" />}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={closeAction}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={busy}>{busy ? "Please wait..." : "Confirm"}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(linkInfo)} onClose={() => setLinkInfo(null)} title="One-time setup link" size="md">
        {linkInfo && (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">Email is not configured, so the link was not sent. Share this link privately with {linkInfo.name}. It works once and expires in 24 hours. It will not be shown again.</p>
            <code className="block break-all rounded-lg p-3 text-xs" style={{ background: "var(--surface-2)", color: "var(--ink)" }}>{linkInfo.url}</code>
            <button type="button" className="btn-primary btn-sm" onClick={async () => { await navigator.clipboard.writeText(linkInfo.url); toast.success("Link copied"); }}><FiCopy /> Copy link</button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(activity)} onClose={() => setActivity(null)} title={activity ? `${activity.member.name} - activity` : ""} size="lg">
        {activity && (
          <div className="space-y-5">
            <div>
              <h4 className="mb-2 font-sans text-sm font-semibold text-choco">Active sessions ({activity.sessions.length})</h4>
              {activity.sessions.length === 0 ? <p className="text-sm text-gray-500">Not signed in anywhere.</p> : (
                <ul className="space-y-1 text-sm text-gray-600">{activity.sessions.map((s) => <li key={s._id}>{s.device} - {s.ip} - active {timeAgo(s.lastSeenAt)}</li>)}</ul>
              )}
            </div>
            <div>
              <h4 className="mb-2 font-sans text-sm font-semibold text-choco">Recent history</h4>
              {activity.history.length === 0 ? <p className="text-sm text-gray-500">Nothing recorded yet.</p> : (
                <ul className="divide-y divide-black/5 text-sm">
                  {activity.history.map((h) => (
                    <li key={h._id} className="py-2"><span className="badge bg-brand/10 text-brand">{h.action.replaceAll("_", " ").toLowerCase()}</span> <span className="text-gray-600">{h.summary}</span> <span className="text-xs text-gray-400">{formatDateTime(h.createdAt)}</span></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
