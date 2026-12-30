import { HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { inject } from '@angular/core';
import { catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthSessionService } from '../../shared/services/auth-session.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {

  const router = inject(Router);
  const token = localStorage.getItem('token');

  // Only our own API gets the token / platform header — never third parties.
const isOwnApi =
  req.url.startsWith('/api/') || req.url.startsWith('api/');

  const headers: Record<string, string> = {};

  if (token && isOwnApi) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // The mobile app sends `X-Client-Platform: android | ios`. Set
  // `clientPlatformHeader` in the environment files (e.g. 'web') only after
  // the backend confirms it accepts that value AND allows the header in its
  // CORS Access-Control-Allow-Headers — otherwise browsers block every call.
  const platform = (environment as any).clientPlatformHeader as string | undefined;
  if (platform && isOwnApi) {
    headers['X-Client-Platform'] = platform;
  }

  const clonedReq = Object.keys(headers).length ? req.clone({ setHeaders: headers }) : req;

  return next(clonedReq).pipe(
    catchError((error) => {

      // Expired / invalid token: clear the whole session (token AND user
      // details) and send the user to Login with a "Session expired" message.
      // Not applied to the login call itself, which reports bad credentials.
      if (error.status === 401 && isOwnApi && !req.url.includes('api/users/login')) {
        AuthSessionService.clearStorage();
        router.navigate(['/login'], { replaceUrl: true, queryParams: { reason: 'expired' } });
      }

      return throwError(() => error);
    })
  );

};
