import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
    selector: 'app-sidebar',
    imports: [CommonModule, RouterModule],
    templateUrl: './sidebar.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './sidebar.component.css'
})
export class SidebarComponent {
  isCollapsed = false;

  @Output() collapsedChange = new EventEmitter<boolean>();

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
    this.collapsedChange.emit(this.isCollapsed);
  }

  openMenu: string | null = null;
  hoveredMenu: string | null = null;

  toggleMenu(menu: string) {
    if (this.isCollapsed) return;
    this.openMenu = this.openMenu === menu ? null : menu;
  }

  // ✅ Department based menu access.
  // Each restricted department sees only its own flat set of menu items
  // (no nested Events/Administration dropdowns). Any department that
  // doesn't match one of these gets the full, unrestricted sidebar.
  isHrDepartment = false;
  isAccountsDepartment = false;
  isSalesAdminDepartment = false;
  isStoreDepartment = false;
  isEditingDepartment = false; // Photo Editing Department + Video Editing Department
  isVideoDataDepartment = false;
  isSocialMediaDepartment = false;
  isRestrictedDepartment = false;

  // ✅ Role based menu access (checked ahead of the department-based menus
  // above). A user with rolename "Admin" always sees the flat Admin menu
  // (Dashboard + Application Usage) below, regardless of which department
  // they belong to — e.g. an Admin user whose department_name happens to
  // match "Accounts Department" must not fall into the Accounts flat menu.
  isAdminRole = false;

  ngOnInit() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const departmentName = (user.department_name || '').trim().toLowerCase();
    const roleName = (user.rolename || '').trim().toLowerCase();

    this.isAdminRole = roleName === 'admin';

    this.isHrDepartment = departmentName === 'hr department';
    this.isAccountsDepartment = departmentName === 'accounts department';
    this.isSalesAdminDepartment = departmentName === 'sales/admin department';
    this.isStoreDepartment = departmentName === 'store department';
    this.isEditingDepartment =
      departmentName === 'photo editing department' ||
      departmentName === 'video editing department';
    this.isVideoDataDepartment = departmentName === 'video data department';
    this.isSocialMediaDepartment = departmentName === 'social media department';

    this.isRestrictedDepartment =
      this.isHrDepartment ||
      this.isAccountsDepartment ||
      this.isSalesAdminDepartment ||
      this.isStoreDepartment ||
      this.isEditingDepartment ||
      this.isVideoDataDepartment ||
      this.isSocialMediaDepartment;
  }
}
