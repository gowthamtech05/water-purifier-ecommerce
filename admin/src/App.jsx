import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { Menu } from "lucide-react";

import { auth, db } from "./firebase/firebase";
import Sidebar from "./components/Sidebar";
import PriceMigration from "./components/PriceMigration";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Products from "./pages/Products";
import Dealers from "./pages/Dealers";
import Orders from "./pages/Orders";
import Services from "./pages/Services";

function App() {
  const [active, setActive] = useState("Dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      try {
        if (!currentUser) {
          setUser(null);
          return;
        }
        const snap = await getDoc(doc(db, "users", currentUser.uid));
        if (!snap.exists() || snap.data().role !== "admin") {
          await signOut(auth);
          setUser(null);
          return;
        }
        setUser({
          uid: currentUser.uid,
          email: currentUser.email,
          name: snap.data().name || "Administrator",
        });
      } catch (error) {
        console.error("Authentication error:", error);
        await signOut(auth);
        setUser(null);
      } finally {
        setLoading(false);
      }
    });
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
    setUser(null);
    setActive("Dashboard");
  };

  if (loading) {
    return <p className="min-h-screen flex items-center justify-center text-slate-500">Checking authentication...</p>;
  }
  if (!user) return <Login onLogin={setUser} />;

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar active={active} setActive={(name) => { setOrderId(""); setActive(name); }} onLogout={handleLogout}
        open={menuOpen} onClose={() => setMenuOpen(false)} />

      <main className="flex-1 min-w-0">
        <header className="h-20 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center gap-4">
          <button onClick={() => setMenuOpen(true)} aria-label="Open menu" className="lg:hidden">
            <Menu />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold text-slate-800 truncate">Califnco Management</h1>
            <p className="text-xs text-slate-400 truncate">{active}</p>
          </div>
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold">{user.name}</p>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
        </header>

        <div className="p-4 sm:p-8">
          {active === "Dashboard" && <Dashboard onViewOrders={(id) => { setOrderId(id); setActive("Orders"); }} />}
          {active === "Orders" && <Orders initialId={orderId} />}
          {active === "Products" && (<><PriceMigration /><Products /></>)}
          {active === "Dealers" && <Dealers />}
          {active === "Services" && <Services />}
        </div>
      </main>
    </div>
  );
}

export default App;