import { Roof, Zone } from '../core/world';

/** Lot shapes a zone may grow into: w = along the road, d = depth away from the road. */
export interface Arch {
  w: number;
  d: number;
  fMin: number;
  fMax: number;
}

export const ARCH: Record<number, Record<number, Arch[]>> = {
  [Zone.Housing]: {
    1: [{ w: 1, d: 1, fMin: 1, fMax: 2 }, { w: 2, d: 1, fMin: 1, fMax: 2 }, { w: 2, d: 2, fMin: 1, fMax: 2 }],
    2: [{ w: 1, d: 1, fMin: 2, fMax: 3 }, { w: 2, d: 1, fMin: 3, fMax: 4 }, { w: 2, d: 2, fMin: 3, fMax: 5 }, { w: 3, d: 2, fMin: 3, fMax: 5 }],
    3: [{ w: 2, d: 1, fMin: 5, fMax: 8 }, { w: 2, d: 2, fMin: 7, fMax: 12 }, { w: 3, d: 2, fMin: 8, fMax: 14 }],
  },
  [Zone.Shops]: {
    1: [{ w: 1, d: 1, fMin: 1, fMax: 2 }, { w: 2, d: 1, fMin: 1, fMax: 2 }],
    2: [{ w: 1, d: 1, fMin: 2, fMax: 3 }, { w: 2, d: 1, fMin: 2, fMax: 3 }, { w: 2, d: 2, fMin: 2, fMax: 4 }],
    3: [{ w: 2, d: 2, fMin: 3, fMax: 5 }, { w: 3, d: 2, fMin: 3, fMax: 6 }, { w: 3, d: 3, fMin: 4, fMax: 6 }],
  },
  [Zone.Industry]: {
    1: [{ w: 2, d: 1, fMin: 1, fMax: 1 }, { w: 2, d: 2, fMin: 1, fMax: 1 }],
    2: [{ w: 2, d: 2, fMin: 1, fMax: 2 }, { w: 3, d: 2, fMin: 1, fMax: 2 }, { w: 3, d: 3, fMin: 1, fMax: 2 }],
    3: [{ w: 3, d: 2, fMin: 2, fMax: 3 }, { w: 3, d: 3, fMin: 2, fMax: 4 }, { w: 4, d: 3, fMin: 2, fMax: 3 }],
  },
  [Zone.Offices]: {
    1: [{ w: 2, d: 1, fMin: 2, fMax: 3 }, { w: 2, d: 2, fMin: 2, fMax: 3 }],
    2: [{ w: 2, d: 2, fMin: 4, fMax: 8 }, { w: 3, d: 2, fMin: 4, fMax: 8 }],
    3: [{ w: 2, d: 2, fMin: 9, fMax: 16 }, { w: 3, d: 2, fMin: 10, fMax: 18 }, { w: 3, d: 3, fMin: 10, fMax: 20 }],
  },
};

/** Residents (housing) or jobs (everything else) per tile per floor. */
export const CAPACITY_PER_TILE_FLOOR: Record<number, number> = {
  [Zone.Housing]: 2.2,
  [Zone.Shops]: 3,
  [Zone.Industry]: 3.5,
  [Zone.Offices]: 4.5,
};

export function pickRoof(zone: Zone, density: number, r: number): Roof {
  switch (zone) {
    case Zone.Housing:
      if (density === 1) return r < 0.5 ? Roof.Gable : Roof.Hip;
      if (density === 2) return r < 0.5 ? Roof.Gable : Roof.Flat;
      return Roof.Flat;
    case Zone.Shops:
      return density === 1 && r < 0.6 ? Roof.Gable : Roof.Flat;
    case Zone.Industry:
      return r < 0.5 ? Roof.Gable : Roof.Flat;
    default:
      return Roof.Flat;
  }
}
