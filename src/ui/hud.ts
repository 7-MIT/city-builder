import { COVER_SVCS, LEVELS, SVC_DEFS, Svc, levelOf } from '../core/services';
import { RoadType, Zone } from '../core/world';
import { Input, ToolKind } from '../input/tools';
import { SimClient, gameDate } from '../game/client';
import { ZONE_HEX } from '../render/zones';
import { t } from '../i18n';
import { BudgetPanel, InfoPanel, Toasts, money } from './panels';
import './ui.css';

const ICONS: Record<string, string> = {
  select: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z"/></svg>',
  road: '<svg viewBox="0 0 24 24"><path d="M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3"/></svg>',
  bulldoze: '<svg viewBox="0 0 24 24"><path d="M3 15h13l2-6h3v6M3 15v3h16v-3M7 18a2 2 0 100 .01M15 18a2 2 0 100 .01M9 9h5v6"/></svg>',
  zone: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/></svg>',
  housing: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/></svg>',
  shops: '<svg viewBox="0 0 24 24"><path d="M4 9l2-5h12l2 5M5 9v11h14V9M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9"/></svg>',
  offices: '<svg viewBox="0 0 24 24"><path d="M6 21V4h12v17M9 8h2M13 8h2M9 12h2M13 12h2M9 16h2M13 16h2"/></svg>',
  industry: '<svg viewBox="0 0 24 24"><path d="M3 21V10l6 4v-4l6 4V6h3v15zM7 21v-3M11 21v-3"/></svg>',
  services: '<svg viewBox="0 0 24 24"><path d="M12 3l9 5H3zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',
  parks: '<svg viewBox="0 0 24 24"><path d="M12 21v-6M12 3l5 7h-3l4 6H6l4-6H7z"/></svg>',
  utilities: '<svg viewBox="0 0 24 24"><path d="M13 3L5 13h6l-1 8 8-10h-6z"/></svg>',
};

ICONS.eye = '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
ICONS.bell = '<svg viewBox="0 0 24 24"><path d="M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4"/></svg>';
ICONS.heart = '<svg viewBox="0 0 24 24"><path d="M12 20s-8-5-8-11a4.5 4.5 0 018-2.5A4.5 4.5 0 0120 9c0 6-8 11-8 11z"/></svg>';
ICONS.drop = '<svg viewBox="0 0 24 24"><path d="M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z"/></svg>';
ICONS.coin = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1.5 1.5-2 3-2s3 .5 3 2-1.5 2-3 2-3 .5-3 2 1.5 2 3 2 3-.5 3-2"/></svg>';
ICONS.school = ICONS.services; ICONS.hospital = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/></svg>';
ICONS.police = '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/></svg>';
ICONS.fire = '<svg viewBox="0 0 24 24"><path d="M12 3c1 4 5 6 5 11a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/></svg>';
ICONS.park = ICONS.parks; ICONS.power = ICONS.utilities; ICONS.water = ICONS.drop;

const PLAY_ICONS = {
  pause: '<svg viewBox="0 0 14 14"><rect x="2" y="1" width="3.6" height="12"/><rect x="8.4" y="1" width="3.6" height="12"/></svg>',
  p1: '<svg viewBox="0 0 14 14"><path d="M3 1l9 6-9 6z"/></svg>',
  p2: '<svg viewBox="0 0 14 14"><path d="M1 1l6 6-6 6zM7 1l6 6-6 6z"/></svg>',
  p3: '<svg viewBox="0 0 14 14"><path d="M0 2l4.4 5L0 12zM4.8 2l4.4 5-4.4 5zM9.6 2L14 7l-4.4 5z"/></svg>',
};

const ZONE_DEFS: [Exclude<Zone, Zone.None>, string, string][] = [
  [Zone.Housing, 'zone.housing', '1'],
  [Zone.Shops, 'zone.shops', '2'],
  [Zone.Industry, 'zone.industry', '3'],
  [Zone.Offices, 'zone.offices', '4'],
];

const CATS: Record<'services' | 'parks' | 'utilities', Svc[]> = {
  services: [Svc.School, Svc.Hospital, Svc.Police, Svc.Fire],
  parks: [Svc.Park],
  utilities: [Svc.Power, Svc.Water],
};
const SVC_ICON: Record<number, string> = { [Svc.School]: 'school', [Svc.Hospital]: 'hospital', [Svc.Police]: 'police', [Svc.Fire]: 'fire', [Svc.Park]: 'park', [Svc.Power]: 'power', [Svc.Water]: 'water' };

