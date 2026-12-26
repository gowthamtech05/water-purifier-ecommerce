import { useEffect, useState } from "react";
import { collection, deleteField, doc, onSnapshot, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "../firebase/firebase";

const initialForm = {
  name: "", category: "Water Purifier", description: "", image: "",
  retailPrice: "", dealerPrice: "", stock: "100",
};
const categories = ["Water Purifier", "Water Dispenser", "Water Pump", "Filter", "Spare Parts"];
const stockStatus = (s) => (!(s > 0) ? "Out of stock" : s <= 10 ? "Low stock" : "In stock");
const input = "bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm";

export default function Products() {
  const [products, setProducts] = useState([]);
  const [dealerPrices, setDealerPrices] = useState({});
  const [pricesLoaded, setPricesLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [stockFilter, setStockFilter] = useState("All");
  const [form, setForm] = useState(null); // null means the form is closed
  const [editingId, setEditingId] = useState(null);
  const [originalStock, setOriginalStock] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(
    () =>
      onSnapshot(
        collection(db, "products"),
        (s) => {
          setProducts(s.docs.map((d) => ({ ...d.data(), id: d.id })));
          setLoading(false);
        },
        (e) => {
          console.error(e);
          setError("Unable to load products.");
          setLoading(false);
        }
      ),
    []
  );

  useEffect(
    () =>
      onSnapshot(
        collection(db, "dealerPrices"),
        (s) => {
          setDealerPrices(Object.fromEntries(s.docs.map((d) => [d.id, d.data().price])));
          setPricesLoaded(true);
        },
        (e) => {
          console.error(e);
          setError("Unable to load dealer prices.");
        }
      ),
    []
  );

  // Falls back to the old field until the price has been moved.
  const dealerPriceOf = (p) => dealerPrices[p.id] ?? p.dealerPrice;

  const openForm = (p) => {
    setEditingId(p?.id || null);
    setOriginalStock(p ? String(p.stock ?? 0) : "");
    setForm(
      p
        ? {
            name: p.name || "",
            category: p.category || "Water Purifier",
            description: p.description || "",
            image: p.image || "",
            retailPrice: String(p.retailPrice ?? ""),
            dealerPrice: String(dealerPriceOf(p) ?? ""),
            stock: String(p.stock ?? 0),
          }
        : initialForm
    );
    setError("");
    setSuccess("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const retailPrice = Number(form.retailPrice);
    const dealerPrice = Number(form.dealerPrice);
    const stock = Number(form.stock);

    if (!form.name.trim() || !form.image.trim() || !form.description.trim()) {
      setError("Please complete all fields.");
      return;
    }
    if (!(retailPrice > 0) || !(dealerPrice > 0) || dealerPrice > retailPrice ||
        !Number.isInteger(stock) || stock < 0) {
      setError("Enter valid prices and stock. Dealer price must not exceed retail price.");
      return;
    }

    // Public details only. The wholesale price is saved separately.
    const data = {
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      image: form.image.trim(),
      retailPrice,
      stock,
      updatedAt: serverTimestamp(),
    };
    // Do not overwrite stock that a checkout reduced while the form was open.
    if (editingId && form.stock === originalStock) delete data.stock;

    setSaving(true);
    try {
      const ref = editingId ? doc(db, "products", editingId) : doc(collection(db, "products"));
      const batch = writeBatch(db);
      if (editingId) batch.update(ref, { ...data, dealerPrice: deleteField() });
      else batch.set(ref, { ...data, createdAt: serverTimestamp() });
      batch.set(doc(db, "dealerPrices", ref.id), { price: dealerPrice, updatedAt: serverTimestamp() });
      await batch.commit();
      setSuccess(editingId ? "Product updated." : "Product added.");
      setForm(null);
    } catch (err) {
      console.error(err);
      setError("Unable to save the product.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    setError("");
    setSuccess("");
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, "products", p.id));
      batch.delete(doc(db, "dealerPrices", p.id));
      await batch.commit();
      setSuccess("Product deleted.");
    } catch (err) {
      console.error(err);
      setError("Unable to delete the product.");
    }
  };

  const seedProducts = async () => {
    // The sample list holds wholesale prices, so it is left out of the published website.
    if (import.meta.env.DEV) {
      if (products.length > 0) {
        alert("Products already exist. Clear the collection before seeding.");
        return;
      }
      const { default: samples } = await import("../data/products");
      if (samples.length !== 50) {
        alert(`Expected 50 products, but found ${samples.length}.`);
        return;
      }
      if (!window.confirm("Add 50 sample products to Firestore?")) return;

      try {
        const batch = writeBatch(db);
        samples.forEach(({ dealerPrice, ...product }) => {
          const ref = doc(collection(db, "products"));
          batch.set(ref, { ...product, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          batch.set(doc(db, "dealerPrices", ref.id), { price: dealerPrice, updatedAt: serverTimestamp() });
        });
        await batch.commit();
        setSuccess("50 products added.");
      } catch (err) {
        console.error(err);
        setError("Seeding failed. No products were added.");
      }
    }
  };

  const term = search.trim().toLowerCase();
  const visible = products.filter(
    (p) =>
      String(p.name || "").toLowerCase().includes(term) &&
      (category === "All" || p.category === category) &&
      (stockFilter === "All" || stockStatus(p.stock) === stockFilter)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between gap-3">
        <h2 className="text-2xl font-bold">Products</h2>
        <div className="flex gap-3">
          {import.meta.env.DEV && (
            <button onClick={seedProducts} className={input}>Seed 50 products</button>
          )}
          <button onClick={() => openForm()} disabled={!pricesLoaded}
            className="bg-cyan-600 text-white px-5 py-3 rounded-xl text-sm disabled:opacity-60">
            Add product
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by product name" className={`${input} flex-1 min-w-52`} />
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={input}>
          {["All", ...categories].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className={input}>
          {["All", "In stock", "Low stock", "Out of stock"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {error && !form && <p className="bg-red-50 text-red-600 p-3 rounded-xl text-sm">{error}</p>}
      {success && <p className="bg-green-50 text-green-700 p-3 rounded-xl text-sm">{success}</p>}

      <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
        {loading ? (
          <p className="p-8 text-slate-500">Loading products...</p>
        ) : visible.length === 0 ? (
          <p className="p-8 text-slate-500">No products found.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                {["Product", "Category", "Retail price", "Dealer price", "Stock", "Actions"].map((h) => (
                  <th key={h} className="p-4">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="p-4">
                    <div className="flex items-center gap-3 min-w-52">
                      <img src={p.image} alt="" className="w-12 h-12 rounded-lg object-cover bg-slate-100" />
                      <div>
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-slate-400">{p.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4">{p.category}</td>
                  <td className="p-4">₹{p.retailPrice}</td>
                  <td className="p-4">₹{dealerPriceOf(p) ?? "—"}</td>
                  <td className="p-4">
                    {p.stock}
                    <p className={`text-xs ${stockStatus(p.stock) === "In stock" ? "text-green-600" : "text-red-600"}`}>
                      {stockStatus(p.stock)}
                    </p>
                  </td>
                  <td className="p-4">
                    <div className="flex gap-3">
                      <button onClick={() => openForm(p)} disabled={!pricesLoaded} className="text-blue-600">Edit</button>
                      <button onClick={() => handleDelete(p)} className="text-red-600">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {form && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit}
            className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-3">
            <div className="flex justify-between">
              <h3 className="text-xl font-bold">{editingId ? "Edit product" : "Add product"}</h3>
              <button type="button" onClick={() => setForm(null)}>Close</button>
            </div>
            {[
              ["name", "Product name", "text"],
              ["category", "Category"],
              ["description", "Description", "text"],
              ["image", "Image URL", "url"],
              ["retailPrice", "Retail price (₹)", "number"],
              ["dealerPrice", "Dealer price (₹)", "number"],
              ["stock", "Stock quantity", "number"],
            ].map(([key, label, type]) => {
              const props = {
                value: form[key],
                required: true,
                onChange: (e) => setForm({ ...form, [key]: e.target.value }),
                className: `${input} block w-full mt-1`,
              };
              return (
                <label key={key} className="block text-sm font-medium">
                  {label}
                  {key === "category" ? (
                    <select {...props}>{categories.map((c) => <option key={c}>{c}</option>)}</select>
                  ) : key === "description" ? (
                    <textarea {...props} rows={3} />
                  ) : (
                    <input {...props} type={type} min={type === "number" ? 0 : undefined}
                      step={key === "stock" ? 1 : "any"} />
                  )}
                </label>
              );
            })}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="submit" disabled={saving}
              className="w-full bg-cyan-600 text-white py-3 rounded-xl disabled:opacity-60">
              {saving ? "Saving..." : editingId ? "Update product" : "Save product"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}