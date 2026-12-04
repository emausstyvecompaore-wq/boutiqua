import { Printer, X, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../utils/format.js';

export default function PrintableVoucher({ data, onClose }) {
  if (!data) return null;
  const { movement, items, shop } = data;
  const currency = shop?.currency || 'FCFA';
  const isEntry = movement.type === 'IN';
  const partnerLabel = isEntry ? 'Fournisseur' : 'Client';
  const partnerName = isEntry ? movement.supplier_name : movement.customer_name;
  const partnerPhone = isEntry ? movement.supplier_phone : movement.customer_phone;
  const partnerAddress = isEntry ? movement.supplier_address : movement.customer_address;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden print-only-container">
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            {isEntry ? (
              <ArrowDownCircle className="w-5 h-5 text-emerald-600" />
            ) : (
              <ArrowUpCircle className="w-5 h-5 text-rose-600" />
            )}
            Aperçu du bon — {movement.reference}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              <Printer className="w-4 h-4" />
              Imprimer / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-200"
              aria-label="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-8 space-y-6 text-slate-800">
          <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 pb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{shop?.shop_name || 'Boutique'}</h2>
              {shop?.shop_address && <p className="text-sm text-slate-600 mt-1">{shop.shop_address}</p>}
              {shop?.shop_phone && <p className="text-sm text-slate-600">Tél : {shop.shop_phone}</p>}
              {shop?.shop_email && <p className="text-sm text-slate-600">{shop.shop_email}</p>}
            </div>

            <div className="text-right">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  isEntry ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {isEntry ? "Bon d'entrée de stock" : 'Bon de sortie de stock'}
              </span>
              <p className="text-lg font-bold text-slate-900 mt-2">{movement.reference}</p>
              <p className="text-sm text-slate-500">{formatDateTime(movement.created_at)}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 rounded-xl p-4 border border-slate-200">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">{partnerLabel}</p>
              <p className="font-semibold text-slate-900 mt-1">{partnerName || 'Non spécifié (Direct)'}</p>
              {partnerPhone && <p className="text-sm text-slate-600">Tél : {partnerPhone}</p>}
              {partnerAddress && <p className="text-sm text-slate-600">{partnerAddress}</p>}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Motif & Observations</p>
              <p className="font-semibold text-slate-900 mt-1">{movement.reason}</p>
              {movement.note && <p className="text-sm text-slate-600 mt-1">{movement.note}</p>}
            </div>
          </div>

          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-300 text-left text-slate-600">
                <th className="py-2.5 pr-3">Réf. / SKU</th>
                <th className="py-2.5 pr-3">Désignation</th>
                <th className="py-2.5 pr-3 text-right">Qté</th>
                <th className="py-2.5 pr-3 text-right">Prix unitaire</th>
                <th className="py-2.5 text-right">Sous-total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3 font-mono text-xs text-slate-500">{item.product_sku}</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">
                    {item.product_name}
                    <span className="text-xs text-slate-400 ml-1">({item.product_unit})</span>
                  </td>
                  <td className="py-2.5 pr-3 text-right font-semibold">{item.quantity}</td>
                  <td className="py-2.5 pr-3 text-right">{formatCurrency(item.unit_price, currency)}</td>
                  <td className="py-2.5 text-right font-semibold">{formatCurrency(item.subtotal, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end pt-4 border-t border-slate-200">
            <div className="w-full sm:w-72 bg-slate-900 text-white rounded-xl p-4 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-300">Total du bon</span>
              <span className="text-xl font-bold">{formatCurrency(movement.total_amount, currency)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 pt-8 text-xs text-slate-500">
            <div className="border-t border-slate-300 pt-2 text-center">Signature Responsable Boutique</div>
            <div className="border-t border-slate-300 pt-2 text-center">Signature {partnerLabel}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
