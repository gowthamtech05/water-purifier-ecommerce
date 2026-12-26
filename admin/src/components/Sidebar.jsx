import { LayoutDashboard, ShoppingBag, Package, Users, Wrench, LogOut, Droplets } from "lucide-react";

const menuItems = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "Orders", icon: ShoppingBag },
  { name: "Products", icon: Package },
  { name: "Dealers", icon: Users },
  { name: "Services", icon: Wrench },
];

export default function Sidebar({ active, setActive, onLogout, open, onClose }) {
  return (
    <>
      {open && <div onClick={onClose} className="fixed inset-0 bg-black/50 z-30 lg:hidden" />}
      <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 lg:min-h-screen bg-slate-950 text-white flex-col ${open ? "flex" : "hidden lg:flex"}`}>
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <div className="bg-cyan-500 p-2 rounded-xl"><Droplets size={24} /></div>
          <div>
            <h1 className="font-bold text-lg">Califnco</h1>
            <p className="text-xs text-slate-400">Admin Portal</p>
          </div>
        </div>
        <nav className="p-4 space-y-2 flex-1">
          {menuItems.map(({ name, icon: Icon }) => (
            <button key={name} onClick={() => { setActive(name); onClose(); }}
              aria-current={active === name ? "page" : undefined}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm ${
                active === name ? "bg-cyan-500 text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}>
              <Icon size={19} />{name}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-800">
          <button onClick={onLogout} className="flex items-center gap-3 text-slate-400 hover:text-white px-4 py-3 text-sm">
            <LogOut size={19} />Logout
          </button>
        </div>
      </aside>
    </>
  );
}