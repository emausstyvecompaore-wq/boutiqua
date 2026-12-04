import { useEffect, useState } from 'react';
import { Search, Download, Eye, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatCurrency, formatDateTime, downloadCsv } from '../utils/format.js';
import PrintableVoucher from '../components/PrintableVoucher.jsx';

export default function HistoryPage({ currency }) {
  const [movements, setMovements] = useState([]);
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [voucherData, setVoucherData] = useState(null);

  async function loadHistory() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (type) params.set('type', type);
      if (search.trim()) params.set('search', search.trim());
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      const res = await apiRequest(`/movements?${params.toString()}`);
      setMovements(res.movements);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHistory();
  }, [type, startDate, endDate]);

  async function openVoucher(id) {
    const res = await apiRequest(`/movements/${id}`);
    setVoucherData(res);
  }

  function exportCsv() {
    downloadCsv(
      `historique-mouvements-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Référence', 'Type', 'Date', 'Motif', 'Fournisseur / Client', 'Articles', 'Qté totale', `Montant (${currency})`, 'Note'],
      movements.map((m) => [
        m.reference,
        m.type === 'IN' ? 'Entrée' : 'Sortie',
        m.created_at,
        m.reason,
        m.supplier_name || m.customer_name || 'Direct',
        m.item_count,
        m.total_qty,
        m.total_amount,
        m.note || '',
      ]),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Historique & Bons</h1>
          <p className="text-sm text-slate-500">Consultez tous les bons d'entrée/sortie, imprimez en PDF ou exportez en CSV</p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadHistory();
          }}
          className="relative flex-1 min-w-[220px]"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Référence, motif, fournisseur, client..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </form>

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="">Tous les types</option>
          <option value="IN">Entrées uniquement</option>
          <option value="OUT">Sorties uniquement</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          title="Date de début"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
          title="Date de fin"
        />

        <button
          type="button"
          onClick={loadHistory}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium"
        >
          Rechercher
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
            <tr>
              <th className="py-3.5 px-4">Référence</th>
              <th className="py-3.5 px-4">Type</th>
              <th className="py-3.5 px-4">Date</th>
              <th className="py-3.5 px-4">Tiers / Motif</th>
              <th className="py-3.5 px-4 text-center">Qté</th>
              <th className="py-3.5 px-4 text-right">Montant</th>
              <th className="py-3.5 px-4 text-right">Bon PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan="7" className="py-8 text-center text-slate-500">Chargement...</td>
              </tr>
            ) : movements.length === 0 ? (
              <tr>
                <td colSpan="7" className="py-10 text-center text-slate-500">Aucun mouvement trouvé.</td>
              </tr>
            ) : (
              movements.map((m) => {
                const isEntry = m.type === 'IN';
                return (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-800">{m.reference}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                          isEntry ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {isEntry ? <ArrowDownCircle className="w-3.5 h-3.5" /> : <ArrowUpCircle className="w-3.5 h-3.5" />}
                        {isEntry ? 'Entrée' : 'Sortie'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 text-xs">{formatDateTime(m.created_at)}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{m.supplier_name || m.customer_name || 'Direct'}</p>
                      <p className="text-xs text-slate-500">{m.reason}</p>
                    </td>
                    <td className="py-3 px-4 text-center font-medium text-slate-700">
                      {m.total_qty} <span className="text-xs text-slate-400">({m.item_count} réf.)</span>
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900">
                      {formatCurrency(m.total_amount, currency)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openVoucher(m.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 text-xs font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Voir / PDF
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {voucherData && (
        <PrintableVoucher data={voucherData} onClose={() => setVoucherData(null)} />
      )}
    </div>
  );
}
