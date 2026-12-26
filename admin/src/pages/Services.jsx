import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "../firebase/firebase";

const statuses = ["Pending", "Confirmed", "Assigned", "In Progress", "Completed", "Cancelled"];
// Field names the mobile booking screen must use.
const fields = [
  ["customerName", "Customer"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["serviceType", "Service type"],
  ["productModel", "Product / model"],
  ["address", "Address"],
  ["preferredDate", "Preferred date"],
  ["preferredTime", "Preferred time"],
  ["description", "Problem"],
];
const show = (v) => {
  if (!v) return "—";
  if (v.toDate) return v.toDate().toLocaleString("en-IN");
  if (typeof v === "object") return Object.values(v).join(", ");
  return String(v);
};
const input = "bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm";

export default function Services() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [selectedId, setSelectedId] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(
    () =>
      onSnapshot(
        collection(db, "services"),
        (s) => {
          const list = s.docs.map((d) => ({ ...d.data(), id: d.id }));
          list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setRequests(list);
          setLoading(false);
        },
        (e) => {
          console.error(e);
          setMessage("Could not load service requests.");
          setLoading(false);
        }
      ),
    []
  );

  const changeStatus = async (id, status) => {
    setSaving(true);
    setMessage("");
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "services", id), { status, statusUpdatedAt: serverTimestamp() });
      batch.set(doc(collection(db, "notifications")), {
        userId: requests.find((r) => r.id === id).userId, type: "service", targetId: id,
        title: `Service ${status}`, message: `Your service request ${id} is now ${status}.`,
        read: false, createdAt: serverTimestamp(),
      });
      await batch.commit();
      setMessage("Status updated.");
    } catch (e) {
      console.error(e);
      setMessage("Could not update the status. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const term = search.trim().toLowerCase();
  const visible = requests.filter(
    (r) =>
      (filter === "All" || r.status === filter) &&
      [r.id, r.customerName, r.phone].some((v) => String(v || "").toLowerCase().includes(term))
  );
  const selected = requests.find((r) => r.id === selectedId);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-900">Service requests</h2>

      <div className="flex flex-wrap gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by ID, name or phone" className={`${input} flex-1 min-w-52`} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} className={input}>
          {["All", ...statuses].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {message && !selected && <p className="text-sm bg-slate-100 p-3 rounded-xl">{message}</p>}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        {loading ? (
          <p className="p-8 text-slate-500">Loading service requests...</p>
        ) : visible.length === 0 ? (
          <p className="p-8 text-slate-500">No service requests found.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                {["Request ID", "Customer", "Phone", "Service", "Status", ""].map((h) => (
                  <th key={h} className="p-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="p-4">{r.id}</td>
                  <td className="p-4">{show(r.customerName)}</td>
                  <td className="p-4">{show(r.phone)}</td>
                  <td className="p-4">{show(r.serviceType)}</td>
                  <td className="p-4">{show(r.status)}</td>
                  <td className="p-4">
                    <button onClick={() => { setSelectedId(r.id); setMessage(""); }}
                      className="px-3 py-2 rounded-lg bg-cyan-600 text-white">View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-3">
            <div className="flex justify-between">
              <h3 className="text-xl font-bold">Request details</h3>
              <button onClick={() => { setSelectedId(""); setMessage(""); }}>Close</button>
            </div>
            {[["id", "Request ID"], ...fields, ["createdAt", "Requested on"]].map(([key, label]) => (
              <div key={key}>
                <p className="text-xs text-slate-400">{label}</p>
                <p className="text-sm break-words">{show(selected[key])}</p>
              </div>
            ))}
            <label className="block text-sm font-medium">
              Status
              <select value={selected.status || ""} disabled={saving}
                onChange={(e) => changeStatus(selected.id, e.target.value)}
                className={`${input} block w-full mt-2`}>
                {!statuses.includes(selected.status) && (
                  <option value={selected.status || ""} disabled>{selected.status || "Unknown"}</option>
                )}
                {statuses.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            {message && <p className="text-sm text-slate-600">{message}</p>}
          </div>
        </div>
      )}
    </div>
  );
}