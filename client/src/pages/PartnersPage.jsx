import { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Phone, MapPin, Mail, X } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatCurrency } from '../utils/format.js';

export default function PartnersPage({ kind, currency }) {
  const isSupplier = kind === 'suppliers';
  const endpoint = isSupplier ? '/suppliers' : '/customers';
  const title = isSupplier ? 'Fournisseurs' : 'Clients';
  const singular = isSupplier ? 'fournisseur' : 'client';

  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  async function loadItems() {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await apiRequest(`${endpoint}${q}`);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setSearch('');
    loadItems();
  }, [kind]);

  async function saveItem(e) {
    e.preventDefault();
    try {
      if (modal.mode === 'create') {
        await apiRequest(endpoint, { method: 'POST', body: modal });
      } else {
        await apiRequest(`${endpoint}/${modal.id}`, { method: 'PUT', body: modal });
      }
      setModal(null);
      loadItems();
    } catch (err) {
      alert(err.message);
    }
  }

  async function removeItem(item) {
    if (!window.confirm(`Supprimer le ${singular} "${item.name}" ?`)) return;
    try {
      await apiRequest(`${endpoint}/${item.id}`, { method: 'DELETE' });
      loadItems();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-500">
            {isSupplier
              ? 'Gérez vos fournisseurs et suivez le volume de vos approvisionnements'
              : 'Gérez vos clients et consultez l’historique de leurs achats'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModal({ mode: 'create', name: '', phone: '', email: '', address: '', notes: '' })}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Nouveau {singular}
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadItems();
        }}
        className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Rechercher un ${singular} par nom, téléphone ou email...`}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium">
          Rechercher
        </button>
      </form>

      {loading ? (
        <div className="p-8 text-center text-slate-500">Chargement...</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 border border-slate-200 text-center text-slate-500 text-sm">
          Aucun {singular} enregistré.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((item) => (
            <div key={item.id} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-slate-900 text-base">{item.name}</h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setModal({ mode: 'edit', ...item })}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  {item.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.phone}</span>
                    </div>
                  )}
                  {item.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.email}</span>
                    </div>
                  )}
                  {item.address && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{item.address}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">{item.movement_count} bon(s)</span>
                <span className="font-bold text-slate-900">{formatCurrency(item.total_amount, currency)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">
                {modal.mode === 'create' ? `Nouveau ${singular}` : `Modifier le ${singular}`}
              </h2>
              <button type="button" onClick={() => setModal(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveItem} className="p-6 space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nom *</label>
                <input
                  type="text"
                  required
                  value={modal.name}
                  onChange={(e) => setModal({ ...modal, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Téléphone</label>
                <input
                  type="text"
                  value={modal.phone}
                  onChange={(e) => setModal({ ...modal, phone: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={modal.email}
                  onChange={(e) => setModal({ ...modal, email: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Adresse</label>
                <input
                  type="text"
                  value={modal.address}
                  onChange={(e) => setModal({ ...modal, address: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows="2"
                  value={modal.notes}
                  onChange={(e) => setModal({ ...modal, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-xl border border-slate-300">
                  Annuler
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold">
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
