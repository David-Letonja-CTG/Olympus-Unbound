import { LightSink } from '../atmosphere';
import { MAX_LIGHTS, ViewUniforms } from './billboards';

interface PointLight {
  x: number;
  y: number;
  radius: number;
  color: number;
  intensity: number;
  priority: number;
  /** Squared distance from the eye, for the budget. */
  d2: number;
}

/**
 * The frame's lights in first person (spec: first-person-view / combat feedback): gathered like the top-down light
 * map's (the same `add`), then the strongest few near the eye go to the shaders. The budget follows the graphics
 * quality (spec: first-person-view / quality and performance).
 */
export class PointLights implements LightSink {
  private readonly pool: PointLight[] = [];
  private readonly chosen: PointLight[] = [];
  private count = 0;
  budget = 8;

  begin(): void {
    this.count = 0;
  }

  add(x: number, y: number, radius: number, color: number, intensity: number, priority = 0): void {
    if (intensity <= 0.01 || radius <= 1) return;
    let l = this.pool[this.count];
    if (!l) {
      l = { x: 0, y: 0, radius: 0, color: 0, intensity: 0, priority: 0, d2: 0 };
      this.pool.push(l);
    }
    this.count++;
    l.x = x;
    l.y = y;
    l.radius = radius;
    l.color = color;
    l.intensity = intensity;
    l.priority = priority;
  }

  /**
   * Keeps the lights that can touch what the eye sees (within the draw distance, not wholly behind it) and writes the
   * budget's worth, by priority then nearness, into the uniforms.
   */
  end(
    uniforms: ViewUniforms,
    eye: { readonly x: number; readonly y: number },
    dirX: number,
    dirY: number,
    far: number,
  ): void {
    const chosen = this.chosen;
    chosen.length = 0;
    for (let i = 0; i < this.count; i++) {
      const l = this.pool[i];
      const dx = l.x - eye.x;
      const dy = l.y - eye.y;
      const reach = far + l.radius;
      l.d2 = dx * dx + dy * dy;
      if (l.d2 > reach * reach) continue;
      if (dx * dirX + dy * dirY < -l.radius) continue;
      chosen.push(l);
    }
    chosen.sort((a, b) => b.priority - a.priority || a.d2 - b.d2);
    const n = Math.min(chosen.length, this.budget, MAX_LIGHTS);
    const at = uniforms.uLights.value;
    const colors = uniforms.uLightColors.value;
    for (let i = 0; i < n; i++) {
      const l = chosen[i];
      at[i].set(l.x, l.y, l.radius, Math.min(1, l.intensity));
      colors[i].set(
        ((l.color >> 16) & 0xff) / 255,
        ((l.color >> 8) & 0xff) / 255,
        (l.color & 0xff) / 255,
      );
    }
    uniforms.uLightCount.value = n;
  }
}
