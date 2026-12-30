import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { firstValueFrom } from 'rxjs';
import { EventPageBase } from '../core/event-page.base';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import { OnsiteDeliverable } from '../core/my-events.models';
import { formatDateTime, statusKey, statusLabel } from '../core/my-events.format';
import { EventSummaryCardComponent } from '../shared/event-summary-card.component';
import { EventPageStatesComponent } from '../shared/event-page-states.component';

/**
 * Onsite deliverables (UAT 4.13): A22 list, A23 mark complete.
 *
 * A23 takes ONE `event_deliverable_id`. The mobile app sent only the first
 * ticked item (UAT D-02); the web sends one A23 call per ticked item, in
 * order, and reports exactly which ones were saved.
 */
@Component({
    selector: 'app-onsite-deliverables',
    imports: [CommonModule, RouterModule, ToastModule, EventSummaryCardComponent, EventPageStatesComponent],
    providers: [MessageService],
    templateUrl: './onsite-deliverables.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './onsite-deliverables.component.css']
})
export class OnsiteDeliverablesComponent extends EventPageBase implements OnInit {
  private api = inject(MyEventsApiService);
  private toast = inject(MessageService);

  items: OnsiteDeliverable[] = [];
  loading = true;
  error = '';

  selected = new Set<string>();
  submitting = false;
  submitProgress = '';

  readonly formatDateTime = formatDateTime;
  readonly statusKey = statusKey;
  readonly statusLabel = statusLabel;

  ngOnInit(): void {
    this.initEvent();
  }

  protected onEventLoaded(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.api
      .getEventDeliverables(this.assignmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.items = [...items].sort((a, b) => (a.step ?? 0) - (b.step ?? 0));
          // Drop selections that are no longer pending.
          this.selected = new Set([...this.selected].filter((id) => this.items.some((i) => i.event_deliverable_id === id && !this.isDone(i))));
          this.loading = false;
        },
        error: (err) => {
          this.error = apiErrorMessage(err, 'Could not load deliverables.');
          this.loading = false;
        },
      });
  }

  isDone(d: OnsiteDeliverable): boolean {
    return statusKey(d.deliverable_status) === 'completed' || !!d.completed_at;
  }

  get pendingCount(): number {
    return this.items.filter((i) => !this.isDone(i)).length;
  }

  get doneCount(): number {
    return this.items.length - this.pendingCount;
  }

  toggle(d: OnsiteDeliverable): void {
    if (this.isDone(d) || this.submitting) return; // completed items stay locked (TC-DLV-05)
    const id = d.event_deliverable_id;
    this.selected.has(id) ? this.selected.delete(id) : this.selected.add(id);
  }

  category(d: OnsiteDeliverable): string {
    return d.category || d.deliverable_category || '—';
  }

  duration(d: OnsiteDeliverable): string {
    if (d.duration == null || d.duration === '') return '';
    return `${d.duration} ${d.duration_unit || ''}`.trim();
  }

  async submit(): Promise<void> {
    if (this.submitting) return;
    const ids = this.items
      .filter((i) => this.selected.has(i.event_deliverable_id) && !this.isDone(i))
      .map((i) => i.event_deliverable_id);
    if (!ids.length) {
      this.toast.add({ severity: 'warn', summary: 'Nothing selected', detail: 'Please select at least one item' });
      return;
    }

    this.submitting = true;
    const done: string[] = [];
    const failed: { name: string; message: string }[] = [];
    let lastMessage = '';

    for (const [index, id] of ids.entries()) {
      const name = this.items.find((i) => i.event_deliverable_id === id)?.deliverable_name || `Deliverable ${id}`;
      this.submitProgress = `Saving ${index + 1} of ${ids.length}…`;
      try {
        const res = await firstValueFrom(this.api.markDeliverableComplete(id));
        lastMessage = res.message || '';
        done.push(name);
        this.selected.delete(id);
      } catch (err) {
        failed.push({ name, message: apiErrorMessage(err) });
      }
    }

    this.submitting = false;
    this.submitProgress = '';

    if (done.length) {
      this.toast.add({
        severity: 'success',
        summary: done.length === 1 ? 'Deliverable completed' : `${done.length} deliverables completed`,
        detail: done.length === 1 && lastMessage ? lastMessage : done.join(', '),
      });
    }
    if (failed.length) {
      this.toast.add({
        severity: 'error',
        summary: `${failed.length} not saved`,
        detail: failed.map((f) => `${f.name}: ${f.message}`).join(' · '),
        life: 8000,
      });
    }
    this.load();
  }

  trackItem(_: number, d: OnsiteDeliverable): string {
    return d.event_deliverable_id;
  }
}
