import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AssignedEvent } from '../core/my-events.models';
import {
  formatDate,
  formatTime,
  formatTimeRange,
  joinPlace,
  statusKey,
  statusLabel,
} from '../core/my-events.format';

/**
 * Event header card shared by the onsite screens (Onsite Operation hub,
 * check-in, check-out, equipment, chip transfer, photos, deliverables).
 * `compact` shows only name, place and date for the sub-screens.
 */
@Component({
    selector: 'me-event-summary-card',
    imports: [CommonModule],
    styleUrls: ['./my-events.shared.css'],
    template: `
    @if (event) {
      <section class="me-card summary" [class.compact]="compact" aria-label="Event details">
        <div class="summary-top">
          <div class="summary-name">
            <h2>{{ event.event_name || 'Untitled event' }}</h2>
            <p>
              @if (event.category) {
                <span>{{ event.category }}</span>
              }
              @if (event.category && event.customer_name) {
                <span aria-hidden="true"> · </span>
              }
              @if (event.customer_name) {
                <span>{{ event.customer_name }}</span>
              }
            </p>
          </div>
          @if (event.event_status) {
            <span class="me-badge" [ngClass]="statusKey(event.event_status)">
              {{ statusLabel(event.event_status) }}
            </span>
          }
        </div>
        <dl class="me-details">
          <div>
            <dt><i class="pi pi-map-marker" aria-hidden="true"></i> Venue</dt>
            <dd>{{ joinPlace(event.venue, event.city) }}</dd>
          </div>
          <div>
            <dt><i class="pi pi-calendar" aria-hidden="true"></i> Date</dt>
            <dd>{{ formatDate(event.schedule_date) }}</dd>
          </div>
          @if (!compact) {
            <div>
              <dt><i class="pi pi-clock" aria-hidden="true"></i> Event time</dt>
              <dd>{{ formatTimeRange(event.start_time || event.event_time, event.end_time) }}</dd>
            </div>
            <div>
              <dt><i class="pi pi-car" aria-hidden="true"></i> Departure</dt>
              <dd>{{ formatTime(event.departure_time) }}</dd>
            </div>
            <div>
              <dt><i class="pi pi-sun" aria-hidden="true"></i> Shift</dt>
              <dd>{{ event.shift || '—' }}</dd>
            </div>
            <div>
              <dt><i class="pi pi-users" aria-hidden="true"></i> Team</dt>
              <dd>{{ event.team_name || '—' }}</dd>
            </div>
            @if (event.dress_code) {
              <div>
                <dt><i class="pi pi-tag" aria-hidden="true"></i> Dress code</dt>
                <dd>{{ event.dress_code }}</dd>
              </div>
            }
          }
        </dl>
      </section>
    }
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [
        `
      .summary {
        background: linear-gradient(135deg, #ffffff 0%, #faf7ff 100%);
        border-left: 4px solid var(--me-accent);
      }
      .summary-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
        margin-bottom: 14px;
      }
      .summary-name {
        min-width: 0;
      }
      .summary-name h2 {
        margin: 0;
        font-size: 18px;
        font-weight: 600;
        text-transform: capitalize;
        overflow-wrap: anywhere;
      }
      .summary-name p {
        margin: 3px 0 0;
        font-size: 13px;
        color: var(--me-muted);
      }
      .compact .summary-top {
        margin-bottom: 10px;
      }
      .compact .summary-name h2 {
        font-size: 16px;
      }
    `,
    ]
})
export class EventSummaryCardComponent {
  @Input() event: AssignedEvent | null = null;
  @Input() compact = false;

  readonly formatDate = formatDate;
  readonly formatTime = formatTime;
  readonly formatTimeRange = formatTimeRange;
  readonly joinPlace = joinPlace;
  readonly statusKey = statusKey;
  readonly statusLabel = statusLabel;
}
