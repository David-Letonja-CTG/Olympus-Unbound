import { bolt, circle, Ctx, ellipse, glow, hex, line, poly, shade, SpriteSpec } from './canvas';
import { CHARACTERS } from './characters';
import { LANDMARKS } from './landmarks';
import { PROPS } from './props';
import { FEATURES } from './features';
import { CREATURES } from './creatures';
import { SEASONAL } from './seasonal';
import { WORLD } from './world';
import { MARKS } from './marks';

/**
 * Original placeholder art (D9), drawn with Canvas 2D at startup: no image files, no licences. Characters face
 * right and are drawn top-down with a slight 3/4 tilt; projectiles point right (the view rotates them).
 * Shared by the Phaser layer (textures) and Angular (HUD and menu icons via `spriteDataUrl`).
 * Characters live in `characters.ts`, world objects in `world.ts`, drawing helpers in `canvas.ts`.
 */

// ---------------------------------------------------------------------------------------------------------------
// Projectiles and pickups

const projectiles: Record<string, SpriteSpec> = {
  proj_spear: {
    size: 40,
    paint(g, s) {
      glow(g, s * 0.6, s / 2, s * 0.4, 0xfff27a, 0.55);
      line(g, [s * 0.05, s / 2, s * 0.8, s / 2], '#fff8c4', 3);
      poly(g, [s * 0.98, s / 2, s * 0.74, s * 0.38, s * 0.74, s * 0.62], '#ffffff', '#fff27a', 1);
    },
  },
  proj_arrow: {
    size: 28,
    paint(g, s) {
      line(g, [s * 0.05, s / 2, s * 0.82, s / 2], '#f5deb3', 2);
      poly(g, [s, s / 2, s * 0.76, s * 0.36, s * 0.76, s * 0.64], '#ffe9b0');
      line(g, [s * 0.05, s * 0.36, s * 0.18, s / 2, s * 0.05, s * 0.64], '#ffffff', 2);
    },
  },
  proj_trident: {
    size: 36,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0x6fd3ff, 0.4);
      line(g, [s * 0.05, s / 2, s * 0.72, s / 2], '#bfefff', 3);
      line(g, [s * 0.72, s * 0.3, s * 0.72, s * 0.7], '#bfefff', 3);
      line(g, [s * 0.72, s * 0.3, s * 0.95, s * 0.3], '#e8fbff', 3);
      line(g, [s * 0.72, s / 2, s * 0.98, s / 2], '#e8fbff', 3);
      line(g, [s * 0.72, s * 0.7, s * 0.95, s * 0.7], '#e8fbff', 3);
    },
  },
  proj_javelin: {
    size: 40,
    paint(g, s) {
      glow(g, s * 0.6, s / 2, s * 0.32, 0xe8c070, 0.35);
      line(g, [s * 0.04, s / 2, s * 0.78, s / 2], '#6b4a2a', 3);
      poly(g, [s * 0.98, s / 2, s * 0.74, s * 0.38, s * 0.74, s * 0.62], '#f2d38a', '#8a6a2a', 1);
    },
  },
  proj_wave: {
    size: 72,
    paint(g, s) {
      // A rolling crest of sea-water, foam on its leading edge (projectiles point right).
      glow(g, s * 0.55, s / 2, s * 0.45, 0x5fc6c0, 0.45);
      g.beginPath();
      g.moveTo(s * 0.62, s * 0.06);
      g.quadraticCurveTo(s * 1.0, s / 2, s * 0.62, s * 0.94);
      g.quadraticCurveTo(s * 0.74, s / 2, s * 0.62, s * 0.06);
      const water = g.createLinearGradient(s * 0.6, 0, s, 0);
      water.addColorStop(0, '#1f6f78');
      water.addColorStop(1, '#bff7f0');
      g.fillStyle = water;
      g.fill();
      g.beginPath();
      g.moveTo(s * 0.4, s * 0.12);
      g.quadraticCurveTo(s * 0.74, s / 2, s * 0.4, s * 0.88);
      g.strokeStyle = 'rgba(191, 247, 240, 0.55)';
      g.lineWidth = 3;
      g.stroke();
    },
  },
  proj_orb: {
    size: 36,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0x8fe8ff, 0.8);
      circle(g, s / 2, s / 2, s * 0.22, '#e6fbff', '#8fe8ff', 2);
      bolt(g, s / 2, s * 0.34, s * 0.32, '#8fe8ff', '#ffffff');
    },
  },
  enemy_arrow: {
    size: 24,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xff4d2e, 0.5);
      line(g, [s * 0.05, s / 2, s * 0.8, s / 2], '#ffb199', 3);
      poly(g, [s, s / 2, s * 0.72, s * 0.3, s * 0.72, s * 0.7], '#ff4d2e');
    },
  },
  // A lampad's soul-fire: violet flame with a hot white heart, never the blue of experience gems (D13).
  soul_fire: {
    size: 26,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0x9a5cff, 0.65);
      poly(g, [s * 0.05, s / 2, s * 0.45, s * 0.3, s * 0.45, s * 0.7], 'rgba(170,110,255,0.7)');
      circle(g, s * 0.58, s / 2, s * 0.2, '#b98cff', 'rgba(255,90,140,0.9)', 1.5);
      circle(g, s * 0.62, s / 2, s * 0.09, '#f4ecff');
    },
  },
  // A Ker's blood-fire: a dark red flame with a crimson glow (spec: realm-othrys).
  blood_fire: {
    size: 26,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xff3030, 0.65);
      poly(g, [s * 0.05, s / 2, s * 0.45, s * 0.3, s * 0.45, s * 0.7], 'rgba(220,40,40,0.7)');
      circle(g, s * 0.58, s / 2, s * 0.2, '#e03a2a', 'rgba(255,190,90,0.9)', 1.5);
      circle(g, s * 0.62, s / 2, s * 0.09, '#ffe2c0');
    },
  },
  // Hecate's fire, thrown by her Lampades: an orange flame with a gold heart (spec: seasonal-events).
  hecate_fire: {
    size: 26,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xff8a2a, 0.65);
      poly(g, [s * 0.05, s / 2, s * 0.45, s * 0.3, s * 0.45, s * 0.7], 'rgba(255,140,40,0.7)');
      circle(g, s * 0.58, s / 2, s * 0.2, '#ff9a3a', 'rgba(255,230,120,0.9)', 1.5);
      circle(g, s * 0.62, s / 2, s * 0.09, '#fff2c0');
    },
  },
  // One of Hecate's Torches as it circles: a flame on a short brand.
  torch_flame: {
    size: 36,
    paint(g, s) {
      glow(g, s / 2, s * 0.42, s / 2, 0xff8a2a, 0.8);
      line(g, [s / 2, s * 0.85, s / 2, s * 0.5], '#5a3a22', 4);
      poly(
        g,
        [
          s * 0.36,
          s * 0.52,
          s * 0.46,
          s * 0.2,
          s / 2,
          s * 0.32,
          s * 0.56,
          s * 0.12,
          s * 0.64,
          s * 0.52,
        ],
        '#ffb040',
      );
      circle(g, s / 2, s * 0.44, s * 0.08, '#fff2c0');
    },
  },
  // A naiad's venom: a sickly green-yellow glob with a dripping tail and a dark rim (not an XP gem's blue).
  venom_spit: {
    size: 24,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0x9adf2a, 0.6);
      poly(g, [s * 0.05, s / 2, s * 0.45, s * 0.34, s * 0.45, s * 0.66], 'rgba(150,210,40,0.7)');
      circle(g, s * 0.6, s / 2, s * 0.2, '#b8e83a', 'rgba(40,60,10,0.95)', 1.5);
      circle(g, s * 0.66, s * 0.44, s * 0.07, '#f2ffb0');
    },
  },
  // A siren's song: rose rings rippling out from a hot core (clear of XP blue and venom green).
  siren_song: {
    size: 28,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xff5aa8, 0.55);
      for (const [r, a] of [
        [0.44, 0.45],
        [0.32, 0.7],
        [0.2, 0.95],
      ])
        circle(g, s / 2, s / 2, s * r, 'rgba(0,0,0,0)', `rgba(255,140,200,${a})`, 2);
      circle(g, s / 2, s / 2, s * 0.1, '#ffe0f0');
    },
  },
  // A snake priestess's curse: a gold serpent coiled in a ring of amber light (clear of XP blue and green).
  serpent_hex: {
    size: 26,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xffa020, 0.6);
      circle(g, s / 2, s / 2, s * 0.3, 'rgba(60,30,0,0.55)', 'rgba(255,200,90,0.95)', 2);
      line(
        g,
        [s * 0.36, s * 0.66, s * 0.62, s * 0.56, s * 0.4, s * 0.44, s * 0.64, s * 0.34],
        '#ffd870',
        2.5,
      );
      circle(g, s * 0.66, s * 0.33, s * 0.06, '#fff2c0');
    },
  },
  xp_small: {
    size: 16,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0x4fc3f7, 0.6);
      poly(
        g,
        [s / 2, s * 0.12, s * 0.8, s / 2, s / 2, s * 0.88, s * 0.2, s / 2],
        '#4fc3f7',
        '#e1f5fe',
        1.5,
      );
    },
  },
  xp_large: {
    size: 22,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0x69f0ae, 0.7);
      poly(
        g,
        [s / 2, s * 0.08, s * 0.84, s / 2, s / 2, s * 0.92, s * 0.16, s / 2],
        '#00e676',
        '#e8f5e9',
        1.5,
      );
    },
  },
  gold: {
    size: 16,
    paint(g, s) {
      circle(g, s / 2, s / 2, s * 0.38, '#ffd34d', '#a07800', 1.5);
      circle(g, s / 2, s / 2, s * 0.18, '#ffe680');
    },
  },
  // Hecate's currency on the ground: a round honey cake with a glaze and a warm glow (spec: seasonal-events).
  // Boss trophies worn on a god's head (spec: god-appearance / boss trophies), seen from the 3/4 view.
  crown_laurel: {
    size: 24,
    paint(g, s) {
      for (const side of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (0.55 + 0.09 * i);
          const x = s / 2 + side * Math.cos(a) * -s * 0.36;
          const y = s * 0.62 - Math.sin(a) * s * 0.18;
          g.fillStyle = i % 2 ? '#c9b24a' : '#8fa83a';
          g.beginPath();
          g.ellipse(x, y, s * 0.09, s * 0.045, side * (0.6 - i * 0.18), 0, Math.PI * 2);
          g.fill();
        }
    },
  },
  crown_gold: {
    size: 24,
    paint(g, s) {
      glow(g, s / 2, s * 0.55, s / 2, 0xffd060, 0.45);
      g.fillStyle = '#f2c84a';
      g.strokeStyle = '#6a4a10';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(s * 0.18, s * 0.7);
      for (let i = 0; i <= 4; i++) {
        const x = s * (0.18 + 0.16 * i);
        g.lineTo(x, i % 2 ? s * 0.42 : s * 0.28);
        if (i < 4) g.lineTo(x + s * 0.08, s * 0.5);
      }
      g.lineTo(s * 0.82, s * 0.7);
      g.closePath();
      g.fill();
      g.stroke();
      circle(g, s / 2, s * 0.58, s * 0.05, '#ff6a6a');
    },
  },
  honey_cake: {
    size: 20,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xffb040, 0.55);
      circle(g, s / 2, s / 2, s * 0.36, '#c8782a', '#5a3010', 1.5);
      circle(g, s / 2, s * 0.46, s * 0.26, '#f2b84a');
      circle(g, s * 0.44, s * 0.4, s * 0.08, '#fff0b8');
    },
  },
  heal: {
    size: 20,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xff7a9a, 0.5);
      poly(
        g,
        [
          s * 0.35,
          s * 0.18,
          s * 0.65,
          s * 0.18,
          s * 0.62,
          s * 0.3,
          s * 0.78,
          s * 0.5,
          s * 0.7,
          s * 0.85,
          s * 0.3,
          s * 0.85,
          s * 0.22,
          s * 0.5,
          s * 0.38,
          s * 0.3,
        ],
        '#ff7a9a',
        '#fff0f3',
        1.5,
      );
    },
  },
  chest: {
    size: 30,
    paint(g, s) {
      glow(g, s / 2, s / 2, s / 2, 0xffd34d, 0.7);
      poly(
        g,
        [s * 0.15, s * 0.4, s * 0.85, s * 0.4, s * 0.85, s * 0.82, s * 0.15, s * 0.82],
        '#8b5a2b',
        '#ffd34d',
        2,
      );
      poly(
        g,
        [s * 0.15, s * 0.4, s * 0.25, s * 0.22, s * 0.75, s * 0.22, s * 0.85, s * 0.4],
        '#a0522d',
        '#ffd34d',
        2,
      );
      circle(g, s / 2, s * 0.52, s * 0.06, '#ffd34d');
    },
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Icons: a framed emblem with a symbol, for weapons, armour, relics, skills and synergies.

type Symbol = (g: Ctx, s: number, color: string) => void;

const symbols: Record<string, Symbol> = {
  bolt: (g, s, c) => bolt(g, s * 0.52, s * 0.2, s * 0.6, c),
  spear: (g, s, c) => {
    line(g, [s * 0.24, s * 0.76, s * 0.7, s * 0.3], '#e8dcc0', 3);
    poly(g, [s * 0.8, s * 0.2, s * 0.64, s * 0.28, s * 0.72, s * 0.36], c, '#fff', 1);
    bolt(g, s * 0.36, s * 0.22, s * 0.28, c);
  },
  bow: (g, s, c) => {
    g.beginPath();
    g.arc(s * 0.36, s / 2, s * 0.3, -1.2, 1.2);
    g.strokeStyle = c;
    g.lineWidth = 3;
    g.stroke();
    line(g, [s * 0.47, s * 0.22, s * 0.47, s * 0.78], '#fff', 1);
    line(g, [s * 0.3, s / 2, s * 0.82, s / 2], '#f5deb3', 2);
    poly(g, [s * 0.86, s / 2, s * 0.76, s * 0.44, s * 0.76, s * 0.56], c);
  },
  trident: (g, s, c) => {
    line(g, [s / 2, s * 0.84, s / 2, s * 0.28], c, 3);
    line(g, [s * 0.32, s * 0.38, s * 0.32, s * 0.18], c, 3);
    line(g, [s * 0.68, s * 0.38, s * 0.68, s * 0.18], c, 3);
    line(g, [s * 0.32, s * 0.38, s * 0.68, s * 0.38], c, 3);
    line(g, [s / 2, s * 0.28, s / 2, s * 0.14], c, 3);
  },
  orb: (g, s, c) => {
    glow(g, s / 2, s / 2, s * 0.36, 0x8fe8ff, 0.7);
    circle(g, s / 2, s / 2, s * 0.2, '#e6fbff', c, 2);
  },
  hammer: (g, s, c) => {
    line(g, [s * 0.3, s * 0.8, s * 0.56, s * 0.42], '#8b5a2b', 4);
    poly(
      g,
      [s * 0.44, s * 0.2, s * 0.84, s * 0.44, s * 0.72, s * 0.62, s * 0.32, s * 0.38],
      c,
      '#5e4407',
      1.5,
    );
  },
  sword: (g, s, c) => {
    line(g, [s * 0.26, s * 0.74, s * 0.76, s * 0.24], '#ffe0c2', 4);
    line(g, [s * 0.22, s * 0.6, s * 0.4, s * 0.78], '#d4af37', 3);
    glow(g, s * 0.58, s * 0.4, s * 0.28, 0xff7a2e, 0.6);
    line(g, [s * 0.38, s * 0.58, s * 0.72, s * 0.24], c, 2);
  },
  scythe: (g, s, c) => {
    line(g, [s * 0.34, s * 0.84, s * 0.6, s * 0.2], '#5d4037', 3);
    g.beginPath();
    g.arc(s * 0.42, s * 0.26, s * 0.24, -0.4, 1.6, true);
    g.strokeStyle = c;
    g.lineWidth = 4;
    g.stroke();
  },
  bident: (g, s, c) => {
    line(g, [s * 0.3, s * 0.82, s * 0.62, s * 0.3], '#3a3340', 3);
    line(g, [s * 0.56, s * 0.28, s * 0.74, s * 0.38], c, 2.5);
    line(g, [s * 0.56, s * 0.28, s * 0.62, s * 0.12], c, 2.5);
    line(g, [s * 0.74, s * 0.38, s * 0.86, s * 0.24], c, 2.5);
  },
  gorgon: (g, s, c) => {
    // The Gorgon's head on the Aegis: a round face with snakes for hair.
    circle(g, s / 2, s * 0.54, s * 0.36, '#5a4a2a', c, 2);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1.05 + (i / 6) * 0.9);
      const [x, y] = [s / 2 + Math.cos(a) * s * 0.2, s * 0.5 + Math.sin(a) * s * 0.2];
      line(
        g,
        [x, y, x + Math.cos(a) * s * 0.12, y + Math.sin(a) * s * 0.12 - s * 0.03],
        '#8fbf5a',
        2,
      );
    }
    circle(g, s / 2, s * 0.56, s * 0.15, '#d9c9a0');
    circle(g, s * 0.45, s * 0.53, s * 0.025, '#2a1a10');
    circle(g, s * 0.55, s * 0.53, s * 0.025, '#2a1a10');
  },
  javelin: (g, s, c) => {
    line(g, [s * 0.22, s * 0.8, s * 0.7, s * 0.32], '#8a5a2b', 3);
    poly(g, [s * 0.84, s * 0.18, s * 0.64, s * 0.3, s * 0.72, s * 0.38], c, '#fff', 1);
  },
  wave: (g, s, c) => {
    g.beginPath();
    g.moveTo(s * 0.16, s * 0.7);
    g.quadraticCurveTo(s * 0.34, s * 0.3, s * 0.62, s * 0.34);
    g.quadraticCurveTo(s * 0.46, s * 0.46, s * 0.58, s * 0.6);
    g.quadraticCurveTo(s * 0.74, s * 0.66, s * 0.86, s * 0.56);
    g.lineTo(s * 0.86, s * 0.76);
    g.lineTo(s * 0.16, s * 0.76);
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = '#e8fffb';
    g.lineWidth = 1.5;
    g.stroke();
  },
  gates: (g, s, c) => {
    glow(g, s / 2, s * 0.56, s * 0.34, 0x7fe0c8, 0.55);
    g.beginPath();
    g.moveTo(s * 0.26, s * 0.84);
    g.lineTo(s * 0.26, s * 0.42);
    g.arc(s / 2, s * 0.42, s * 0.24, Math.PI, 0);
    g.lineTo(s * 0.74, s * 0.84);
    g.fillStyle = '#0d0b12';
    g.fill();
    g.strokeStyle = c;
    g.lineWidth = 2.5;
    g.stroke();
    circle(g, s * 0.44, s * 0.52, s * 0.035, c);
    circle(g, s * 0.56, s * 0.52, s * 0.035, c);
  },
  storm: (g, s, c) => {
    ellipse(g, s / 2, s * 0.32, s * 0.28, s * 0.14, '#9aa5b1');
    bolt(g, s * 0.5, s * 0.36, s * 0.48, c);
  },
  shield: (g, s, c) =>
    poly(
      g,
      [
        s * 0.5,
        s * 0.16,
        s * 0.82,
        s * 0.28,
        s * 0.76,
        s * 0.62,
        s * 0.5,
        s * 0.86,
        s * 0.24,
        s * 0.62,
        s * 0.18,
        s * 0.28,
      ],
      c,
      '#fff',
      1.5,
    ),
  shell: (g, s, c) => {
    poly(
      g,
      [s * 0.5, s * 0.8, s * 0.16, s * 0.38, s * 0.5, s * 0.18, s * 0.84, s * 0.38],
      c,
      '#fff',
      1.5,
    );
    for (const x of [0.36, 0.5, 0.64])
      line(g, [s / 2, s * 0.78, s * x, s * 0.24], 'rgba(255,255,255,0.6)', 1);
  },
  wing: (g, s, c) =>
    poly(
      g,
      [
        s * 0.2,
        s * 0.7,
        s * 0.4,
        s * 0.24,
        s * 0.86,
        s * 0.18,
        s * 0.6,
        s * 0.42,
        s * 0.76,
        s * 0.46,
        s * 0.5,
        s * 0.6,
      ],
      c,
      '#fff',
      1.5,
    ),
  eye: (g, s, c) => {
    ellipse(g, s / 2, s / 2, s * 0.32, s * 0.18, '#fafafa', c);
    circle(g, s / 2, s / 2, s * 0.11, c);
    circle(g, s / 2, s / 2, s * 0.05, '#111');
  },
  lantern: (g, s, c) => {
    glow(g, s / 2, s * 0.56, s * 0.3, 0x9be8c0, 0.8);
    poly(
      g,
      [s * 0.36, s * 0.34, s * 0.64, s * 0.34, s * 0.6, s * 0.78, s * 0.4, s * 0.78],
      'rgba(155,232,192,0.5)',
      c,
      2,
    );
    line(g, [s * 0.42, s * 0.34, s / 2, s * 0.2, s * 0.58, s * 0.34], c, 2);
  },
  fleece: (g, s, c) => {
    for (const [x, y] of [
      [0.36, 0.4],
      [0.56, 0.36],
      [0.66, 0.54],
      [0.44, 0.6],
      [0.3, 0.56],
    ])
      circle(g, s * x, s * y, s * 0.14, c, '#a07800', 1);
  },
  feather: (g, s, c) => {
    ellipse(g, s / 2, s / 2, s * 0.12, s * 0.32, c, '#fff');
    line(g, [s / 2, s * 0.84, s / 2, s * 0.2], '#fff3e0', 1.5);
  },
  horus: (g, s, c) => {
    ellipse(g, s / 2, s * 0.44, s * 0.3, s * 0.15, '#fafafa', c);
    circle(g, s / 2, s * 0.44, s * 0.09, c);
    line(g, [s * 0.42, s * 0.56, s * 0.38, s * 0.78, s * 0.3, s * 0.8], c, 2.5);
    line(g, [s * 0.58, s * 0.56, s * 0.74, s * 0.72], c, 2.5);
  },
  fist: (g, s, c) => {
    poly(
      g,
      [s * 0.28, s * 0.4, s * 0.72, s * 0.4, s * 0.72, s * 0.74, s * 0.28, s * 0.74],
      c,
      '#fff',
      1.5,
    );
    for (const x of [0.39, 0.5, 0.61])
      line(g, [s * x, s * 0.4, s * x, s * 0.54], 'rgba(0,0,0,0.4)', 1.5);
  },
  boot: (g, s, c) => {
    poly(
      g,
      [
        s * 0.36,
        s * 0.2,
        s * 0.56,
        s * 0.2,
        s * 0.56,
        s * 0.6,
        s * 0.8,
        s * 0.66,
        s * 0.8,
        s * 0.8,
        s * 0.36,
        s * 0.8,
      ],
      c,
      '#fff',
      1.5,
    );
    line(g, [s * 0.18, s * 0.3, s * 0.3, s * 0.3], '#fff', 2);
    line(g, [s * 0.14, s * 0.44, s * 0.3, s * 0.44], '#fff', 2);
  },
  hourglass: (g, s, c) => {
    poly(g, [s * 0.3, s * 0.2, s * 0.7, s * 0.2, s * 0.5, s / 2], c, '#fff', 1.5);
    poly(g, [s * 0.3, s * 0.8, s * 0.7, s * 0.8, s * 0.5, s / 2], c, '#fff', 1.5);
  },
  multi: (g, s, c) => {
    for (const dy of [-0.18, 0, 0.18]) {
      line(g, [s * 0.2, s * (0.5 + dy), s * 0.7, s * (0.5 + dy)], '#fff', 2);
      poly(g, [s * 0.84, s * (0.5 + dy), s * 0.68, s * (0.42 + dy), s * 0.68, s * (0.58 + dy)], c);
    }
  },
  burst: (g, s, c) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(
        g,
        [
          s / 2 + Math.cos(a) * s * 0.12,
          s / 2 + Math.sin(a) * s * 0.12,
          s / 2 + Math.cos(a) * s * 0.34,
          s / 2 + Math.sin(a) * s * 0.34,
        ],
        c,
        3,
      );
    }
  },
  heart: (g, s, c) => {
    g.beginPath();
    g.moveTo(s / 2, s * 0.8);
    g.bezierCurveTo(s * 0.1, s * 0.5, s * 0.25, s * 0.18, s / 2, s * 0.36);
    g.bezierCurveTo(s * 0.75, s * 0.18, s * 0.9, s * 0.5, s / 2, s * 0.8);
    g.fillStyle = c;
    g.fill();
  },
  magnet: (g, s, c) => {
    g.beginPath();
    g.arc(s / 2, s * 0.44, s * 0.22, Math.PI, 0);
    g.strokeStyle = c;
    g.lineWidth = 6;
    g.stroke();
    line(g, [s * 0.28, s * 0.44, s * 0.28, s * 0.74], c, 6);
    line(g, [s * 0.72, s * 0.44, s * 0.72, s * 0.74], c, 6);
    line(g, [s * 0.25, s * 0.74, s * 0.31, s * 0.74], '#fff', 4);
    line(g, [s * 0.69, s * 0.74, s * 0.75, s * 0.74], '#fff', 4);
  },
  owl: (g, s, c) => {
    ellipse(g, s / 2, s * 0.54, s * 0.24, s * 0.28, c, '#fff');
    circle(g, s * 0.4, s * 0.46, s * 0.08, '#fff');
    circle(g, s * 0.6, s * 0.46, s * 0.08, '#fff');
    circle(g, s * 0.4, s * 0.46, s * 0.035, '#111');
    circle(g, s * 0.6, s * 0.46, s * 0.035, '#111');
  },
  // Hermes's staff: two serpents winding round a winged rod (spec: run-progression / call_of_hermes).
  caduceus: (g, s, c) => {
    line(g, [s / 2, s * 0.2, s / 2, s * 0.86], '#fff', 3);
    poly(g, [s / 2, s * 0.24, s * 0.16, s * 0.14, s * 0.3, s * 0.3], c, '#fff', 1);
    poly(g, [s / 2, s * 0.24, s * 0.84, s * 0.14, s * 0.7, s * 0.3], c, '#fff', 1);
    circle(g, s / 2, s * 0.18, s * 0.06, c, '#fff', 1);
    for (const side of [-1, 1]) {
      g.beginPath();
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = s / 2 + side * Math.sin(t * Math.PI * 3) * s * 0.16;
        const y = s * 0.34 + t * s * 0.48;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokeStyle = c;
      g.lineWidth = 3;
      g.stroke();
    }
  },
  // A victor's wreath round a star: the crown of the fusions (spec: run-progression / fusion crests).
  laurel: (g, s, c) => {
    for (const side of [-1, 1]) {
      g.beginPath();
      g.arc(
        s / 2,
        s * 0.52,
        s * 0.3,
        Math.PI / 2 + side * 0.25,
        Math.PI / 2 + side * 2.6,
        side < 0,
      );
      g.strokeStyle = c;
      g.lineWidth = 2.5;
      g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 2 + side * (0.45 + i * 0.36);
        const x = s / 2 + Math.cos(a) * s * 0.3;
        const y = s * 0.52 + Math.sin(a) * s * 0.3;
        ellipse(g, x, y, s * 0.075, s * 0.035, c, '#fff');
      }
    }
    const star: number[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.08 : s * 0.19;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      star.push(s / 2 + Math.cos(a) * r, s * 0.5 + Math.sin(a) * r);
    }
    poly(g, star, '#fff6c8', c, 1.5);
  },
  crosshair: (g, s, c) => {
    circle(g, s / 2, s / 2, s * 0.26, 'rgba(0,0,0,0)', c, 3);
    line(g, [s / 2, s * 0.14, s / 2, s * 0.86], c, 2);
    line(g, [s * 0.14, s / 2, s * 0.86, s / 2], c, 2);
  },
  fork: (g, s, c) => {
    line(g, [s * 0.2, s * 0.8, s * 0.5, s / 2, s * 0.4, s * 0.36, s * 0.8, s * 0.2], c, 3);
    line(g, [s * 0.5, s / 2, s * 0.82, s * 0.6], c, 3);
  },
  flame: (g, s, c) => {
    g.beginPath();
    g.moveTo(s / 2, s * 0.14);
    g.bezierCurveTo(s * 0.86, s * 0.5, s * 0.74, s * 0.86, s / 2, s * 0.86);
    g.bezierCurveTo(s * 0.26, s * 0.86, s * 0.14, s * 0.56, s * 0.4, s * 0.36);
    g.bezierCurveTo(s * 0.42, s * 0.5, s * 0.5, s * 0.5, s / 2, s * 0.14);
    g.fillStyle = c;
    g.fill();
    circle(g, s / 2, s * 0.68, s * 0.1, '#ffe0a0');
  },
  skull: (g, s, c) => {
    circle(g, s / 2, s * 0.44, s * 0.24, c, '#fff', 1.5);
    poly(g, [s * 0.38, s * 0.62, s * 0.62, s * 0.62, s * 0.58, s * 0.8, s * 0.42, s * 0.8], c);
    circle(g, s * 0.41, s * 0.44, s * 0.06, '#111');
    circle(g, s * 0.59, s * 0.44, s * 0.06, '#111');
  },
  coin: (g, s, c) => {
    circle(g, s / 2, s / 2, s * 0.28, c, '#a07800', 2);
    circle(g, s / 2, s / 2, s * 0.14, '#ffe680');
  },
  star: (g, s, c) => {
    const pts: number[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = s * (i % 2 ? 0.14 : 0.34);
      pts.push(s / 2 + Math.cos(a) * d, s * 0.52 + Math.sin(a) * d);
    }
    poly(g, pts, c, '#fff', 1);
  },
  pipes: (g, s, c) => {
    // Seven reeds of falling length, bound with a cord.
    for (let i = 0; i < 7; i++) {
      const x = s * (0.25 + i * 0.085);
      line(g, [x, s * 0.24, x, s * (0.78 - i * 0.05)], c, 2.6);
    }
    line(g, [s * 0.22, s * 0.36, s * 0.78, s * 0.36], '#5a3a1a', 2);
  },
  horn: (g, s, c) => {
    // A curved horn spilling fruit from its mouth.
    poly(
      g,
      [
        s * 0.22,
        s * 0.72,
        s * 0.36,
        s * 0.36,
        s * 0.6,
        s * 0.26,
        s * 0.62,
        s * 0.44,
        s * 0.42,
        s * 0.5,
      ],
      c,
      '#5a3a14',
      1.5,
    );
    for (const [x, y, f] of [
      [0.66, 0.3, '#d8384a'],
      [0.74, 0.4, '#f2c030'],
      [0.66, 0.5, '#7a3a9a'],
    ] as const)
      circle(g, s * x, s * y, s * 0.07, f);
  },
  lyre: (g, s, c) => {
    g.beginPath();
    g.moveTo(s * 0.3, s * 0.2);
    g.quadraticCurveTo(s * 0.22, s * 0.6, s * 0.4, s * 0.78);
    g.lineTo(s * 0.6, s * 0.78);
    g.quadraticCurveTo(s * 0.78, s * 0.6, s * 0.7, s * 0.2);
    g.strokeStyle = c;
    g.lineWidth = 3.5;
    g.stroke();
    line(g, [s * 0.3, s * 0.3, s * 0.7, s * 0.3], c, 3);
    for (const x of [0.43, 0.5, 0.57]) line(g, [s * x, s * 0.3, s * x, s * 0.76], '#f4ecd0', 1);
  },
  apple: (g, s, c) => {
    circle(g, s / 2, s * 0.56, s * 0.26, c, 'rgba(8,6,10,0.7)', 1.5);
    line(g, [s / 2, s * 0.32, s * 0.55, s * 0.2], '#5a3a1a', 2.5);
    ellipse(g, s * 0.64, s * 0.24, s * 0.1, s * 0.05, '#6a9a3a');
    circle(g, s * 0.42, s * 0.48, s * 0.06, 'rgba(255,255,230,0.8)');
  },
  potion: (g, s, c) => {
    poly(
      g,
      [
        s * 0.42,
        s * 0.18,
        s * 0.58,
        s * 0.18,
        s * 0.58,
        s * 0.36,
        s * 0.76,
        s * 0.6,
        s * 0.66,
        s * 0.84,
        s * 0.34,
        s * 0.84,
        s * 0.24,
        s * 0.6,
        s * 0.42,
        s * 0.36,
      ],
      c,
      '#fff',
      1.5,
    );
  },
};

