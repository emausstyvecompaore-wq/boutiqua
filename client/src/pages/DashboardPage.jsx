import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { apiRequest } from '../api/client.js';
import { formatCurrency, formatDateTime } from '../utils/format.js';

export default function DashboardPage({ currency, onQuickNavigate }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard(selectedDays = days) {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/dashboard?days=${selectedDays}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard(days);
  }, [days]);

  if (loading && !data) {
    return <div className="p-8 text-center text-slate-500">Chargement du tableau de bord...</div>;
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
        {error}
      </div>
    );
  }

  const { kpis, chartSeries, alerts, recentMovements, topOutProducts } = data;
  const totalAlerts = (kpis.lowStockCount || 0) + (kpis.outOfStockCount || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tableau de bord</h1>
          <p className="text-sm text-slate-500">Vue globale de votre boutique et de vos mouvements de stock</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700"
          >
            <option value={7}>7 derniers jours</option>
            <option value={30}>30 derniers jours</option>
            <option value={90}>90 derniers jours</option>
            <option value={365}>12 derniers mois</option>
          </select>
          <button
            type="button"
            onClick={() => loadDashboard(days)}
            className="p-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-600"
            title="Actualiser"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Valeur du stock (Achat)</span>
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-3">{formatCurrency(kpis.stockPurchaseValue, currency)}</p>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.totalProducts} produits · {kpis.totalUnits} unités (Vente : {formatCurrency(kpis.stockSaleValue, currency)})
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Entrées du mois</span>
            <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
              <ArrowDownCircle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700 mt-3">{formatCurrency(kpis.monthInAmount, currency)}</p>
          <p className="text-xs text-slate-500 mt-1">{kpis.monthInCount} bon(s) d'approvisionnement ce mois</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sorties du mois</span>
            <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
              <ArrowUpCircle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-rose-700 mt-3">{formatCurrency(kpis.monthOutAmount, currency)}</p>
          <p className="text-xs text-slate-500 mt-1">{kpis.monthOutCount} bon(s) de sortie / vente ce mois</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Alertes de stock</span>
            <div className={`p-2 rounded-xl ${totalAlerts > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'}`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-3">{totalAlerts}</p>
          <p className="text-xs text-slate-500 mt-1">
            {kpis.outOfStockCount} en rupture · {kpis.lowStockCount} en stock faible
          </p>
        </div>
      </div>

      {/* Graphique + Top sorties */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900">Évolution Entrées vs Sorties ({currency})</h2>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(value) => formatCurrency(value, currency)}
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0' }}
                />
                <Legend />
                <Bar dataKey="inAmount" name="Entrées" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="outAmount" name="Sorties" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-blue-600" />
            <h2 className="font-semibold text-slate-900">Produits les plus sortis</h2>
          </div>
          {topOutProducts.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">Aucune sortie sur cette période.</p>
          ) : (
            <div className="space-y-3">
              {topOutProducts.map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <div className="min-w-0 pr-2">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {idx + 1}. {p.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.total_out_qty} {p.unit}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-800 shrink-0">
                    {formatCurrency(p.total_out_amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Alertes et derniers mouvements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Alertes stock faible & ruptures
            </h2>
            <button
              type="button"
              onClick={() => onQuickNavigate('entry')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              + Réapprovisionner
            </button>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-emerald-600 py-6 text-center bg-emerald-50 rounded-xl">
              Tous vos produits ont un niveau de stock satisfaisant.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.sku} · Seuil alerte : {item.min_stock_alert} {item.unit}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      item.stock_qty === 0
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {item.stock_qty === 0 ? 'Rupture (0)' : `Faible (${item.stock_qty})`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900">Derniers mouvements</h2>
            <button
              type="button"
              onClick={() => onQuickNavigate('history')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Voir tout
            </button>
          </div>
          {recentMovements.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Aucun mouvement enregistré.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentMovements.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`px-2 py-1 rounded-lg text-xs font-bold shrink-0 ${
                        m.type === 'IN'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {m.type === 'IN' ? 'ENTRÉE' : 'SORTIE'}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {m.reference} — {m.reason}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {formatDateTime(m.created_at)}
                        {m.supplier_name ? ` · ${m.supplier_name}` : ''}
                        {m.customer_name ? ` · ${m.customer_name}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-slate-900 shrink-0">
                    {formatCurrency(m.total_amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
