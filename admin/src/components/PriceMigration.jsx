import { useEffect, useState } from "react";
import {
  collection,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

// One-time tool. It disappears once no product has a dealerPrice field.
export default function PriceMigration() {
  const [pending, setPending] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(
    () =>
      onSnapshot(
        collection(db, "products"),
        (snapshot) =>
          setPending(
            snapshot.docs
              .filter((d) => d.data().dealerPrice !== undefined)
              .map((d) => ({ id: d.id, ...d.data() }))
          ),
        (error) => setMessage(error.message)
      ),
    []
  );

  const run = async (task) => {
    setBusy(true);
    setMessage("");
    try {
      setMessage(await task());
    } catch (error) {
      console.error("Price migration error:", error);
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  const copyPrices = async () => {
    const valid = pending.filter((p) => Number(p.dealerPrice) > 0);
    const batch = writeBatch(db);

    valid.forEach((p) =>
      batch.set(doc(db, "dealerPrices", p.id), {
        price: Number(p.dealerPrice),
        updatedAt: serverTimestamp(),
      })
    );
    await batch.commit();

    const skipped = pending.length - valid.length;
    return `Copied ${valid.length} prices. Skipped ${skipped} without a valid price.`;
  };

  const removeOldPrices = async () => {
    const snapshot = await getDocs(collection(db, "dealerPrices"));
    const copied = Object.fromEntries(
      snapshot.docs.map((d) => [d.id, d.data().price])
    );
    const missing = pending.filter((p) => copied[p.id] !== Number(p.dealerPrice));

    if (missing.length > 0) {
      return `${missing.length} prices are not copied correctly. Nothing was removed.`;
    }

    const batch = writeBatch(db);
    pending.forEach((p) =>
      batch.update(doc(db, "products", p.id), { dealerPrice: deleteField() })
    );
    await batch.commit();
    return "Old public prices removed.";
  };

  if (pending.length === 0 && !message) return null;

  return (
    <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-5">
      <h3 className="font-bold text-amber-800">
        {pending.length} products still show a public wholesale price
      </h3>
      <p className="text-sm text-amber-700 mt-1">
        Copy the prices first. Check the dealerPrices collection, then remove
        the old values.
      </p>
      <div className="flex gap-3 mt-4">
        <button
          onClick={() => run(copyPrices)}
          disabled={busy || pending.length === 0}
          className="px-4 py-2 rounded-xl bg-cyan-600 text-white text-sm font-medium disabled:opacity-40"
        >
          1. Copy prices
        </button>
        <button
          onClick={() =>
            window.confirm("Remove the old public wholesale prices?") &&
            run(removeOldPrices)
          }
          disabled={busy || pending.length === 0}
          className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium disabled:opacity-40"
        >
          2. Remove old prices
        </button>
      </div>
      {message && <p className="text-sm text-slate-700 mt-3">{message}</p>}
    </div>
  );
}