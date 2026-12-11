import { COVER_SVCS, SVC_DEFS, Svc } from '../core/services';
import { Zone } from '../core/world';
import type { SimClient } from '../game/client';
import { t } from '../i18n';
import type { BuildingInfo, Reject, Stats } from '../sim/protocol';

export const money = (n: number, sandbox = false): string => (sandbox ? '∞' : `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString(document.documentElement.lang || 'en')}`);

// ---------------------------------------------------------------- toasts
export class Toasts {
  private readonly box: HTMLElement;
  constructor(root: HTMLElement) {
    this.box = document.createElement('div');
    this.box.className = 'toasts';
    this.box.setAttribute('role', 'status');
    this.box.setAttribute('aria-live', 'polite');
    root.appendChild(this.box);
  }
  show(text: string): void {
    const el = document.createElement('div');
    el.className = 'toast card';
    el.textContent = text;
    this.box.appendChild(el);
    while (this.box.children.length > 3) this.box.firstElementChild!.remove();
    setTimeout(() => el.remove(), 3800);
  }
  reject(r: Reject): void {
    const key = `reject.${r.reason}`;
    this.show(t(key, { n: r.need !== undefined ? Math.round(r.need).toLocaleString(document.documentElement.lang || 'en') : '' }));
  }
}

// ---------------------------------------------------------------- budget
const ZONE_KEYS = ['housing', 'shops', 'industry', 'offices'];

export class BudgetPanel {
  readonly el: HTMLElement;
  private readonly rows: HTMLElement[] = [];
  private readonly sliders: HTMLInputElement[] = [];
  private readonly rateEls: HTMLElement[] = [];
  private readonly chart: HTMLElement;
  private readonly balance: HTMLElement;
  private readonly inc: HTMLElement;
  private readonly exp: HTMLElement;
  private readonly net: HTMLElement;
  private readonly svc: HTMLElement;
  private readonly roads: HTMLElement;
  private readonly interest: HTMLElement;
  private readonly loanEl: HTMLElement;
  private readonly warn: HTMLElement;
  private readonly loanBtns: HTMLButtonElement[] = [];
  private open = false;

