'use strict';
/* ================= البيانات والتخزين ================= */
const DBKEY = 'kw_company_acc_v1';
const TABLES = ['lands', 'customers', 'sales', 'projects', 'receipts', 'projectCosts', 'expenses', 'partners', 'partnerTx'];
let db = loadDb();

function loadDb() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(DBKEY)) || {}; } catch (e) { d = {}; }
  TABLES.forEach(t => { if (!Array.isArray(d[t])) d[t] = []; });
  d.meta = d.meta || {};
  return d;
}
function save() { localStorage.setItem(DBKEY, JSON.stringify(db)); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => { if (typeof v === 'number') return v; const n = parseFloat(String(v ?? '').replace(/[,،\s]/g, '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); return isNaN(n) ? 0 : n; };
const fmt = n => num(n).toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const money = n => fmt(n) + ' د.ك';
const today = () => new Date().toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byId = (t, id) => db[t].find(r => r.id === id);
const sum = (arr, k) => arr.reduce((a, r) => a + num(r[k]), 0);
const cls = n => n < 0 ? 'neg' : 'pos';

/* ================= تسميات ================= */
const landLabel = l => l ? ('قطعة ' + l.plot + (l.location ? ' - ' + l.location : '')) : '—';
const custName = id => byId('customers', id)?.name || '—';
const saleOfLand = landId => db.sales.find(s => s.landId === landId);
const saleLabel = s => 'بيع ' + landLabel(byId('lands', s.landId)) + ' / ' + custName(s.customerId);
const projLabel = p => 'مشروع ' + p.name + ' / ' + custName(p.customerId);
const paidFor = ref => sum(db.receipts.filter(r => r.ref === ref), 'amount');
const refLabel = ref => {
  if (!ref) return '—';
  const [k, id] = ref.split(':');
  const r = byId(k === 's' ? 'sales' : 'projects', id);
  return r ? (k === 's' ? saleLabel(r) : projLabel(r)) : '—';
};

/* ================= تعريف الجداول ================= */
const CAT_COST = ['مواد بناء', 'عمالة', 'مقاول باطن', 'معدات', 'تصاريح ورسوم', 'تصميم وإشراف', 'أخرى'];
const CAT_EXP = ['رواتب', 'إيجار', 'كهرباء وماء', 'مواصلات ووقود', 'تسويق', 'رسوم حكومية', 'صيانة', 'ضيافة', 'أخرى'];
const PAY_METHODS = ['نقدي', 'تحويل بنكي', 'شيك', 'كي نت'];
const custOpts = () => db.customers.map(c => ({ v: c.id, l: c.name }));
const F_NOTES = { k: 'notes', l: 'ملاحظات', t: 'textarea' };

const S = {
  lands: { title: 'قطعة أرض', sheet: 'الأراضي', fields: [
    { k: 'plot', l: 'رقم القطعة', req: 1 }, { k: 'location', l: 'الموقع / المنطقة' },
    { k: 'area', l: 'المساحة م²', t: 'number' }, { k: 'cost', l: 'تكلفة الشراء', t: 'number' },
    { k: 'price', l: 'سعر البيع المطلوب', t: 'number' }, F_NOTES] },
  customers: { title: 'عميل', sheet: 'العملاء', fields: [
    { k: 'name', l: 'الاسم', req: 1 }, { k: 'phone', l: 'الهاتف' }, { k: 'civilId', l: 'الرقم المدني' }, F_NOTES] },
  sales: { title: 'بيع أرض', sheet: 'المبيعات', fields: [
    { k: 'date', l: 'التاريخ', t: 'date', req: 1 },
    { k: 'landId', l: 'القطعة', t: 'select', req: 1, auto: ['lands', 'plot'], opts: () => db.lands.map(l => ({ v: l.id, l: landLabel(l), alt: [String(l.plot)] })) },
    { k: 'customerId', l: 'العميل', t: 'select', req: 1, auto: ['customers', 'name'], opts: custOpts },
    { k: 'price', l: 'سعر البيع', t: 'number', req: 1 }, F_NOTES] },
  projects: { title: 'مشروع بناء', sheet: 'مشاريع البناء', fields: [
    { k: 'name', l: 'اسم المشروع', req: 1 },
    { k: 'customerId', l: 'العميل', t: 'select', req: 1, auto: ['customers', 'name'], opts: custOpts },
    { k: 'landId', l: 'على قطعة (اختياري)', t: 'select', opts: () => db.lands.map(l => ({ v: l.id, l: landLabel(l), alt: [String(l.plot)] })) },
    { k: 'contractValue', l: 'قيمة العقد', t: 'number', req: 1 },
    { k: 'startDate', l: 'تاريخ البدء', t: 'date' },
    { k: 'status', l: 'الحالة', t: 'select', opts: ['جاري', 'منتهي', 'متوقف'] }, F_NOTES] },
  receipts: { title: 'دفعة مقبوضة', sheet: 'المقبوضات', fields: [
    { k: 'date', l: 'التاريخ', t: 'date', req: 1 },
    { k: 'ref', l: 'مقابل', t: 'select', req: 1, opts: () => [
      ...db.sales.map(s => ({ v: 's:' + s.id, l: saleLabel(s) })),
      ...db.projects.map(p => ({ v: 'p:' + p.id, l: projLabel(p), alt: [p.name] }))] },
    { k: 'amount', l: 'المبلغ', t: 'number', req: 1 },
    { k: 'method', l: 'طريقة الدفع', t: 'select', opts: PAY_METHODS }, F_NOTES] },
  projectCosts: { title: 'تكلفة مشروع', sheet: 'تكاليف المشاريع', fields: [
    { k: 'date', l: 'التاريخ', t: 'date', req: 1 },
    { k: 'projectId', l: 'المشروع', t: 'select', req: 1, opts: () => db.projects.map(p => ({ v: p.id, l: p.name })) },
    { k: 'category', l: 'البند', t: 'select', opts: CAT_COST },
    { k: 'amount', l: 'المبلغ', t: 'number', req: 1 },
    { k: 'supplier', l: 'المورد / المقاول' }, F_NOTES] },
  expenses: { title: 'مصروف عام', sheet: 'المصاريف العامة', fields: [
    { k: 'date', l: 'التاريخ', t: 'date', req: 1 },
    { k: 'category', l: 'البند', t: 'select', req: 1, opts: CAT_EXP },
    { k: 'amount', l: 'المبلغ', t: 'number', req: 1 }, F_NOTES] },
  partners: { title: 'شريك', sheet: 'الشركاء', fields: [
    { k: 'name', l: 'اسم الشريك', req: 1 }, { k: 'share', l: 'نسبة الملكية %', t: 'number', req: 1 },
    { k: 'phone', l: 'الهاتف' }, F_NOTES] },
  partnerTx: { title: 'حركة شريك', sheet: 'حركات الشركاء', fields: [
    { k: 'date', l: 'التاريخ', t: 'date', req: 1 },
    { k: 'partnerId', l: 'الشريك', t: 'select', req: 1, auto: ['partners', 'name'], opts: () => db.partners.map(p => ({ v: p.id, l: p.name })) },
    { k: 'type', l: 'نوع الحركة', t: 'select', req: 1, opts: [{ v: 'capital', l: 'إيداع رأس مال' }, { v: 'withdrawal', l: 'سحب / توزيع أرباح' }] },
    { k: 'amount', l: 'المبلغ', t: 'number', req: 1 }, F_NOTES] },
};
const normOpts = f => (typeof f.opts === 'function' ? f.opts() : f.opts).map(o => typeof o === 'string' ? { v: o, l: o } : o);

// علاقات تمنع الحذف
const DEPENDS = {
  lands: id => db.sales.some(s => s.landId === id) || db.projects.some(p => p.landId === id),
  customers: id => db.sales.some(s => s.customerId === id) || db.projects.some(p => p.customerId === id),
  sales: id => db.receipts.some(r => r.ref === 's:' + id),
  projects: id => db.receipts.some(r => r.ref === 'p:' + id) || db.projectCosts.some(c => c.projectId === id),
  partners: id => db.partnerTx.some(t => t.partnerId === id),
};

/* ================= الحسابات ================= */
function calc() {
  const salesRev = sum(db.sales, 'price');
  const soldLandCost = db.sales.reduce((a, s) => a + num(byId('lands', s.landId)?.cost), 0);
  const projRev = sum(db.projects, 'contractValue');
  const projCost = sum(db.projectCosts, 'amount');
  const exp = sum(db.expenses, 'amount');
  const received = sum(db.receipts, 'amount');
  const capital = sum(db.partnerTx.filter(t => t.type === 'capital'), 'amount');
  const withdrawals = sum(db.partnerTx.filter(t => t.type === 'withdrawal'), 'amount');
  const landPurchases = sum(db.lands, 'cost');
  const landProfit = salesRev - soldLandCost;
  const projProfit = projRev - projCost;
  const profit = landProfit + projProfit - exp;
  return {
    salesRev, soldLandCost, projRev, projCost, exp, received, capital, withdrawals, landPurchases,
    landProfit, projProfit, profit,
    receivable: salesRev + projRev - received,
    cash: capital + received - landPurchases - projCost - exp - withdrawals,
    stock: landPurchases - soldLandCost,
  };
}
function partnerStats(p, c = calc()) {
  const tx = db.partnerTx.filter(t => t.partnerId === p.id);
  const capital = sum(tx.filter(t => t.type === 'capital'), 'amount');
  const withdrawals = sum(tx.filter(t => t.type === 'withdrawal'), 'amount');
  const profitShare = c.profit * num(p.share) / 100;
  return { tx, capital, withdrawals, profitShare, balance: capital + profitShare - withdrawals };
}
function projStats(p) {
  const costs = db.projectCosts.filter(c => c.projectId === p.id);
  const cost = sum(costs, 'amount'), paid = paidFor('p:' + p.id), cv = num(p.contractValue);
  return { costs, cost, paid, remaining: cv - paid, profit: cv - cost, pct: cv ? Math.min(100, cost / cv * 100) : 0 };
}

/* ================= التنقل ================= */
let tab = 'home', stack = [], filters = { lands: 'all', q: '', month: today().slice(0, 7) };
const TAB_TITLES = { home: 'محاسبة الشركة', lands: 'الأراضي والمبيعات', projects: 'مشاريع البناء', partners: 'الشركاء', expenses: 'المصاريف العامة', more: 'المزيد' };
function setTab(t) { tab = t; stack = []; render(); scrollTo(0, 0); }
function openDetail(type, id) { stack.push({ type, id }); history.pushState({ d: 1 }, ''); render(); scrollTo(0, 0); }
function goBack() { history.back(); }
const modalOpen = () => !$('#modal').classList.contains('hidden');
window.addEventListener('popstate', () => {
  if (modalOpen()) { $('#modal').classList.add('hidden'); formCtx = null; }
  else if (stack.length) stack.pop();
  render();
});

function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#backBtn').classList.toggle('hidden', !stack.length);
  const d = stack[stack.length - 1];
  let html;
  if (d) {
    html = ({ land: vLand, project: vProject, partner: vPartner, customer: vCustomer, customers: vCustomers })[d.type](d.id);
  } else {
    $('#title').textContent = TAB_TITLES[tab];
    html = ({ home: vHome, lands: vLands, projects: vProjects, partners: vPartners, expenses: vExpenses, more: vMore })[tab]();
  }
  $('#main').innerHTML = html;
}
const item = (onclick, t, s, right, badge = '') =>
  `<div class="item" onclick="${onclick}"><div class="grow"><div class="t">${t}</div>${s ? `<div class="s">${s}</div>` : ''}</div>${badge}${right ? `<div class="amt">${right}</div>` : ''}</div>`;
const row = (a, b, c = '') => `<div class="row"><span>${a}</span><span class="${c}">${b}</span></div>`;
const empty = msg => `<div class="empty">${msg}</div>`;
const edit = (t, id) => `openForm('${t}','${id}')`;

/* ================= الشاشات ================= */
function vHome() {
  const c = calc();
  const recent = [
    ...db.receipts.map(r => ({ d: r.date, t: 'قبض: ' + refLabel(r.ref), a: num(r.amount), e: edit('receipts', r.id) })),
    ...db.projectCosts.map(r => ({ d: r.date, t: 'تكلفة: ' + (byId('projects', r.projectId)?.name || '') + ' - ' + (r.category || ''), a: -num(r.amount), e: edit('projectCosts', r.id) })),
    ...db.expenses.map(r => ({ d: r.date, t: 'مصروف: ' + r.category, a: -num(r.amount), e: edit('expenses', r.id) })),
    ...db.partnerTx.map(r => ({ d: r.date, t: (r.type === 'capital' ? 'رأس مال: ' : 'سحب: ') + (byId('partners', r.partnerId)?.name || ''), a: r.type === 'capital' ? num(r.amount) : -num(r.amount), e: edit('partnerTx', r.id) })),
  ].sort((a, b) => (b.d || '').localeCompare(a.d || '')).slice(0, 15);
  const lastBk = db.meta.lastBackup;
  const bkWarn = !lastBk || (Date.now() - new Date(lastBk)) > 7 * 864e5;
  return `
  ${bkWarn && TABLES.some(t => db[t].length) ? `<div class="alert">⚠️ البيانات محفوظة على هذا الهاتف فقط. ${lastBk ? 'آخر نسخة احتياطية: ' + lastBk.slice(0, 10) : 'لم تقم بأي نسخة احتياطية بعد'} — <a href="#" onclick="exportXlsx();return false">صدّر ملف Excel الآن</a></div>` : ''}
  <div class="kpis">
    <div class="kpi wide"><small>صافي الربح</small><b>${money(c.profit)}</b></div>
    <div class="kpi"><small>رصيد الصندوق المتوقع</small><b class="${cls(c.cash)}">${money(c.cash)}</b></div>
    <div class="kpi"><small>المتبقي على العملاء</small><b class="warn">${money(c.receivable)}</b></div>
    <div class="kpi"><small>ربح الأراضي</small><b>${money(c.landProfit)}</b></div>
    <div class="kpi"><small>ربح البناء</small><b>${money(c.projProfit)}</b></div>
    <div class="kpi"><small>المصاريف العامة</small><b class="neg">${money(c.exp)}</b></div>
    <div class="kpi"><small>أراضي غير مباعة (بالتكلفة)</small><b>${money(c.stock)}</b></div>
  </div>
  <div class="btns">
    <button class="btn" onclick="openForm('receipts')">+ قبض دفعة</button>
    <button class="btn" onclick="openForm('sales')">+ بيع أرض</button>
    <button class="btn sec" onclick="openForm('projectCosts')">+ تكلفة مشروع</button>
    <button class="btn sec" onclick="openForm('expenses')">+ مصروف</button>
  </div>
  <div class="sec-title">آخر الحركات</div>
  ${recent.length ? recent.map(r => item(r.e, esc(r.t), r.d, `<span class="${cls(r.a)}">${fmt(r.a)}</span>`)).join('') : empty('لا توجد حركات بعد.<br>ابدأ بإضافة الأراضي والشركاء، أو استورد ملفات Excel من قسم "المزيد".')}`;
}

function vLands() {
  const q = filters.q.trim();
  let list = db.lands.filter(l => !q || (l.plot + ' ' + l.location + ' ' + custName(saleOfLand(l.id)?.customerId)).includes(q));
  if (filters.lands === 'avail') list = list.filter(l => !saleOfLand(l.id));
  if (filters.lands === 'sold') list = list.filter(l => saleOfLand(l.id));
  const chip = (k, l) => `<button class="chip ${filters.lands === k ? 'on' : ''}" onclick="filters.lands='${k}';render()">${l}</button>`;
  const sold = db.lands.filter(l => saleOfLand(l.id)).length;
  return `
  <div class="bar"><input placeholder="🔍 بحث برقم القطعة أو المنطقة أو العميل" value="${esc(filters.q)}" oninput="filters.q=this.value;clearTimeout(window._t);window._t=setTimeout(()=>{render();const i=document.querySelector('.bar input');i.focus();i.setSelectionRange(i.value.length,i.value.length)},300)"></div>
  <div class="chips">${chip('all', 'الكل (' + db.lands.length + ')')}${chip('avail', 'متاحة (' + (db.lands.length - sold) + ')')}${chip('sold', 'مباعة (' + sold + ')')}</div>
  ${list.length ? list.map(l => {
    const s = saleOfLand(l.id);
    const rem = s ? num(s.price) - paidFor('s:' + s.id) : 0;
    return item(`openDetail('land','${l.id}')`, esc(landLabel(l)),
      s ? 'العميل: ' + esc(custName(s.customerId)) + (rem > 0 ? ` · <span class="warn">متبقي ${fmt(rem)}</span>` : ' · مسددة') : (l.area ? l.area + ' م²' : ''),
      s ? fmt(s.price) : fmt(l.price), s ? '<span class="badge sold">مباعة</span>' : '<span class="badge">متاحة</span>');
  }).join('') : empty('لا توجد أراضٍ')}
  <button class="fab" onclick="openForm('lands')">+</button>`;
}

function vLand(id) {
  const l = byId('lands', id); if (!l) { setTimeout(goBack, 0); return ''; }
  $('#title').textContent = landLabel(l);
  const s = saleOfLand(id);
  let html = `<div class="card">
    ${row('الموقع', esc(l.location || '—'))}${row('المساحة', l.area ? l.area + ' م²' : '—')}
    ${row('تكلفة الشراء', money(l.cost))}${row('السعر المطلوب', money(l.price))}
    ${l.notes ? row('ملاحظات', esc(l.notes)) : ''}
    <div class="btns"><button class="btn sec sm" onclick="${edit('lands', id)}">✏️ تعديل القطعة</button></div></div>`;
  if (s) {
    const paid = paidFor('s:' + s.id), rem = num(s.price) - paid;
    const rs = db.receipts.filter(r => r.ref === 's:' + s.id).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    html += `<div class="card"><h3>بيانات البيع</h3>
      ${row('العميل', `<a href="#" onclick="openDetail('customer','${s.customerId}');return false">${esc(custName(s.customerId))}</a>`)}
      ${row('تاريخ البيع', s.date)}${row('سعر البيع', money(s.price))}
      ${row('ربح القطعة', money(num(s.price) - num(l.cost)), cls(num(s.price) - num(l.cost)))}
      ${row('المقبوض', money(paid), 'pos')}${row('المتبقي', money(rem), rem > 0 ? 'warn' : '')}
      <div class="btns"><button class="btn" onclick="openForm('receipts',null,{ref:'s:${s.id}'})">+ قبض دفعة</button>
      <button class="btn sec sm" onclick="${edit('sales', s.id)}">✏️ تعديل البيع</button></div></div>
      <div class="sec-title">الدفعات (${rs.length})</div>
      ${rs.map(r => item(edit('receipts', r.id), r.date + ' · ' + esc(r.method || ''), esc(r.notes), `<span class="pos">${fmt(r.amount)}</span>`)).join('') || empty('لا توجد دفعات')}`;
  } else {
    html += `<div class="btns"><button class="btn" onclick="openForm('sales',null,{landId:'${id}',price:'${num(l.price) || ''}'})">💰 بيع هذه القطعة</button></div>`;
  }
  return html;
}

function vProjects() {
  return (db.projects.length ? db.projects.map(p => {
    const st = projStats(p);
    return item(`openDetail('project','${p.id}')`, esc(p.name),
      esc(custName(p.customerId)) + ` · تكاليف ${fmt(st.cost)} · <span class="warn">متبقي ${fmt(st.remaining)}</span><div class="bar-fill"><i style="width:${st.pct}%"></i></div>`,
      fmt(p.contractValue), `<span class="badge ${p.status === 'منتهي' ? '' : 'amb'}">${esc(p.status || 'جاري')}</span>`);
  }).join('') : empty('لا توجد مشاريع بناء بعد')) + `<button class="fab" onclick="openForm('projects')">+</button>`;
}

function vProject(id) {
  const p = byId('projects', id); if (!p) { setTimeout(goBack, 0); return ''; }
  $('#title').textContent = p.name;
  const st = projStats(p);
  const rs = db.receipts.filter(r => r.ref === 'p:' + id).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const byCat = {}; st.costs.forEach(c => byCat[c.category || 'أخرى'] = (byCat[c.category || 'أخرى'] || 0) + num(c.amount));
  return `<div class="card">
    ${row('العميل', `<a href="#" onclick="openDetail('customer','${p.customerId}');return false">${esc(custName(p.customerId))}</a>`)}
    ${p.landId ? row('القطعة', esc(landLabel(byId('lands', p.landId)))) : ''}
    ${row('الحالة', esc(p.status || 'جاري'))}${row('تاريخ البدء', p.startDate || '—')}
    ${row('قيمة العقد', money(p.contractValue))}${row('إجمالي التكاليف', money(st.cost), 'neg')}
    ${row('الربح المتوقع', money(st.profit), cls(st.profit))}
    ${row('المقبوض من العميل', money(st.paid), 'pos')}${row('المتبقي على العميل', money(st.remaining), st.remaining > 0 ? 'warn' : '')}
    ${row('الربح المحقق نقداً (المقبوض - التكاليف)', money(st.paid - st.cost), cls(st.paid - st.cost))}
    <div class="btns"><button class="btn" onclick="openForm('projectCosts',null,{projectId:'${id}'})">+ تكلفة</button>
    <button class="btn" onclick="openForm('receipts',null,{ref:'p:${id}'})">+ قبض دفعة</button>
    <button class="btn sec sm" onclick="${edit('projects', id)}">✏️ تعديل</button></div></div>
    ${Object.keys(byCat).length ? `<div class="card"><h3>التكاليف حسب البند</h3>${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(esc(k), money(v))).join('')}</div>` : ''}
    <div class="sec-title">التكاليف (${st.costs.length})</div>
    ${st.costs.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(c => item(edit('projectCosts', c.id), esc(c.category || 'أخرى') + (c.supplier ? ' · ' + esc(c.supplier) : ''), c.date + (c.notes ? ' · ' + esc(c.notes) : ''), `<span class="neg">${fmt(c.amount)}</span>`)).join('') || empty('لا توجد تكاليف')}
    <div class="sec-title">الدفعات المقبوضة (${rs.length})</div>
    ${rs.map(r => item(edit('receipts', r.id), r.date + ' · ' + esc(r.method || ''), esc(r.notes), `<span class="pos">${fmt(r.amount)}</span>`)).join('') || empty('لا توجد دفعات')}`;
}

function vPartners() {
  const c = calc();
  const tot = sum(db.partners, 'share');
  return `${db.partners.length && Math.abs(tot - 100) > 0.01 ? `<div class="alert">⚠️ مجموع نسب الشركاء = ${tot}% (يجب أن يكون 100%)</div>` : ''}
  <div class="kpis"><div class="kpi wide"><small>صافي ربح الشركة للتوزيع</small><b>${money(c.profit)}</b></div>
  <div class="kpi"><small>إجمالي رأس المال</small><b>${money(c.capital)}</b></div>
  <div class="kpi"><small>إجمالي المسحوبات</small><b class="neg">${money(c.withdrawals)}</b></div></div>
  ${db.partners.length ? db.partners.map(p => {
    const st = partnerStats(p, c);
    return item(`openDetail('partner','${p.id}')`, esc(p.name) + ` <span class="badge">${num(p.share)}%</span>`,
      `حصة الربح ${fmt(st.profitShare)} · مسحوبات ${fmt(st.withdrawals)}`, `<span class="${cls(st.balance)}">${fmt(st.balance)}</span>`);
  }).join('') + '<div class="s" style="color:var(--mut);font-size:12px;padding:4px">الرقم على اليسار = رصيد الشريك (رأس المال + حصة الربح − المسحوبات)</div>' : empty('أضف الشركاء ونسب ملكيتهم')}
  <div class="btns"><button class="btn sec" onclick="openForm('partnerTx')">+ حركة شريك (إيداع / سحب)</button></div>
  <button class="fab" onclick="openForm('partners')">+</button>`;
}

function vPartner(id) {
  const p = byId('partners', id); if (!p) { setTimeout(goBack, 0); return ''; }
  $('#title').textContent = p.name;
  const st = partnerStats(p);
  return `<div class="card">${row('نسبة الملكية', num(p.share) + '%')}${p.phone ? row('الهاتف', `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>`) : ''}
    ${row('رأس المال المدفوع', money(st.capital))}${row('حصته من الربح', money(st.profitShare), cls(st.profitShare))}
    ${row('المسحوبات', money(st.withdrawals), 'neg')}${row('الرصيد المستحق له', money(st.balance), cls(st.balance))}
    <div class="btns"><button class="btn" onclick="openForm('partnerTx',null,{partnerId:'${id}',type:'capital'})">+ إيداع</button>
    <button class="btn" onclick="openForm('partnerTx',null,{partnerId:'${id}',type:'withdrawal'})">− سحب</button>
    <button class="btn sec sm" onclick="${edit('partners', id)}">✏️ تعديل</button></div></div>
    <div class="sec-title">الحركات</div>
    ${st.tx.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(t => item(edit('partnerTx', t.id), t.type === 'capital' ? 'إيداع رأس مال' : 'سحب', t.date + (t.notes ? ' · ' + esc(t.notes) : ''), `<span class="${t.type === 'capital' ? 'pos' : 'neg'}">${fmt(t.amount)}</span>`)).join('') || empty('لا توجد حركات')}`;
}

function vExpenses() {
  const m = filters.month;
  const list = db.expenses.filter(e => !m || (e.date || '').startsWith(m)).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const byCat = {}; list.forEach(e => byCat[e.category] = (byCat[e.category] || 0) + num(e.amount));
  return `<div class="bar"><input type="month" value="${m}" onchange="filters.month=this.value;render()"><button class="btn sec sm" onclick="filters.month='';render()">الكل</button></div>
  <div class="kpis"><div class="kpi wide"><small>إجمالي المصاريف ${m ? 'لشهر ' + m : '(كل الفترات)'}</small><b>${money(sum(list, 'amount'))}</b></div></div>
  ${Object.keys(byCat).length ? `<div class="card"><h3>حسب البند</h3>${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => row(esc(k), money(v))).join('')}</div>` : ''}
  ${list.map(e => item(edit('expenses', e.id), esc(e.category), e.date + (e.notes ? ' · ' + esc(e.notes) : ''), `<span class="neg">${fmt(e.amount)}</span>`)).join('') || empty('لا توجد مصاريف في هذه الفترة')}
  <button class="fab" onclick="openForm('expenses')">+</button>`;
}

function custBalance(cid) {
  const sales = db.sales.filter(s => s.customerId === cid), projs = db.projects.filter(p => p.customerId === cid);
  const total = sum(sales, 'price') + sum(projs, 'contractValue');
  const paid = sales.reduce((a, s) => a + paidFor('s:' + s.id), 0) + projs.reduce((a, p) => a + paidFor('p:' + p.id), 0);
  return { sales, projs, total, paid, rem: total - paid };
}
function vCustomers() {
  $('#title').textContent = 'العملاء';
  return (db.customers.map(c => { const b = custBalance(c.id); return item(`openDetail('customer','${c.id}')`, esc(c.name), esc(c.phone || ''), b.rem ? `<span class="warn">${fmt(b.rem)}</span>` : ''); }).join('') || empty('لا يوجد عملاء'))
    + `<button class="fab" onclick="openForm('customers')">+</button>`;
}
function vCustomer(id) {
  const c = byId('customers', id); if (!c) { setTimeout(goBack, 0); return ''; }
  $('#title').textContent = c.name;
  const b = custBalance(id);
  return `<div class="card">${c.phone ? row('الهاتف', `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>`) : ''}${c.civilId ? row('الرقم المدني', esc(c.civilId)) : ''}
    ${row('إجمالي العقود', money(b.total))}${row('المدفوع', money(b.paid), 'pos')}${row('المتبقي عليه', money(b.rem), b.rem > 0 ? 'warn' : '')}
    <div class="btns"><button class="btn sec sm" onclick="${edit('customers', id)}">✏️ تعديل</button></div></div>
    <div class="sec-title">مشترياته وعقوده</div>
    ${b.sales.map(s => item(`openDetail('land','${s.landId}')`, esc(landLabel(byId('lands', s.landId))), 'بيع أرض · ' + s.date + ' · متبقي ' + fmt(num(s.price) - paidFor('s:' + s.id)), fmt(s.price))).join('')}
    ${b.projs.map(p => item(`openDetail('project','${p.id}')`, esc(p.name), 'مشروع بناء · متبقي ' + fmt(num(p.contractValue) - paidFor('p:' + p.id)), fmt(p.contractValue))).join('')}
    ${!b.sales.length && !b.projs.length ? empty('لا يوجد') : ''}`;
}

function vMore() {
  const counts = TABLES.map(t => `${S[t].sheet}: ${db[t].length}`).join(' · ');
  return `<div class="btns"><button class="btn sec" onclick="openDetail('customers')">👥 العملاء (${db.customers.length})</button></div>
  <div class="card"><h3>📊 Excel</h3>
    <p class="s" style="color:var(--mut);font-size:13px;margin:0">التصدير يُنشئ ملفاً فيه كل البيانات + ملخص الأرباح وتوزيعها على الشركاء. للاستيراد استخدم نفس شكل الملف (أسماء الأوراق والأعمدة)، حمّل النموذج الفارغ وانسخ بياناتك إليه.</p>
    <div class="btns">
      <button class="btn" onclick="exportXlsx()">⬇️ تصدير إلى Excel</button>
      <button class="btn" onclick="$('#fileXlsx').click()">⬆️ استيراد من Excel</button>
      <button class="btn sec" onclick="exportXlsx(true)">📄 تحميل نموذج فارغ</button>
    </div></div>
  <div class="card"><h3>💾 نسخ احتياطي كامل</h3>
    <div class="btns"><button class="btn sec" onclick="backupJson()">حفظ نسخة احتياطية</button><button class="btn sec" onclick="$('#fileJson').click()">استرجاع نسخة</button></div>
    <div class="s" style="color:var(--mut);font-size:12px">آخر نسخة: ${db.meta.lastBackup ? db.meta.lastBackup.slice(0, 16).replace('T', ' ') : 'لا يوجد'}</div></div>
  <div class="card"><h3>📱 تثبيت على الهاتف</h3><div style="font-size:14px;line-height:1.8">
    <b>آيفون:</b> افتح الرابط في Safari ← زر المشاركة ⬆️ ← "إضافة إلى الشاشة الرئيسية".<br>
    <b>أندرويد:</b> افتح الرابط في Chrome ← القائمة ⋮ ← "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية".</div></div>
  <div class="card"><h3>ℹ️ طريقة الحساب</h3><div style="font-size:13px;line-height:1.8;color:var(--mut)">
    • ربح الأراضي = أسعار البيع − تكلفة شراء القطع المباعة<br>
    • ربح البناء = قيم العقود − تكاليف المشاريع<br>
    • صافي الربح = ربح الأراضي + ربح البناء − المصاريف العامة<br>
    • حصة الشريك = صافي الربح × نسبته<br>
    • رصيد الصندوق = رأس المال + المقبوضات − شراء الأراضي − تكاليف البناء − المصاريف − المسحوبات</div></div>
  <div class="s" style="color:var(--mut);font-size:12px;margin:8px 4px">${counts}</div>
  <div class="btns"><button class="btn del" onclick="wipeAll()">🗑️ مسح كل البيانات</button></div>`;
}

/* ================= النماذج ================= */
let formCtx = null;
function openForm(t, id, preset = {}) {
  const def = S[t], rec = id ? byId(t, id) : null;
  const val = Object.assign({ date: today() }, preset, rec || {});
  if (t === 'projects' && !val.startDate) val.startDate = today();
  formCtx = { t, id };
  const fields = def.fields.map(f => {
    const v = val[f.k] ?? '';
    let inp;
    if (f.t === 'select') {
      const opts = normOpts(f);
      inp = `<select name="${f.k}"><option value="">— اختر —</option>${opts.map(o => `<option value="${esc(o.v)}" ${o.v === v ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}</select>`;
      if (f.auto && f.auto[0] === 'customers') inp += `<button type="button" class="btn sec sm" style="margin-top:6px" onclick="quickCustomer('${f.k}')">+ عميل جديد</button>`;
    } else if (f.t === 'textarea') inp = `<textarea name="${f.k}">${esc(v)}</textarea>`;
    else inp = `<input name="${f.k}" type="${f.t === 'number' ? 'text' : (f.t || 'text')}" ${f.t === 'number' ? 'inputmode="decimal"' : ''} value="${esc(v)}">`;
    return `<label>${f.l}${f.req ? ' *' : ''}</label>${inp}`;
  }).join('');
  $('#sheet').innerHTML = `<h2>${id ? 'تعديل' : 'إضافة'} ${def.title}</h2><form id="frm" onsubmit="submitForm(event)">${fields}
    <div class="btns"><button class="btn" type="submit">حفظ</button><button class="btn sec" type="button" onclick="closeModal()">إلغاء</button></div>
    ${id ? `<div class="btns"><button class="btn del" type="button" onclick="delRec('${t}','${id}')">حذف</button></div>` : ''}</form>`;
  $('#modal').classList.remove('hidden');
  history.pushState({ m: 1 }, '');
}
function closeModal() { if (modalOpen()) history.back(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

function quickCustomer(k) {
  const name = prompt('اسم العميل الجديد:'); if (!name || !name.trim()) return;
  const phone = prompt('رقم الهاتف (اختياري):') || '';
  const c = { id: uid(), name: name.trim(), phone }; db.customers.push(c); save();
  const sel = document.querySelector(`#frm [name="${k}"]`);
  sel.insertAdjacentHTML('beforeend', `<option value="${c.id}">${esc(c.name)}</option>`); sel.value = c.id;
}

function submitForm(e) {
  e.preventDefault();
  const { t, id } = formCtx, def = S[t], fd = new FormData(e.target), rec = id ? byId(t, id) : { id: uid() };
  const out = {};
  for (const f of def.fields) {
    let v = (fd.get(f.k) || '').toString().trim();
    if (f.req && !v) { alert('الرجاء إدخال: ' + f.l); return; }
    if (f.t === 'number' && v !== '') { v = num(v); }
    out[f.k] = v;
  }
  if (t === 'sales') {
    const other = db.sales.find(s => s.landId === out.landId && s.id !== rec.id);
    if (other) { alert('هذه القطعة مباعة مسبقاً'); return; }
  }
  if (t === 'receipts') {
    const [k, rid] = out.ref.split(':');
    const total = k === 's' ? num(byId('sales', rid)?.price) : num(byId('projects', rid)?.contractValue);
    const already = paidFor(out.ref) - (id && rec.ref === out.ref ? num(rec.amount) : 0);
    if (already + out.amount > total + 0.0005 && !confirm(`المبلغ يتجاوز المتبقي (${fmt(total - already)}). متابعة؟`)) return;
  }
  Object.assign(rec, out);
  if (!id) db[t].push(rec);
  save(); closeModal();
}
function delRec(t, id) {
  if (DEPENDS[t] && DEPENDS[t](id)) { alert('لا يمكن الحذف لوجود حركات مرتبطة بهذا السجل. احذفها أولاً.'); return; }
  if (!confirm('تأكيد الحذف؟')) return;
  db[t] = db[t].filter(r => r.id !== id); save(); closeModal();
}
function wipeAll() {
  if (!confirm('سيتم حذف جميع البيانات من هذا الهاتف. هل قمت بنسخة احتياطية؟')) return;
  if (prompt('اكتب "حذف" للتأكيد') !== 'حذف') return;
  TABLES.forEach(t => db[t] = []); save(); setTab('home');
}

/* ================= Excel ================= */
function cellOut(f, v) {
  if (f.t === 'number') return v === '' || v == null ? '' : num(v);
  if (f.t === 'select') { const o = normOpts(f).find(o => o.v === v); return o ? o.l : (v || ''); }
  return v ?? '';
}
function exportXlsx(blank) {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };
  if (!blank) {
    const c = calc();
    const aoa = [['ملخص الشركة', today()], [],
      ['إيرادات بيع الأراضي', c.salesRev], ['تكلفة الأراضي المباعة', c.soldLandCost], ['ربح الأراضي', c.landProfit], [],
      ['قيم عقود البناء', c.projRev], ['تكاليف البناء', c.projCost], ['ربح البناء', c.projProfit], [],
      ['المصاريف العامة', c.exp], ['صافي الربح', c.profit], [],
      ['إجمالي المقبوض', c.received], ['المتبقي على العملاء', c.receivable], ['رصيد الصندوق المتوقع', c.cash], ['أراضي غير مباعة (بالتكلفة)', c.stock], [],
      ['الشريك', 'النسبة %', 'رأس المال', 'حصة الربح', 'المسحوبات', 'الرصيد'],
      ...db.partners.map(p => { const s = partnerStats(p, c); return [p.name, num(p.share), s.capital, s.profitShare, s.withdrawals, s.balance]; })];
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws, 'الملخص');
  }
  for (const t of TABLES) {
    const hdr = S[t].fields.map(f => f.l);
    const rows = (blank ? [] : db[t]).map(r => S[t].fields.map(f => cellOut(f, r[f.k])));
    const ws = XLSX.utils.aoa_to_sheet([hdr, ...rows]);
    ws['!cols'] = hdr.map(h => ({ wch: Math.max(14, h.length + 4) }));
    XLSX.utils.book_append_sheet(wb, ws, S[t].sheet);
  }
  XLSX.writeFile(wb, blank ? 'نموذج-محاسبة-الشركة.xlsx' : `محاسبة-الشركة-${today()}.xlsx`);
  if (!blank) { db.meta.lastBackup = new Date().toISOString(); save(); render(); }
}
function parseDate(v) {
  if (v instanceof Date) return new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  if (typeof v === 'number') { const d = XLSX.SSF.parse_date_code(v); return d ? `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}` : ''; }
  const s = String(v || '').trim(); let m;
  if ((m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return s;
}
const IMPORT_ORDER = ['lands', 'customers', 'partners', 'sales', 'projects', 'receipts', 'projectCosts', 'expenses', 'partnerTx'];
$('#fileXlsx').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    const found = IMPORT_ORDER.filter(t => wb.Sheets[S[t].sheet]);
    if (!found.length) { alert('لم يتم العثور على أوراق بالأسماء المطلوبة.\nالأسماء المطلوبة: ' + IMPORT_ORDER.map(t => S[t].sheet).join('، ') + '\n\nالأوراق في ملفك: ' + wb.SheetNames.join('، ')); return; }
    const replace = confirm(`تم العثور على: ${found.map(t => S[t].sheet).join('، ')}\n\nموافق = استبدال البيانات الحالية لهذه الأقسام\nإلغاء = إضافة إلى البيانات الحالية`);
    const backup = JSON.stringify(db), report = [], skipped = [];
    for (const t of found) {
      if (replace) db[t] = [];
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[S[t].sheet], { defval: '', raw: true });
      let n = 0;
      rows.forEach((r, i) => {
        const key = {}; Object.keys(r).forEach(k => key[k.trim()] = r[k]);
        const rec = { id: uid() }; let ok = true;
        for (const f of S[t].fields) {
          let raw = key[f.l]; if (raw == null) raw = '';
          let v;
          if (f.t === 'number') v = raw === '' ? '' : num(raw);
          else if (f.t === 'date') v = parseDate(raw);
          else if (f.t === 'select') {
            const s = String(raw).trim();
            const o = s && normOpts(f).find(o => o.v === s || o.l === s || (o.alt || []).includes(s));
            v = o ? o.v : '';
            if (!o && s && f.auto) { const [at, ak] = f.auto; const nr = { id: uid(), [ak]: s }; db[at].push(nr); v = nr.id; }
            else if (!o && s && !f.auto && !f.req) v = s;
          } else v = String(raw).trim();
          if (f.req && (v === '' || v == null)) ok = false;
          rec[f.k] = v;
        }
        if (Object.values(r).every(x => String(x).trim() === '')) return;
        if (ok) { db[t].push(rec); n++; } else skipped.push(`${S[t].sheet} سطر ${i + 2}`);
      });
      report.push(`${S[t].sheet}: ${n}`);
    }
    save(); render();
    alert('تم الاستيراد ✅\n' + report.join('\n') + (skipped.length ? `\n\nأسطر تم تخطيها لنقص بيانات إلزامية (${skipped.length}):\n` + skipped.slice(0, 15).join('\n') : ''));
    window._undo = backup;
  } catch (err) { alert('تعذّر قراءة الملف: ' + err.message); }
});

/* ================= نسخ احتياطي JSON ================= */
function backupJson() {
  db.meta.lastBackup = new Date().toISOString(); save();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
  a.download = `نسخة-احتياطية-${today()}.json`; a.click();
  render();
}
$('#fileJson').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!TABLES.some(t => Array.isArray(d[t]))) throw new Error('ملف غير صالح');
    if (!confirm('سيتم استبدال كل البيانات الحالية بالنسخة الاحتياطية. متابعة؟')) return;
    localStorage.setItem(DBKEY, JSON.stringify(d)); db = loadDb(); setTab('home');
    alert('تم الاسترجاع ✅');
  } catch (err) { alert('تعذّر الاسترجاع: ' + err.message); }
});

/* ================= تشغيل ================= */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