/** icon key → [symbol, frame shape]. The colour comes from the content definition (or a default). */
const ICONS: Record<string, [string, 'square' | 'round' | 'diamond' | 'hex', number]> = {
  thunder_spear: ['spear', 'square', 0xfff27a],
  divine_bow: ['bow', 'square', 0xffe9b0],
  trident: ['trident', 'square', 0x6fd3ff],
  lightning_orb: ['orb', 'square', 0x8fe8ff],
  war_hammer: ['hammer', 'square', 0xd9b27c],
  flaming_sword: ['sword', 'square', 0xff7a2e],
  thunderbolt: ['bolt', 'square', 0xc9f0ff],
  soul_scythe: ['scythe', 'square', 0xb68cff],
  wrath_of_olympus: ['storm', 'round', 0xfff6a8],
  bident: ['bident', 'square', 0x7fe0c8],
  gates_of_tartarus: ['gates', 'round', 0x7fe0c8],
  tidal_wave: ['wave', 'round', 0x5fc6c0],
  spear_of_athena: ['javelin', 'square', 0xe8c070],
  gorgons_gaze: ['gorgon', 'round', 0xc9d68a],
  aegis_of_olympus: ['shield', 'square', 0xe8d38a],
  underworld_armour: ['shield', 'square', 0x7d5ca8],
  triton_shell: ['shell', 'square', 0x5fc6c0],
  valkyrie_plate: ['wing', 'square', 0xc8d6e5],
  zeus_eye: ['eye', 'round', 0xfff27a],
  soul_lantern: ['lantern', 'round', 0x9be8c0],
  golden_fleece: ['fleece', 'round', 0xffcf40],
  trident_fragment: ['trident', 'round', 0x6fd3ff],
  phoenix_feather: ['feather', 'round', 0xff8a3d],
  eye_of_horus: ['horus', 'round', 0x4fb3e8],
  skill_might: ['fist', 'diamond', 0xff6b6b],
  skill_swiftness: ['boot', 'diamond', 0x7ee0a1],
  skill_haste: ['hourglass', 'diamond', 0x7fc8ff],
  skill_multishot: ['multi', 'diamond', 0xffd36b],
  skill_reach: ['burst', 'diamond', 0xc59bff],
  skill_vitality: ['heart', 'diamond', 0xff8fa3],
  skill_bulwark: ['shield', 'diamond', 0xb8c4d0],
  skill_magnetism: ['magnet', 'diamond', 0x8fe8ff],
  skill_wisdom: ['owl', 'diamond', 0x9ad0ff],
  skill_precision: ['crosshair', 'diamond', 0xffe066],
  skill_persistence: ['hourglass', 'diamond', 0xa8e6cf],
  skill_storm: ['bolt', 'diamond', 0xfff27a],
  skill_fork: ['fork', 'diamond', 0xc9f0ff],
  skill_fire: ['flame', 'diamond', 0xff7a2e],
  skill_strength: ['fist', 'diamond', 0xd9b27c],
  skill_shadow: ['skull', 'diamond', 0xb68cff],
  synergy_storm: ['storm', 'hex', 0xfff27a],
  synergy_tempest: ['trident', 'hex', 0x6fd3ff],
  synergy_inferno: ['flame', 'hex', 0xff7a2e],
  synergy_reaper: ['scythe', 'hex', 0xb68cff],
  synergy_bulwark: ['shield', 'hex', 0xe8d38a],
  synergy_sky: ['bolt', 'hex', 0xc9f0ff],
  synergy_earth: ['hammer', 'hex', 0xd9b27c],
  // Ascensions (spec: run-progression / ascensions).
  ascend_might: ['fist', 'round', 0xff6b6b],
  ascend_vigour: ['heart', 'round', 0xff8fa3],
  ascend_celerity: ['hourglass', 'round', 0x7fc8ff],
  ascend_fortune: ['coin', 'round', 0xffd34d],
  ambrosia: ['potion', 'round', 0xff7a9a],
  // The event shop (spec: seasonal-events / event shop).
  // The Night of Hecate's items (spec: seasonal-events / event items).
  hecates_torches: ['flame', 'square', 0xff8a2a],
  key_of_hecate: ['gates', 'round', 0xc8a0ff],
  stars_of_nyx: ['star', 'square', 0xb0c0ff],
  veil_of_nyx: ['star', 'round', 0x8a8aff],
  breath_of_boreas: ['storm', 'square', 0xd0f0ff],
  cloak_of_boreas: ['wing', 'round', 0xb0e0ff],
  arrows_of_eros: ['bow', 'square', 0xff7aa8],
  girdle_of_aphrodite: ['heart', 'round', 0xff9ab8],
  apple_of_discord: ['apple', 'square', 0xffd34d],
  burden_of_atlas: ['orb', 'round', 0xd8c070],
  pipes_of_pan: ['pipes', 'square', 0xc8a060],
  reeds_of_syrinx: ['pipes', 'round', 0x9ab860],
  moonbow_of_artemis: ['bow', 'square', 0xd8e4ff],
  hide_of_the_boar: ['shield', 'round', 0x9a7a5a],
  rays_of_apollo: ['burst', 'square', 0xffc84a],
  lyre_of_apollo: ['lyre', 'round', 0xffd060],
  stolen_fire: ['flame', 'square', 0xff8a3a],
  fennel_stalk: ['javelin', 'round', 0xffa050],
  shield_of_perseus: ['shield', 'square', 0xc8e0d8],
  winged_sandals: ['boot', 'round', 0xd8c890],
  thyrsus: ['caduceus', 'square', 0x9ab850],
  cup_of_dionysus: ['potion', 'round', 0xb06ad8],
  sickle_of_demeter: ['scythe', 'square', 0xe0b050],
  cornucopia: ['horn', 'round', 0xe0a040],
  // Instant blessings (spec: run-progression / instant blessings).
  blessing_hermes: ['caduceus', 'round', 0x7fe8d0],
  icon_gold: ['coin', 'round', 0xffd34d],
  // Achievements (spec: glory / achievements): gold hexes.
  ach_hourglass: ['hourglass', 'hex', 0xe8c46a],
  ach_skull: ['skull', 'hex', 0xe8c46a],
  ach_sword: ['sword', 'hex', 0xe8c46a],
  ach_scythe: ['scythe', 'hex', 0xe8c46a],
  ach_shield: ['shield', 'hex', 0xe8c46a],
  ach_owl: ['owl', 'hex', 0xe8c46a],
  // The merchant's wares and companions (spec: merchant).
  ware_eagle: ['wing', 'round', 0xffe066],
  ware_hound: ['flame', 'round', 0xff8a3d],
  ware_serpent: ['fork', 'round', 0x9be88a],
  ware_whetstone: ['sword', 'round', 0xc9d4e0],
  merchant: ['coin', 'hex', 0xffd27a],
  // Blessings of the Director's shrines (spec: director-of-chaos / divine blessings).
  boon_aegis: ['shield', 'round', 0xbfe0ff],
  boon_fury: ['fist', 'round', 0xff6b6b],
  boon_swiftness: ['boot', 'round', 0x7ee0a1],
  boon_radiance: ['owl', 'round', 0xffe066],
};

