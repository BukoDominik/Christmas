import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, interval, of } from 'rxjs';
import { catchError, map, startWith, switchMap, timeout } from 'rxjs/operators';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class FetchDonatorsService {
  // derive proxy base from environment so Render can set it at deploy time
  private readonly PROXY_URL = `${environment.apiBase}/api/donators/h3`;
  private readonly INTERVAL_MS = 15_000;
  private readonly TIMEOUT_MS = 12_000;

  // use environment defaults; production build can set different values
  private readonly WHIP_ID = environment.whipId || 'nhefvk';
  private readonly API_KEY = environment.apiKey || ''; // set your x-api-key here if needed

  // cache last non-empty result so we can reuse it if subsequent fetches return []
  private lastH3: string[] = [];

  constructor(private readonly http: HttpClient) {}

  // Polls the proxy every INTERVAL_MS and returns the array of <h3> texts (or previous value on empty/error)
  public getH3$(): Observable<string[]> {
    return interval(this.INTERVAL_MS).pipe(
      startWith(0),
      switchMap(() =>
        this.http.get<any>(this.PROXY_URL).pipe(
          timeout(this.TIMEOUT_MS),
          map((res) => {
            if (!res) return this.lastH3.slice();
            let h3: string[] = [];
            if (Array.isArray(res.h3)) h3 = res.h3 as string[];
            else if (Array.isArray(res)) h3 = res as string[];

            if (h3 && h3.length > 0) {
              this.lastH3 = h3.slice();
              return this.lastH3.slice();
            }
            // return previous cached value (may be empty on first run)
            return this.lastH3.slice();
          }),
          catchError((err) => {
            console.error('FetchDonatorsService: fetch error', err && err.message ? err.message : err);
            return of<string[]>(this.lastH3.slice());
          })
        )
      )
    );
  }

  /**
   * Fetch whipRound data from the public 4fund API for the given id.
   * Optionally include an API key which will be sent as `x-api-key` header.
   * Returns the raw response (or null on error).
   */
  public getWhipRound$(id?: string, apiKey?: string): Observable<any> {
    const useId = id && id.length ? id : this.WHIP_ID;
    const useKey = apiKey && apiKey.length ? apiKey : this.API_KEY;
    if (!useId) return of(null);
    const url = `https://4fund.com/api/v1/public/whipRounds/${encodeURIComponent(useId)}`;
    const headers = useKey ? new HttpHeaders({ 'x-api-key': useKey }) : undefined;
    return this.http.get<any>(url, headers ? { headers } : {}).pipe(
      timeout(this.TIMEOUT_MS),
      catchError((err) => {
        console.error('FetchDonatorsService.getWhipRound$: fetch error', err && err.message ? err.message : err);
        return of(null);
      })
    );
  }

  /**
   * Call the local proxy endpoint /api/whipRounds/:id on port 4000 to avoid CORS.
   * Sends apiKey as query param if present.
   */
  public getWhipRoundProxy$(id?: string, apiKey?: string): Observable<any> {
    const useId = id && id.length ? id : this.WHIP_ID;
    const useKey = apiKey && apiKey.length ? apiKey : this.API_KEY;
    if (!useId) return of(null);
    // local proxy URL
    const proxyUrl = `${environment.apiBase}/api/whipRounds/${encodeURIComponent(useId)}${useKey ? `?apiKey=${encodeURIComponent(useKey)}` : ''}`;
    return this.http.get<any>(proxyUrl).pipe(
      timeout(this.TIMEOUT_MS),
      catchError((err) => {
        console.error('FetchDonatorsService.getWhipRoundProxy$: proxy fetch error', err && err.message ? err.message : err);
        return of(null);
      })
    );
  }

  // Convenience: call whipRound endpoint with the configured constants
  public getWhipRoundDefault$(): Observable<any> {
    // prefer proxy to avoid CORS issues in the browser
    return this.getWhipRoundProxy$(this.WHIP_ID, this.API_KEY);
  }
}
