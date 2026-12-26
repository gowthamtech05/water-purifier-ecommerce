import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/firebase";

const statuses = ["Pending", "Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"];
const millis = (t) => t?.toMillis?.() || 0;
const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const card = "bg-white border border-slate-200 rounded-2xl p-5";

function useCollection(name) {
  const [state, setState] = useState({ data: [], loading: true, error: "" });
  useEffect(
    () =>
      onSnapshot(
        collection(db, name),
        (s) =>
          setState({ data: s.docs.map((d) => ({ ...d.data(), id: d.id })), loading: false, error: "" }),
        (e) => {
          console.error(e);
          setState({ data: [], loading: false, error: `Could not load ${name}.` });
        }
      ),
    [name]
  );
  return state;
}

export default function Dashboard({ onViewOrders }) {
  const orders = useCollection("orders");
  const users = useCollection("users");

  if (orders.loading || users.loading) return <p className="text-slate-500">Loading dashboard...</p>;
  const error = orders.error || users.error;
  if (error) return <p className="text-red-600 bg-red-50 p-4 rounded-xl">{error}</p>;

  const list = orders.data;
  const count = (status) => list.filter((o) => o.status === status).length;
  // Cash on delivery stays "Pending" payment, so Delivered marks a completed sale.
  const revenue = list
    .filter((o) => o.status === "Delivered" && o.paymentStatus !== "Failed")
    .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

  const stats = [
    ["Total orders", list.length],
    ["Customers", users.data.filter((u) => u.role === "customer").length],
    ["Approved dealers", users.data.filter((u) => u.role === "dealer" && u.dealerStatus === "approved").length],
    ["Revenue (delivered)", money(revenue)],
    ["Pending orders", count("Pending")],
    ["Shipped orders", count("Shipped")],
  ];
  const recent = [...list].sort((a, b) => millis(b.createdAt) - millis(a.createdAt)).slice(0, 8);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>

      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
        {stats.map(([label, value]) => (
          <div key={label} className={card}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="text-2xl font-bold mt-2 break-words">{value}</p>
          </div>
        ))}
      </div>

      <div className={card}>
        <h3 className="font-semibold mb-4">Orders by status</h3>
        {statuses.map((s) => (
          <div key={s} className="flex items-center gap-3 text-sm py-1">
            <span className="w-24 text-slate-600">{s}</span>
            <div className="flex-1 h-2 bg-slate-100 rounded-full">
              <div
                className="h-2 bg-cyan-600 rounded-full"
                style={{ width: `${list.length ? (count(s) / list.length) * 100 : 0}%` }}
              />
            </div>
            <span className="w-8 text-right">{count(s)}</span>
          </div>
        ))}
      </div>

      <div className={`${card} overflow-x-auto`}>
        <h3 className="font-semibold mb-3">Recent orders</h3>
        {recent.length === 0 ? (
          <p className="text-slate-500 text-sm">No orders yet. New orders appear here automatically.</p>
        ) : (
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="text-slate-500">
              <tr>
                {["Order ID", "Buyer", "Date", "Total", "Role", "Status", ""].map((h) => (
                  <th key={h} className="p-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recent.map((o) => (
                <tr key={o.id} className="border-t border-slate-100">
                  <td className="p-3">{o.orderId || o.id}</td>
                  <td className="p-3">{o.customerName || "—"}</td>
                  <td className="p-3">{o.createdAt?.toDate?.().toLocaleDateString("en-IN") || "—"}</td>
                  <td className="p-3">{money(o.totalAmount)}</td>
                  <td className="p-3 capitalize">
                    {o.userRole || users.data.find((u) => u.id === o.userId)?.role || "customer"}
                  </td>
                  <td className="p-3">
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold">{o.status}</span>
                  </td>
                  <td className="p-3">
                    <button onClick={() => onViewOrders(o.id)} className="text-cyan-700 font-medium">View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}