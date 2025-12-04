import { Injectable } from '@angular/core';

const STORAGE_KEY = 'tree-demo:lights';

@Injectable({ providedIn: 'root' })
export class LightStorageService {
  saveLights(points: { x: number; y: number }[]) {
    try {
      const serialized = JSON.stringify(points || []);
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch (e) {
      // ignore storage errors
      console.warn('LightStorageService: could not save lights', e);
    }
  }

  loadLights(): { x: number; y: number }[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      // sanitize items
      return parsed
        .map((p: any) => ({ x: Number(p?.x) || 0, y: Number(p?.y) || 0 }))
        .filter((p: any) => Number.isFinite(p.x) && Number.isFinite(p.y));
    } catch (e) {
      console.warn('LightStorageService: could not load lights', e);
      return [];
    }
  }

  clear(): void {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
  }
}

