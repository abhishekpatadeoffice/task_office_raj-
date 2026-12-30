import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { firstValueFrom } from 'rxjs';
import { EventPageBase } from '../core/event-page.base';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import {
  DataTransfer,
  SHOOT_TYPES,
  STORAGE_STAGES,
  ScheduleUserWithChips,
} from '../core/my-events.models';
import {
  DATA_SIZE_UNITS,
  DataSizeUnit,
  formatDataSize,
  formatDate,
  formatDateTime,
  splitGb,
  statusKey,
  statusLabel,
  toGb,
} from '../core/my-events.format';
import { EventSummaryCardComponent } from '../shared/event-summary-card.component';
import { EventPageStatesComponent } from '../shared/event-page-states.component';
import { MeModalComponent } from '../shared/me-modal.component';

/**
 * `transfer_status` sent with A18 / A19. The mobile app always sends
 * "Completed" (UAT D-18) and no other value is documented, so the web keeps
 * it; the cards show real stage progress next to the server status. Change
 * this once the backend confirms a value for partially-copied chips.
 */
const TRANSFER_STATUS = 'Completed';

interface ChipOption {
  value: string; // event_equipment_assignment_id
  label: string;
  /** Transfer already recorded for this chip (A17 live field). */
  existingTransferId: string | null;
}

/**
 * Chip data transfer (UAT 4.11): A16 list, A17 people + chips,
 * A18 create, A19 update.
 *
 * The API records one storage `stage` per call. When several new storages
 * are ticked, the web creates the transfer with the first one and adds the
 * rest with A19 one by one, so every selected storage is saved (the mobile
 * app only sends the first).
 */
@Component({
    selector: 'app-chip-transfer',
    imports: [
        CommonModule,
        FormsModule,
        RouterModule,
        ToastModule,
        EventSummaryCardComponent,
        EventPageStatesComponent,
        MeModalComponent,
    ],
    providers: [MessageService],
    templateUrl: './chip-transfer.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './chip-transfer.component.css']
})
export class ChipTransferComponent extends EventPageBase implements OnInit {
  private api = inject(MyEventsApiService);
  private toast = inject(MessageService);

  transfers: DataTransfer[] = [];
  loading = true;
  error = '';

  // People + chips (A17)
  people: ScheduleUserWithChips[] = [];
  peopleLoading = false;
  peopleError = '';

  // Form
  formOpen = false;
  editing: DataTransfer | null = null;
  form = {
    userId: '',
    chipId: '',
    shootType: 'Photo',
    storages: [] as string[],
    dataSize: '',
    sizeUnit: 'GB' as DataSizeUnit,
    notes: '',
  };
  readonly sizeUnits = DATA_SIZE_UNITS;
  readonly formatDataSize = formatDataSize;
  submitted = false;
  saving = false;
  saveProgress = '';

  success: { device: string; stages: string[] } | null = null;

