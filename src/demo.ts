import type { Analysis, Product, Rule } from './types';
import { parseActives } from './validation';

export function demoAnalysis(selected: Product[], catalogue: Product[], rules: Rule[]): Analysis {
  const products = selected.map(p => {
    const canonical = p.origin === 'catalog' ? catalogue.find(item => item.id === p.id && item.eligible) : p;
    if (!canonical) throw new Error('Produk tidak lagi tersedia. Pilih ulang dari katalog.');
    return { ...canonical, groups: parseActives(canonical.inci) };
  });
  const pairs = products.flatMap((a, i) => products.slice(i + 1).map(b => ({
    a: a.name, b: b.name,
    findings: a.origin === 'catalog' && b.origin === 'catalog' ? rules.filter(rule => rule.review_status === 'source_checked' && ((rule.product_a === a.id && rule.product_b === b.id) || (rule.product_a === b.id && rule.product_b === a.id))) : [],
    limited: a.origin === 'scan' || b.origin === 'scan',
  })));
  const counts = new Map<string, number>();
  for (const p of products) for (const name of p.groups) counts.set(name, (counts.get(name) || 0) + 1);
  return { id: crypto.randomUUID(), status: 'complete', result: {
    version: 'catalog-demo-v2', products,
    pairs,
    stacked: [...counts].filter(([, count]) => count > 1).map(([name, count]) => ({ name, count })),
    warning_count: pairs.reduce((total, pair) => total + pair.findings.length, 0), limited: products.some(p => p.origin === 'scan'), created_at: new Date().toISOString(),
  } };
}

export function restoreDemo(): { credits: number; selected: Product[]; analysis: Analysis | null } | null {
  try {
    const value = JSON.parse(sessionStorage.getItem('skinsync-demo') || 'null');
    if (value && Number.isInteger(value.credits) && value.credits >= 0 && value.credits <= 3 && Array.isArray(value.selected) && value.selected.length <= 3 && value.selected.every((p: Product) => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.inci === 'string')) {
      return { credits: value.credits, selected: value.selected.filter((p: Product) => !p.id.startsWith('demo-')), analysis: value.analysis?.result?.version === 'catalog-demo-v2' ? value.analysis : null };
    }
  } catch { /* A blocked storage area starts a fresh demo. */ }
  return null;
}
