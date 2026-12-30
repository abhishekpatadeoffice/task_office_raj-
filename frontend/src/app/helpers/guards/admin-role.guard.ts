import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';

// Restricts a route to users whose stored `rolename` (set at login — see
// login-page.component.ts) is exactly "Admin", case/whitespace-insensitive.
// Mirrors authGuard's structure (SSR-safe, functional guard) so it can sit
// alongside it in a route's canActivate array without duplicating the
// token/auth check — authGuard still handles that separately.
export const adminRoleGuard: CanActivateFn = () => {
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (isPlatformBrowser(platformId)) {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const rolename = (user?.rolename || '').trim().toLowerCase();

      if (rolename === 'admin') {
        return true;
      }
    } catch {
      // fall through to redirect below
    }

    router.navigate(['/dashboard']);
    return false;
  }

  return false;
};
