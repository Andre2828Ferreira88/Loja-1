export const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const qs = (sel, root = document) => root.querySelector(sel);
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
export const byId = (id) => document.getElementById(id);

export function toast(message, type = 'success') {
  let el = document.querySelector('[data-toast]');
  if (!el) {
    el = document.createElement('div');
    el.dataset.toast = '';
    el.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:9999;background:#111;color:#fff;border:1px solid #333;padding:14px 16px;max-width:360px;font-size:13px;letter-spacing:.02em;box-shadow:0 18px 60px rgba(0,0,0,.35)';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.background = type === 'error' ? '#2a0505' : '#111';
  el.style.borderColor = type === 'error' ? '#7a1d1d' : '#333';
  clearTimeout(window.__concretoToastTimer);
  window.__concretoToastTimer = setTimeout(() => el.remove(), 4200);
}

export function setupNotice(message) {
  if (document.querySelector('[data-setup-notice]')) return;
  const el = document.createElement('div');
  el.dataset.setupNotice = '';
  el.innerHTML = `<strong>Supabase pendente:</strong> ${message}`;
  el.style.cssText = 'position:sticky;top:0;z-index:9998;background:#f4f0e8;color:#111;padding:12px 18px;border-bottom:1px solid #111;font-size:13px;text-align:center';
  document.body.prepend(el);
}

export function getParam(name) {
  return new URLSearchParams(location.search).get(name);
}

export function slugify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
