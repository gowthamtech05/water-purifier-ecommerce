import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase/firebase";

const filters = ["all", "pending", "approved", "rejected"];
const colors = {
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};
const date = (t) => t?.toDate?.().toLocaleDateString("en-IN") || "—";

function DealerDetails({ dealer, onClose }) {
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "orders"), where("userId", "==", dealer.id)),
        (s) => setOrders(s.docs.map((d) => ({ ...d.data(), id: d.id }))),
        () => setFailed(true)
      ),
    [dealer.id]
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 text-sm space-y-2">
        <button onClick={onClose} className="float-right">Close</button>
        <h3 className="text-xl font-bold">{dealer.name || "Dealer"}</h3>
        <p>Email: {dealer.email || "—"}</p>
        <p>Phone: {dealer.phone || "—"}</p>
        <p>Registered: {date(dealer.createdAt)}</p>
        <p>Status: {dealer.dealerStatus}</p>
        <h4 className="font-semibold pt-3">Order history</h4>
        {failed ? <p>Could not load orders.</p> : !orders ? <p>Loading...</p> : orders.length === 0 ? <p>No orders yet.</p> : null}
        {orders?.map((o) => (
          <p key={o.id} className="border-t pt-2 break-all">
            {o.orderId || o.id}: ₹{o.totalAmount}, {o.status}, {date(o.createdAt)}
          </p>
        ))}
      </div>
    </div>
  );
}

export default function Dealers() {
  const [dealers, setDealers] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [viewingId, setViewingId] = useState("");
  const [message, setMessage] = useState("");

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "users"), where("role", "==", "dealer")),
        (s) => {
          const list = s.docs.map((d) => ({
            ...d.data(),
            id: d.id,
            dealerStatus: d.data().dealerStatus || "pending",
          }));
          list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setDealers(list);
          setLoading(false);
        },
        (e) => {
          console.error(e);
          setMessage("Could not load dealers. Check that you are an admin.");
          setLoading(false);
        }
      ),
    []
  );

  const changeStatus = async (dealer, status) => {
    const action = status === "approved" ? "Approve" : "Reject";
    if (!window.confirm(`${action} ${dealer.name || dealer.email}?`)) return;
    setUpdatingId(dealer.id);
    setMessage("");
    try {
      await updateDoc(doc(db, "users", dealer.id), {
        dealerStatus: status,
        statusUpdatedAt: serverTimestamp(),
      });
      setMessage(`Dealer ${status}.`);
    } catch (e) {
      console.error(e);
      setMessage("Could not update the dealer. Try again.");
    } finally {
      setUpdatingId("");
    }
  };

  const term = search.trim().toLowerCase();
  const visible = dealers.filter(
    (d) =>
      (filter === "all" || d.dealerStatus === filter) &&
      [d.name, d.email, d.phone].some((v) => String(v || "").toLowerCase().includes(term))
  );
  const viewing = dealers.find((d) => d.id === viewingId);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-900">Dealers</h2>
      <input value={search} onChange={(e) => setSearch(e.target.value)}
        placeholder="Search by name, email or phone"
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm" />
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-xl text-sm capitalize ${filter === f ? "bg-cyan-600 text-white" : "bg-white border border-slate-200"}`}>
            {f} ({f === "all" ? dealers.length : dealers.filter((d) => d.dealerStatus === f).length})
          </button>
        ))}
      </div>
      {message && <p className="text-sm bg-slate-100 p-3 rounded-xl">{message}</p>}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        {loading ? (
          <p className="p-8 text-slate-500">Loading dealers...</p>
        ) : visible.length === 0 ? (
          <p className="p-8 text-slate-500">No dealers found.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                {["Name", "Email", "Phone", "Registered", "Status", "Actions"].map((h) => (
                  <th key={h} className="p-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((d) => (
                <tr key={d.id} className="border-t border-slate-100">
                  <td className="p-4 font-medium">{d.name || "—"}</td>
                  <td className="p-4">{d.email}</td>
                  <td className="p-4">{d.phone || "—"}</td>
                  <td className="p-4">{date(d.createdAt)}</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold capitalize ${colors[d.dealerStatus] || ""}`}>
                      {d.dealerStatus}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button onClick={() => setViewingId(d.id)} className="px-3 py-2 rounded-lg border">View</button>
                      <button onClick={() => changeStatus(d, "approved")}
                        disabled={updatingId === d.id || d.dealerStatus === "approved"}
                        className="px-3 py-2 rounded-lg bg-green-600 text-white disabled:opacity-40">Approve</button>
                      <button onClick={() => changeStatus(d, "rejected")}
                        disabled={updatingId === d.id || d.dealerStatus === "rejected"}
                        className="px-3 py-2 rounded-lg bg-red-600 text-white disabled:opacity-40">Reject</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewing && <DealerDetails dealer={viewing} onClose={() => setViewingId("")} />}
    </div>
  );
}