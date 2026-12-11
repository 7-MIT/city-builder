import { RoadType, Zone } from '../core/world';
import { Input, ToolKind } from '../input/tools';
import { SimClient, gameDate } from '../game/client';
import { ZONE_HEX } from '../render/zones';
import { t } from '../i18n';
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

export class Hud {
  private readonly tip: HTMLElement;
  private readonly subRoad: HTMLElement;
  private readonly subZone: HTMLElement;
  private readonly buttons = new Map<string, HTMLElement>();
  private readonly roadBtns = new Map<number, HTMLElement>();
  private readonly zoneBtns = new Map<number, HTMLElement>();
  private readonly densBtns = new Map<number, HTMLElement>();
  private readonly speedBtns: HTMLElement[] = [];
  private readonly fpsEl: HTMLElement;
  private readonly tileEl: HTMLElement;
  private readonly dateEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly popEl: HTMLElement;
  private readonly jobsEl: HTMLElement;
  private readonly bldEl: HTMLElement;
  private readonly demandEls: HTMLElement[] = [];
  private lastSpeed = 1;

  constructor(root: HTMLElement, private readonly input: Input, private readonly client: SimClient) {
    root.innerHTML = `
      <div class="card topleft"><b>citybuild<span>.7mit</span></b><small>${t('hud.hint')}</small></div>
      <div class="card topbar">
        <div class="speed" id="speed"></div>
        <div class="clock"><b id="date">–</b><span id="time">--:--</span></div>
        <div class="stat"><b id="pop">0</b>${t('stat.residents')}</div>
        <div class="stat opt"><b id="jobs">0</b>${t('stat.jobs')}</div>
        <div class="stat opt"><b id="bld">0</b>${t('stat.buildings')}</div>
        <div class="demand" id="demand"></div>
      </div>
      <div class="card chip"><span id="tilepos">–</span><span id="fps"></span></div>
      <div class="card subbar" id="subroad"></div>
      <div class="card subbar" id="subzone"></div>
      <div class="card dock" id="dock"></div>
      <div class="tip hidden" id="tip"></div>`;
    const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
    this.tip = q('#tip');
    this.subRoad = q('#subroad');
    this.subZone = q('#subzone');
    this.fpsEl = q('#fps');
    this.tileEl = q('#tilepos');
    this.dateEl = q('#date');
    this.timeEl = q('#time');
    this.popEl = q('#pop');
    this.jobsEl = q('#jobs');
    this.bldEl = q('#bld');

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
    for (const k of ['housing', 'shops', 'offices', 'industry', 'services', 'parks', 'utilities']) add(k, t(`tool.${k}`), false);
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

    input.onChange = () => this.refresh();
    input.onTooltip = (text, x, y) => {
      if (!text) { this.tip.classList.add('hidden'); return; }
      this.tip.classList.remove('hidden');
      this.tip.textContent = t('road.tiles', { n: text });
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

  private updateStats(s: SimClient['stats']): void {
    const lang = document.documentElement.lang || 'en';
    const { date, time } = gameDate(s.tick, lang);
    this.dateEl.textContent = date;
    this.timeEl.textContent = time;
    this.popEl.textContent = s.pop.toLocaleString(lang);
    this.jobsEl.textContent = s.jobs.toLocaleString(lang);
    this.bldEl.textContent = String(s.buildings);
    s.demand.forEach((d, i) => { this.demandEls[i].style.height = `${Math.round(d * 100)}%`; });
  }

  setFps(n: number): void {
    this.fpsEl.textContent = t('hud.fps', { n });
  }

  private refresh(): void {
    const st = this.input.state;
    const kind: ToolKind = st.kind;
    for (const [id, b] of this.buttons) b.classList.toggle('on', id === kind);
    this.subRoad.classList.toggle('hidden', kind !== 'road');
    this.subZone.classList.toggle('hidden', kind !== 'zone');
    for (const [type, b] of this.roadBtns) b.classList.toggle('on', type === st.road);
    for (const [z, b] of this.zoneBtns) b.classList.toggle('on', z === st.zone);
    for (const [d, b] of this.densBtns) b.classList.toggle('on', d === st.density);
  }
}
