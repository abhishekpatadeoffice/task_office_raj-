import { Component, OnDestroy, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { HttpEventType } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { Subscription } from 'rxjs';
import { EventPageBase } from '../core/event-page.base';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import { DeviceLocationService } from '../core/device-location.service';
import { EventMedia } from '../core/my-events.models';
import { apiLocalIso, formatDateTime, isTruthyFlag, joinPlace } from '../core/my-events.format';
import { EventSummaryCardComponent } from '../shared/event-summary-card.component';
import { EventPageStatesComponent } from '../shared/event-page-states.component';
import { MeModalComponent } from '../shared/me-modal.component';
import { CameraCaptureComponent } from '../shared/camera-capture.component';

interface PickedPhoto {
  id: number;
  file: File;
  url: string;
  selected: boolean;
}

/** 25 MB per photo — keeps a phone upload from failing half-way on a huge file. */
const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

/**
 * Event photo upload (UAT 4.12), only for events with `is_group_photo`.
 * A20 gallery; pick from device (multi-select) or capture with the camera;
 * A21 uploads only the selected photos (repeated `media_files`) with
 * location, capture time and event_team_id, showing progress.
 */
@Component({
    selector: 'app-event-photos',
    imports: [
        CommonModule,
        RouterModule,
        ToastModule,
        EventSummaryCardComponent,
        EventPageStatesComponent,
        MeModalComponent,
        CameraCaptureComponent,
    ],
    providers: [MessageService],
    templateUrl: './event-photos.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './event-photos.component.css']
})
export class EventPhotosComponent extends EventPageBase implements OnInit, OnDestroy {
  private api = inject(MyEventsApiService);
  private locator = inject(DeviceLocationService);
  private toast = inject(MessageService);

  allowed = true;

  media: EventMedia[] = [];
  mediaLoading = true;
  mediaError = '';
  preview: EventMedia | null = null;

  picked: PickedPhoto[] = [];
  private nextId = 1;
  cameraOpen = false;

  uploading = false;
  progress = 0;
  private uploadSub?: Subscription;

  readonly formatDateTime = formatDateTime;
  readonly joinPlace = joinPlace;

  ngOnInit(): void {
    this.initEvent();
  }

  ngOnDestroy(): void {
    this.uploadSub?.unsubscribe();
    this.picked.forEach((p) => URL.revokeObjectURL(p.url));
  }

  protected onEventLoaded(): void {
    this.allowed = isTruthyFlag(this.event?.is_group_photo);
    if (this.allowed) this.loadMedia();
  }

  loadMedia(): void {
    if (!this.event) return;
    this.mediaLoading = true;
    this.mediaError = '';
    this.api
      .getEventMedia(this.event.event_team_id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (m) => {
          // Live API sends `status: true`; the UAT sample shows "active".
          this.media = m.filter((x) => {
            const s: unknown = x.status;
            return s == null || s === true || String(s).toLowerCase() === 'active' || String(s).toLowerCase() === 'true';
          });
          this.mediaLoading = false;
        },
        error: (err) => {
          this.mediaError = apiErrorMessage(err, 'Could not load uploaded photos.');
          this.mediaLoading = false;
        },
      });
  }

  src(m: EventMedia): string {
    return this.api.fileUrl(m.file_url);
  }

  // ------------------------------------------------------------------
  // Picking
  // ------------------------------------------------------------------

  onFiles(e: Event): void {
    const input = e.target as HTMLInputElement;
    const files = Array.from(input.files || []);
    input.value = '';
    this.addFiles(files);
  }

  onCaptured(file: File): void {
    this.cameraOpen = false;
    this.addFiles([file]);
  }

  private addFiles(files: File[]): void {
    let skipped = 0;
    for (const file of files) {
      if (!file.type.startsWith('image/') || file.size > MAX_PHOTO_BYTES) {
        skipped++;
        continue;
      }
      this.picked.push({ id: this.nextId++, file, url: URL.createObjectURL(file), selected: true });
    }
    if (skipped) {
      this.toast.add({
        severity: 'warn',
        summary: 'Some files skipped',
        detail: `${skipped} file(s) were not images or were larger than 25 MB.`,
      });
    }
  }

  toggle(p: PickedPhoto): void {
    if (!this.uploading) p.selected = !p.selected;
  }

  remove(p: PickedPhoto): void {
    if (this.uploading) return;
    URL.revokeObjectURL(p.url);
    this.picked = this.picked.filter((x) => x.id !== p.id);
  }

  get selectedPhotos(): PickedPhoto[] {
    return this.picked.filter((p) => p.selected);
  }

  get selectedBytes(): string {
    const mb = this.selectedPhotos.reduce((s, p) => s + p.file.size, 0) / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(mb * 1024))} KB`;
  }

  setAll(selected: boolean): void {
    if (!this.uploading) this.picked.forEach((p) => (p.selected = selected));
  }

  // ------------------------------------------------------------------
  // Upload
  // ------------------------------------------------------------------

  async upload(): Promise<void> {
    if (this.uploading || !this.event) return;
    const chosen = this.selectedPhotos;
    if (!chosen.length) {
      this.toast.add({ severity: 'warn', summary: 'Nothing selected', detail: 'Please select images' });
      return;
    }
    this.uploading = true;
    this.progress = 0;

    const loc = await this.locator.resolveOrFallback();
    this.uploadSub = this.api
      .uploadEventMedia({
        files: chosen.map((p) => p.file),
        latitude: loc.latitude,
        longitude: loc.longitude,
        geo_location: loc.label,
        captured_at: apiLocalIso(new Date()),
        event_team_id: this.event.event_team_id,
      })
      .subscribe({
        next: (ev) => {
          if (ev.type === HttpEventType.UploadProgress && ev.total) {
            this.progress = Math.round((100 * ev.loaded) / ev.total);
          } else if (ev.type === HttpEventType.Response) {
            const body: any = ev.body;
            if (body && body.status === false) {
              this.fail(body.message || 'Upload failed.');
              return;
            }
            this.uploading = false;
            this.progress = 100;
            const ids = new Set(chosen.map((c) => c.id));
            chosen.forEach((c) => URL.revokeObjectURL(c.url));
            this.picked = this.picked.filter((p) => !ids.has(p.id));
            this.toast.add({
              severity: 'success',
              summary: 'Upload Success',
              detail: `${chosen.length} photo${chosen.length > 1 ? 's' : ''} uploaded${loc.available ? '' : ' (without location — it was unavailable)'}.`,
            });
            this.loadMedia();
          }
        },
        error: (err) => this.fail(apiErrorMessage(err, 'Upload failed. Please try again.')),
      });
  }

  cancelUpload(): void {
    this.uploadSub?.unsubscribe();
    this.uploading = false;
    this.progress = 0;
    this.toast.add({ severity: 'info', summary: 'Upload cancelled', detail: 'Your photos are still selected.' });
  }

  private fail(message: string): void {
    this.uploading = false;
    this.progress = 0;
    this.toast.add({ severity: 'error', summary: 'Upload failed', detail: message, life: 7000 });
  }

  trackPicked(_: number, p: PickedPhoto): number {
    return p.id;
  }

  trackMedia(_: number, m: EventMedia): string {
    return m.event_media_id;
  }
}
