import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, serverTimestamp, writeBatch } from "firebase/firestore";
import { db, auth } from "../firebase/firebase";

const statuses = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"];
const colors = {
  Pending: "bg-amber-100 text-amber-700",
  Confirmed: "bg-indigo-100 text-indigo-700",
  Processing: "bg-blue-100 text-blue-700",
  Shipped: "bg-cyan-100 text-cyan-700",
  Delivered: "bg-green-100 text-green-700",
  Cancelled: "bg-red-100 text-red-700",
};
const money = (n) => (typeof n === "number" ? `₹${n.toLocaleString("en-IN")}` : "—");
const date = (t) => t?.toDate?.().toLocaleString("en-IN") || "—";
const addressOf = (a) =>
  typeof a === "string" ? a : [a?.street, a?.city, a?.state, a?.pincode].filter(Boolean).join(", ");
const input = "bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm";

export default function Orders({ initialId = "" }) {
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updating, setUpdating] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [role, setRole] = useState("all");
  const [selectedId, setSelectedId] = useState(initialId);

  useEffect(
    () =>
      onSnapshot(
        collection(db, "orders"),
        (s) => {
          const list = s.docs.map((d) => ({ ...d.data(), id: d.id }));
          list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setOrders(list);
          setLoading(false);
        },
        (e) => {
          console.error(e);
          setError("Could not load orders. Check that you are an admin.");
          setLoading(false);
        }
      ),
    []
  );

  useEffect(
    () =>
      onSnapshot(
        collection(db, "users"),
        (s) => setUsers(Object.fromEntries(s.docs.map((d) => [d.id, d.data()]))),
        (e) => console.error(e)
      ),
    []
  );

  const roleOf = (o) => o.userRole || users[o.userId]?.role || "customer";
  const emailOf = (o) => users[o.userId]?.email || "—";

  const changeStatus = async (order, status) => {
    if (
      status === order.status ||
      !window.confirm(`Change order status to "${status}"?`)
    ) {
      return;
    }

    setUpdating(true);
    setMessage("");

    try {
      // Update Firestore and create the in-app notification.
      const batch = writeBatch(db);

      batch.update(doc(db, "orders", order.id), {
        status,
        statusUpdatedAt: serverTimestamp(),
      });

      batch.set(doc(collection(db, "notifications")), {
        userId: order.userId,
        type: "order",
        targetId: order.id,
        title: `Order ${status}`,
        message: `Your order ${order.id} is now ${status}.`,
        read: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      // Send the push notification through the backend.
      try {
        const currentUser = auth.currentUser;

        if (!currentUser) {
          throw new Error("Admin session expired.");
        }

        const token = await currentUser.getIdToken();

        const response = await fetch(
          `${import.meta.env.VITE_BACKEND_URL}/api/notifications/send`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              userId: order.userId,
              title: `Order ${status}`,
              body: `Your order ${order.orderId || order.id} is now ${status}.`,
              data: {
                type: "order",
                targetId: order.id,
              },
            }),
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Push notification failed.");
        }

        setMessage("Status updated and push notification sent.");
      } catch (notificationError) {
        console.error("Push notification error:", notificationError);

        setMessage(
          "Status updated and in-app notification saved, but push notification could not be sent."
        );
      }
    } catch (error) {
      console.error("Order status update error:", error);
      setMessage("Could not update the status. Try again.");
    } finally {
      setUpdating(false);
    }
  };

  const term = search.trim().toLowerCase();
  const visible = orders.filter(
    (o) =>
      (filter === "All" || o.status === filter) &&
      (role === "all" || roleOf(o) === role) &&
      [o.orderId || o.id, o.customerName, emailOf(o)].some((v) =>
        String(v || "").toLowerCase().includes(term)
      )
  );
  const selected = orders.find((o) => o.id === selectedId);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-900">Orders</h2>
      <div className="flex flex-wrap gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by order ID, name or email" className={`${input} flex-1 min-w-52`} />
        <select value={role} onChange={(e) => setRole(e.target.value)} className={input}>
          <option value="all">Customers and dealers</option>
          <option value="customer">Customer orders</option>
          <option value="dealer">Dealer orders</option>
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {["All", ...statuses].map((s) => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-4 py-2 rounded-xl text-sm ${filter === s ? "bg-cyan-600 text-white" : "bg-white border border-slate-200"}`}>
            {s} ({s === "All" ? orders.length : orders.filter((o) => o.status === s).length})
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        {loading ? (
          <p className="p-8 text-slate-500">Loading orders...</p>
        ) : error ? (
          <p className="p-8 text-red-600">{error}</p>
        ) : visible.length === 0 ? (
          <p className="p-8 text-slate-500">No orders found.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                {["Order", "Buyer", "Products", "Total", "Payment", "Status", ""].map((h) => (
                  <th key={h} className="p-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((o) => (
                <tr key={o.id} className="border-t border-slate-100 align-top">
                  <td className="p-4">
                    <p className="font-medium">{o.orderId || o.id}</p>
                    <p className="text-xs text-slate-400">{date(o.createdAt)}</p>
                  </td>
                  <td className="p-4">
                    <p className="font-medium">{o.customerName || "—"}</p>
                    <p className="text-xs text-slate-400">{emailOf(o)}</p>
                    <p className="text-xs text-slate-400">{o.phone}</p>
                    <p className="text-xs text-cyan-700 capitalize">{roleOf(o)}</p>
                  </td>
                  <td className="p-4">
                    {o.items?.map((i, n) => <p key={n}>{i.name} × {i.quantity}</p>)}
                  </td>
                  <td className="p-4 font-semibold">{money(o.totalAmount)}</td>
                  <td className="p-4">{o.paymentMethod || "—"}<br />{o.paymentStatus}</td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${colors[o.status] || "bg-slate-100"}`}>
                      {o.status || "Unknown"}
                    </span>
                  </td>
                  <td className="p-4">
                    <button onClick={() => { setSelectedId(o.id); setMessage(""); }}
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
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-3 text-sm">
            <div className="flex justify-between">
              <h3 className="text-xl font-bold">Order details</h3>
              <button onClick={() => setSelectedId("")}>Close</button>
            </div>
            {[
              ["Order ID", selected.orderId || selected.id],
              ["Order date", date(selected.createdAt)],
              ["Name", selected.customerName],
              ["Account type", roleOf(selected)],
              ["Email", emailOf(selected)],
              ["Phone", selected.phone],
              ["Delivery address", addressOf(selected.address)],
              ["Payment", `${selected.paymentMethod || "—"} (${selected.paymentStatus || "—"})`],
            ].map(([label, value]) => (
              <p key={label} className="break-words">
                <span className="text-slate-400">{label}: </span>{value || "—"}
              </p>
            ))}
            {selected.items?.map((i, n) => (
              <div key={n} className="flex items-center gap-3 border-t pt-3">
                {i.image && <img src={i.image} alt="" className="w-12 h-12 rounded object-cover" />}
                <span className="flex-1">{i.name} ({i.quantity} × {money(i.price)})</span>
                <b>{money(i.total)}</b>
              </div>
            ))}
            <p className="text-right font-bold border-t pt-3">Total: {money(selected.totalAmount)}</p>
            <label className="block font-medium">
              Order status
              <select value={selected.status || ""} disabled={updating}
                onChange={(e) => changeStatus(selected, e.target.value)}
                className={`${input} block w-full mt-2`}>
                {!statuses.includes(selected.status) && (
                  <option value={selected.status || ""} disabled>{selected.status || "Unknown"}</option>
                )}
                {statuses.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            {message && <p>{message}</p>}
          </div>
        </div>
      )}
    </div>
  );
}