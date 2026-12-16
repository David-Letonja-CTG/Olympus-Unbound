import Phaser from 'phaser';
import { AssetManifest } from '../data/assets';
import { QUALITY } from './atmosphere';
import { FigureLighting, moonlight, queueNormals } from './figure-lighting';

/** The circling light's strength on figures, far above a brazier's, so the shading is plain to see. */
const STRENGTH = 1.2;
/** A dark night ambient like the realms', for the moon's colour. */
const AMBIENT = 0x3a4058;
const COLUMN = 220;
const ROW = 200;
const COLUMNS = ['unlit', 'lit, facing right', 'lit, facing left'];

/**
 * A development view of figure lighting (`/dev/art`): each figure unlit, lit facing right and lit facing left, with
 * a warm light circling them, so normals and their mirroring can be checked by eye (spec: asset-pipeline / normal
 * sheets).
 */
class LightingPreview extends Phaser.Scene {
  private lighting!: FigureLighting;
  private readonly lit: Phaser.GameObjects.Sprite[] = [];
  private readonly unlit: Phaser.GameObjects.Sprite[] = [];
  private readonly files: Set<string>;

  constructor(
    private readonly manifest: AssetManifest,
    private readonly sprites: readonly string[],
  ) {
    super('lighting-preview');
    this.files = new Set(sprites.map((key) => manifest.sprites[key]?.file ?? ''));
  }

  preload(): void {
    for (const file of this.manifest.files) {
      if (!this.files.has(file.id) || file.type !== 'spritesheet') continue;
      this.load.spritesheet(file.id, file.url, {
        frameWidth: file.frameWidth ?? 0,
        frameHeight: file.frameHeight ?? 0,
      });
    }
    queueNormals(this, this.manifest, (file) => this.files.has(file.id));
  }

  create(): void {
    this.lighting = new FigureLighting(this, this.manifest, moonlight(AMBIENT));
    this.lighting.setQuality(QUALITY.high);
    this.sprites.forEach((key, row) => {
      const asset = this.manifest.sprites[key];
      if (!asset || !this.textures.exists(asset.file)) return;
      const y = 120 + row * ROW;
      this.add.text(16, y - 80, key, { color: '#c8c4bb', fontSize: '14px' });
      COLUMNS.forEach((label, column) => {
        const x = 120 + column * COLUMN;
        const sprite = this.add
          .sprite(x, y, asset.file, Number(asset.frame ?? 0))
          .setOrigin(0.5, 0.5)
          .setFlipX(column === 2);
        sprite.setScale(Math.min(2.2, (ROW - 40) / sprite.height, (COLUMN - 20) / sprite.width));
        (column === 0 ? this.unlit : this.lit).push(sprite);
        this.add.text(x - 50, y + 70, label, { color: '#8a8780', fontSize: '12px' });
      });
    });
  }

  override update(time: number): void {
    const a = time / 1400;
    const x = 340 + Math.cos(a) * 300;
    const y = 120 + ((this.sprites.length - 1) * ROW) / 2 + Math.sin(a) * 120;
    for (const sprite of this.lit) this.lighting.apply(sprite, true);
    for (const sprite of this.unlit) this.lighting.apply(sprite, false);
    this.lighting.update(
      [{ x, y, radius: 900, color: 0xffb070, intensity: 1 }],
      { x: 0, y: 0 },
      STRENGTH,
    );
  }
}

export function startLightingPreview(
  parent: HTMLElement,
  manifest: AssetManifest,
  sprites: readonly string[],
): { destroy(): void } {
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent,
    width: 760,
    height: 120 + sprites.length * ROW,
    backgroundColor: '#20232b',
    audio: { noAudio: true },
    banner: false,
    scene: new LightingPreview(manifest, sprites),
  });
  return { destroy: () => game.destroy(true) };
}
