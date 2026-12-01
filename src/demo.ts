import type { Analysis, Product } from './types';
import { parseActives } from './validation';

export const demoProducts: Product[] = [
  { id: 'demo-niacinamide', name: 'Serum Niacinamide Demo', inci: 'Aqua, Niacinamide, Glycerin, Zinc PCA, Phenoxyethanol', category: 'Serum' },
  { id: 'demo-hydration', name: 'Pelembap Hidrasi Demo', inci: 'Aqua, Glycerin, Sodium Hyaluronate, Panthenol, Phenoxyethanol', category: 'Pelembap' },
  { id: 'demo-retinol', name: 'Serum Retinol Demo', inci: 'Squalane, Retinol, Tocopherol, Caprylic/Capric Triglyceride', category: 'Serum' },
].map(p => ({ ...p, brand: 'SkinSync Demo', origin: 'catalog', confirmed: true, eligible: true }));

export function demoAnalysis(selected: Product[]): Analysis {
  const products = selected.map(p => ({ ...p, groups: parseActives(p.inci) }));
  const counts = new Map<string, number>();
  for (const p of products) for (const name of p.groups) counts.set(name, (counts.get(name) || 0) + 1);
  return { id: crypto.randomUUID(), status: 'complete', result: {
    version: 'recording-demo', products,
    pairs: products.flatMap((a, i) => products.slice(i + 1).map(b => ({ a: a.name, b: b.name, findings: [], limited: true }))),
    stacked: [...counts].filter(([, count]) => count > 1).map(([name, count]) => ({ name, count })),
    warning_count: 0, limited: true, created_at: new Date().toISOString(),
  } };
}

export function restoreDemo(): { credits: number; selected: Product[]; analysis: Analysis | null } | null {
  try {
    const value = JSON.parse(sessionStorage.getItem('skinsync-demo') || 'null');
    if (value && Number.isInteger(value.credits) && value.credits >= 0 && value.credits <= 3 && Array.isArray(value.selected) && value.selected.length <= 3 && value.selected.every((p: Product) => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.inci === 'string')) {
      return { credits: value.credits, selected: value.selected, analysis: value.analysis?.result?.version === 'recording-demo' ? value.analysis : null };
    }
  } catch { /* A blocked storage area starts a fresh demo. */ }
  return null;
}
