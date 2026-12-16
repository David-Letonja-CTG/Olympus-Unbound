import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { createLightingPreview, spriteKeys } from '../../../engine';
import { GAME_CONTENT } from '../../core/game-content';
import { ItemIcon } from '../../shared/item-icon';

/** Figures shown under a moving light: a god, a gear layer, monsters and a code-drawn crown's owner. */
const LIT = ['zeus_body', 'harpy', 'cyclops'];

/**
 * Development-only page (`/dev/art`): every code-drawn sprite, large, for reviewing art against the direction, and
 * a few figures under a moving light to check their normal sheets (spec: asset-pipeline / normal sheets).
 */
@Component({
  selector: 'app-art-gallery',
  imports: [ItemIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="gallery">
      <section class="lighting" data-testid="lighting-preview" #lighting></section>
      @for (key of keys; track key) {
        <figure>
          <app-item-icon [sprite]="key" [size]="112" [label]="key" />
          <figcaption>{{ key }}</figcaption>
        </figure>
      }
    </main>
  `,
  styles: `
    .gallery {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
      gap: 12px;
      padding: 16px;
      background: #2a2d36;
      min-height: 100vh;
    }
    .lighting {
      grid-column: 1 / -1;
    }
    figure {
      margin: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      background: radial-gradient(circle, #4a4f5c, #23252c);
      border-radius: 8px;
      padding: 8px;
    }
    figcaption {
      font-size: 0.7rem;
      color: #c8c4bb;
    }
  `,
})
export class ArtGallery {
  protected readonly keys = spriteKeys();
  private readonly lighting = viewChild.required<ElementRef<HTMLElement>>('lighting');

  constructor() {
    const content = inject(GAME_CONTENT);
    let preview: { destroy(): void } | undefined;
    let destroyed = false;
    afterNextRender(() => {
      void createLightingPreview(this.lighting().nativeElement, content, LIT).then((p) => {
        if (destroyed) p.destroy();
        else preview = p;
      });
    });
    inject(DestroyRef).onDestroy(() => {
      destroyed = true;
      preview?.destroy();
    });
  }
}
