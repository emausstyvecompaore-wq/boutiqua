import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Barcode,
  Plus,
  Trash2,
  CheckCircle2,
  Printer,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { formatCurrency } from '../utils/format.js';
import PrintableVoucher from '../components/PrintableVoucher.jsx';

const ENTRY_REASONS = ['Achat fournisseur', 'Retour client', 'Inventaire (+)', 'Autre entrée'];
const EXIT_REASONS = ['Vente', 'Perte / Casse', 'Retour fournisseur', 'Inventaire (-)', 'Autre sortie'];

export default function MovementFormPage({ type, currency, onMovementCreated }) {
  const isEntry = type === 'IN';
  const [products, setProducts] = useState([]);
  const [partners, setPartners] = useState([]);
  const [partnerId, setPartnerId] = useState('');
  const [reason, setReason] = useState(isEntry ? ENTRY_REASONS[0] : EXIT_REASONS[0]);
  const [note, setNote] = useState('');
  const [items, setItems] = useState([]);

  const [scanCode, setScanCode] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdVoucher, setCreatedVoucher] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');
  const scanInputRef = useRef(null);

  useEffect(() => {
    setReason(isEntry ? ENTRY_REASONS[0] : EXIT_REASONS[0]);
    setPartnerId('');
    setItems([]);
    setNote('');
    setError('');
    setSuccessMsg('');
    loadReferences();
  }, [type]);

  async function loadReferences() {
    try {
      const [prodRes, partRes] = await Promise.all([
        apiRequest('/products'),
        apiRequest(isEntry ? '/suppliers' : '/customers'),
      ]);
      setProducts(prodRes.products);
      setPartners(partRes.items);
    } catch (err) {
      setError(err.message);
    }
  }

  function addProductLine(product) {
    setError('');
    if (!isEntry && product.stock_qty <= 0) {
      setError(`"${product.name}" est en rupture de stock (0 disponible).`);
      return;
    }

    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.product_id === product.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const nextQty = updated[existingIdx].quantity + 1;
        if (!isEntry && nextQty > product.stock_qty) {
          setError(`Stock maximum atteint pour "${product.name}" (${product.stock_qty} disponible).`);
          return prev;
        }
        updated[existingIdx] = { ...updated[existingIdx], quantity: nextQty };
        return updated;
      }

      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          unit: product.unit,
          stock_qty: product.stock_qty,
          quantity: 1,
          unit_price: isEntry ? product.purchase_price : product.sale_price,
        },
      ];
    });
  }

  async function handleScanSubmit(e) {
    e.preventDefault();
    const code = scanCode.trim();
    if (!code) return;
    setError('');

    const localMatch = products.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === code.toLowerCase()) ||
        p.sku.toLowerCase() === code.toLowerCase(),
    );

    if (localMatch) {
      addProductLine(localMatch);
      setScanCode('');
      scanInputRef.current?.focus();
      return;
    }

    try {
      const res = await apiRequest(`/products/lookup/${encodeURIComponent(code)}`);
      addProductLine(res.product);
      setScanCode('');
    } catch (err) {
      setError(err.message);
    }
  }

  function handleSelectAdd() {
    if (!selectedProductId) return;
    const prod = products.find((p) => p.id === Number(selectedProductId));
    if (prod) {
      addProductLine(prod);
      setSelectedProductId('');
    }
  }

  function updateItem(index, field, value) {
    setError('');
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const num = Math.max(field === 'quantity' ? 1 : 0, Math.round(Number(value) || 0));
        return { ...item, [field]: num };
      }),
    );
  }

  function removeItem(index) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);

  async function handleSubmit(e) {
    e.preventDefault();
    if (items.length === 0) {
      setError('Ajoutez au moins un produit avant de valider le bon.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiRequest('/movements', {
        method: 'POST',
        body: {
          type,
          reason,
          supplier_id: isEntry && partnerId ? Number(partnerId) : null,
          customer_id: !isEntry && partnerId ? Number(partnerId) : null,
          note,
          items: items.map((i) => ({
            product_id: i.product_id,
            quantity: i.quantity,
            unit_price: i.unit_price,
          })),
        },
      });

      const voucherData = await apiRequest(`/movements/${res.movement.id}`);
      setCreatedVoucher(voucherData);
      setSuccessMsg(`Bon ${res.movement.reference} enregistré avec succès.`);
      setItems([]);
      setNote('');
      await loadReferences();
      onMovementCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const reasons = isEntry ? ENTRY_REASONS : EXIT_REASONS;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className={`p-3 rounded-2xl ${isEntry ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
          {isEntry ? <ArrowDownCircle className="w-6 h-6" /> : <ArrowUpCircle className="w-6 h-6" />}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isEntry ? 'Nouvelle Entrée de Stock' : 'Nouvelle Sortie de Stock'}
          </h1>
          <p className="text-sm text-slate-500">
            {isEntry
              ? 'Enregistrez une réception fournisseur ou un réapprovisionnement'
              : 'Enregistrez une vente ou un déstockage avec contrôle du stock disponible'}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          {createdVoucher && (
            <button
              type="button"
              onClick={() => setCreatedVoucher({ ...createdVoucher })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <Printer className="w-4 h-4" />
              Imprimer le bon
            </button>
          )}
        </div>
      )}

      {/* Barre d'ajout rapide / Scan code-barres */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-semibold text-slate-900 text-sm">Ajouter des produits au bon</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <form onSubmit={handleScanSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={scanInputRef}
                type="text"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                placeholder="Scanner code-barres ou saisir SKU..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
            >
              Ajouter
            </button>
          </form>

          <div className="flex gap-2">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">-- Sélectionner un produit dans la liste --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id} disabled={!isEntry && p.stock_qty <= 0}>
                  {p.name} ({p.sku}) — Stock : {p.stock_qty} {p.unit}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleSelectAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" />
              Ajouter
            </button>
          </div>
        </div>
      </div>

      {/* Formulaire du bon */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Lignes du bon ({items.length})</h2>
          </div>

          {items.length === 0 ? (
            <div className="p-10 text-center text-slate-400 text-sm">
              Aucun produit ajouté. Scannez un code-barres ou sélectionnez un produit ci-dessus.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Produit</th>
                    <th className="py-3 px-4 text-center">Dispo</th>
                    <th className="py-3 px-4 w-28">Quantité</th>
                    <th className="py-3 px-4 w-36">Prix unit. ({currency})</th>
                    <th className="py-3 px-4 text-right">Sous-total</th>
                    <th className="py-3 px-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => {
                    const exceeds = !isEntry && item.quantity > item.stock_qty;
                    return (
                      <tr key={item.product_id} className={exceeds ? 'bg-rose-50' : ''}>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-400">{item.sku} · {item.unit}</p>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="text-xs font-semibold text-slate-600">{item.stock_qty}</span>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min="1"
                            max={isEntry ? undefined : item.stock_qty}
                            value={item.quantity}
                            onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                            className={`w-full px-2.5 py-1.5 rounded-lg border text-sm font-semibold ${
                              exceeds ? 'border-rose-500 text-rose-700' : 'border-slate-300'
                            }`}
                          />
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="number"
                            min="0"
                            value={item.unit_price}
                            onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                          />
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-900">
                          {formatCurrency(item.quantity * item.unit_price, currency)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => removeItem(idx)}
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4 h-fit">
          <h2 className="font-semibold text-slate-900">Informations du bon</h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {isEntry ? 'Fournisseur' : 'Client'}
            </label>
            <select
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">-- Aucun / Direct --</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Motif</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {reasons.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Note / Observation</label>
            <textarea
              rows="3"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Référence facture, commentaire..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div className="p-4 rounded-xl bg-slate-900 text-white flex items-center justify-between">
            <span className="text-sm text-slate-300">Total estimé</span>
            <span className="text-xl font-bold">{formatCurrency(totalAmount, currency)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting || items.length === 0}
            className={`w-full py-3 px-4 rounded-xl text-white font-semibold text-sm transition disabled:opacity-50 ${
              isEntry ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {submitting
              ? 'Enregistrement...'
              : isEntry
                ? "Valider l'entrée de stock"
                : 'Valider la sortie de stock'}
          </button>
        </div>
      </form>

      {createdVoucher && (
        <PrintableVoucher data={createdVoucher} onClose={() => setCreatedVoucher(null)} />
      )}
    </div>
  );
}
