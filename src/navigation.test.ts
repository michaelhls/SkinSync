// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { currentPage, navigate, installNavigation } from './navigation';

afterEach(() => { history.replaceState(null, '', '/'); document.body.innerHTML = ''; });

it('reads direct paths and uses the root URL for home', () => {
  history.replaceState(null, '', '/katalog');
  expect(currentPage()).toBe('katalog');
  navigate('beranda');
  expect(location.pathname).toBe('/');
  expect(location.hash).toBe('');
});

it('changes pages without reloading or discarding selected UI state', () => {
  const stop = installNavigation();
  document.body.innerHTML = '<a href="/akun">Akun</a><input value="pilihan tersimpan">';
  document.querySelector('a')!.click();
  expect(location.pathname).toBe('/akun');
  expect(document.querySelector('input')!.value).toBe('pilihan tersimpan');
  stop();
});

it('converts old bookmarked hashes while preserving query parameters', () => {
  history.replaceState(null, '', '/?from=email#katalog');
  const stop = installNavigation();
  expect(location.pathname + location.search + location.hash).toBe('/katalog?from=email');
  stop();
});

it('preserves authentication fragments and ordinary anchor links', () => {
  history.replaceState(null, '', '/akun#access_token=example&type=recovery');
  const stop = installNavigation();
  expect(location.hash).toBe('#access_token=example&type=recovery');
  document.body.innerHTML = '<a href="/katalog" target="_blank">Tab baru</a><a href="#content">Lewati</a>';
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
  document.querySelector('a')!.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
  stop();
});

it('notifies the app for internal navigation and reads browser history events', () => {
  let page = currentPage();
  const changed = () => { page = currentPage(); };
  window.addEventListener('popstate', changed);
  navigate('panduan');
  expect(page).toBe('panduan');
  history.replaceState(null, '', '/katalog');
  window.dispatchEvent(new PopStateEvent('popstate'));
  expect(page).toBe('katalog');
  window.removeEventListener('popstate', changed);
});
