import { Component, DestroyRef, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs/operators';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import { EventRequest } from '../core/my-events.models';
import {
  formatDate,
  formatDateTime,
  formatTime,
  formatTimeRange,
  joinPlace,
  statusKey,
  statusLabel,
} from '../core/my-events.format';
import { MeModalComponent } from '../shared/me-modal.component';

/**
 * Event assignment requests ("Notifications", UAT 4.5):
 * A3 getUserEventRequests, A4 respondToEventRequest (accept / reject + reason).
 */
@Component({
    selector: 'app-event-requests',
    imports: [CommonModule, FormsModule, ToastModule, MeModalComponent],
    providers: [MessageService],
    templateUrl: './event-requests.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './event-requests.component.css']
})
export class EventRequestsComponent implements OnInit {
  private api = inject(MyEventsApiService);
  private toast = inject(MessageService);
  readonly location = inject(Location);
  private destroyRef = inject(DestroyRef);

  requests: EventRequest[] = [];
  loading = true;
  error = '';

  /** Request being answered + which dialog is open. */
  dialog: { mode: 'accept' | 'reject'; request: EventRequest } | null = null;
  rejectionReason = '';
  submitting = false;

  readonly formatDate = formatDate;
  readonly formatDateTime = formatDateTime;
  readonly formatTime = formatTime;
  readonly formatTimeRange = formatTimeRange;
  readonly joinPlace = joinPlace;
  readonly statusKey = statusKey;
  readonly statusLabel = statusLabel;

  ngOnInit(): void {
    this.load();
  }

  get pending(): EventRequest[] {
    return this.requests.filter((r) => statusKey(r.assignment_status) === 'pending');
  }

  /** Accepted and rejected requests, newest response first. */
  get history(): EventRequest[] {
    return this.requests
      .filter((r) => ['accepted', 'rejected'].includes(statusKey(r.assignment_status)))
      .sort((a, b) => (b.responded_at || b.assigned_at || '').localeCompare(a.responded_at || a.assigned_at || ''));
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api
      .getEventRequests()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.requests = list;
          this.loading = false;
        },
        error: (err) => {
          this.error = apiErrorMessage(err, 'Could not load your notifications.');
          this.loading = false;
        },
      });
  }

  openAccept(r: EventRequest): void {
    this.dialog = { mode: 'accept', request: r };
  }

  openReject(r: EventRequest): void {
    this.rejectionReason = '';
    this.dialog = { mode: 'reject', request: r };
  }

  /** Closing the dialog any other way never sends a response (UAT D-07, TC-NOT-05). */
  closeDialog(): void {
    if (!this.submitting) this.dialog = null;
  }

  confirm(): void {
    if (!this.dialog || this.submitting) return;
    const { mode, request } = this.dialog;
    const status = mode === 'accept' ? 'accepted' : 'rejected';
    this.submitting = true;

    this.api
      .respondToEventRequest(request.event_team_assignment_id, status, this.rejectionReason)
      .pipe(finalize(() => (this.submitting = false)))
      .subscribe({
        next: (res) => {
          this.dialog = null;
          this.toast.add({
            severity: 'success',
            summary: mode === 'accept' ? 'Accepted' : 'Rejected',
            detail: mode === 'accept' ? 'Event Accepted successfully' : 'Rejection submitted successfully',
          });
          // A4 returns the updated list; fall back to a reload if it doesn't.
          if (Array.isArray(res.data)) {
            this.requests = res.data;
          } else {
            this.load();
          }
        },
        error: (err) => {
          this.toast.add({
            severity: 'error',
            summary: 'Could not send response',
            detail: apiErrorMessage(err),
          });
        },
      });
  }

  /** "Wedding · Sangeet" (event type + occasion). */
  kindLine(r: EventRequest): string {
    return [r.event_type, r.occasion].filter((v) => !!v && String(v).trim()).join(' · ') || '—';
  }

  trackRequest(_: number, r: EventRequest): string {
    return r.event_team_assignment_id;
  }
}
