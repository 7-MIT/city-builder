import { RoadType } from '../core/world';
import { Input, ToolKind } from '../input/tools';
import { t } from '../i18n';
import './ui.css';

const ICONS: Record<string, string> = {
  select: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z"/></svg>',
  road: '<svg viewBox="0 0 24 24"><path d="M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3"/></svg>',
  bulldoze: '<svg viewBox="0 0 24 24"><path d="M3 15h13l2-6h3v6M3 15v3h16v-3M7 18a2 2 0 100 .01M15 18a2 2 0 100 .01M9 9h5v6"/></svg>',
  zones: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/></svg>',
  housing: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/></svg>',
  shops: '<svg viewBox="0 0 24 24"><path d="M4 9l2-5h12l2 5M5 9v11h14V9M4 9a2.7 2.7 0 005.3 0 2.7 2.7 0 005.4 0A2.7 2.7 0 0020 9"/></svg>',
  offices: '<svg viewBox="0 0 24 24"><path d="M6 21V4h12v17M9 8h2M13 8h2M9 12h2M13 12h2M9 16h2M13 16h2"/></svg>',
  industry: '<svg viewBox="0 0 24 24"><path d="M3 21V10l6 4v-4l6 4V6h3v15zM7 21v-3M11 21v-3"/></svg>',
  services: '<svg viewBox="0 0 24 24"><path d="M12 3l9 5H3zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',
  parks: '<svg viewBox="0 0 24 24"><path d="M12 21v-6M12 3l5 7h-3l4 6H6l4-6H7z"/></svg>',
  utilities: '<svg viewBox="0 0 24 24"><path d="M13 3L5 13h6l-1 8 8-10h-6z"/></svg>',
};

export class Hud {
  private readonly tip: HTMLElement;
  private readonly sub: HTMLElement;
  private readonly buttons = new Map<string, HTMLElement>();
  private readonly roadBtns = new Map<number, HTMLElement>();
  private readonly fpsEl: HTMLElement;
  private readonly tileEl: HTMLElement;

  constructor(root: HTMLElement, private readonly input: Input) {
    root.innerHTML = `
      <div class="card topleft"><b>citybuild<span>.7mit</span></b><small>${t('hud.hint')}</small></div>
      <div class="card chip"><span id="tilepos">–</span><span id="fps"></span></div>
      <div class="card subbar" id="sub"></div>
      <div class="card dock" id="dock"></div>
      <div class="tip hidden" id="tip"></div>`;
    this.tip = root.querySelector('#tip')!;
    this.sub = root.querySelector('#sub')!;
    this.fpsEl = root.querySelector('#fps')!;
    this.tileEl = root.querySelector('#tilepos')!;

    const dock = root.querySelector('#dock')!;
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
    for (const k of ['zones', 'housing', 'shops', 'offices', 'industry', 'services', 'parks', 'utilities']) add(k, t(`tool.${k}`), false);
    sep();
    add('bulldoze', t('tool.bulldoze'), true, () => input.setTool('bulldoze'), 'B');

    const defs: [RoadType, string, string][] = [
      [RoadType.Street, 'road.street', '1'],
      [RoadType.Avenue, 'road.avenue', '2'],
      [RoadType.Highway, 'road.highway', '3'],
    ];
    for (const [type, key, hot] of defs) {
      const b = document.createElement('button');
      b.className = `roadcard ${type === RoadType.Avenue ? 'avenue' : ''}`;
      const w = type === RoadType.Street ? 44 : type === RoadType.Avenue ? 58 : 72;
      b.innerHTML = `<i style="width:${w}px"></i><span>${t(key)} <kbd>${hot}</kbd></span>`;
      b.addEventListener('click', () => input.setRoad(type as 1 | 2 | 3));
      this.sub.appendChild(b);
      this.roadBtns.set(type, b);
    }

    input.onChange = () => this.refresh();
    input.onTooltip = (text, x, y) => {
      if (!text) { this.tip.classList.add('hidden'); return; }
      this.tip.classList.remove('hidden');
      this.tip.textContent = t('road.tiles', { n: text });
      this.tip.style.left = `${x}px`;
      this.tip.style.top = `${y}px`;
    };
    input.onTile = (x, y) => { this.tileEl.textContent = `${x}, ${y}`; };
    this.refresh();
  }

  setFps(n: number): void {
    this.fpsEl.textContent = t('hud.fps', { n });
  }

  private refresh(): void {
    const kind: ToolKind = this.input.state.kind;
    for (const [id, b] of this.buttons) b.classList.toggle('on', id === kind);
    this.sub.classList.toggle('hidden', kind !== 'road');
    for (const [type, b] of this.roadBtns) b.classList.toggle('on', type === this.input.state.road);
  }
}
