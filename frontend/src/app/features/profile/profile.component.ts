import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { CommonService } from '../../shared/services/common.service';
import { AuthSessionService } from '../../shared/services/auth-session.service';
import { MeModalComponent } from '../my-events/shared/me-modal.component';

@Component({
    selector: 'app-profile',
    imports: [CommonModule, MeModalComponent],
    templateUrl: './profile.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./profile.component.css', '../my-events/shared/my-events.shared.css']
})
export class ProfileComponent {
  loading = false;
  userId: any = null;

  // Static label lookup — matches user-management.component.ts
  employmentTypeLabels: Record<string, string> = {
    full_time: 'Full Time',
    part_time: 'Part Time',
    contract: 'Contract',
  };

  profile: any = {
    fullName: '',
    title: '',
    userName: '',
    email: '',
    phoneNumber: '',
    whatsappNumber: '',
    role: '-',
    department: '-',
    reportingManager: '-',
    employmentType: '-',
    joiningDate: null,
    currentAddress: '',
    city: '-',
    permanentAddress: '',
    isActive: true,
  };

  skillsets: any[] = [];

  confirmLogout = false;
  loggingOut = false;

  constructor(
    private commonService: CommonService,
    private location: Location,
    private session: AuthSessionService,
  ) {}

  ngOnInit() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    this.userId = user.id;

    if (this.userId) {
      this.getProfileDetails(this.userId);
    }
  }

  // Same endpoint user-management.component.ts calls when opening the
  // "Edit User" dialogue (api/users/getUserDetailsById/:id).
  getProfileDetails(id: number) {
    this.loading = true;

    this.commonService.getData(`api/users/getUserDetailsById/${id}`).subscribe({
      next: (res: any) => {
        const user = res.data || {};

        const fullName = [user.first_name, user.middle_name, user.last_name]
          .filter(Boolean)
          .join(' ');

        this.profile = {
          fullName: fullName || user.user_name || 'User',
          title: user.title || '',
          userName: user.user_name || '-',
          email: user.email || '-',
          phoneNumber: user.phone_number || '-',
          whatsappNumber: user.whatsapp_number || '-',
          role: user.role_name || user.role?.role_name || user.role?.name || '-',
          department:
            user.department_name ||
            user.department?.department_name ||
            user.department?.name ||
            '-',
          reportingManager:
            user.reporting_manager ||
            user.reporting_to_name ||
            user.reporting_manager_name ||
            user.reporting_to?.name ||
            '-',
          employmentType:
            this.employmentTypeLabels[user.employment_type] ||
            user.employment_type ||
            '-',
          joiningDate: user.joining_date ? new Date(user.joining_date) : null,
          currentAddress: user.current_address || '-',
          city: user.city || '-',
          permanentAddress: user.permanent_address || '-',
          // API returns a boolean (true = active, false = inactive)
          isActive: user.status !== false,
        };

        this.skillsets = (user.skillsets || []).map((s: any) => ({
          id: s.skillset_id,
          name: s.skillset_name,
        }));

        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }

  getInitials(name: string): string {
    if (!name) return '';

    const parts = name.trim().split(' ').filter(Boolean);

    if (parts.length === 1) {
      return parts[0].charAt(0).toUpperCase();
    }

    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  goBack() {
    this.location.back();
  }

  // Same logout as the header menu: api/users/logout, then clear the session.
  logout() {
    this.loggingOut = true;
    this.session.logout();
  }
}
