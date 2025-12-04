import { Injectable } from '@angular/core';
import { TrapezeService } from './trapeze.service';

@Injectable({ providedIn: 'root' })
export class PointGeneratorService {
  constructor(private readonly trapeze: TrapezeService) {}

  // Compute a conservative min distance in px given optional light size and scale
  private computeMinDist(lightWidth: number | null, lightHeight: number | null, lightScale = 0.25): number {
    const DEFAULT_MIN_PX = 28;
    // If sizes are missing, use default
    if (!lightWidth || !lightHeight) return DEFAULT_MIN_PX;
    // Defensive: if the provided sizes are very large (e.g. 1920x1080 tree image)
    // it's likely the wrong image (tree) was passed. Ignore in that case and use default.
    const ABSURD_SIZE_PX = 1000;
    if (lightWidth > ABSURD_SIZE_PX || lightHeight > ABSURD_SIZE_PX) return DEFAULT_MIN_PX;
    const pxW = lightWidth * lightScale;
    const pxH = lightHeight * lightScale;
    const base = Math.max(pxW, pxH);
    return Math.max(DEFAULT_MIN_PX, Math.round(base * 1.15));
  }

  // Try to place a single point inside the trapezoid avoiding overlaps.
  // existing: array of points in pixel coords
  public async placeOne(
    existing: { x: number; y: number }[] = [],
    opts?: { lightWidth?: number | null; lightHeight?: number | null; lightScale?: number; maxTries?: number }
  ): Promise<{ x: number; y: number } | null> {
    const maxTries = opts?.maxTries ?? 400;
    const lightScale = opts?.lightScale ?? 0.25;
    const minDist = this.computeMinDist(opts?.lightWidth ?? null, opts?.lightHeight ?? null, lightScale);

    // 1) primary sampling via TrapezeService
    let p = this.trapeze.samplePointInTrapezoid(existing, minDist, maxTries);
    if (p) return p;

    // 2) relax min-distance progressively
    const relaxFactors = [0.85, 0.7, 0.5, 0.35, 0.25];
    for (const f of relaxFactors) {
      const relaxed = Math.max(6, Math.round(minDist * f));
      p = this.trapeze.samplePointInTrapezoid(existing, relaxed, maxTries);
      if (p) return p;
    }

    // 3) centroid-jitter fallback
    const poly = this.trapeze.trapezoid();
    if (poly && poly.length) {
      // bounding box in percent-space
      const xs = poly.map(p => p.x);
      const ys = poly.map(p => p.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);

      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const existingPx = (existing || []).map(pt => ({ x: pt.x, y: pt.y }));
      const minDistReduced = Math.max(6, Math.round(minDist * 0.5));

      // rejection-sample uniformly in percent-space bbox; test trapezoid inclusion and overlap
      for (let attempt = 0; attempt < maxTries; attempt++) {
        const rx = minX + Math.random() * (maxX - minX);
        const ry = minY + Math.random() * (maxY - minY);
        if (!this.trapeze.containsPercentPoint(rx, ry)) continue;
        const px = (rx / 100) * vw;
        const py = (ry / 100) * vh;
        let ok = true;
        for (const ex of existingPx) {
          const dx = ex.x - px;
          const dy = ex.y - py;
          if (Math.sqrt(dx * dx + dy * dy) < minDistReduced) { ok = false; break; }
        }
        if (ok) return { x: Math.round(px), y: Math.round(py) };
      }
    }

    // 4) last resort: centroid ± small jitter so it's not always exactly centered
    if (poly && poly.length) {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const cx = poly.reduce((s, q) => s + q.x, 0) / poly.length;
      const cy = poly.reduce((s, q) => s + q.y, 0) / poly.length;
      const jitterPx = Math.max(6, Math.min(vw, vh) * 0.02);
      const jx = (Math.random() - 0.5) * 2 * jitterPx;
      const jy = (Math.random() - 0.5) * 2 * jitterPx;
      const x = Math.round((cx / 100) * vw + jx);
      const y = Math.round((cy / 100) * vh + jy);
      return { x, y };
    }

    return null;
  }

  // Generate N points, returning the newly added points (not the full set)
  public async generatePoints(
    count: number,
    existing: { x: number; y: number }[] = [],
    opts?: { lightWidth?: number | null; lightHeight?: number | null; lightScale?: number; maxTries?: number }
  ): Promise<{ x: number; y: number }[]> {
    const added: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      const p = await this.placeOne([...existing, ...added], opts);
      if (p) added.push(p);
      else {
        console.warn('PointGeneratorService: could not place more points; placed', added.length);
        break;
      }
    }
    return added;
  }
}
