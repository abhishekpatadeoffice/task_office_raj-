import { Routes } from '@angular/router';

/**
 * My Events — crew / onsite screens (web version of the RP Connect mobile app).
 * Mounted at /my-events inside the protected layout (authGuard) in app.routes.ts.
 */
export const MY_EVENTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./my-events.component').then((m) => m.MyEventsComponent),
  },
  {
    path: 'requests',
    loadComponent: () =>
      import('./event-requests/event-requests.component').then((m) => m.EventRequestsComponent),
  },
  {
    path: 'event/:assignmentId',
    loadComponent: () => import('./onsite-hub/onsite-hub.component').then((m) => m.OnsiteHubComponent),
  },
  {
    path: 'event/:assignmentId/check-in',
    loadComponent: () => import('./check-in/check-in.component').then((m) => m.CheckInComponent),
  },
  {
    path: 'event/:assignmentId/check-out',
    loadComponent: () => import('./check-out/check-out.component').then((m) => m.CheckOutComponent),
  },
  {
    path: 'event/:assignmentId/equipment',
    loadComponent: () =>
      import('./equipment-tracking/equipment-tracking.component').then((m) => m.EquipmentTrackingComponent),
  },
  {
    path: 'event/:assignmentId/chip-transfers',
    loadComponent: () => import('./chip-transfer/chip-transfer.component').then((m) => m.ChipTransferComponent),
  },
  {
    path: 'event/:assignmentId/photos',
    loadComponent: () => import('./event-photos/event-photos.component').then((m) => m.EventPhotosComponent),
  },
  {
    path: 'event/:assignmentId/deliverables',
    loadComponent: () =>
      import('./onsite-deliverables/onsite-deliverables.component').then((m) => m.OnsiteDeliverablesComponent),
  },
];
