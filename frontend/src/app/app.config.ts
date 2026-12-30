import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideClientHydration, withNoIncrementalHydration } from '@angular/platform-browser';
import { provideEchartsCore } from 'ngx-echarts';
import { provideHttpClient, withXhr } from '@angular/common/http';

import * as echarts from 'echarts/core';
import { routes } from './app.routes';
import { providePrimeNG } from 'primeng/config';
import { RajpalPreset } from './theme/rajpal-preset';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideClientHydration(withNoIncrementalHydration()),
    provideEchartsCore({ echarts }),
    provideHttpClient(withXhr()),
    // PrimeNG 21 theme (replaces the old lara-light-blue theme.css + primeng.min.css).
    // Light mode only, as before.
    providePrimeNG({
      theme: { preset: RajpalPreset, options: { darkModeSelector: false } },
    })
  ]
};