import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { provideEchartsCore } from 'ngx-echarts';
import * as echarts from 'echarts/core';
import { withInterceptors } from '@angular/common/http';
import { authInterceptor } from './app/helpers/interceptor/auth.interceptor';
import { providePrimeNG } from 'primeng/config';
import { RajpalPreset } from './app/theme/rajpal-preset';

// Charts
import { PieChart, BarChart, LineChart } from 'echarts/charts';

// Components
import {
  TooltipComponent,
  LegendComponent,
  GridComponent,
  GraphicComponent
} from 'echarts/components';

import { CanvasRenderer } from 'echarts/renderers';
import { provideServiceWorker } from '@angular/service-worker';
import { isDevMode, provideZoneChangeDetection } from '@angular/core';

echarts.use([
  PieChart,
  BarChart,
  LineChart,
  TooltipComponent,
  LegendComponent,
  GridComponent,
  GraphicComponent,
  CanvasRenderer
]);

bootstrapApplication(AppComponent, {
  providers: [
    provideZoneChangeDetection(),provideRouter(routes),
    provideAnimations(),
    // PrimeNG 21 theme (replaces the old lara-light-blue theme.css + primeng.min.css).
    // Light mode only, as before.
    providePrimeNG({
      theme: { preset: RajpalPreset, options: { darkModeSelector: false } },
    }),
    provideEchartsCore({ echarts }),
    provideHttpClient(withXhr()),
    provideHttpClient(withXhr(), withInterceptors([authInterceptor])),
    provideServiceWorker('ngsw-worker.js', {
        enabled: !isDevMode(),
        registrationStrategy: 'registerWhenStable:30000'
    })
],
});