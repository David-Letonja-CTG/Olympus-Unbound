import { GraphicsQuality } from '../../session';

/**
 * Per graphics quality (spec: first-person-view / quality and performance): how far the world is drawn, where the
 * darkness starts, the 3D picture's pixel ratio (at most this, never above the device's) and how many point lights
 * it uses. Pure, so tests can read it without the 3D view.
 */
export interface FirstPersonQuality {
  readonly far: number;
  readonly fogStart: number;
  readonly ratio: number;
  readonly lights: number;
}

export const QUALITY: Record<GraphicsQuality, FirstPersonQuality> = {
  low: { far: 760, fogStart: 110, ratio: 0.75, lights: 4 },
  medium: { far: 980, fogStart: 150, ratio: 1, lights: 8 },
  high: { far: 1250, fogStart: 190, ratio: 2, lights: 16 },
};

/** The camera sees a little past the draw distance, so the ground's far edge and the horizon stay inside it. */
export const cameraFar = (q: FirstPersonQuality): number => q.far * 1.2;
