export type Page = 'beranda' | 'katalog' | 'pindai' | 'pilihan' | 'hasil' | 'akun' | 'kredit' | 'panduan';
const pages: Page[] = ['beranda', 'katalog', 'pindai', 'pilihan', 'hasil', 'akun', 'kredit', 'panduan'];
const knownPage = (value: string): value is Page => pages.includes(value as Page);
const pathFor = (page: Page) => page === 'beranda' ? '/' : `/${page}`;

export function currentPage(): Page {
  const key = location.pathname.replace(/^\/+|\/+$/g, '');
  return knownPage(key) ? key : 'beranda';
}

export function navigate(page: Page) {
  const path = pathFor(page);
  if (location.pathname + location.search + location.hash !== path) history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function installNavigation() {
  function convertBookmark() {
    const legacy = location.hash.slice(1);
    if (!knownPage(legacy)) return;
    history.replaceState(history.state, '', pathFor(legacy) + location.search);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  function clicked(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    const legacy = url.hash.slice(1);
    const route = knownPage(legacy) ? legacy : url.pathname.replace(/^\/+|\/+$/g, '');
    if (url.hash && !knownPage(legacy)) return;
    if (route !== '' && !knownPage(route)) return;
    event.preventDefault();
    const path = pathFor(route === '' ? 'beranda' : route as Page) + url.search;
    if (location.pathname + location.search + location.hash !== path) history.pushState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  convertBookmark();
  document.addEventListener('click', clicked);
  window.addEventListener('hashchange', convertBookmark);
  return () => {
    document.removeEventListener('click', clicked);
    window.removeEventListener('hashchange', convertBookmark);
  };
}
