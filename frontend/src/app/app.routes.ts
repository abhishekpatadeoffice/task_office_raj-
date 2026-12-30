import { Routes } from '@angular/router';
import { authGuard } from './helpers/guards/auth.guard';
import { adminRoleGuard } from './helpers/guards/admin-role.guard';
import { MainLayoutComponent } from './layout/main-layout/main-layout.component';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },

  // Login
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login-page/login-page.component').then((m) => m.LoginPageComponent),
  },

  // Forgot Password
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent,
      ),
  },

  // Protected Layout
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },

      {
        path: 'profile',
        loadComponent: () =>
          import('./features/profile/profile.component').then((m) => m.ProfileComponent),
      },

      {
        path: 'dashboard/view-all',
        loadComponent: () =>
          import('./features/dashboard/view-all/view-all.component').then(
            (m) => m.ViewAllComponent,
          ),
      },

      {
        path: 'enquiries',
        loadComponent: () =>
          import('./features/enquiries/enquiries.component').then((m) => m.EnquiriesComponent),
      },

      {
        path: 'clients',
        loadComponent: () =>
          import('./features/clients/clients.component').then((m) => m.ClientsComponent),
      },

      {
        path: 'events',
        loadComponent: () =>
          import('./features/events/events.component').then((m) => m.EventsComponent),
      },

      {
        path: 'events/calendar-view',
        loadComponent: () =>
          import('./features/events/calendar-view/calendar-view.component').then(
            (m) => m.CalendarViewComponent,
          ),
      },

      {
        path: 'events/calendar-view/event-details/:eventId',
        loadComponent: () =>
          import('./features/events/even-details/even-details.component').then(
            (m) => m.EvenDetailsComponent,
          ),
      },

      {
        path: 'checklists',
        loadComponent: () =>
          import('./features/checklists/checklists.component').then((m) => m.ChecklistsComponent),
      },

      {
        path: 'checklists/checklist-details/:eventId',
        loadComponent: () =>
          import('./features/checklists/checklist-details/checklist-details.component').then(
            (m) => m.ChecklistDetailsComponent,
          ),
      },

      {
        path: 'team',
        loadComponent: () => import('./features/team/team.component').then((m) => m.TeamComponent),
      },

      {
        path: 'team/assign-members/:eventId',
        loadComponent: () =>
          import('./features/team/assign-members/assign-members.component').then(
            (m) => m.AssignMembersComponent,
          ),
      },

      {
        path: 'team/all-teams',
        loadComponent: () =>
          import('./features/team/all-teams/all-teams.component').then((m) => m.AllTeamsComponent),
      },

      {
        path: 'equipment',
        loadComponent: () =>
          import('./features/equipment/equipment.component').then((m) => m.EquipmentComponent),
      },

      {
        path: 'equipment/assign-equipment/all-equipments',
        loadComponent: () =>
          import('./features/equipment/view-all-equipments/view-all-equipments.component').then(
            (m) => m.ViewAllEquipmentsComponent,
          ),
      },

      {
        path: 'equipment/assign-equipment/:eventId',
        loadComponent: () =>
          import('./features/equipment/assign-equipment/assign-equipment.component').then(
            (m) => m.AssignEquipmentComponent,
          ),
      },

      {
        path: 'inventory',
        loadComponent: () =>
          import('./features/inventory/inventory.component').then((m) => m.InventoryComponent),
      },

      {
        path: 'inventory/view-inventories',
        loadComponent: () =>
          import('./features/inventory/view-inventories/view-inventories.component').then((m) => m.ViewInventoriesComponent),
      },

      {
        path: 'onsite',
        loadComponent: () =>
          import('./features/onsite/onsite.component').then((m) => m.OnsiteComponent),
      },

      {
        path: 'onsite/view-onsite-events/:eventId',
        loadComponent: () =>
          import('./features/onsite/onsite-event-details/onsite-event-details.component').then(
            (m) => m.OnsiteEventDetailsComponent,
          ),
      },

      {
        path: 'editing',
        loadComponent: () =>
          import('./features/editing/editing.component').then((m) => m.EditingComponent),
      },

      {
        path: 'editing/assign-employees/:eventId',
        loadComponent: () =>
          import('./features/editing/assign-employees/assign-employees.component').then((m) => m.AssignEmployeesComponent),
      },

      {
        path: 'payments',
        loadComponent: () =>
          import('./features/payments/payments.component').then((m) => m.PaymentsComponent),
      },

      {
        path: 'payments/event-details/:eventId',
        loadComponent: () =>
          import('./features/payments/payment-event-details/payment-event-details.component').then(
            (m) => m.PaymentEventDetailsComponent,
          ),
      },

      {
        path: 'view-calendar',
        loadComponent: () =>
          import('./features/view-calendar/view-calendar.component').then(
            (m) => m.ViewCalendarComponent,
          ),
      },

      {
        path: 'skillset-management',
        loadComponent: () =>
          import('./features/skillset-management/skillset-management.component').then(
            (m) => m.SkillsetManagementComponent,
          ),
      },

      {
        path: 'user-management',
        loadComponent: () =>
          import('./features/user-management/user-management.component').then(
            (m) => m.UserManagementComponent,
          ),
      },

      {
        path: 'role-management',
        loadComponent: () =>
          import('./features/role-management/role-management.component').then(
            (m) => m.RoleManagementComponent,
          ),
      },

      {
        path: 'department-management',
        loadComponent: () =>
          import('./features/dept-management/dept-management.component').then(
            (m) => m.DeptManagementComponent,
          ),
      },

      {
        path: 'leave-management',
        loadComponent: () =>
          import('./features/leave-management/leave-management.component').then(
            (m) => m.LeaveManagementComponent,
          ),
      },

      // My Events — crew onsite screens (assigned events, assignment
      // requests, check-in / check-out, equipment, chip transfer, photos,
      // deliverables). Every logged-in user can open it; see
      // features/my-events/my-events.routes.ts.
      {
        path: 'my-events',
        loadChildren: () =>
          import('./features/my-events/my-events.routes').then((m) => m.MY_EVENTS_ROUTES),
      },

      // Application Usage Dashboard — Admin role only. Separate page from
      // /dashboard; see sidebar.component.html's isAdminRole menu block.
      {
        path: 'application-usage',
        loadComponent: () =>
          import('./features/application-usage/application-usage.component').then(
            (m) => m.ApplicationUsageComponent,
          ),
        canActivate: [adminRoleGuard],
        data: { roles: ['Admin'] },
      },
    ],
  },

  {
    path: '**',
    redirectTo: 'login',
  },
];