  constructor(root: HTMLElement, private readonly client: SimClient) {
    this.el = document.createElement('div');
    this.el.className = 'modal hidden';
    this.el.innerHTML = `
      <div class="card sheet" role="dialog" aria-modal="true" aria-label="${t('budget.title')}">
        <div class="sheet-head"><h2>${t('budget.title')}</h2><button class="x" aria-label="${t('info.close')}">×</button></div>
        <div class="warn hidden"></div>
        <div class="cols">
          <section>
            <div class="big"><span>${t('budget.balance')}</span><b data-k="bal"></b></div>
            <h3>${t('budget.income')} <em data-k="inc"></em></h3>
            <div class="rows" data-k="taxrows"></div>
            <h3>${t('budget.expenses')} <em data-k="exp"></em></h3>
            <div class="line"><span>${t('budget.services')}</span><b data-k="svc"></b></div>
            <div class="line"><span>${t('budget.roads')}</span><b data-k="roads"></b></div>
            <div class="line"><span>${t('budget.interest')}</span><b data-k="int"></b></div>
            <div class="line total"><span>${t('budget.net')}</span><b data-k="net"></b></div>
          </section>
          <section>
            <h3>${t('budget.history')}</h3>
            <div class="chart" data-k="chart"></div>
            <div class="legend"><i class="inc"></i>${t('budget.legend.income')} <i class="exp"></i>${t('budget.legend.expense')}</div>
            <h3>${t('budget.loan')} <em data-k="loan"></em></h3>
            <div class="loanbtns" data-k="loanbtns"></div>
          </section>
        </div>
      </div>`;
    root.appendChild(this.el);
    const q = <T extends HTMLElement>(k: string) => this.el.querySelector<T>(`[data-k="${k}"]`)!;
    this.balance = q('bal'); this.inc = q('inc'); this.exp = q('exp'); this.net = q('net');
    this.svc = q('svc'); this.roads = q('roads'); this.interest = q('int'); this.loanEl = q('loan'); this.chart = q('chart');
    this.warn = this.el.querySelector('.warn')!;

    const taxrows = q('taxrows');
    ZONE_KEYS.forEach((k, i) => {
      const row = document.createElement('div');
      row.className = 'taxrow';
      row.innerHTML = `<label><span>${t(`tax.${k}`)}</span><b data-r></b></label><input type="range" min="0" max="25" step="1" aria-label="${t(`tax.${k}`)}"><em data-rate></em>`;
      const input = row.querySelector('input')!;
      input.addEventListener('input', () => { this.rateEls[i].textContent = `${input.value}%`; });
      input.addEventListener('change', () => this.client.send({ t: 'tax', zone: i + 1, rate: Number(input.value) }));
      taxrows.appendChild(row);
      this.rows.push(row.querySelector('[data-r]') as HTMLElement);
      this.sliders.push(input);
      this.rateEls.push(row.querySelector('[data-rate]') as HTMLElement);
    });
    const lb = q('loanbtns');
    for (const [label, delta] of [[t('budget.borrow', { n: '5,000' }), 5000], [t('budget.borrow', { n: '10,000' }), 10000], [t('budget.repay', { n: '5,000' }), -5000]] as const) {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = label;
      b.addEventListener('click', () => this.client.send({ t: 'loan', delta }));
      lb.appendChild(b);
      this.loanBtns.push(b);
    }
    this.el.querySelector('.x')!.addEventListener('click', () => this.toggle(false));
    this.el.addEventListener('pointerdown', (e) => { if (e.target === this.el) this.toggle(false); });
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.open) { this.toggle(false); e.stopImmediatePropagation(); } }, true);
  }

  toggle(on = !this.open): void {
    this.open = on;
    this.el.classList.toggle('hidden', !on);
    if (on) this.update(this.client.stats, true);
  }

  update(s: Stats, force = false): void {
    if (!this.open && !force) return;
    const sb = s.mode === 'sandbox';
    const income = s.budget.tax.reduce((a, c) => a + c, 0);
    const expense = s.budget.svc + s.budget.roads + s.budget.interest;
    this.balance.textContent = money(s.money, sb);
    this.balance.classList.toggle('neg', !sb && s.money < 0);
    this.inc.textContent = `+${money(income)}`;
    this.exp.textContent = `-${money(expense)}`;
    this.net.textContent = `${income - expense >= 0 ? '+' : ''}${money(income - expense)}`;
    this.net.classList.toggle('neg', income - expense < 0);
    this.svc.textContent = money(s.budget.svc);
    this.roads.textContent = money(s.budget.roads);
    this.interest.textContent = money(s.budget.interest);
    this.loanEl.textContent = sb ? t('budget.sandbox') : money(s.loan);
    this.loanBtns.forEach((b) => (b.disabled = sb));
    s.budget.tax.forEach((v, i) => {
      this.rows[i].textContent = `+${money(v)}`;
      if (document.activeElement !== this.sliders[i]) {
        this.sliders[i].value = String(s.taxes[i]);
        this.rateEls[i].textContent = `${s.taxes[i]}%`;
      }
    });
    this.warn.classList.toggle('hidden', s.debtMonths < 1);
    if (s.debtMonths >= 1) this.warn.textContent = t('budget.debt', { n: s.debtMonths });
    this.drawChart(s);
  }

  private drawChart(s: Stats): void {
    const h = s.history.slice(-12);
    const W = 300;
    const H = 120;
    if (!h.length) {
      this.chart.innerHTML = '';
      return;
    }
    const max = Math.max(1, ...h.map((m) => Math.max(m.income, m.expense)));
    const bw = W / 12;
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('budget.history')}"><line x1="0" y1="${H - 0.5}" x2="${W}" y2="${H - 0.5}" stroke="#b9ab94"/>`;
    h.forEach((m, i) => {
      const x = i * bw + 4;
      const hi = (m.income / max) * (H - 8);
      const he = (m.expense / max) * (H - 8);
      svg += `<rect x="${x}" y="${H - hi}" width="${bw / 2 - 3}" height="${hi}" rx="2" fill="#6aa86a"/><rect x="${x + bw / 2 - 2}" y="${H - he}" width="${bw / 2 - 3}" height="${he}" rx="2" fill="#c8643c"/>`;
    });
    this.chart.innerHTML = svg + '</svg>';
  }
}