/**
 * Engraved icon frames: a dark stone face inside a forged iron rim with a thin line of the item's colour, like
 * gold leaf worn into metal (docs/art-direction.md).
 */
function frame(
  g: Ctx,
  s: number,
  shape: 'square' | 'round' | 'diamond' | 'hex',
  color: number,
): void {
  const m = s * 0.05;
  const outline = (inset: number) => {
    g.beginPath();
    const r = s / 2 - inset;
    if (shape === 'round') g.arc(s / 2, s / 2, r, 0, Math.PI * 2);
    else if (shape === 'diamond') {
      g.moveTo(s / 2, s / 2 - r);
      g.lineTo(s / 2 + r, s / 2);
      g.lineTo(s / 2, s / 2 + r);
      g.lineTo(s / 2 - r, s / 2);
      g.closePath();
    } else if (shape === 'hex') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        if (i === 0) g.moveTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
        else g.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
      }
      g.closePath();
    } else g.roundRect(inset, inset, s - 2 * inset, s - 2 * inset, s * 0.1);
  };
  // Iron rim.
  outline(m);
  const iron = g.createLinearGradient(0, 0, s, s);
  iron.addColorStop(0, '#5a5650');
  iron.addColorStop(0.5, '#2a2724');
  iron.addColorStop(1, '#141210');
  g.fillStyle = iron;
  g.fill();
  g.lineWidth = Math.max(1.5, s * 0.04);
  g.strokeStyle = 'rgba(0,0,0,0.9)';
  g.stroke();
  // Stone face.
  outline(m + s * 0.07);
  const stone = g.createRadialGradient(s * 0.42, s * 0.38, s * 0.05, s / 2, s / 2, s * 0.55);
  stone.addColorStop(0, hex(shade(color, 0.32)));
  stone.addColorStop(1, '#0c0a0e');
  g.fillStyle = stone;
  g.fill();
  g.lineWidth = Math.max(1, s * 0.025);
  g.strokeStyle = hex(shade(color, 0.85), 0.9);
  g.stroke();
}

