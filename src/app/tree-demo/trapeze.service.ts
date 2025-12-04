import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class TrapezeService {
  // signals for trapezoid controls (percent values)
  public readonly centerX = signal(47);
  public readonly topWidth = signal(20);
  public readonly baseWidth = signal(65);
  public readonly baseBottomY = signal(85);
  public readonly verticalOffset = signal(5);
  public readonly showTrapezoid = signal(true);

  // fixed top Y in percent
  private readonly baseTopY = 20;

  // toggle visibility
  toggleTrapezoid() {
    this.showTrapezoid.set(!this.showTrapezoid());
  }

  // return trapezoid points in percent coordinates (0..100)
  trapezoid(): { x: number; y: number }[] {
    const cx = this.centerX();
    const tw = this.topWidth();
    const bw = this.baseWidth();
    const offset = this.verticalOffset();
    return [
      { x: cx - tw / 2, y: this.baseTopY + offset },
      { x: cx + tw / 2, y: this.baseTopY + offset },
      { x: cx + bw / 2, y: this.baseBottomY() + offset },
      { x: cx - bw / 2, y: this.baseBottomY() + offset }
    ];
  }

  // polygon points string for SVG <polygon> points attribute
  trapezoidPointsString(): string {
    return this.trapezoid().map(p => `${p.x},${p.y}`).join(' ');
  }

  // point-in-polygon (ray-casting) for percent-space coordinates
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

  // Public helper: check whether a point in percent-space (0..100) is inside the current trapezoid
  public containsPercentPoint(px: number, py: number): boolean {
    const poly = this.trapezoid();
    if (!poly || poly.length === 0) return false;
    return this.pointInPoly(px, py, poly);
  }

  // sample a random point inside the trapezoid (returns viewport px coords)
  // existing: array of {x,y} in px to check overlap against
  // minDistPx: minimum distance in pixels to avoid overlap
  // maxTries: attempts
  samplePointInTrapezoid(existing: { x: number; y: number }[] = [], minDistPx = 28, maxTries = 400): { x: number; y: number } | null {
    const poly = this.trapezoid();
    const xs = poly.map(p => p.x);
    const ys = poly.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);

    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;

    // Normalize existing points to pixel coordinates. If a point looks like percent-space
    // (both x and y <= 100) we convert it to px; otherwise assume it's already px.
    const existingPx = (existing || []).map(ex => {
      const looksLikePercent = typeof ex.x === 'number' && typeof ex.y === 'number' && ex.x <= 100 && ex.y <= 100;
      if (looksLikePercent) {
        return { x: (ex.x / 100) * vw, y: (ex.y / 100) * vh };
      }
      return { x: ex.x, y: ex.y };
    });

    for (let t = 0; t < maxTries; t++) {
      const rx = minX + Math.random() * (maxX - minX);
      const ry = minY + Math.random() * (maxY - minY);
      if (!this.pointInPoly(rx, ry, poly)) continue;
      const xPx = (rx / 100) * vw;
      const yPx = (ry / 100) * vh;
      let ok = true;
      for (const ex of existingPx) {
        const dx = ex.x - xPx;
        const dy = ex.y - yPx;
        if (Math.sqrt(dx * dx + dy * dy) < minDistPx) { ok = false; break; }
      }
      if (ok) return { x: Math.round(xPx), y: Math.round(yPx) };
    }
    return null;
  }
}