export class Hud {
  private readonly tip: HTMLElement;
  private readonly subRoad: HTMLElement;
  private readonly subZone: HTMLElement;
  private readonly subSvc: HTMLElement;
  private readonly buttons = new Map<string, HTMLElement>();
  private readonly roadBtns = new Map<number, HTMLElement>();
  private readonly zoneBtns = new Map<number, HTMLElement>();
  private readonly densBtns = new Map<number, HTMLElement>();
  private readonly svcBtns = new Map<number, HTMLElement>();
  private readonly speedBtns: HTMLElement[] = [];
  private readonly fpsEl: HTMLElement;
  private readonly tileEl: HTMLElement;
  private readonly dateEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly popEl: HTMLElement;
  private readonly moneyEl: HTMLElement;
  private readonly appEl: HTMLElement;
  private readonly powEl: HTMLElement;
  private readonly watEl: HTMLElement;
  private readonly levelEl: HTMLElement;
  private readonly levelBar: HTMLElement;
  private readonly levelNext: HTMLElement;
  private readonly demandEls: HTMLElement[] = [];
  private readonly layerPop: HTMLElement;
  private readonly issuePop: HTMLElement;
  private readonly issueBadge: HTMLElement;
  private lastSpeed = 1;
  /** Active map layer: 0 = off, otherwise a Svc id from COVER_SVCS. Read by the renderer. */
  layer = 0;
  readonly toasts: Toasts;
  readonly budget: BudgetPanel;
  readonly info: InfoPanel;