/**
 * Fusion crests (spec: run-progression / fusion crests): the glyphs of what a fusion fuses, overlapped, on a gilded
 * hex with one pip per tier.
 */
export const FUSION_CRESTS: Readonly<
  Record<string, { glyphs: readonly string[]; tier: number; color: number }>
> = {
  fusion_volley: { glyphs: ['bow', 'multi'], tier: 1, color: 0xffe9b0 },
  fusion_forge: { glyphs: ['hammer', 'flame'], tier: 1, color: 0xff9a4d },
  fusion_hide: { glyphs: ['heart', 'shield'], tier: 1, color: 0xd8b48a },
  fusion_sandals: { glyphs: ['boot', 'magnet'], tier: 1, color: 0x7fe8d0 },
  fusion_oracle: { glyphs: ['owl', 'crosshair'], tier: 1, color: 0x9ad0ff },
  fusion_chronos: { glyphs: ['hourglass', 'wing'], tier: 1, color: 0xa8e6cf },
  fusion_sky: { glyphs: ['bolt', 'storm'], tier: 1, color: 0xfff27a },
  fusion_dead: { glyphs: ['scythe', 'bident'], tier: 1, color: 0xb68cff },
  fusion_deep: { glyphs: ['trident', 'spear'], tier: 1, color: 0x5fc6c0 },
  fusion_strategos: { glyphs: ['javelin', 'orb'], tier: 1, color: 0xe8c070 },
  fusion_twelve: { glyphs: ['hammer', 'bow'], tier: 2, color: 0xffd36b },
  fusion_ichor: { glyphs: ['heart', 'hourglass'], tier: 2, color: 0xffc870 },
  fusion_eyes: { glyphs: ['eye', 'wing'], tier: 2, color: 0xc9f0ff },
  fusion_apotheosis: { glyphs: ['laurel'], tier: 3, color: 0xfff6a8 },
  // Evolved weapons wear gold too, without pips (spec: run-progression / weapon evolutions).
  evolved_spear: { glyphs: ['spear'], tier: 0, color: 0xfff27a },
  evolved_bolt: { glyphs: ['bolt'], tier: 0, color: 0xc9f0ff },
  evolved_orb: { glyphs: ['orb'], tier: 0, color: 0x8fe8ff },
  evolved_bow: { glyphs: ['bow'], tier: 0, color: 0xffe9b0 },
  evolved_trident: { glyphs: ['trident'], tier: 0, color: 0x6fd3ff },
  evolved_hammer: { glyphs: ['hammer'], tier: 0, color: 0xffb070 },
  evolved_sword: { glyphs: ['sword'], tier: 0, color: 0xff7a2e },
  evolved_scythe: { glyphs: ['scythe'], tier: 0, color: 0xb68cff },
  evolved_bident: { glyphs: ['bident'], tier: 0, color: 0x7fe0c8 },
  evolved_javelin: { glyphs: ['javelin'], tier: 0, color: 0xe8c070 },
};

