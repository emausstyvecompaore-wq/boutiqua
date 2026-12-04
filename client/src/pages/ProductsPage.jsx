import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Edit2,
  Trash2,
  Barcode,
  Tag,
  X,
  Printer,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatCurrency, downloadCsv } from '../utils/format.js';
import BarcodeBadge from '../components/BarcodeBadge.jsx';

export default function ProductsPage({ currency, defaultMinStock = 5 }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [productModal, setProductModal] = useState(null);
  const [categoryModal, setCategoryModal] = useState(false);
  const [barcodePreview, setBarcodePreview] = useState(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#2563eb');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryId) params.set('categoryId', categoryId);
      if (status !== 'all') params.set('status', status);

      const [prodRes, catRes] = await Promise.all([
        apiRequest(`/products?${params.toString()}`),
        apiRequest('/categories'),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [categoryId, status]);

  function openNewProduct() {
    setProductModal({
      mode: 'create',
      name: '',
      sku: '',
      barcode: '',
      category_id: categories[0]?.id || '',
      unit: 'Unité',
      purchase_price: 0,
      sale_price: 0,
      min_stock_alert: defaultMinStock,
      initial_stock: 0,
      notes: '',
    });
  }

  function openEditProduct(p) {
    setProductModal({
      mode: 'edit',
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode || '',
      category_id: p.category_id || '',
      unit: p.unit,
      purchase_price: p.purchase_price,
      sale_price: p.sale_price,
      min_stock_alert: p.min_stock_alert,
      notes: p.notes || '',
    });
  }

  async function saveProduct(e) {
    e.preventDefault();
    try {
      if (productModal.mode === 'create') {
        await apiRequest('/products', { method: 'POST', body: productModal });
      } else {
        await apiRequest(`/products/${productModal.id}`, { method: 'PUT', body: productModal });
      }
      setProductModal(null);
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  }

  async function deleteProduct(p) {
    if (!window.confirm(`Supprimer le produit "${p.name}" ?`)) return;
    try {
      await apiRequest(`/products/${p.id}`, { method: 'DELETE' });
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  }

  async function createCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: { name: newCatName.trim(), color: newCatColor },
      });
      setNewCatName('');
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  }

  async function deleteCategory(cat) {
    if (!window.confirm(`Supprimer la catégorie "${cat.name}" ?`)) return;
    try {
      await apiRequest(`/categories/${cat.id}`, { method: 'DELETE' });
      loadAll();
    } catch (err) {
      alert(err.message);
    }
  }

  function exportCsv() {
    downloadCsv(
      `etat-stock-${new Date().toISOString().slice(0, 10)}.csv`,
      ['SKU', 'Code-barres', 'Nom', 'Catégorie', 'Unité', 'Prix Achat', 'Prix Vente', 'Stock Actuel', 'Seuil Alerte'],
      products.map((p) => [
        p.sku,
        p.barcode || '',
        p.name,
        p.category_name || '',
        p.unit,
        p.purchase_price,
        p.sale_price,
        p.stock_qty,
        p.min_stock_alert,
      ]),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Catalogue & État du Stock</h1>
          <p className="text-sm text-slate-500">Gérez vos produits, codes-barres, prix et seuils d'alerte</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700"
          >
            <Tag className="w-4 h-4" />
            Catégories
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            Nouveau produit
          </button>
        </div>
      </div>

      {/* Filtres & Recherche code-barres */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-wrap items-center gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadAll();
          }}
          className="relative flex-1 min-w-[240px]"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher ou scanner un code-barres / SKU (Entrée)..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </form>

        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
        >
          <option value="all">Tous les statuts</option>
          <option value="ok">Stock normal</option>
          <option value="low">Stock faible</option>
          <option value="out">En rupture</option>
        </select>

        <button
          type="button"
          onClick={loadAll}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          Filtrer
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {/* Tableau */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase">
            <tr>
              <th className="py-3.5 px-4">Produit</th>
              <th className="py-3.5 px-4">SKU / Code-barres</th>
              <th className="py-3.5 px-4">Catégorie</th>
              <th className="py-3.5 px-4 text-right">Prix Achat</th>
              <th className="py-3.5 px-4 text-right">Prix Vente</th>
              <th className="py-3.5 px-4 text-center">Stock</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan="7" className="py-8 text-center text-slate-500">Chargement...</td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan="7" className="py-10 text-center text-slate-500">Aucun produit trouvé.</td>
              </tr>
            ) : (
              products.map((p) => {
                const isOut = p.stock_qty === 0;
                const isLow = p.stock_qty > 0 && p.stock_qty <= p.min_stock_alert;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-400">Unité : {p.unit}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      <div>{p.sku}</div>
                      {p.barcode && <div className="text-slate-400">{p.barcode}</div>}
                    </td>
                    <td className="py-3 px-4">
                      {p.category_name ? (
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700"
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: p.category_color || '#64748b' }}
                          />
                          {p.category_name}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700">{formatCurrency(p.purchase_price, currency)}</td>
                    <td className="py-3 px-4 text-right font-medium text-slate-900">{formatCurrency(p.sale_price, currency)}</td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${
                          isOut
                            ? 'bg-rose-100 text-rose-700'
                            : isLow
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.stock_qty} {p.unit}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5">Seuil : {p.min_stock_alert}</div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        {p.barcode && (
                          <button
                            type="button"
                            onClick={() => setBarcodePreview(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="Étiquette code-barres"
                          >
                            <Barcode className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditProduct(p)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                          title="Modifier"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(p)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Produit */}
      {productModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">
                {productModal.mode === 'create' ? 'Nouveau produit' : 'Modifier le produit'}
              </h2>
              <button type="button" onClick={() => setProductModal(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveProduct} className="p-6 space-y-4 text-sm">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Nom du produit *</label>
                <input
                  type="text"
                  required
                  value={productModal.name}
                  onChange={(e) => setProductModal({ ...productModal, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">SKU (auto si vide)</label>
                  <input
                    type="text"
                    value={productModal.sku}
                    onChange={(e) => setProductModal({ ...productModal, sku: e.target.value })}
                    placeholder="PRD-0001"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Code-barres (auto si vide)</label>
                  <input
                    type="text"
                    value={productModal.barcode}
                    onChange={(e) => setProductModal({ ...productModal, barcode: e.target.value })}
                    placeholder="Scannez ou laissez vide"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Catégorie</label>
                  <select
                    value={productModal.category_id}
                    onChange={(e) => setProductModal({ ...productModal, category_id: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">Aucune</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Unité</label>
                  <input
                    type="text"
                    value={productModal.unit}
                    onChange={(e) => setProductModal({ ...productModal, unit: e.target.value })}
                    placeholder="Pièce, Sac, Pack..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Prix d'achat ({currency})</label>
                  <input
                    type="number"
                    min="0"
                    value={productModal.purchase_price}
                    onChange={(e) => setProductModal({ ...productModal, purchase_price: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Prix de vente ({currency})</label>
                  <input
                    type="number"
                    min="0"
                    value={productModal.sale_price}
                    onChange={(e) => setProductModal({ ...productModal, sale_price: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Seuil d'alerte stock</label>
                  <input
                    type="number"
                    min="0"
                    value={productModal.min_stock_alert}
                    onChange={(e) => setProductModal({ ...productModal, min_stock_alert: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                {productModal.mode === 'create' && (
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Stock initial</label>
                    <input
                      type="number"
                      min="0"
                      value={productModal.initial_stock}
                      onChange={(e) => setProductModal({ ...productModal, initial_stock: Number(e.target.value) })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows="2"
                  value={productModal.notes}
                  onChange={(e) => setProductModal({ ...productModal, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Catégories */}
      {categoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="font-bold text-slate-900">Gérer les catégories</h2>
              <button type="button" onClick={() => setCategoryModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <form onSubmit={createCategory} className="flex items-center gap-2">
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Nouvelle catégorie..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button type="submit" className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold">
                  Ajouter
                </button>
              </form>

              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                      <span className="text-sm font-medium text-slate-800">{cat.name}</span>
                      <span className="text-xs text-slate-400">({cat.product_count})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCategory(cat)}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Aperçu Code-barres imprimable */}
      {barcodePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden print-only-container">
            <div className="no-print flex items-center justify-between px-5 py-3 border-b border-slate-200">
              <h3 className="font-semibold text-slate-900 text-sm">Étiquette Code-barres</h3>
              <button type="button" onClick={() => setBarcodePreview(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col items-center text-center">
              <p className="font-bold text-slate-900">{barcodePreview.name}</p>
              <p className="text-sm font-semibold text-blue-600 mt-0.5">
                {formatCurrency(barcodePreview.sale_price, currency)}
              </p>
              <div className="mt-3 p-3 border border-dashed border-slate-300 rounded-xl bg-white">
                <BarcodeBadge value={barcodePreview.barcode} />
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="no-print mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium"
              >
                <Printer className="w-4 h-4" />
                Imprimer l'étiquette
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
