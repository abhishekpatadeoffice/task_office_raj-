import { DestroyRef, Directive, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CrewEventStore } from './crew-event.store';
import { AssignedEvent } from './my-events.models';
import { apiErrorMessage } from './my-events-api.service';

/**
 * Shared plumbing for the screens under /my-events/event/:assignmentId —
 * reads the id from the route, loads the selected event (see CrewEventStore)
 * and exposes loading / not-found / error state to the template.
 */
@Directive()
export abstract class EventPageBase {
  protected readonly route = inject(ActivatedRoute);
  protected readonly router = inject(Router);
  protected readonly store = inject(CrewEventStore);
  protected readonly destroyRef = inject(DestroyRef);

  assignmentId = '';
  event: AssignedEvent | null = null;
  eventLoading = true;
  eventError = '';
  eventNotFound = false;

  /** Called once the event is known. */
  protected abstract onEventLoaded(event: AssignedEvent): void;

  protected initEvent(): void {
    this.assignmentId = this.route.snapshot.paramMap.get('assignmentId') || '';
    this.eventLoading = true;
    this.eventError = '';
    this.eventNotFound = false;

    this.store
      .load(this.assignmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (event) => {
          this.eventLoading = false;
          if (!event) {
            this.eventNotFound = true;
            return;
          }
          this.event = event;
          this.onEventLoaded(event);
        },
        error: (err) => {
          this.eventLoading = false;
          this.eventError = apiErrorMessage(err, 'Could not load this event.');
        },
      });
  }

  /** Back to the Onsite Operation hub of this event. */
  backToHub(): void {
    this.router.navigate(['/my-events/event', this.assignmentId]);
  }

  get userName(): string {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}').username || '';
    } catch {
      return '';
    }
  }

  get userRole(): string {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}').rolename || '';
    } catch {
      return '';
    }
  }
}
