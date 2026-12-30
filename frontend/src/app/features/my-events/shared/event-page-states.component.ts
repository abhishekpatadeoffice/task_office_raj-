import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';

import { RouterModule } from '@angular/router';

/**
 * Loading / not-found / error block shown by every event screen while the
 * selected event is being resolved.
 */
@Component({
    selector: 'me-event-page-states',
    imports: [RouterModule],
    styleUrls: ['./my-events.shared.css'],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    @if (loading) {
      <div class="me-skeleton" style="min-height: 180px" aria-hidden="true"></div>
    }
    @if (loading) {
      <span class="me-sr-only" role="status">Loading event…</span>
    }
    
    @if (!loading && notFound) {
      <div class="me-card me-state">
        <i class="pi pi-calendar-times" aria-hidden="true"></i>
        <h3>Event not found</h3>
        <p>This event isn’t in your assigned events any more, or the link is wrong.</p>
        <a class="me-btn me-btn-primary" routerLink="/my-events">Back to My Events</a>
      </div>
    }
    
    @if (!loading && error) {
      <div class="me-card me-state error" role="alert">
        <i class="pi pi-wifi" aria-hidden="true"></i>
        <h3>Couldn’t load the event</h3>
        <p>{{ error }}</p>
        <button type="button" class="me-btn me-btn-primary" (click)="retry.emit()">Retry</button>
      </div>
    }
    `
})
export class EventPageStatesComponent {
  @Input() loading = false;
  @Input() notFound = false;
  @Input() error = '';
  @Output() retry = new EventEmitter<void>();
}
