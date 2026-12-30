import { Component, OnInit, ViewChild, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { EventPageBase } from '../core/event-page.base';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import { DeviceLocationService } from '../core/device-location.service';
import {
  AssignedEquipment,
  EquipmentPunch,
  PUNCH_DESCRIPTIONS,
  PUNCH_SEQUENCE,
  PunchType,
} from '../core/my-events.models';
import { formatDateTime, statusKey, statusLabel } from '../core/my-events.format';
import { EventSummaryCardComponent } from '../shared/event-summary-card.component';
import { EventPageStatesComponent } from '../shared/event-page-states.component';
import { MeModalComponent } from '../shared/me-modal.component';
import { BarcodeScannerComponent } from '../shared/barcode-scanner.component';

/**
 * Equipment tracking (UAT 4.10): A12 list, A13 punch history,
 * A14 manual punch, A15 barcode / QR punch.
 *
 * Like the mobile app, all four statuses (Office Check Out → Site Check In →
 * Site Check Out → Office Check In) can be selected; the expected next one
 * is pre-selected and highlighted. The server enforces the order and its
 * message (e.g. "Office Check Out already recorded") is shown in a toast.
 * A scanned code is compared with the item's own barcode before it is sent,
 * so another item can't be punched by mistake.
 */
@Component({
    selector: 'app-equipment-tracking',
    imports: [
        CommonModule,
        RouterModule,
        ToastModule,
        EventSummaryCardComponent,
        EventPageStatesComponent,
        MeModalComponent,
        BarcodeScannerComponent,
    ],
    providers: [MessageService],
    templateUrl: './equipment-tracking.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './equipment-tracking.component.css']
})
export class EquipmentTrackingComponent extends EventPageBase implements OnInit {
  private api = inject(MyEventsApiService);
  private locator = inject(DeviceLocationService);
  private toast = inject(MessageService);

  @ViewChild(BarcodeScannerComponent) scanner?: BarcodeScannerComponent;

  items: AssignedEquipment[] = [];
  loading = true;
  error = '';

  /** Item open in the detail dialog. */
  selected: AssignedEquipment | null = null;
  history: EquipmentPunch[] = [];
  historyLoading = false;
  historyError = '';

  /** Status chosen in the Tracking Status list (defaults to the next expected punch). */
  selectedPunch: PunchType | null = null;
  confirmManual = false;
  scannerOpen = false;
  punching = false;

  readonly sequence = PUNCH_SEQUENCE;
  readonly descriptions = PUNCH_DESCRIPTIONS;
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
      .getAssignedEquipment(this.assignmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.items = items;
          this.loading = false;
          // Keep an open dialog in sync with the refreshed list.
          if (this.selected) {
            this.selected =
              items.find((i) => i.event_equipment_assignment_id === this.selected?.event_equipment_assignment_id) ||
              this.selected;
          }
        },
        error: (err) => {
          this.error = apiErrorMessage(err, 'Could not load your equipment.');
          this.loading = false;
        },
      });
  }

  // ------------------------------------------------------------------
  // Punch rules
  // ------------------------------------------------------------------

  punchCount(item: AssignedEquipment): number {
    return (item.punches || []).length;
  }

  /**
   * Complete when 4+ punches exist, `next_punch` = "completed", or
   * `next_punch` is empty after punching has started (UAT A12 rule; an item
   * with no punches at all is never treated as complete).
   */
  isComplete(item: AssignedEquipment): boolean {
    const next = (item.next_punch || '').trim().toLowerCase();
    const count = this.punchCount(item);
    return count >= PUNCH_SEQUENCE.length || next === 'completed' || (!next && count > 0);
  }

  nextPunch(item: AssignedEquipment): PunchType | null {
    if (this.isComplete(item)) return null;
    const fromServer = PUNCH_SEQUENCE.find(
      (p) => p.toLowerCase() === (item.next_punch || '').trim().toLowerCase(),
    );
    return fromServer || PUNCH_SEQUENCE[Math.min(this.punchCount(item), PUNCH_SEQUENCE.length - 1)];
  }

  stageState(item: AssignedEquipment, stage: PunchType): 'done' | 'next' | 'open' {
    if (this.punchFor(item, stage)) return 'done';
    return this.nextPunch(item) === stage ? 'next' : 'open';
  }

  /** Any status can be chosen; the backend validates the order. */
  selectPunch(stage: PunchType): void {
    if (this.punching) return;
    const changed = this.selectedPunch !== stage;
    this.selectedPunch = stage;
    this.confirmManual = false;
    this.scannerOpen = false;
    // On small screens the "Record punch" step sits below the list — bring it into view.
    if (changed && typeof document !== 'undefined') {
      setTimeout(() =>
        document.getElementById('punch-box')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
      );
    }
  }

  /** Latest punch of a given type, from history if loaded, else from the list item. */
  punchFor(item: AssignedEquipment, stage: PunchType): EquipmentPunch | undefined {
    const source = this.selected === item && this.history.length ? this.history : item.punches || [];
    return [...source].reverse().find((p) => (p.punch_type || '').toLowerCase() === stage.toLowerCase());
  }

  /** Badge text: progress instead of a static "ASSIGNED" (UAT D-22). */
  progressLabel(item: AssignedEquipment): string {
    if (this.isComplete(item)) return 'Completed';
    const count = this.punchCount(item);
    if (count === 0) return statusLabel(item.assignment_status, 'Assigned');
    return `Next: ${this.nextPunch(item)}`;
  }

  progressClass(item: AssignedEquipment): string {
    if (this.isComplete(item)) return 'completed';
    return this.punchCount(item) ? 'in-transit' : 'assigned';
  }

  // ------------------------------------------------------------------
  // Detail dialog
  // ------------------------------------------------------------------

  open(item: AssignedEquipment): void {
    this.selected = item;
    this.selectedPunch = this.nextPunch(item);
    this.confirmManual = false;
    this.loadHistory();
  }

  close(): void {
    if (this.punching) return;
    this.selected = null;
    this.selectedPunch = null;
    this.history = [];
    this.confirmManual = false;
    this.scannerOpen = false;
  }

  loadHistory(): void {
    const item = this.selected;
    if (!item || !this.event) return;
    this.historyLoading = true;
    this.historyError = '';
    this.api
      .getEquipmentPunchHistory(this.event.event_team_id, item.equipment_id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rows) => {
          const row =
            rows.find((r) => r.event_equipment_assignment_id === item.event_equipment_assignment_id) ||
            rows.find((r) => r.equipment_id === item.equipment_id) ||
            rows[0];
          this.history = row?.punches || [];
          if (row?.next_punch !== undefined && this.selected) {
            this.selected = { ...this.selected, next_punch: row.next_punch, punches: row.punches || this.selected.punches };
          }
          if (!this.selectedPunch && this.selected) this.selectedPunch = this.nextPunch(this.selected);
          this.historyLoading = false;
        },
        error: (err) => {
          this.historyError = apiErrorMessage(err, 'Could not load the punch history.');
          this.historyLoading = false;
        },
      });
  }

  // ------------------------------------------------------------------
  // Punching
  // ------------------------------------------------------------------

  startManual(): void {
    if (this.selected && this.selectedPunch) this.confirmManual = true;
  }

  async manualPunch(): Promise<void> {
    const item = this.selected;
    const punch = this.selectedPunch;
    if (!item || !punch || this.punching) return;
    this.punching = true;
    const loc = await this.locator.resolveOrFallback();
    this.send(
      this.api.manualPunchEquipment({
        punch_type: punch,
        latitude: loc.latitude,
        longitude: loc.longitude,
        geo_location: loc.label,
        event_equipment_assignment_id: item.event_equipment_assignment_id,
      }),
      'Status Updated Successfully',
      loc.available,
    );
  }

  startScan(): void {
    if (this.selected && this.selectedPunch) this.scannerOpen = true;
  }

 async onScanned(code: string): Promise<void> {
    const item = this.selected;
    const punch = this.selectedPunch;
    if (!item || !punch || this.punching || !this.event) return;

    const expected = (item.barcode_value || '').trim().toLowerCase();
    if (expected && code.trim().toLowerCase() !== expected) {
      this.toast.add({
        severity: 'error',
        summary: 'Verification Failed',
        detail: `This code doesn’t belong to ${item.equipment_name || 'this item'}. Scan the barcode on this item.`,
      });
      this.scanner?.resume();
      return;
    }

    this.punching = true;
    const loc = await this.locator.resolveOrFallback();
    this.send(
      this.api.scanBarcodeAndPunchEquipment({
        punch_type: punch,
        latitude: loc.latitude,
        longitude: loc.longitude,
        geo_location: loc.label,
        barcode_value: code,
        event_equipment_assignment_id: item.event_equipment_assignment_id, // <-- Use this instead of event_id
      }),
      'Barcode Verified & Status Updated',
      loc.available,
    );
  }

  private send(call: Observable<unknown>, successText: string, hadLocation: boolean): void {
    call.pipe(finalize(() => (this.punching = false))).subscribe({
      next: () => {
        this.confirmManual = false;
        this.scannerOpen = false;
        this.selectedPunch = null; // re-selected as the new next punch once history reloads
        this.toast.add({
          severity: 'success',
          summary: 'Punch saved',
          detail: hadLocation ? successText : `${successText} (location unavailable — saved without GPS)`,
        });
        this.load();
        this.loadHistory();
      },
      error: (err) => {
        // Shows the server's own message, e.g. "Office Check Out already recorded".
        this.confirmManual = false;
        this.toast.add({
          severity: 'error',
          summary: 'Punch not saved',
          detail: apiErrorMessage(err, 'Verification Failed'),
          life: 6000,
        });
        this.scanner?.resume();
      },
    });
  }

  trackItem(_: number, i: AssignedEquipment): string {
    return i.event_equipment_assignment_id;
  }
}
