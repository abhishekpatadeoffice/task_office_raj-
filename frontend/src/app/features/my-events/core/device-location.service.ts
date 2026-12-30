import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../../../environments/environment';
import { LocationProblem, ResolvedLocation } from './my-events.models';

/** Thrown by DeviceLocationService when no position can be obtained. */
export class LocationError extends Error {
  constructor(public readonly problem: LocationProblem, message: string) {
    super(message);
  }
}

/**
 * Browser replacement for the mobile app's `geolocator` + `geocoding`
 * packages:
 *  - GPS / Wi-Fi position from navigator.geolocation (needs HTTPS or localhost)
 *  - reverse geocoding to an area + city through the URL configured in
 *    `environment.reverseGeocodeUrl` (OpenStreetMap Nominatim by default)
 *
 * Reverse geocoding uses fetch() rather than HttpClient on purpose, so the
 * auth interceptor never sends the user's Bearer token to a third party.
 */
@Injectable({ providedIn: 'root' })
export class DeviceLocationService {
  private readonly isBrowser: boolean;
  private cache: { at: number; value: ResolvedLocation } | null = null;
  private static readonly CACHE_MS = 60_000;

  constructor(@Inject(PLATFORM_ID) platformId: object) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  /** Permission state without prompting ('granted' | 'denied' | 'prompt' | 'unknown'). */
  async permissionState(): Promise<'granted' | 'denied' | 'prompt' | 'unknown'> {
    if (!this.isBrowser || !navigator.permissions?.query) return 'unknown';
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      return status.state as 'granted' | 'denied' | 'prompt';
    } catch {
      return 'unknown';
    }
  }

  /**
   * Gets the position (prompting for permission if needed) and resolves the
   * area / city. Rejects with LocationError when no position is available.
   * The area/city lookup never rejects: if it fails the label falls back to
   * the coordinates, so `geo_location` is never sent empty (UAT D-09).
   */
  async resolve(options: { force?: boolean } = {}): Promise<ResolvedLocation> {
    if (!options.force && this.cache && Date.now() - this.cache.at < DeviceLocationService.CACHE_MS) {
      return this.cache.value;
    }
    const pos = await this.getPosition();
    const { latitude, longitude, accuracy } = pos.coords;
    const place = await this.reverseGeocode(latitude, longitude);
    const coordsLabel = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    const label = [place.area, place.city].filter(Boolean).join(', ') || coordsLabel;

    const value: ResolvedLocation = {
      available: true,
      latitude,
      longitude,
      accuracy,
      area: place.area || place.city || coordsLabel,
      city: place.city,
      label,
    };
    this.cache = { at: Date.now(), value };
    return value;
  }

  /**
   * Like resolve(), but never rejects: returns the documented fallback the
   * mobile app sends when GPS is unavailable (0.0 / 0.0 and
   * "Location Unavailable"). Used for equipment punches and photo uploads.
   */
  async resolveOrFallback(): Promise<ResolvedLocation> {
    try {
      return await this.resolve();
    } catch {
      return {
        available: false,
        latitude: 0,
        longitude: 0,
        area: 'Location Unavailable',
        city: '',
        label: 'Location Unavailable',
      };
    }
  }

  /** User-facing explanation for a location problem. */
  static describe(problem: LocationProblem): string {
    switch (problem) {
      case 'denied':
        return 'Location access is blocked for this site. Allow location in your browser’s site settings (the icon next to the address bar), then try again.';
      case 'unavailable':
        return 'Your location could not be determined. Turn on location services / GPS on this device and try again.';
      case 'timeout':
        return 'Getting your location took too long. Move to an open area or check your connection and try again.';
      case 'insecure':
        return 'Location only works when the app is opened over HTTPS.';
      default:
        return 'This browser does not support location access.';
    }
  }

  private getPosition(): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      if (!this.isBrowser || !('geolocation' in navigator)) {
        reject(new LocationError('unsupported', DeviceLocationService.describe('unsupported')));
        return;
      }
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        reject(new LocationError('insecure', DeviceLocationService.describe('insecure')));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (p) => resolve(p),
        (err) => {
          const problem: LocationProblem =
            err.code === err.PERMISSION_DENIED
              ? 'denied'
              : err.code === err.TIMEOUT
                ? 'timeout'
                : 'unavailable';
          reject(new LocationError(problem, DeviceLocationService.describe(problem)));
        },
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
      );
    });
  }

  private async reverseGeocode(lat: number, lng: number): Promise<{ area: string; city: string }> {
    const template = (environment as any).reverseGeocodeUrl as string | undefined;
    if (!template) return { area: '', city: '' };

    const url = template.replace('{lat}', String(lat)).replace('{lng}', String(lng));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        credentials: 'omit',
      });
      if (!res.ok) return { area: '', city: '' };
      const body = await res.json();
      const a = body?.address || {};
      const area =
        a.suburb || a.neighbourhood || a.quarter || a.city_district || a.village || a.hamlet || a.road || '';
      const city = a.city || a.town || a.municipality || a.county || a.state_district || '';
      return { area: String(area), city: String(city) };
    } catch {
      return { area: '', city: '' };
    } finally {
      clearTimeout(timer);
    }
  }
}
