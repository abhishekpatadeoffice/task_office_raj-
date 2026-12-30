import { Component, EventEmitter, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MenuItem } from 'primeng/api';
import { Router } from '@angular/router';
import { MenuModule } from 'primeng/menu';
import { MeModalComponent } from '../../features/my-events/shared/me-modal.component';
import { AuthSessionService } from '../../shared/services/auth-session.service';

@Component({
    selector: 'app-header',
    imports: [CommonModule, MenuModule, MeModalComponent],
    templateUrl: './header.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./header.component.css', '../../features/my-events/shared/my-events.shared.css']
})
export class HeaderComponent {
  username: string = '';
  rolename: string = '';

  profileMenu: MenuItem[] = [];

  /** Opens / closes the slide-out sidebar on phones and small tablets. */
  @Output() menuToggle = new EventEmitter<void>();

  confirmLogout = false;
  loggingOut = false;

  constructor(
    private router: Router,
    private session: AuthSessionService,
  ) {}

  ngOnInit() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    this.username = user.username;
    this.rolename = user.rolename;

    this.profileMenu = [
      {
        label: 'Profile',
        icon: 'pi pi-user',
        command: () => {
          this.router.navigate(['/profile']);
        },
      },
      {
        label: 'Logout',
        icon: 'pi pi-sign-out',
        command: () => {
          // Ask first, so a stray tap doesn't log the user out (UAT D-27).
          this.confirmLogout = true;
        },
      },
    ];
  }

  logout() {
    // Calls api/users/logout, then clears the session even if the API fails.
    this.loggingOut = true;
    this.session.logout();
  }
}
