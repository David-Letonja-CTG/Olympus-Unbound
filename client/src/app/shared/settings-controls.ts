import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  AIM_MODES,
  AimMode,
  GRAPHICS_QUALITIES,
  GraphicsQuality,
  LOOK_SPEED,
  VIEW_MODES,
  ViewMode,
} from '../../engine';
import { Progression } from '../core/progression';
import { TouchScreen } from '../core/touch-screen';

const QUALITY_LABEL: Record<GraphicsQuality, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

const VIEW_LABEL: Record<ViewMode, string> = {
  'top-down': 'Top-down',
  'first-person': 'First person',
};

const AIM_LABEL: Record<AimMode, string> = {
  auto: 'Automatic',
  look: 'Where I look',
};

/**
 * Sound, screen shake, damage numbers, graphics quality, the view and its aim; used by the settings screen and the pause menu.
 * The view (first person) is not offered on touch devices (spec: first-person-view / choosing the view).
 */
@Component({
  selector: 'app-settings-controls',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = progression.settings();
    <div class="row">
      <label for="sfx">Sound effects</label>
      <input
        id="sfx"
        type="range"
        min="0"
        max="100"
        step="5"
        data-testid="sfx-volume"
        [value]="round(s.sfxVolume * 100)"
        (input)="progression.updateSettings({ sfxVolume: $any($event.target).valueAsNumber / 100 })"
      />
      <span class="value">{{ round(s.sfxVolume * 100) }}%</span>
    </div>
    <div class="row">
      <label for="music">Music</label>
      <input
        id="music"
        type="range"
        min="0"
        max="100"
        step="5"
        data-testid="music-volume"
        [value]="round(s.musicVolume * 100)"
        (input)="
          progression.updateSettings({ musicVolume: $any($event.target).valueAsNumber / 100 })
        "
      />
      <span class="value">{{ round(s.musicVolume * 100) }}%</span>
    </div>
    <div class="row">
      <label for="shake">Screen shake</label>
      <input
        id="shake"
        type="checkbox"
        data-testid="screen-shake"
        [checked]="s.screenShake"
        (change)="progression.updateSettings({ screenShake: $any($event.target).checked })"
      />
    </div>
    <div class="row">
      <label for="numbers">Damage numbers</label>
      <input
        id="numbers"
        type="checkbox"
        data-testid="damage-numbers"
        [checked]="s.damageNumbers"
        (change)="progression.updateSettings({ damageNumbers: $any($event.target).checked })"
      />
    </div>
    <div class="row">
      <label for="enemy-bars">Enemy health bars</label>
      <input
        id="enemy-bars"
        type="checkbox"
        data-testid="enemy-health-bars"
        [checked]="s.enemyHealthBars"
        (change)="progression.updateSettings({ enemyHealthBars: $any($event.target).checked })"
      />
    </div>
    <div class="row quality">
      <span id="quality-label">Graphics</span>
      <div class="segments" role="radiogroup" aria-labelledby="quality-label">
        @for (q of qualities; track q) {
          <button
            type="button"
            role="radio"
            [attr.aria-checked]="s.quality === q"
            [class.on]="s.quality === q"
            [attr.data-testid]="'quality-' + q"
            (click)="progression.updateSettings({ quality: q })"
          >
            {{ label[q] }}
          </button>
        }
      </div>
    </div>
    @if (!touch()) {
      <div class="row quality">
        <span id="view-label">View</span>
        <div class="segments" role="radiogroup" aria-labelledby="view-label">
          @for (v of views; track v) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="s.view === v"
              [class.on]="s.view === v"
              [attr.data-testid]="'view-' + v"
              (click)="progression.updateSettings({ view: v })"
            >
              {{ viewLabel[v] }}
            </button>
          }
        </div>
      </div>
      @if (s.view === 'first-person') {
        <div class="row">
          <label for="look">Look speed</label>
          <input
            id="look"
            type="range"
            [min]="look.min * 100"
            [max]="look.max * 100"
            step="5"
            data-testid="look-speed"
            [value]="round(s.lookSpeed * 100)"
            (input)="
              progression.updateSettings({ lookSpeed: $any($event.target).valueAsNumber / 100 })
            "
          />
          <span class="value">{{ round(s.lookSpeed * 100) }}%</span>
        </div>
        <div class="row quality">
          <span id="aim-label">Aim</span>
          <div class="segments" role="radiogroup" aria-labelledby="aim-label">
            @for (a of aims; track a) {
              <button
                type="button"
                role="radio"
                [attr.aria-checked]="s.aim === a"
                [class.on]="s.aim === a"
                [attr.data-testid]="'aim-' + a"
                (click)="progression.updateSettings({ aim: a })"
              >
                {{ aimLabel[a] }}
              </button>
            }
          </div>
        </div>
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr auto auto;
      align-items: center;
      gap: 12px;
    }
    input[type='range'] {
      width: 160px;
      accent-color: var(--gold);
    }
    input[type='checkbox'] {
      width: 22px;
      height: 22px;
      accent-color: var(--gold);
      grid-column: 2 / 4;
      justify-self: end;
    }
    .value {
      width: 3.5em;
      text-align: right;
      font-variant-numeric: tabular-nums;
      color: var(--muted);
    }
    .segments {
      grid-column: 2 / 4;
      display: flex;
      border: 1px solid var(--line);
      border-radius: 4px;
      overflow: hidden;
    }
    .segments button {
      appearance: none;
      border: 0;
      background: transparent;
      color: var(--muted);
      padding: 6px 12px;
      cursor: pointer;
      font: inherit;
      font-size: 0.85rem;
    }
    .segments button + button {
      border-left: 1px solid var(--line);
    }
    .segments button.on {
      background: var(--accent-bg);
      color: var(--gold-2);
    }
    /* Fingers (spec: phone-play / touch menus during a run): targets a thumb can hit. */
    @media (pointer: coarse) {
      .row {
        min-height: 44px;
      }
      .segments button {
        min-height: 44px;
        padding: 6px 14px;
      }
      input[type='checkbox'] {
        width: 30px;
        height: 30px;
      }
      input[type='range'] {
        width: min(160px, 36vw);
        height: 32px;
      }
    }
  `,
})
export class SettingsControls {
  protected readonly progression = inject(Progression);
  protected readonly qualities = GRAPHICS_QUALITIES;
  protected readonly label = QUALITY_LABEL;
  protected readonly views = VIEW_MODES;
  protected readonly viewLabel = VIEW_LABEL;
  protected readonly look = LOOK_SPEED;
  protected readonly aims = AIM_MODES;
  protected readonly aimLabel = AIM_LABEL;
  protected readonly touch = inject(TouchScreen).touch;

  protected round(n: number): number {
    return Math.round(n);
  }
}
