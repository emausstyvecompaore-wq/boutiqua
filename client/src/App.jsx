import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Package,
  ArrowDownCircle,
  ArrowUpCircle,
  History,
  Truck,
  Users,
  Settings,
  LogOut,
  Store,
  Menu,
  X,
} from 'lucide-react';
import { apiRequest, getToken, setToken } from './api/client.js';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ProductsPage from './pages/ProductsPage.jsx';
import MovementFormPage from './pages/MovementFormPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import PartnersPage from './pages/PartnersPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'products', label: 'Produits & Stock', icon: Package },
  { id: 'entry', label: 'Entrées de stock', icon: ArrowDownCircle },
  { id: 'exit', label: 'Sorties de stock', icon: ArrowUpCircle },
  { id: 'history', label: 'Historique & Bons', icon: History },
  { id: 'suppliers', label: 'Fournisseurs', icon: Truck },
  { id: 'customers', label: 'Clients', icon: Users },
  { id: 'settings', label: 'Paramètres', icon: Settings },
];

export default function App() {
  const [admin, setAdmin] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    apiRequest('/auth/me')
      .then((res) => setAdmin(res.admin))
      .catch(() => setToken(''))
      .finally(() => setCheckingAuth(false));
  }, []);

  function handleLogout() {
    setToken('');
    setAdmin(null);
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm">
        Vérification de la session...
      </div>
    );
  }

  if (!admin) {
    return <LoginPage onLoginSuccess={(adminData) => setAdmin(adminData)} />;
  }

  const currency = admin.currency || 'FCFA';

  function navigateTo(tabId) {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 bg-slate-900 text-slate-200 shrink-0">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-600 text-white">
            <Store className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-white truncate text-sm">{admin.shop_name || 'Ma Boutique'}</p>
            <p className="text-xs text-slate-400">Gestion de Stock ({currency})</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-rose-400 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Déconnexion ({admin.username})</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 bg-slate-900 text-slate-200 flex flex-col z-50">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-white text-sm">{admin.shop_name}</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      activeTab === item.id ? 'bg-blue-600 text-white' : 'text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-rose-400"
              >
                <LogOut className="w-4 h-4" />
                <span>Déconnexion</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-slate-900 text-sm">{admin.shop_name}</span>
          <span className="text-xs font-semibold px-2 py-1 rounded-lg bg-slate-100 text-slate-600">{currency}</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardPage currency={currency} onQuickNavigate={navigateTo} />
          )}
          {activeTab === 'products' && (
            <ProductsPage currency={currency} defaultMinStock={admin.default_min_stock} />
          )}
          {activeTab === 'entry' && (
            <MovementFormPage type="IN" currency={currency} />
          )}
          {activeTab === 'exit' && (
            <MovementFormPage type="OUT" currency={currency} />
          )}
          {activeTab === 'history' && <HistoryPage currency={currency} />}
          {activeTab === 'suppliers' && <PartnersPage kind="suppliers" currency={currency} />}
          {activeTab === 'customers' && <PartnersPage kind="customers" currency={currency} />}
          {activeTab === 'settings' && (
            <SettingsPage onSettingsUpdated={(next) => setAdmin((prev) => ({ ...prev, ...next }))} />
          )}
        </main>
      </div>
    </div>
  );
}