  readonly shootTypes = SHOOT_TYPES;
  readonly storageStages = STORAGE_STAGES;
  readonly formatDate = formatDate;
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
    if (!this.event) return;
    this.loading = true;
    this.error = '';
    this.api
      .getDataTransfers(this.event.event_schedule_id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (list) => {
          this.transfers = list;
          this.loading = false;
        },
        error: (err) => {
          this.error = apiErrorMessage(err, 'Could not load chip transfers.');
          this.loading = false;
        },
      });
  }

  loadPeople(): void {
    if (!this.event) return;
    this.peopleLoading = true;
    this.peopleError = '';
    this.api
      .getScheduleUsersWithChips(this.event.event_schedule_id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (people) => {
          this.people = people.filter((p) => (p.equipment || []).length);
          this.peopleLoading = false;
          // Pre-select the person when there is only one.
          if (!this.editing && !this.form.userId && this.people.length === 1) {
            this.form.userId = String(this.people[0].user_id);
          }
        },
        error: (err) => {
          // UAT D-20: tell the user instead of leaving Transfer silently disabled.
          this.peopleError = apiErrorMessage(err, 'Could not load people and chips.');
          this.peopleLoading = false;
        },
      });
  }

  // ------------------------------------------------------------------
  // Stage helpers
  // ------------------------------------------------------------------

  completedStages(t: DataTransfer | null): string[] {
    return (t?.stages || [])
      .filter((s) => statusKey(s.stage_status) === 'completed')
      .map((s) => s.transfer_stage);
  }

  stageDone(t: DataTransfer, value: string): boolean {
    return this.completedStages(t).some((s) => s.toLowerCase() === value.toLowerCase());
  }

  stageInfo(t: DataTransfer, value: string) {
    return (t.stages || []).find((s) => s.transfer_stage.toLowerCase() === value.toLowerCase());
  }

  isLocked(value: string): boolean {
    return !!this.editing && this.stageDone(this.editing, value);
  }

  isStorageSelected(value: string): boolean {
    return this.isLocked(value) || this.form.storages.includes(value);
  }

  toggleStorage(value: string): void {
    if (this.isLocked(value) || this.saving) return;
    this.form.storages = this.form.storages.includes(value)
      ? this.form.storages.filter((s) => s !== value)
      : [...this.form.storages, value];
  }

  /** Storages ticked in this edit that aren't saved yet, in the standard order. */
  get newStages(): string[] {
    return this.storageStages
      .map((s) => s.value as string)
      .filter((v) => this.form.storages.includes(v) && !this.isLocked(v));
  }

  stagesProgress(t: DataTransfer): string {
    return `${this.completedStages(t).length} of ${this.storageStages.length} storages`;
  }

  // ------------------------------------------------------------------
  // Form
  // ------------------------------------------------------------------

  get chipOptions(): ChipOption[] {
    const person = this.people.find((p) => String(p.user_id) === this.form.userId);
    return (person?.equipment || []).map((c) => ({
      value: String(c.event_equipment_assignment_id),
      label: c.equipment_name,
      existingTransferId: c.data_transfer_id != null ? String(c.data_transfer_id) : null,
    }));
  }

  /** Transfer that already exists for the selected chip, so the user can edit it instead of duplicating. */
  get existingForChip(): DataTransfer | null {
    const chip = this.chipOptions.find((c) => c.value === this.form.chipId);
    const byId = chip?.existingTransferId
      ? this.transfers.find((t) => String(t.data_transfer_id) === chip.existingTransferId)
      : undefined;
    return (
      byId ||
      this.transfers.find((t) => String(t.event_equipment_assignment_id) === this.form.chipId) ||
      null
    );
  }

  onPersonChange(): void {
    // Chip list depends on the person (TC-CDT-02).
    if (!this.chipOptions.some((c) => c.value === this.form.chipId)) this.form.chipId = '';
    if (this.chipOptions.length === 1) this.form.chipId = this.chipOptions[0].value;
  }

  openCreate(): void {
    this.editing = null;
    this.form = { userId: '', chipId: '', shootType: 'Photo', storages: [], dataSize: '', sizeUnit: 'GB', notes: '' };
    this.submitted = false;
    this.formOpen = true;
    this.loadPeople();
  }

  openEdit(t: DataTransfer): void {
    this.editing = t;
    const size = splitGb(t.data_size_gb);
    this.form = {
      userId: String(t.user_id || ''),
      chipId: String(t.event_equipment_assignment_id || ''),
      shootType: SHOOT_TYPES.find((s) => s.toLowerCase() === (t.data_type || '').toLowerCase()) || 'Photo',
      storages: [],
      // Shown in the most readable unit, e.g. 0.5 GB → 512 MB.
      dataSize: size ? String(size.value) : '',
      sizeUnit: size?.unit || 'GB',
      notes: t.remarks || '',
    };
    this.submitted = false;
    this.formOpen = true;
  }

  closeForm(): void {
    if (this.saving) return;
    this.formOpen = false;
    this.editing = null;
  }

  get sizeNumber(): number {
    const n = Number(String(this.form.dataSize).replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
  }

  /** Entered size converted to GB — the unit the API stores (`data_size_gb`). */
  get sizeGb(): number {
    return Number.isFinite(this.sizeNumber) ? toGb(this.sizeNumber, this.form.sizeUnit) : NaN;
  }

  get errors() {
    return {
      chip: !this.editing && !this.form.chipId ? 'Please select a Chip' : '',
      size: !String(this.form.dataSize).trim()
        ? 'Please enter Data Size'
        : !(this.sizeNumber > 0) || !(this.sizeGb > 0)
          ? 'Enter a size greater than 0, e.g. 42.5'
          : this.sizeGb > 100000
            ? 'Size is too large — check the value and unit (MB / GB / TB)'
            : '',
      storage: !this.newStages.length
        ? this.editing
          ? 'Select a storage that hasn’t been copied yet'
          : 'Select at least one storage type'
        : '',
    };
  }

  get isValid(): boolean {
    const e = this.errors;
    return !e.chip && !e.size && !e.storage;
  }

  /** Blocks "e", "+", "-" in the numeric field (TC-CDT-07). */
  onSizeKey(e: KeyboardEvent): void {
    if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault();
  }

  async save(): Promise<void> {
    this.submitted = true;
    if (!this.isValid) {
      const e = this.errors;
      this.toast.add({ severity: 'warn', summary: 'Check the form', detail: e.chip || e.size || e.storage });
      return;
    }
    if (this.saving) return;
    this.saving = true;

    const stages = this.newStages;
    const base = {
      data_type: this.form.shootType,
      data_size_gb: this.sizeGb, // MB / TB converted to GB
      transfer_status: TRANSFER_STATUS,
      remarks: this.form.notes.trim(),
    };
    const device = this.editing?.equipment_name || this.chipOptions.find((c) => c.value === this.form.chipId)?.label || 'Chip';
    const saved: string[] = [];

    try {
      let transferId = this.editing ? Number(this.editing.data_transfer_id) : NaN;
      let remaining = stages;

      if (!this.editing) {
        this.saveProgress = `Saving ${stages[0]}…`;
        const res = await firstValueFrom(
          this.api.createDataTransfer({
            ...base,
            event_equipment_assignment_id: Number(this.form.chipId),
            stage: stages[0],
          }),
        );
        saved.push(stages[0]);
        transferId = Number(res.transfer_id ?? (res.data as any)?.transfer_id ?? (res.data as any)?.data_transfer_id);
        remaining = stages.slice(1);
        if (remaining.length && !Number.isFinite(transferId)) {
          throw new Error(`${stages[0]} saved, but the server didn’t return the transfer id, so the other storages weren’t added. Edit the transfer to add them.`);
        }
      }

      for (const stage of remaining) {
        this.saveProgress = `Saving ${stage}…`;
        await firstValueFrom(this.api.updateDataTransfer({ ...base, data_transfer_id: transferId, stage }));
        saved.push(stage);
      }

      this.formOpen = false;
      this.editing = null;
      this.success = { device, stages: saved };
    } catch (err) {
      const detail = apiErrorMessage(err, 'Transfer could not be saved.');
      this.toast.add({
        severity: 'error',
        summary: saved.length ? 'Partly saved' : 'Transfer failed',
        detail: saved.length ? `Saved: ${saved.join(', ')}. ${detail}` : detail,
        life: 8000,
      });
      if (saved.length) {
        this.formOpen = false;
        this.editing = null;
      }
    } finally {
      this.saving = false;
      this.saveProgress = '';
      this.load();
    }
  }

  trackTransfer(_: number, t: DataTransfer): string {
    return t.data_transfer_id;
  }
}
