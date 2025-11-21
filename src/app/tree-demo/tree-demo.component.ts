import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'tree-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tree-demo.component.html',
  styleUrls: ['./tree-demo.component.css']
})
export class TreeDemoComponent {
  // list of lights with pixel positions (viewport pixels)
  protected readonly lights = signal<{ x: number; y: number }[]>([]);

  // control to show/hide the trapezoid overlay
  protected readonly showTrapezoid = signal(true);

  protected toggleTrapezoid() {
    this.showTrapezoid.set(!this.showTrapezoid());
  }

  // master UI toggle: hide/show all UI elements
  protected readonly showUI = signal(true);
  protected toggleUI() {
    this.showUI.set(!this.showUI());
  }

  // store light image intrinsic size (pixels) once known
  protected lightWidth: number | null = null;
  protected lightHeight: number | null = null;

  // scale factor to apply to the intrinsic light image size (0.25 = 25% of original)
  protected readonly lightScale = 0.25;

  // controls exposed to the UI: centerX (percent), topWidth (percent), baseWidth (percent)
  protected readonly centerX = signal(47); // percent (0..100)
  protected readonly topWidth = signal(20); // percent width at top
  protected readonly baseWidth = signal(65); // percent width at base
  // fixed base vertical placement for trapezoid (percent) and adjustable vertical offset
  private readonly baseTopY = 20;
  protected readonly baseBottomY = signal(85); // percent (adjustable)
  protected readonly verticalOffset = signal(5); // percent offset applied to both top and bottom

  // configuration: attempts per point
  private readonly MAX_TRIES_PER_POINT = 400;

  // no cached display rect needed — sampling is viewport-based

  constructor() {
    // Defer initial population so the DOM (overlay SVG) is available for measurements
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => {
        this.lights.set(this.generateRandomPoints(300));
      });
    } else {
      setTimeout(() => this.lights.set(this.generateRandomPoints(100)), 0);
    }

    // update displayed rect on resize
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => {
        this.invalidateDisplayedRect();
      });
    }
  }

  // invalidate cached displayed rect so it will be recalculated
  private invalidateDisplayedRect() {
    // previously cleared cached display rect fields; those fields were removed
    // Sampling now uses viewport pixels directly, so nothing to invalidate here.
  }

  // compute minimum distance in pixels between lights to avoid overlap
  private getMinDistancePx(): number {
    // default safe distance if image size not known
    const DEFAULT_MIN_PX = 28; // px
    if (!this.lightWidth || !this.lightHeight) return DEFAULT_MIN_PX;
    // light rendered size in px
    const pxW = this.lightWidth * this.lightScale;
    const pxH = this.lightHeight * this.lightScale;
    const base = Math.max(pxW, pxH);
    // add small padding
    return Math.max(DEFAULT_MIN_PX, base * 1.15);
  }

  // increment: add a random point inside spawn circle avoiding overlap
  protected increment() {
    const p = this.samplePointInTrapezoid(this.lights());
    if (p) this.lights.set([...this.lights(), p]);
  }

  // generate N random points within the spawn circle avoiding overlaps
  private generateRandomPoints(n: number) {
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < n; i++) {
      const p = this.samplePointInTrapezoid(out);
      if (p) out.push(p);
      else {
        console.warn(`Could not place point ${i + 1}; stopping early. Placed ${out.length}`);
        break;
      }
    }
    return out;
  }

  // capture intrinsic size from first loaded light image (used by template)
  protected onLightImageLoad(ev: Event) {
    const img = ev.target as HTMLImageElement | null;
    if (!img) return;
    if (this.lightWidth === null) this.lightWidth = img.naturalWidth;
    if (this.lightHeight === null) this.lightHeight = img.naturalHeight;
  }

  // Define trapezoid in percent coordinates (viewBox 0..100). Adjust to fit tree shape.
  private get trapezoid(): { x: number; y: number }[] {
    const cx = this.centerX();
    const tw = this.topWidth();
    const bw = this.baseWidth();
    const offset = this.verticalOffset();
    return [
      { x: cx - tw / 2, y: this.baseTopY + offset }, // top-left
      { x: cx + tw / 2, y: this.baseTopY + offset }, // top-right
      { x: cx + bw / 2, y: this.baseBottomY() + offset }, // bottom-right
      { x: cx - bw / 2, y: this.baseBottomY() + offset }  // bottom-left
    ];
  }

  // expose polygon points string for template polygon points attribute
  protected trapezoidPointsString(): string {
    return this.trapezoid.map(p => `${p.x},${p.y}`).join(' ');
  }

  // point-in-polygon ray-casting
  private pointInPoly(x: number, y: number, poly: { x: number; y: number }[]): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y;
      const xj = poly[j].x, yj = poly[j].y;
      const intersect = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  // sample a random point inside trapezoid by rejection sampling in bounding box (percent -> px)
  private samplePointInTrapezoid(existing: { x: number; y: number }[] = []): { x: number; y: number } | null {
    // bbox in percent
    const xs = this.trapezoid.map(p => p.x);
    const ys = this.trapezoid.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);

    const minDistPx = this.getMinDistancePx();
    const vw = window.innerWidth, vh = window.innerHeight;

    for (let t = 0; t < this.MAX_TRIES_PER_POINT; t++) {
      const rx = minX + Math.random() * (maxX - minX);
      const ry = minY + Math.random() * (maxY - minY);
      // test inside polygon (in percent space)
      if (!this.pointInPoly(rx, ry, this.trapezoid)) continue;

      // convert percent to px
      const xPx = (rx / 100) * vw;
      const yPx = (ry / 100) * vh;

      // check overlap (existing in px)
      let ok = true;
      for (const ex of existing) {
        const dx = ex.x - xPx;
        const dy = ex.y - yPx;
        if (Math.sqrt(dx * dx + dy * dy) < minDistPx) { ok = false; break; }
      }
      if (ok) return { x: Math.round(xPx), y: Math.round(yPx) };
    }
    return null;
  }
}
