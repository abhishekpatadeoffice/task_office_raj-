import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { CommonService } from './common.service';

/**
 * One place for ending a session, used by the header menu, the profile page
 * and the 401 handler in auth.interceptor.ts.
 *
 * Logout keeps the existing web behaviour (POST api/users/logout with
 * `allDevices: true`, then clear local data even if that call fails). The
 * mobile app's logout is local-only; the web app already had this endpoint
 * wired, so it is kept rather than replaced.
 */
@Injectable({ providedIn: 'root' })
export class AuthSessionService {
  constructor(
    private router: Router,
    private common: CommonService,
  ) {}

  logout(): void {
    this.common.postData('api/users/logout', { allDevices: true }).subscribe({
      next: () => this.endSession(),
      error: () => this.endSession(),
    });
  }

  /** Clears every stored session value and returns to the login page. */
  endSession(reason?: 'expired'): void {
    AuthSessionService.clearStorage();
    this.router.navigate(['/login'], {
      replaceUrl: true,
      queryParams: reason ? { reason } : {},
    });
  }

  static clearStorage(): void {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
    try {
      sessionStorage.clear();
    } catch {
      /* ignore */
    }
  }
}