/**
 * One symbol at `size`, drawn apart and given a worn-metal finish (desaturated, lit from above) at `x`, `y`. The layer
 * matches the target's scale so the symbol stays sharp at any icon size.
 */
function finishedSymbol(
  g: Ctx,
  symbol: string,
  size: number,
  color: number,
  x: number,
  y: number,
): void {
  const k = g.getTransform().a || 1;
  const layer = document.createElement('canvas');
  layer.width = layer.height = Math.ceil(size * k);
  const lg = layer.getContext('2d') as Ctx;
  lg.scale(k, k);
  symbols[symbol](lg, size, hex(color));
  lg.globalCompositeOperation = 'source-atop';
  const finish = lg.createLinearGradient(0, 0, 0, size);
  finish.addColorStop(0, 'rgba(255,250,235,0.28)');
  finish.addColorStop(0.5, 'rgba(0,0,0,0)');
  finish.addColorStop(1, 'rgba(0,0,0,0.42)');
  lg.fillStyle = finish;
  lg.fillRect(0, 0, size, size);
  lg.setTransform(1, 0, 0, 1, 0, 0);
  g.save();
  g.filter = 'saturate(0.62) drop-shadow(0 1px 1px rgba(0,0,0,0.9))';
  g.drawImage(layer, x, y, size, size);
  g.restore();
}

