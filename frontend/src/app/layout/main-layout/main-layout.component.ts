import { Component, DestroyRef, HostListener, inject, ChangeDetectionStrategy } from '@angular/core';

import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs/operators';
import { HeaderComponent } from '../header/header.component';
import { SidebarComponent } from '../sidebar/sidebar.component';

@Component({
    selector: 'app-main-layout',
    imports: [RouterOutlet, HeaderComponent, SidebarComponent],
    templateUrl: './main-layout.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./main-layout.component.css']
})
export class MainLayoutComponent {
  isCollapsed = false;

  /** Slide-out sidebar state on screens <= 768px (see main-layout.component.css). */
  mobileNavOpen = false;

  constructor() {
    // Close the slide-out menu after the user picks a page.
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(() => (this.mobileNavOpen = false));
  }

  @HostListener('document:keydown.escape')
  closeMobileNav() {
    this.mobileNavOpen = false;
  }

  toggleSidebar() {
    this.isCollapsed = !this.isCollapsed;
  }

  onSidebarToggle(collapsed: boolean) {
    this.isCollapsed = collapsed;
  }
}