// ---------------------------------------------------------------- building info
export class InfoPanel {
  readonly el: HTMLElement;
  private id: number | null = null;
  onDemolish: ((info: BuildingInfo) => void) | null = null;
  private last: BuildingInfo | null = null;

  constructor(root: HTMLElement, private readonly client: SimClient) {
    this.el = document.createElement('div');
    this.el.className = 'card info hidden';
    root.appendChild(this.el);
    client.onInfo = (i) => this.render(i);
  }

  show(id: number | null): void {
    this.id = id;
    if (id === null) { this.el.classList.add('hidden'); return; }
    this.client.inspect(id);
  }

  refresh(): void {
    if (this.id !== null) this.client.inspect(this.id);
  }

  private render(i: BuildingInfo | null): void {
    if (!i || i.id !== this.id) {
      if (!i) { this.id = null; this.el.classList.add('hidden'); }
      return;
    }
    this.last = i;
    const name = i.svc ? t(`svc.${i.svc}`) : t(`bname.${i.zone}.${i.density}`);
    const zoneName = i.svc ? '' : t(`info.${['', 'housing', 'shops', 'industry', 'offices'][i.zone]}`);
    const bar = (v: number, cls = '') => `<div class="bar ${cls}"><i style="width:${Math.round(v * 100)}%"></i></div>`;
    const rows: string[] = [];
    if (!i.done) {
      rows.push(`<div class="note">${t('info.building')}</div>${bar(i.progress)}`);
    } else {
      if (!i.svc) {
        const label = i.zone === Zone.Housing ? t('info.residents') : t('info.jobs');
        const val = i.zone === Zone.Housing ? `${i.occ} / ${i.capacity}` : String(i.capacity);
        rows.push(`<div class="line"><span>${label}</span><b>${val}</b></div>`);
        rows.push(`<div class="line"><span>${t('info.floors')}</span><b>${i.floors}</b></div>`);
      } else if (i.svc === Svc.Power || i.svc === Svc.Water) {
        rows.push(`<div class="note">${t('info.supply')} (${SVC_DEFS[i.svc].capacity})</div>`);
      }
      if (i.happy >= 0) rows.push(`<div class="line"><span>${t('info.happy')}</span><b>${Math.round(i.happy * 100)}%</b></div>${bar(i.happy, i.happy < 0.35 ? 'bad' : '')}`);
      if (!(i.svc === Svc.Power || i.svc === Svc.Water || i.svc === Svc.Park)) {
        rows.push(`<div class="chips"><span class="chip2 ${i.flags & 1 ? 'bad' : 'ok'}">${t('info.power')}: ${i.flags & 1 ? t('info.off') : t('info.ok')}</span><span class="chip2 ${i.flags & 2 ? 'bad' : 'ok'}">${t('info.water')}: ${i.flags & 2 ? t('info.off') : t('info.ok')}</span></div>`);
      }
      if (i.zone === Zone.Housing && !i.svc) {
        rows.push(`<div class="sub">${t('info.coverage')}</div><div class="chips">${COVER_SVCS.map((k, n) => `<span class="chip2 ${i.cover[n] ? 'ok' : 'off'}">${t(`svc.${k}`)}</span>`).join('')}</div>`);
      }
      if (i.tax) rows.push(`<div class="line"><span>${t('info.tax')}</span><b>+${money(i.tax)}</b></div>`);
      if (i.upkeep) rows.push(`<div class="line"><span>${t('info.upkeep')}</span><b>-${money(i.upkeep)}</b></div>`);
    }
    this.el.innerHTML = `<div class="sheet-head"><div><h2>${name}</h2><small>${zoneName}</small></div><button class="x" aria-label="${t('info.close')}">×</button></div>${rows.join('')}<button class="btn danger">${t('info.demolish')}</button>`;
    this.el.classList.remove('hidden');
    this.el.querySelector('.x')!.addEventListener('click', () => this.show(null));
    this.el.querySelector('.danger')!.addEventListener('click', () => { if (this.last) this.onDemolish?.(this.last); this.show(null); });
  }
}
