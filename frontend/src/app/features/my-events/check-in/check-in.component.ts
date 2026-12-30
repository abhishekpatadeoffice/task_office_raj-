import { Component, OnDestroy, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { finalize } from 'rxjs/operators';
import { EventPageBase } from '../core/event-page.base';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import { DeviceLocationService, LocationError } from '../core/device-location.service';
import { AttendanceRecord, LocationProblem, ResolvedLocation } from '../core/my-events.models';
import { apiDate, apiTime, formatDate, formatTime, joinPlace } from '../core/my-events.format';
import { downscaleImage } from '../core/image.util';
import { EventSummaryCardComponent } from '../shared/event-summary-card.component';
import { EventPageStatesComponent } from '../shared/event-page-states.component';
import { CameraCaptureComponent } from '../shared/camera-capture.component';

type Step = 'loading' | 'details' | 'location' | 'ready' | 'confirm' | 'success';

/**
 * GPS + selfie check-in (UAT 4.8).
 * A5 first: if already checked in, shows Check In Details instead of a
 * second check-in (TC-CHI-09). Otherwise: location → venue/date/time →
 * selfie → confirm → A6 eventCheckIn (multipart) → success → A5 refresh.
 */
@Component({
    selector: 'app-check-in',
    imports: [
        CommonModule,
        RouterModule,
        ToastModule,
        EventSummaryCardComponent,
        EventPageStatesComponent,
        CameraCaptureComponent,
    ],
    providers: [MessageService],
    templateUrl: './check-in.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './check-in.component.css']
})
export class CheckInComponent extends EventPageBase implements OnInit, OnDestroy {
  private api = inject(MyEventsApiService);
  private locator = inject(DeviceLocationService);
  private toast = inject(MessageService);

  step: Step = 'loading';
  attendanceError = '';
  checkIn: AttendanceRecord | null = null;

  locating = false;
  location: ResolvedLocation | null = null;
  locationProblem: LocationProblem | null = null;

  now = new Date();
  private clock: any;

  cameraOpen = false;
  photo: File | null = null;
  photoUrl = '';
  submitting = false;
  successTime = '';
  private redirectTimer: any;

  readonly formatDate = formatDate;
  readonly formatTime = formatTime;
  readonly joinPlace = joinPlace;

  ngOnInit(): void {
    this.clock = setInterval(() => (this.now = new Date()), 1000);
    this.initEvent();
  }

  ngOnDestroy(): void {
    clearInterval(this.clock);
    clearTimeout(this.redirectTimer);
    this.revokePhoto();
  }

  protected onEventLoaded(): void {
    this.loadAttendance();
  }

  loadAttendance(): void {
    this.step = 'loading';
    this.attendanceError = '';
    this.api
      .getEventAttendance(this.assignmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (a) => {
          this.checkIn = a.check_in;
          if (a.check_in) {
            this.step = 'details';
          } else {
            this.step = 'location';
            this.locate();
          }
        },
        error: (err) => {
          this.attendanceError = apiErrorMessage(err, 'Could not check your attendance status.');
        },
      });
  }

  async locate(): Promise<void> {
    this.locating = true;
    this.locationProblem = null;
    try {
      this.location = await this.locator.resolve({ force: true });
      if (this.step === 'location') this.step = 'ready';
    } catch (err) {
      this.location = null;
      this.locationProblem = err instanceof LocationError ? err.problem : 'unavailable';
    } finally {
      this.locating = false;
    }
  }

  get locationHelp(): string {
    return DeviceLocationService.describe(this.locationProblem || 'unavailable');
  }

  openCamera(): void {
    if (!this.location) return;
    this.cameraOpen = true;
  }

  async onPhoto(file: File): Promise<void> {
    this.cameraOpen = false;
    const small = await downscaleImage(file);
    this.revokePhoto();
    // Name matches the mobile app's pattern, e.g. checkin_1760600000000.jpg
    this.photo = new File([small], `checkin_${Date.now()}.${small.type === 'image/png' ? 'png' : 'jpg'}`, {
      type: small.type || 'image/jpeg',
    });
    this.photoUrl = URL.createObjectURL(this.photo);
    this.step = 'confirm';
  }

  retake(): void {
    this.cameraOpen = true;
  }

  confirm(): void {
    if (this.submitting || !this.photo || !this.location || this.checkIn) return;
    const at = new Date();
    this.submitting = true;

    this.api
      .eventCheckIn(
        {
          event_team_assignment_id: String(this.assignmentId),
          geo_location: this.location.area,
          latitude: String(this.location.latitude),
          longitude: String(this.location.longitude),
          city: this.location.city,
          attendance_date: apiDate(at),
          attendance_time: apiTime(at),
        },
        this.photo,
      )
      .pipe(finalize(() => (this.submitting = false)))
      .subscribe({
        next: () => {
          this.successTime = formatTime(apiTime(at));
          this.step = 'success';
          this.toast.add({ severity: 'success', summary: 'Checked in', detail: 'Check In Successfully' });
          // Same as the mobile app: show the success state for 3 s, then back to the hub.
          this.redirectTimer = setTimeout(() => this.backToHub(), 3000);
        },
        error: (err) => {
          this.toast.add({
            severity: 'error',
            summary: 'Check-in failed',
            detail: apiErrorMessage(err, 'Check-in failed. Please try again.'),
            life: 6000,
          });
        },
      });
  }

  photoSrc(record: AttendanceRecord | null): string {
    return this.api.fileUrl(record?.file_url);
  }

  private revokePhoto(): void {
    if (this.photoUrl) URL.revokeObjectURL(this.photoUrl);
    this.photoUrl = '';
  }
}
