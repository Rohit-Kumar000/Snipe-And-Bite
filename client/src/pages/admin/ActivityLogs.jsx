import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../../services/api";
import { formatDateTime } from "../../utils/formatDate";
import { ROLE_LABELS } from "../../utils/roles";
import Pagination from "../../components/common/Pagination";
import Loader from "../../components/common/Loader";
import Seo from "../../components/common/Seo";
import { useSelector } from "react-redux";

const SCOPE_TEXT = {
  SUPER_ADMIN: "You can see the activity of every user.",
  ADMIN: "You can see your own activity and the activity of everyone in your team.",
  MANAGER: "You can see your own activity and the activity of everyone in your team.",
  STAFF: "You can see your own activity.",
};

// Read-only audit trail. Records cannot be edited or deleted from the application.
export default function ActivityLogs() {
  const role = useSelector((state) => state.auth.user.role);
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({ action: "", q: "" });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try {
      const { data: res } = await api.get("/audit-logs", { params: { ...filters, page, limit: 25 } });
      setData(res);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }, [filters, page]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <Seo title="Activity logs" />
      <div>
        <h1 className="text-2xl font-bold text-choco">Activity logs</h1>
        <p className="text-sm text-gray-500">{SCOPE_TEXT[role]} Records are permanent.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input className="input max-w-xs" placeholder="Search description..." value={filters.q} onChange={(e) => { setFilters((f) => ({ ...f, q: e.target.value })); setPage(1); }} />
        <select className="input max-w-xs" value={filters.action} onChange={(e) => { setFilters((f) => ({ ...f, action: e.target.value })); setPage(1); }}>
          <option value="">All actions</option>
          {(data?.actions || []).map((a) => <option key={a} value={a}>{a.replaceAll("_", " ").toLowerCase()}</option>)}
        </select>
      </div>

      {!data ? <Loader /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Details</th><th>IP</th></tr></thead>
            <tbody>
              {data.logs.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-gray-500">No activity recorded yet.</td></tr>}
              {data.logs.map((log) => (
                <tr key={log._id}>
                  <td className="whitespace-nowrap text-xs text-gray-500">{formatDateTime(log.createdAt)}</td>
                  <td>
                    <p className="font-medium text-choco">{log.actorName || "Unknown"}</p>
                    <p className="text-xs text-gray-500">{ROLE_LABELS[log.actorRole] || ""}</p>
                  </td>
                  <td><span className="badge bg-brand/10 text-brand">{log.action.replaceAll("_", " ").toLowerCase()}</span></td>
                  <td className="max-w-sm text-gray-600">{log.summary}</td>
                  <td className="text-xs text-gray-500">{log.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
    </div>
  );
}
