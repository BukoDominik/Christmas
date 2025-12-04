import {Component, OnInit, signal} from '@angular/core';
import { CommonModule } from '@angular/common';
import {FetchDonatorsService} from './fetch-donators.service';
import { TrapezeService } from './trapeze.service';
import { PointGeneratorService } from './point-generator.service';
import { LightStorageService } from './light-storage.service';
import { LightVisualService } from './light-visual.service';
import { LightManagerService } from './light-manager.service';

@Component({
  selector: 'tree-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tree-demo.component.html',
  styleUrls: ['./tree-demo.component.css']
})
export class TreeDemoComponent implements OnInit{
  public donatorsSub: any;
  public donatorsCount: number = 0;
  private incrementCount: number = 0;
  private incrementButton = 0;
  protected readonly lights = signal<{ x: number; y: number }[]>([]);

  protected readonly showUI = signal(false);
  protected toggleUI() {
    this.showUI.set(!this.showUI());
  }

  protected lightWidth: number | null = null;
  protected lightHeight: number | null = null;

  protected readonly lightScale = 0.25;

  // configuration
  private readonly MAX_TRIES_PER_POINT = 400;

  constructor(
    public fetchDonatorService: FetchDonatorsService,
    protected readonly trapeze: TrapezeService,
    private readonly pointGenerator: PointGeneratorService,
    private readonly lightStorage: LightStorageService,
    protected readonly visual: LightVisualService,
    private lightManager: LightManagerService) {

    const stored = this.lightStorage.loadLights() || [];
    if (stored && stored.length) {
      this.lights.set(stored);
    } else {
    }
  }

  ngOnInit(): void {
    this.fetchDonatorService.getWhipRoundDefault$().subscribe((value) => {
      console.log('WhipRound default data:', value);
    });

    this.donatorsSub = this.fetchDonatorService.getH3$().subscribe((value) => {

      const parsedValue = parseInt(value[2]);
      // keep component's existing donatorsCount behavior
      this.donatorsCount = parsedValue + this.incrementCount + this.incrementButton;
      this.incrementCount++;
      this.incrementCount++;
      this.incrementButton === 0;
      console.log(this.donatorsCount);
      console.log(this.lights().length)
      // delegate to LightManagerService to add new lights if parsedValue increased
      this.lightManager.applyDonatorCount(this.donatorsCount, () => this.lights(), (pt) => {
        this.lights.set([...this.lights(), pt]);
      }).catch(err => console.warn('Error applying donator count', err));
    });    }

  protected async increment() {
    this.incrementButton++
  }

  // capture intrinsic size from first loaded light image (used by template)
  protected onLightImageLoad(ev: Event) {
    const img = ev.target as HTMLImageElement | null;
    if (!img) return;
    if (this.lightWidth === null) this.lightWidth = img.naturalWidth;
    if (this.lightHeight === null) this.lightHeight = img.naturalHeight;
  }

  protected clearLights() {
    // remove persisted lights
    try { this.lightStorage.clear(); } catch (e) { console.warn('clearLights: storage clear failed', e); }
    // clear transient visual effects
    try { this.visual.clearAll(); } catch (e) { /* ignore */ }
    // clear in-memory lights so UI updates immediately
    try { this.lights.set([]); } catch (e) { console.warn('clearLights: lights clear failed', e); }
  }
}