function crest(g: Ctx, s: number, glyphs: readonly string[], tier: number, color: number): void {
  const hexPath = (r: number) => {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = s / 2 + Math.cos(a) * r;
      const y = s / 2 + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
  };
  // Gilded rim: bronze to gold, a dark edge.
  hexPath(s / 2 - s * 0.03);
  const gold = g.createLinearGradient(0, 0, s, s);
  gold.addColorStop(0, '#f6e3a1');
  gold.addColorStop(0.45, '#b8862f');
  gold.addColorStop(1, '#4a3212');
  g.fillStyle = gold;
  g.fill();
  g.lineWidth = Math.max(1.5, s * 0.035);
  g.strokeStyle = 'rgba(0,0,0,0.9)';
  g.stroke();
  // Stone face tinted by the fusion.
  hexPath(s / 2 - s * 0.11);
  const stone = g.createRadialGradient(s * 0.42, s * 0.38, s * 0.05, s / 2, s / 2, s * 0.5);
  stone.addColorStop(0, hex(shade(color, 0.36)));
  stone.addColorStop(1, '#0b090c');
  g.fillStyle = stone;
  g.fill();
  g.lineWidth = Math.max(1, s * 0.02);
  g.strokeStyle = 'rgba(255,230,160,0.55)';
  g.stroke();
  // Glyphs: one centred, two overlapped.
  if (glyphs.length === 1) finishedSymbol(g, glyphs[0], s * 0.62, color, s * 0.19, s * 0.2);
  else {
    finishedSymbol(g, glyphs[0], s * 0.5, color, s * 0.15, s * 0.17);
    finishedSymbol(g, glyphs[1], s * 0.5, color, s * 0.35, s * 0.35);
  }
  // Tier pips along the top.
  for (let i = 0; i < tier; i++) {
    const x = s / 2 + (i - (tier - 1) / 2) * s * 0.13;
    circle(g, x, s * 0.09, s * 0.045, '#ffe9a0', '#3a2508', Math.max(1, s * 0.02));
  }
}

