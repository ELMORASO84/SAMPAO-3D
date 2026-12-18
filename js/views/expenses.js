// SAMPAO 3D · Pantalla Gastos
import { get, save, uid } from '../store.js';
import { field, select, bindInputs, toast, icon, $, confirmBox, parseNum } from '../ui.js';
import { money, monthKey, monthLabel, dateLabel, todayISO, esc } from '../format.js';

export function renderExpenses(root) {
  const st = get();
  const cats = st.settings.expenseCategories.length ? st.settings.expenseCategories : ['Otros'];
  const form = { date: todayISO(), category: cats[0], amount: 0, note: '' };
  const byMonth = {};
  [...st.expenses].sort((a, b) => (b.date || '').localeCompare(a.date || '')).forEach((e) => {
    const k = monthKey(e.date);
    (byMonth[k] = byMonth[k] || []).push(e);
  });
  root.innerHTML = `
  <header class="top"><h1>Gastos</h1></header>
  <section class="card" id="expform">
    <h2>Registrar gasto</h2>
    <div class="grid2">
      ${field({ label: 'Monto', bind: 'amount', value: '' })}
      ${select({ label: 'Categoría', bind: 'category', value: form.category, options: cats.map((c) => ({ value: c, label: c })) })}
      ${field({ label: 'Fecha', bind: 'date', value: form.date, kind: 'date' })}
      ${field({ label: 'Nota', bind: 'note', value: '', kind: 'text', placeholder: 'Ej. 2 rollos PETG' })}
    </div>
    <button type="button" class="btn primary block" data-action="add">${icon('plus')} Guardar gasto</button>
  </section>
  ${Object.keys(byMonth).length ? Object.entries(byMonth).map(([k, list]) => `
    <section class="card">
      <div class="row"><h2>${monthLabel(k)}</h2><strong>${money(list.reduce((a, b) => a + (Number(b.amount) || 0), 0))}</strong></div>
      <ul class="list">${list.map((e) => `<li><span>${esc(e.category)}${e.note ? `<small class="muted"> · ${esc(e.note)}</small>` : ''}<small class="muted block">${dateLabel(e.date)}</small></span><span>${money(e.amount)} <button class="icon-btn danger" data-action="del" data-id="${e.id}" aria-label="Borrar gasto">${icon('trash')}</button></span></li>`).join('')}</ul>
    </section>`).join('') : '<p class="empty">Aún no registras gastos. Anota compras de filamento, repuestos, luz o envíos para ver tu ganancia real.</p>'}`;

  bindInputs($('#expform', root), form);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    if (b.dataset.action === 'add') {
      const amount = parseNum(form.amount);
      if (!(amount > 0)) { toast('Escribe un monto mayor que cero', 'warn'); return; }
      st.expenses.push({ id: uid(), date: form.date || todayISO(), category: form.category, amount, note: form.note || '' });
      save();
      toast('Gasto guardado');
    } else if (b.dataset.action === 'del') {
      if (!confirmBox('¿Borrar este gasto?')) return;
      st.expenses = st.expenses.filter((x) => x.id !== b.dataset.id);
      save();
    } else return;
    const f = root.cloneNode(false);
    root.replaceWith(f);
    renderExpenses(f);
  });
}
