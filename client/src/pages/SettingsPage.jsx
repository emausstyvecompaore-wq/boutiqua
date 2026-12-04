import { useEffect, useState } from 'react';
import { Save, KeyRound, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../api/client.js';

export default function SettingsPage({ onSettingsUpdated }) {
  const [form, setForm] = useState({
    shop_name: '',
    shop_phone: '',
    shop_address: '',
    shop_email: '',
    currency: 'FCFA',
    default_min_stock: 5,
    username: 'admin',
  });
  const [pwdForm, setPwdForm] = useState({
    newUsername: '',
    currentPassword: '',
    newPassword: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/settings').then((res) => {
      setForm(res.settings);
      setPwdForm((prev) => ({ ...prev, newUsername: res.settings.username }));
    });
  }, []);

  async function saveShopSettings(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await apiRequest('/settings', { method: 'PUT', body: form });
      setForm(res.settings);
      onSettingsUpdated(res.settings);
      setMessage('Paramètres de la boutique enregistrés.');
    } catch (err) {
      setError(err.message);
    }
  }

  async function updatePassword(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await apiRequest('/auth/password', { method: 'PUT', body: pwdForm });
      setPwdForm({ newUsername: res.username, currentPassword: '', newPassword: '' });
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    }
  }

  async function clearAllData() {
    if (
      !window.confirm(
        'Attention : cela supprimera tous les produits, catégories, fournisseurs, clients et bons enregistrés. Continuer ?',
      )
    ) {
      return;
    }
    try {
      const res = await apiRequest('/settings/clear-data', { method: 'POST' });
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Paramètres</h1>
        <p className="text-sm text-slate-500">Configurez les informations de votre boutique et la sécurité administrateur</p>
      </div>

      {message && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      <form onSubmit={saveShopSettings} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-bold text-slate-900">Informations de la boutique (affichées sur les bons PDF)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nom de la boutique *</label>
            <input
              type="text"
              required
              value={form.shop_name}
              onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Téléphone</label>
            <input
              type="text"
              value={form.shop_phone}
              onChange={(e) => setForm({ ...form, shop_phone: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Adresse</label>
            <input
              type="text"
              value={form.shop_address}
              onChange={(e) => setForm({ ...form, shop_address: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              value={form.shop_email}
              onChange={(e) => setForm({ ...form, shop_email: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Devise</label>
            <input
              type="text"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Seuil d'alerte par défaut</label>
            <input
              type="number"
              min="0"
              value={form.default_min_stock}
              onChange={(e) => setForm({ ...form, default_min_stock: Number(e.target.value) })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>
        <div className="pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <Save className="w-4 h-4" />
            Enregistrer les paramètres
          </button>
        </div>
      </form>

      <form onSubmit={updatePassword} className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-bold text-slate-900 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-slate-600" />
          Sécurité du compte administrateur
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Identifiant</label>
            <input
              type="text"
              required
              value={pwdForm.newUsername}
              onChange={(e) => setPwdForm({ ...pwdForm, newUsername: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Mot de passe actuel</label>
            <input
              type="password"
              required
              value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Nouveau mot de passe (min. 6)</label>
            <input
              type="password"
              required
              minLength="6"
              value={pwdForm.newPassword}
              onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>
        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold"
        >
          Mettre à jour les identifiants
        </button>
      </form>

      <div className="bg-rose-50 rounded-2xl p-6 border border-rose-200 space-y-3">
        <h2 className="font-bold text-rose-900 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-600" />
          Zone de réinitialisation
        </h2>
        <p className="text-sm text-rose-800">
          Utile pour démarrer avec une base vierge après avoir testé les données de démonstration.
        </p>
        <button
          type="button"
          onClick={clearAllData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
        >
          <Trash2 className="w-4 h-4" />
          Vider les données métier
        </button>
      </div>
    </div>
  );
}
