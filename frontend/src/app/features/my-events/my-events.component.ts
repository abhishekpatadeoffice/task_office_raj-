import { Component, DestroyRef, HostListener, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, of } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { MyEventsApiService, apiErrorMessage } from './core/my-events-api.service';
import { CrewEventStore } from './core/crew-event.store';
import { DeviceLocationService, LocationError } from './core/device-location.service';
import { AssignedEvent, EventFilter, LocationProblem } from './core/my-events.models';
import {
  formatDate,
  formatTime,
  formatTimeRange,
  joinPlace,
  statusKey,
  statusLabel,
} from './core/my-events.format';
import { Location } from '@angular/common';

/**
 * My Events — the web version of the mobile app's Home screen (UAT 4.4).
 * A2 getUserAssignedEvents/{all|upcoming|pending|completed}, local search,
 * current location, notifications bell and profile shortcut.
 */
@Component({
    selector: 'app-my-events',
    imports: [CommonModule, FormsModule, RouterModule],
    templateUrl: './my-events.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./shared/my-events.shared.css', './my-events.component.css']
})
export class MyEventsComponent implements OnInit {
  private api = inject(MyEventsApiService);
  private store = inject(CrewEventStore);
  private locationService = inject(DeviceLocationService);
  private destroyRef = inject(DestroyRef);

  readonly tabs: { value: EventFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'today', label: 'Today' },
    { value: 'completed', label: 'Completed' },
  ];

  activeTab: EventFilter = 'all';
  events: AssignedEvent[] = [];
  search = '';
  loading = true;
  error = '';

  pendingRequests = 0;

  location: { state: 'loading' | 'ok' | 'error'; label: string; problem?: LocationProblem } = {
    state: 'loading',
    label: '',
  };
  showLocationHelp = false;

  readonly skeletons = [1, 2, 3, 4, 5, 6];

  private load$ = new Subject<EventFilter>();

  readonly formatDate = formatDate;
  readonly formatTime = formatTime;
  readonly formatTimeRange = formatTimeRange;
  readonly joinPlace = joinPlace;
  readonly statusKey = statusKey;
  readonly statusLabel = statusLabel;

  constructor(
      private locations: Location,
    ) {
      // this.isBrowser = isPlatformBrowser(this.platformId);
    }

  ngOnInit(): void {
    // switchMap drops the previous tab's request if the user switches quickly.
    this.load$
      .pipe(
        tap(() => {
          this.loading = true;
          this.error = '';
        }),
        switchMap((filter) =>
          this.api.getAssignedEvents(filter).pipe(
            catchError((err) => {
              this.error = apiErrorMessage(err, 'Could not load your events.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((events) => {
        this.loading = false;
        if (events) this.events = events;
      });

    this.load$.next(this.activeTab);
    this.loadPendingCount();
    this.refreshLocation();
  }

  /** Re-check location when the user comes back to the tab (mobile: app resumed). */
  @HostListener('document:visibilitychange')
  onVisibility(): void {
    if (document.visibilityState === 'visible' && this.location.state === 'error') {
      this.refreshLocation();
    }
  }

  selectTab(tab: EventFilter): void {
    if (tab === this.activeTab && !this.error) return;
    this.activeTab = tab;
    this.load$.next(tab);
  }

  /** Arrow-key navigation between tabs (WAI-ARIA tabs pattern). */
  onTabKey(e: KeyboardEvent, index: number): void {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + this.tabs.length) % this.tabs.length;
    this.selectTab(this.tabs[next].value);
    const el = document.getElementById(`me-tab-${this.tabs[next].value}`);
    el?.focus();
    e.preventDefault();
  }

  retry(): void {
    this.load$.next(this.activeTab);
  }

  /** Local search by event name, customer, category, venue, city or team (null-safe, UAT D-08). */
  get filtered(): AssignedEvent[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.events;
    return this.events.filter((e) =>
      [e.event_name, e.customer_name, e.category, e.venue, e.city, e.team_name].some((v) =>
        (v ?? '').toString().toLowerCase().includes(q),
      ),
    );
  }

  /** Keeps the card's data for the onsite screens (there is no single-event endpoint). */
  remember(event: AssignedEvent): void {
    this.store.remember(event);
  }

  trackEvent(_: number, e: AssignedEvent): string {
    return `${e.event_team_assignment_id}-${e.event_schedule_id}`;
  }

  async refreshLocation(): Promise<void> {
    this.location = { state: 'loading', label: '' };
    try {
      const loc = await this.locationService.resolve({ force: true });
      this.location = { state: 'ok', label: [loc.city, loc.area].filter(Boolean).join(', ') || loc.label };
      this.showLocationHelp = false;
    } catch (err) {
      const problem = err instanceof LocationError ? err.problem : 'unavailable';
      this.location = {
        state: 'error',
        label: problem === 'denied' ? 'Location blocked' : 'Location unavailable',
        problem,
      };
    }
  }

  get locationHelp(): string {
    return DeviceLocationService.describe(this.location.problem || 'unavailable');
  }

  private loadPendingCount(): void {
    this.api
      .getEventRequests()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.pendingRequests = list.filter((r) => statusKey(r.assignment_status) === 'pending').length;
        },
        error: () => (this.pendingRequests = 0),
      });
  }

  goBack() {
    this.locations.back();
  }
}
