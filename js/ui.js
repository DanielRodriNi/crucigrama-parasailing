import { state } from './state.js';

const dlg = () => document.getElementById('modal');

/**
 * Modal genérico sobre <dialog>. onAction(value, ctx) puede devolver false para mantenerlo abierto.
 */
export function openModal({ title, html, node, actions = [], className = '', onAction, dismissible = true }) {
  return new Promise(resolve => {
    const d = dlg();
    if (d.open) d.close();
    d.className = className;
    d.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'modal-box';
    if (title) {
      const h = document.createElement('h2');
      h.textContent = title;
      box.append(h);
    }
    const body = document.createElement('div');
    body.className = 'modal-body';
    if (node) body.append(node); else if (html) body.innerHTML = html;
    box.append(body);
    const acts = document.createElement('div');
    acts.className = 'modal-actions';
    let done = false;
    const close = v => {
      if (done) return;
      done = true;
      d.close();
      state.ui.modalOpen = Math.max(0, state.ui.modalOpen - 1);
      resolve(v);
    };
    for (const a of actions) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (a.primary ? ' btn-primary' : '') + (a.ghost ? ' btn-ghost' : '');
      b.textContent = a.label;
      b.addEventListener('click', async () => {
        if (onAction) {
          const keep = await onAction(a.value, { box, body, button: b, buttons: acts.querySelectorAll('button') });
          if (keep === false) return;
        }
        close(a.value);
      });
      acts.append(b);
    }
    box.append(acts);
    d.append(box);
    d.oncancel = e => { e.preventDefault(); if (dismissible) close(null); };
    state.ui.modalOpen++;
    d.showModal();
  });
}

/** Texto flotante efímero (troleos, avisos). rect = DOMRect de referencia. */
export function toast(text, rect = null, cls = '') {
  const layer = document.getElementById('fx-layer');
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.textContent = text;
  layer.append(t);
  const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
  const y = rect ? rect.top : innerHeight * 0.3;
  const half = t.offsetWidth / 2 + 8;
  t.style.left = `${Math.min(innerWidth - half, Math.max(half, x))}px`;
  t.style.top = `${Math.max(40, y)}px`;
  t.animate([
    { transform: 'translate(-50%, 0) scale(.8)', opacity: 0 },
    { transform: 'translate(-50%, -18px) scale(1)', opacity: 1, offset: 0.15 },
    { transform: 'translate(-50%, -40px) scale(1)', opacity: 1, offset: 0.75 },
    { transform: 'translate(-50%, -60px) scale(.95)', opacity: 0 },
  ], { duration: 1400, easing: 'ease-out', fill: 'forwards' }).onfinish = () => t.remove();
}

export function announce(text) {
  const live = document.getElementById('sr-live');
  if (live) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
}
