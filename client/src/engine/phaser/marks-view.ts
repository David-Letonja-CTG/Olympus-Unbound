import Phaser from 'phaser';
import { markKey } from '../art/marks';
import { BattleMarks } from './battle-marks';
import { DEPTH } from './world-view';

/**
 * The battle marks in the top-down view (spec: visual-atmosphere / battle marks): one pooled image per mark, lying on
 * the ground above its floors and below everything that stands on it, every shadow, telegraph and pickup (LL-13).
 * They are under the light map, so they darken with the ground.
 */
export const MARKS_DEPTH = DEPTH.ground + 1500;

export class MarksView {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private shown = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  sync(marks: BattleMarks): void {
    let i = 0;
    marks.forEach((m) => {
      const alpha = marks.alpha(m);
      if (alpha <= 0.01) return;
      let image = this.images[i];
      if (!image) {
        image = this.scene.add.image(0, 0, markKey(m.kind, m.variant)).setDepth(MARKS_DEPTH);
        this.images.push(image);
      }
      i++;
      image
        .setTexture(markKey(m.kind, m.variant))
        .setPosition(m.x, m.y)
        .setRotation(m.rotation)
        .setDisplaySize(m.size, m.size)
        .setTint(m.tint)
        .setAlpha(alpha)
        .setVisible(true);
    });
    for (let j = i; j < this.shown; j++) this.images[j].setVisible(false);
    this.shown = i;
  }

  /** First person draws the marks itself: hide them here. */
  hide(): void {
    for (let j = 0; j < this.shown; j++) this.images[j].setVisible(false);
    this.shown = 0;
  }
}
