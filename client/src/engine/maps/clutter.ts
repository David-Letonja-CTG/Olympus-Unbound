import { Rng } from '../core/rng';
import { ClutterKind, MapGenConfig } from '../data/types';
import { ArenaData } from './generate-arena';

/**
 * Where a realm's ground clutter lies (spec: visual-atmosphere / ground clutter): fallen leaves, marble shards,
 * bones, cinders, shells or reeds, scattered sparsely over the terrain types that name them, thinning toward the edge
 * of their ground. Decoration only: painted into the ground once while the realm loads, never known to the rules.
 * Its own stream, seeded by the arena, so ground without clutter is painted exactly as before (LL-17).
 */
export interface ClutterItem {
  /** World position. */
  readonly x: number;
  readonly y: number;
  readonly kind: ClutterKind;
  /** World px across. */
  readonly size: number;
  readonly rotation: number;
  /** 0–1: which of the kind's tones, and how worn. */
  readonly tone: number;
}

/** One chance of an item per this many square world px of the arena, at density 1. */
const AREA_PER_ITEM = 2600;
/** How far around an item (world px) the ground must be its own for full density. */
const EDGE = 14;
/** The chance an item survives where its ground meets another. */
const EDGE_CHANCE = 0.3;

const SIZE: Readonly<Record<ClutterKind, readonly [number, number]>> = {
  leaves: [9, 15],
  shards: [9, 16],
  bones: [14, 24],
  cinders: [6, 10],
  shells: [8, 13],
  reeds: [14, 22],
};

export function scatterClutter(arena: ArenaData, map: MapGenConfig): ClutterItem[] {
  const types = map.terrain.types;
  if (!types.some((t) => t.clutter?.length)) return [];
  const byIndex = arena.terrainTypes.map((id) => types.find((t) => t.id === id));
  const rng = new Rng(`ground-clutter:${arena.seed}`);
  const indexAt = (wx: number, wy: number) => {
    const tx = Math.min(arena.widthTiles - 1, Math.max(0, Math.floor(wx / arena.tileSize)));
    const ty = Math.min(arena.heightTiles - 1, Math.max(0, Math.floor(wy / arena.tileSize)));
    return arena.terrain[ty * arena.widthTiles + tx];
  };
  const b = arena.bounds;
  const tries = Math.round(((b.maxX - b.minX) * (b.maxY - b.minY)) / AREA_PER_ITEM);
  const items: ClutterItem[] = [];
  for (let i = 0; i < tries; i++) {
    // Every try draws the same numbers, so one terrain's clutter never moves another's.
    const x = rng.range(b.minX, b.maxX);
    const y = rng.range(b.minY, b.maxY);
    const pick = rng.next();
    const keep = rng.next();
    const size = rng.next();
    const rotation = rng.range(0, Math.PI * 2);
    const tone = rng.next();
    const index = indexAt(x, y);
    const type = byIndex[index];
    const kinds = type?.clutter;
    if (!kinds?.length) continue;
    let chance = Math.min(1, type?.clutterDensity ?? 1);
    const edge =
      indexAt(x - EDGE, y) !== index ||
      indexAt(x + EDGE, y) !== index ||
      indexAt(x, y - EDGE) !== index ||
      indexAt(x, y + EDGE) !== index;
    if (edge) chance *= EDGE_CHANCE;
    if (keep >= chance) continue;
    const kind = kinds[Math.floor(pick * kinds.length)];
    const [min, max] = SIZE[kind];
    items.push({ x, y, kind, size: min + (max - min) * size, rotation, tone });
  }
  return items;
}
