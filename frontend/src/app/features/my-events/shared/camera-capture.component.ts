import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';

import { MeModalComponent } from './me-modal.component';

type CameraState = 'starting' | 'live' | 'error';

/**
 * Takes one photo with the browser camera (getUserMedia).
 *
 * If the camera can't be used (permission denied, no camera, plain-HTTP
 * page, unsupported browser) the user gets a clear message plus a file
 * picker. On phones that picker opens the native camera directly
 * (`capture` attribute), so the flow still works.
 */
@Component({
    selector: 'me-camera-capture',
    imports: [MeModalComponent],
    styleUrls: ['./my-events.shared.css'],
    template: `
    <me-modal [title]="title" [subtitle]="subtitle" [wide]="true" (closed)="close()">
      @if (state !== 'error') {
        <div class="camera-stage">
          <video
            #video
            autoplay
            playsinline
            muted
            [class.mirror]="facing === 'user'"
            [attr.aria-label]="'Live camera preview'"
          ></video>
          @if (state === 'starting') {
            <div class="camera-overlay">
              <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
              <span>Starting camera…</span>
            </div>
          }
        </div>
      }
    
      @if (state === 'error') {
        <div class="me-alert warning" role="alert">
          <i class="pi pi-camera" aria-hidden="true"></i>
          <div class="me-alert-body">
            <strong>Camera permission required</strong>
            <div>{{ errorMessage }}</div>
          </div>
        </div>
      }
    
      <div class="me-modal-footer camera-actions">
        <label class="me-btn me-btn-outline file-btn">
          <i class="pi pi-upload" aria-hidden="true"></i>
          {{ state === 'error' ? 'Take or choose photo' : 'Choose from device' }}
          <input
            type="file"
            accept="image/*"
            [attr.capture]="facing"
            class="me-sr-only"
            (change)="onFile($event)"
            />
          </label>
          @if (state === 'live' && canSwitch) {
            <button
              type="button"
              class="me-btn me-btn-outline"
              (click)="switchCamera()"
              >
              <i class="pi pi-refresh" aria-hidden="true"></i> Switch camera
            </button>
          }
          @if (state === 'error') {
            <button type="button" class="me-btn me-btn-outline" (click)="start()">
              <i class="pi pi-replay" aria-hidden="true"></i> Try camera again
            </button>
          }
          <button
            type="button"
            class="me-btn me-btn-primary"
            [disabled]="state !== 'live'"
            (click)="capture()"
            >
            <i class="pi pi-camera" aria-hidden="true"></i> Capture
          </button>
        </div>
      </me-modal>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [
        `
      .camera-stage {
        position: relative;
        background: #111827;
        border-radius: 14px;
        overflow: hidden;
        aspect-ratio: 4 / 3;
        max-height: 60vh;
        width: 100%;
      }
      video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      video.mirror {
        transform: scaleX(-1);
      }
      .camera-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        color: #e5e7eb;
        font-size: 14px;
      }
      .camera-overlay i {
        font-size: 28px;
      }
      .file-btn {
        position: relative;
      }
      .camera-actions {
        justify-content: space-between;
      }
    `,
    ]
})
export class CameraCaptureComponent implements AfterViewInit, OnDestroy {
  @Input() title = 'Capture photo';
  @Input() subtitle = '';
  /** 'user' = front camera (selfie), 'environment' = back camera. */
  @Input() facing: 'user' | 'environment' = 'user';
  /** File name prefix, e.g. "checkin" → checkin_1760600000000.jpg */
  @Input() filePrefix = 'photo';

  @Output() captured = new EventEmitter<File>();
  @Output() closed = new EventEmitter<void>();

  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;

  state: CameraState = 'starting';
  errorMessage = '';
  canSwitch = false;
  private stream: MediaStream | null = null;

  ngAfterViewInit(): void {
    this.start();
  }

  ngOnDestroy(): void {
    this.stop();
  }

  async start(): Promise<void> {
    this.stop();
    this.state = 'starting';
    if (!window.isSecureContext) {
      return this.fail('The camera only works when the app is opened over HTTPS. You can still take or choose a photo with the button below.');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      return this.fail('This browser cannot open the camera here. Use the button below to take or choose a photo.');
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      // Wait one tick so the <video> exists after a retry from the error state.
      setTimeout(async () => {
        const el = this.video?.nativeElement;
        if (!el || !this.stream) return;
        el.srcObject = this.stream;
        try {
          await el.play();
        } catch {
          /* autoplay is allowed because the stream is muted */
        }
        this.state = 'live';
      });
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.canSwitch = devices.filter((d) => d.kind === 'videoinput').length > 1;
    } catch (err: any) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        this.fail('Camera access is blocked. Allow the camera in your browser’s site settings (the icon next to the address bar), then try again — or take/choose a photo with the button below.');
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        this.fail('No camera was found on this device. Choose a photo with the button below.');
      } else if (name === 'NotReadableError') {
        this.fail('The camera is being used by another app. Close it and try again, or choose a photo below.');
      } else {
        this.fail('The camera could not be started. Take or choose a photo with the button below.');
      }
    }
  }

  switchCamera(): void {
    this.facing = this.facing === 'user' ? 'environment' : 'user';
    this.start();
  }

  capture(): void {
    const el = this.video?.nativeElement;
    if (!el || !el.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = el.videoWidth;
    canvas.height = el.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (this.facing === 'user') {
      // Save the selfie the way the user saw it in the mirrored preview.
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `${this.filePrefix}_${Date.now()}.jpg`, { type: 'image/jpeg' });
        this.stop();
        this.captured.emit(file);
      },
      'image/jpeg',
      0.88,
    );
  }

  onFile(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.errorMessage = 'Please choose an image file.';
      this.state = 'error';
      return;
    }
    this.stop();
    this.captured.emit(file);
  }

  close(): void {
    this.stop();
    this.closed.emit();
  }

  private fail(message: string): void {
    this.stop();
    this.errorMessage = message;
    this.state = 'error';
  }

  private stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
