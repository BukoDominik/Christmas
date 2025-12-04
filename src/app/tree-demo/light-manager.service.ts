import { Injectable } from '@angular/core';
import { PointGeneratorService } from './point-generator.service';
import { LightVisualService } from './light-visual.service';
import { LightStorageService } from './light-storage.service';

@Injectable({ providedIn: 'root' })
export class LightManagerService {
  private lastDonatorCount: number | null = null;

  constructor(
    private readonly pointGenerator: PointGeneratorService,
    private readonly visual: LightVisualService,
    private readonly storage: LightStorageService
  ) {}

  public async applyDonatorCount(
    parsedValue: number,
    getLights: () => { x: number; y: number }[],
    addLight: (pt: { x: number; y: number }) => void
  ): Promise<void> {
    console.debug('[LightManager] applyDonatorCount called:', { parsedValue, last: this.lastDonatorCount });
    // determine how many to add based on difference between parsedValue and currently displayed lights
    const currentlyDisplayed = (getLights() || []).length;
    let delta = parsedValue - currentlyDisplayed;
    console.debug('[LightManager] currentlyDisplayed:', currentlyDisplayed, 'deltaByDisplay:', delta);
    // If the displayed lights already meet or exceed the parsedValue, update baseline and do nothing.
    if (delta <= 0) {
      console.debug('[LightManager] displayed lights >= parsedValue — no additions. Updating baseline and returning.');
      this.lastDonatorCount = parsedValue;
      return;
    }

    const pending: { x: number; y: number }[] = [];
    for (let i = 0; i < delta; i++) {
      const existing = [...(getLights() || []), ...pending];
      const p = await this.pointGenerator.placeOne(existing, { lightWidth: null, lightHeight: null, lightScale: 0.25, maxTries: 800 });
      if (!p) {
        console.warn('LightManagerService: could not find placement for new light', i + 1, 'of', delta);
        continue;
      }

      pending.push(p);

      console.debug('[LightManager] spawning effect for', p);
      this.visual.spawnEffect(p, () => {
        try {
          addLight(p);
          this.storage.saveLights(getLights());
          console.debug('[LightManager] added and saved light', p);
        } catch (e) {
          console.warn('LightManagerService: error adding light', e);
        }
      }, { durationMs: 4000 });

    }

    this.lastDonatorCount = parsedValue;
  }
}
