import { Injectable, signal } from '@angular/core';

type Spark = { id: string; dx: number; dy: number; active?: boolean };
type Effect = { id: string; x: number; y: number; sparks: Spark[] };

@Injectable({ providedIn: 'root' })
export class LightVisualService {
  public readonly effects = signal<Effect[]>([]);

  constructor() {}

  // spawn an effect at pixel coordinates; onComplete called when effect finishes
  spawnEffect(pos: { x: number; y: number }, onComplete?: () => void, opts?: { durationMs?: number }) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const durationMs = opts?.durationMs ?? 4000; // default 4s
    const sparks: Spark[] = [];
    const effect: Effect = { id, x: Math.round(pos.x), y: Math.round(pos.y), sparks };
    this.effects.set([...this.effects(), effect]);

    // activate sparks in next tick to trigger CSS transitions
    setTimeout(() => {
      this.effects.set(this.effects().map(e => e.id === id ? { ...e, sparks: e.sparks.map(s => ({ ...s, active: true })) } : e ));
    }, 20);

    // finish after duration: remove effect and call onComplete
    setTimeout(() => {
      // remove effect
      this.effects.set(this.effects().filter(e => e.id !== id));
      try { onComplete && onComplete(); } catch (e) { /* ignore */ }
    }, durationMs + 120);
  }

  clearAll() {
    this.effects.set([]);
  }
}
