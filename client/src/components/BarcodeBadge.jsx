import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export default function BarcodeBadge({ value, height = 38, displayValue = true, className = '' }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, String(value), {
        format: 'CODE128',
        lineColor: '#0f172a',
        width: 1.5,
        height,
        displayValue,
        fontSize: 11,
        margin: 4,
      });
    } catch {
      // Fallback silencieux si la valeur est invalide
    }
  }, [value, height, displayValue]);

  if (!value) return null;
  return <svg ref={svgRef} className={className} />;
}