const crests: Record<string, SpriteSpec> = Object.fromEntries(
  Object.entries(FUSION_CRESTS).map(([key, c]) => [
    key,
    { size: 48, paint: (g: Ctx, s: number) => crest(g, s, c.glyphs, c.tier, c.color) },
  ]),
);

const icons: Record<string, SpriteSpec> = Object.fromEntries(
  Object.entries(ICONS).map(([key, [symbol, shape, color]]) => [
    key,
    {
      size: 48,
      paint(g: Ctx, s: number) {
        frame(g, s, shape, color);
        const inner = s * 0.72;
        finishedSymbol(g, symbol, inner, color, (s - inner) / 2, (s - inner) / 2);
      },
    },
  ]),
);

export const SPRITES: Readonly<Record<string, SpriteSpec>> = {
  ...CHARACTERS,
  ...projectiles,
  ...WORLD,
  ...LANDMARKS,
  ...PROPS,
  ...FEATURES,
  ...CREATURES,
  ...SEASONAL,
  ...MARKS,
  ...icons,
  ...crests,
};

/** Draws a sprite into a new canvas; unknown keys get a plain disc in `fallbackColor`. */
/** Every code-drawn sprite key (for the development art gallery). */
export function spriteKeys(): string[] {
  return Object.keys(SPRITES);
}

export function paintSprite(
  key: string,
  fallbackColor = 0xcccccc,
  size?: number,
): HTMLCanvasElement {
  const spec = SPRITES[key];
  const s = size ?? spec?.size ?? 32;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  if (spec) {
    g.save();
    g.scale(s / spec.size, s / spec.size);
    spec.paint(g, spec.size);
    g.restore();
  } else {
    circle(g, s / 2, s / 2, s * 0.4, hex(fallbackColor), 'rgba(0,0,0,0.5)');
  }
  return canvas;
}

const dataUrls = new Map<string, string>();

/** A sprite as a PNG data URL, cached; for Angular icons. Returns '' where canvas is unavailable (jsdom tests). */
export function spriteDataUrl(key: string, size = 48): string {
  if (typeof navigator === 'undefined' || navigator.userAgent.includes('jsdom')) return '';
  const cacheKey = `${key}@${size}`;
  let url = dataUrls.get(cacheKey);
  if (url === undefined) {
    try {
      url = paintSprite(key, 0xcccccc, size).toDataURL();
    } catch {
      url = '';
    }
    dataUrls.set(cacheKey, url);
  }
  return url;
}