  constructor(root: HTMLElement, private readonly input: Input, private readonly client: SimClient) {
    root.innerHTML = `
      <div class="card topleft">
        <b>citybuild<span>.7mit</span></b>
        <div class="level"><span id="levelname"></span><div class="bar"><i id="levelbar"></i></div><small id="levelnext"></small></div>
        <small class="hint">${t('hud.hint')}</small>
      </div>
      <div class="rail">
        <button class="round" id="btn-layers" aria-label="${t('layer.title')}" title="${t('layer.title')}">${ICONS.eye}</button>
        <button class="round" id="btn-issues" aria-label="${t('issues.title')}" title="${t('issues.title')}">${ICONS.bell}<em id="badge" class="badge hidden"></em></button>
      </div>
      <div class="card pop hidden" id="layerpop"></div>
      <div class="card pop hidden" id="issuepop"></div>
      <div class="card topbar">
        <div class="speed" id="speed"></div>
        <div class="clock"><b id="date">–</b><span id="time">--:--</span></div>
        <button class="stat money" id="money" title="${t('hud.money')}">${ICONS.coin}<span><b id="moneyv">–</b>${t('hud.money')}</span></button>
        <div class="stat"><b id="pop">0</b>${t('stat.residents')}</div>
        <div class="stat">${ICONS.heart}<span><b id="appv">–</b>${t('stat.approval')}</span></div>
        <div class="stat opt">${ICONS.utilities}<span><b id="pow">–</b>${t('stat.power')}</span></div>
        <div class="stat opt">${ICONS.drop}<span><b id="wat">–</b>${t('stat.water')}</span></div>
        <div class="demand" id="demand"></div>
      </div>
      <div class="card chip"><span id="tilepos">–</span><span id="fps"></span></div>
      <div class="card subbar" id="subroad"></div>
      <div class="card subbar" id="subzone"></div>
      <div class="card subbar" id="subsvc"></div>
      <div class="card dock" id="dock"></div>
      <div class="tip hidden" id="tip"></div>`;
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
    this.tip = q('#tip');
    this.subRoad = q('#subroad');
    this.subZone = q('#subzone');
    this.subSvc = q('#subsvc');
    this.fpsEl = q('#fps');
    this.tileEl = q('#tilepos');
    this.dateEl = q('#date');
    this.timeEl = q('#time');
    this.popEl = q('#pop');
    this.moneyEl = q('#moneyv');
    this.appEl = q("#appv");
    this.powEl = q('#pow');
    this.watEl = q('#wat');
    this.levelEl = q('#levelname');
    this.levelBar = q('#levelbar');
    this.levelNext = q('#levelnext');
    this.layerPop = q('#layerpop');
    this.issuePop = q('#issuepop');
    this.issueBadge = q('#badge');
    this.toasts = new Toasts(root);
    this.budget = new BudgetPanel(root, client);
    this.info = new InfoPanel(root, client);
    this.info.onDemolish = (i) => {
      const tiles: number[] = [];
      for (let y = i.y; y < i.y + i.h; y++) for (let x = i.x; x < i.x + i.w; x++) tiles.push(x, y);
      client.send({ t: 'bulldoze', tiles });
    };
    client.onReject = (r) => this.toasts.reject(r);
    input.onPick = (x, y) => {
      const id = client.world.bAt[client.world.idx(x, y)];
      this.info.show(id || null);
    };
    q('#money').addEventListener('click', () => this.budget.toggle());
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.code === 'KeyU') this.budget.toggle();
    });

    // layers + issues popovers
    const layers = [0, ...COVER_SVCS];
    this.layerPop.innerHTML = `<b>${t('layer.title')}</b>` + layers.map((k) => `<button class="opt" data-l="${k}">${k ? t(`svc.${k}`) : t('layer.none')}</button>`).join('');
    this.layerPop.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-l]');
      if (!b) return;
      this.layer = Number(b.dataset.l);
      this.layerPop.querySelectorAll('.opt').forEach((o) => o.classList.toggle('on', o === b));
    });
    this.layerPop.querySelector('[data-l="0"]')!.classList.add('on');
    q('#btn-layers').addEventListener('click', () => { this.issuePop.classList.add('hidden'); this.layerPop.classList.toggle('hidden'); });
    q('#btn-issues').addEventListener('click', () => { this.layerPop.classList.add('hidden'); this.issuePop.classList.toggle('hidden'); this.renderIssues(this.client.stats); });

    // ---- time controls ----
    const speed = q('#speed');
    const mk = (icon: string, title: string, v: number) => {
      const b = document.createElement('button');
      b.className = 'sbtn';
      b.innerHTML = icon;
      b.title = title;
      b.setAttribute('aria-label', title);
      b.addEventListener('click', () => this.setSpeed(v));
      speed.appendChild(b);
      this.speedBtns.push(b);
    };
    mk(PLAY_ICONS.pause, `${t('time.pause')} (P)`, 0);
    mk(PLAY_ICONS.p1, t('time.play'), 1);
    mk(PLAY_ICONS.p2, t('time.fast'), 2);
    mk(PLAY_ICONS.p3, t('time.faster'), 3);
    this.setSpeed(1);

    // demand meters
    const dem = q('#demand');
    for (const [z, letter] of [[Zone.Housing, 'H'], [Zone.Shops, 'S'], [Zone.Industry, 'I'], [Zone.Offices, 'O']] as const) {
      const d = document.createElement('div');
      d.title = t(`zone.${['housing', 'shops', 'industry', 'offices'][z - 1]}`);
      d.innerHTML = `<i style="background:${ZONE_HEX[z]}"></i><span>${letter}</span>`;
      dem.appendChild(d);
      this.demandEls.push(d.querySelector('i')!);
    }

    // ---- dock ----
    const dock = q('#dock');
    const add = (id: string, label: string, enabled: boolean, onClick?: () => void, key?: string) => {
      const b = document.createElement('button');
      b.className = 'tool' + (enabled ? '' : ' off');
      b.innerHTML = `${ICONS[id] ?? ''}<span>${label}</span>`;
      b.title = enabled ? `${label}${key ? ` (${key})` : ''}` : `${label} — ${t('tool.soon')}`;
      if (enabled && onClick) b.addEventListener('click', onClick);
      else b.setAttribute('aria-disabled', 'true');
      dock.appendChild(b);
      this.buttons.set(id, b);
    };
    const sep = () => dock.insertAdjacentHTML('beforeend', '<div class="sep"></div>');
    add('select', t('tool.select'), true, () => input.setTool('select'), 'V');
    sep();
    add('road', t('tool.roads'), true, () => input.setTool('road'), 'T');
    add('zone', t('tool.zones'), true, () => input.setTool('zone'), 'Z');
    for (const k of ['housing', 'shops', 'offices', 'industry']) add(k, t(`tool.${k}`), false);
    sep();
    for (const cat of ['services', 'parks', 'utilities'] as const) add(cat, t(`cat.${cat}`), true, () => this.openCat(cat));
    sep();
    add('bulldoze', t('tool.bulldoze'), true, () => input.setTool('bulldoze'), 'B');

    // ---- road sub-bar ----
    const roadDefs: [RoadType, string, string][] = [
      [RoadType.Street, 'road.street', '1'],
      [RoadType.Avenue, 'road.avenue', '2'],
      [RoadType.Highway, 'road.highway', '3'],
    ];
    for (const [type, key, hot] of roadDefs) {
      const b = document.createElement('button');
      b.className = `roadcard ${type === RoadType.Avenue ? 'avenue' : ''}`;
      const w = type === RoadType.Street ? 44 : type === RoadType.Avenue ? 58 : 72;
      b.innerHTML = `<i style="width:${w}px"></i><span>${t(key)} <kbd>${hot}</kbd></span>`;
      b.addEventListener('click', () => input.setRoad(type as 1 | 2 | 3));
      this.subRoad.appendChild(b);
      this.roadBtns.set(type, b);
    }

    // ---- zone sub-bar ----
    for (const [z, key, hot] of ZONE_DEFS) {
      const b = document.createElement('button');
      b.className = 'zonecard';
      b.innerHTML = `<i style="background:${ZONE_HEX[z]}"></i><span>${t(key)} <kbd>${hot}</kbd></span>`;
      b.addEventListener('click', () => input.setZone(z));
      this.subZone.appendChild(b);
      this.zoneBtns.set(z, b);
    }
    const dg = document.createElement('div');
    dg.className = 'densgroup';
    for (const d of [1, 2, 3] as const) {
      const b = document.createElement('button');
      b.className = 'denscard';
      const bars = [1, 2, 3].map((n) => `<b style="height:${4 + n * 3}px;opacity:${n <= d ? 1 : 0.2}"></b>`).join('');
      b.innerHTML = `<i>${bars}</i><span>${t(`density.${d}`)}</span>`;
      b.title = `${t(`density.${d}`)} (Tab)`;
      b.addEventListener('click', () => input.setDensity(d));
      dg.appendChild(b);
      this.densBtns.set(d, b);
    }
    this.subZone.appendChild(dg);

    // ---- service sub-bar (cards are rebuilt per category) ----
    this.subSvc.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-svc]');
      if (b && !b.classList.contains('locked')) input.setPlace(Number(b.dataset.svc), this.input.state.cat);
    });

    input.onChange = () => this.refresh();
    input.onTooltip = (info, x, y) => {
      if (!info) { this.tip.classList.add('hidden'); return; }
      const sb = this.client.stats.mode === 'sandbox';
      this.tip.classList.remove('hidden');
      this.tip.classList.toggle('bad', !sb && info.cost > this.client.stats.money);
      this.tip.textContent = t('road.tiles', { n: info.n }) + (info.cost && !sb ? ` · ${money(info.cost)}` : '');
      this.tip.style.left = `${x}px`;
      this.tip.style.top = `${y}px`;
    };
    input.onTile = (x, y) => { this.tileEl.textContent = `${x}, ${y}`; };
    input.onSpeedKey = (k) => {
      if (k === 'pause') this.setSpeed(this.client.speed === 0 ? this.lastSpeed || 1 : 0);
      else if (k === 'faster') this.setSpeed(Math.min(3, Math.max(1, this.client.speed + 1)));
      else this.setSpeed(Math.max(1, this.client.speed - 1));
    };
    client.onStats = (s) => this.updateStats(s);
    this.refresh();
  }

  private setSpeed(v: number): void {
    if (v > 0) this.lastSpeed = v;
    this.client.setSpeed(v);
    this.speedBtns.forEach((b, i) => b.classList.toggle('on', i === v));
  }

  openCat(cat: 'services' | 'parks' | 'utilities'): void {
    this.input.state.cat = cat;
    this.buildSvcCards();
    this.input.setPlace(CATS[cat][0], cat);
  }

  private buildSvcCards(): void {
    const cat = this.input.state.cat;
    this.svcBtns.clear();
    this.subSvc.innerHTML = '';
    for (const k of CATS[cat]) {
      const d = SVC_DEFS[k];
      const b = document.createElement('button');
      b.className = 'svccard';
      b.dataset.svc = String(k);
      b.innerHTML = `${ICONS[SVC_ICON[k]]}<span>${t(`svc.${k}`)}</span><small>${money(d.cost)} · ${d.radius ? '⌀' + d.radius * 2 : d.capacity ? '⚡' + d.capacity : ''}</small><em class="lock"></em>`;
      this.subSvc.appendChild(b);
      this.svcBtns.set(k, b);
    }
    this.syncLocks(this.client.stats);
  }

  private syncLocks(s: SimClient['stats']): void {
    for (const [k, b] of this.svcBtns) {
      const locked = s.mode !== 'sandbox' && s.peakPop < SVC_DEFS[k].unlock;
      b.classList.toggle('locked', locked);
      (b.querySelector('.lock') as HTMLElement).textContent = locked ? t('place.locked', { n: SVC_DEFS[k].unlock }) : '';
    }
  }

  private renderIssues(s: SimClient['stats']): void {
    const rows = s.issues.length
      ? s.issues.map((i) => `<div class="issue ${i.code}">${t(`issue.${i.code}`, { n: i.n.toLocaleString(document.documentElement.lang || 'en') })}</div>`).join('')
      : `<div class="issue none">${t('issue.none')}</div>`;
    this.issuePop.innerHTML = `<b>${t('issues.title')}</b>${rows}`;
  }

  private updateStats(s: SimClient['stats']): void {
    const lang = document.documentElement.lang || 'en';
    const sb = s.mode === 'sandbox';
    const { date, time } = gameDate(s.tick, lang);
    this.dateEl.textContent = date;
    this.timeEl.textContent = time;
    this.popEl.textContent = s.pop.toLocaleString(lang);
    this.moneyEl.textContent = money(s.money, sb);
    this.moneyEl.classList.toggle('neg', !sb && s.money < 0);
    this.appEl.textContent = `${Math.round(s.approval * 100)}%`;
    this.appEl.classList.toggle('neg', s.approval < 0.35);
    const meter = (el: HTMLElement, m: { use: number; cap: number }) => {
      el.textContent = `${m.use}/${m.cap}`;
      el.classList.toggle('neg', m.use > m.cap);
    };
    meter(this.powEl, s.power);
    meter(this.watEl, s.water);
    s.demand.forEach((d, i) => { this.demandEls[i].style.height = `${Math.round(d * 100)}%`; });
    const lv = levelOf(s.peakPop);
    this.levelEl.textContent = t(`level.${LEVELS[lv.idx].key}`);
    this.levelBar.style.width = `${Math.round(lv.progress * 100)}%`;
    this.levelNext.textContent = lv.next ? t('level.next', { n: lv.next.toLocaleString(lang) }) : '';
    const n = s.issues.length;
    this.issueBadge.textContent = String(n);
    this.issueBadge.classList.toggle('hidden', n === 0);
    this.syncLocks(s);
    this.budget.update(s);
    this.info.refresh();
    if (!this.issuePop.classList.contains('hidden')) this.renderIssues(s);
  }

  setFps(n: number): void {
    this.fpsEl.textContent = t('hud.fps', { n });
  }

  private refresh(): void {
    const st = this.input.state;
    const kind: ToolKind = st.kind;
    for (const [id, b] of this.buttons) b.classList.toggle('on', kind === 'place' ? id === st.cat : id === kind);
    this.subRoad.classList.toggle('hidden', kind !== 'road');
    this.subZone.classList.toggle('hidden', kind !== 'zone');
    this.subSvc.classList.toggle('hidden', kind !== 'place');
    if (kind === 'place' && this.subSvc.dataset.cat !== st.cat) {
      this.subSvc.dataset.cat = st.cat;
      this.buildSvcCards();
    }
    for (const [type, b] of this.roadBtns) b.classList.toggle('on', type === st.road);
    for (const [z, b] of this.zoneBtns) b.classList.toggle('on', z === st.zone);
    for (const [d, b] of this.densBtns) b.classList.toggle('on', d === st.density);
    for (const [k, b] of this.svcBtns) b.classList.toggle('on', kind === 'place' && k === st.svc);
  }
}
