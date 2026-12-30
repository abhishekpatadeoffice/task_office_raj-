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

import { FormsModule } from '@angular/forms';
import { MeModalComponent } from './me-modal.component';

declare const BarcodeDetector: any;

type ScanState = 'starting' | 'scanning' | 'no-camera' | 'unsupported';

/**
 * Barcode / QR scanner for equipment punches.
 *
 * - Uses the browser's built-in BarcodeDetector with the camera where it
 *   exists (Chrome / Edge on Android, ChromeOS and macOS, Samsung Internet).
 * - Torch and camera switch are offered when the device supports them.
 * - Fallbacks that always work: a text box that accepts typed codes and
 *   USB / Bluetooth barcode scanners (they type the code + Enter), and
 *   "scan from a photo" where BarcodeDetector exists but live video doesn't.
 */
@Component({
    selector: 'me-barcode-scanner',
    imports: [FormsModule, MeModalComponent],
    styleUrls: ['./my-events.shared.css'],
    template: `
    <me-modal [title]="title" [subtitle]="subtitle" [wide]="true" [locked]="busy" (closed)="close()">
      @if (state === 'starting' || state === 'scanning') {
        <div class="scan-stage">
          <video #video autoplay playsinline muted aria-label="Camera preview for scanning"></video>
          <div class="scan-frame" aria-hidden="true"></div>
          <div class="scan-status" role="status">
            @if (state === 'starting') {
              <i class="pi pi-spin pi-spinner" aria-hidden="true"></i> Starting camera…
            }
            @if (state === 'scanning') {
              Point the camera at the barcode or QR code
            }
          </div>
        </div>
      }
    
      @if (state === 'scanning') {
        <div class="scan-tools">
          @if (torchSupported) {
            <button
              type="button"
              class="me-btn me-btn-outline"
              [attr.aria-pressed]="torchOn"
              (click)="toggleTorch()"
              >
              <i class="pi pi-bolt" aria-hidden="true"></i> {{ torchOn ? 'Torch off' : 'Torch on' }}
            </button>
          }
          @if (canSwitch) {
            <button type="button" class="me-btn me-btn-outline" (click)="switchCamera()">
              <i class="pi pi-refresh" aria-hidden="true"></i> Switch camera
            </button>
          }
        </div>
      }
    
      @if (state === 'unsupported' || state === 'no-camera') {
        <div class="me-alert warning" role="alert">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <div class="me-alert-body">{{ notice }}</div>
        </div>
      }
    
      <form class="manual-entry" (ngSubmit)="submitTyped()">
        <div class="me-field">
          <label for="scan-code">Barcode / QR value</label>
          <div class="me-row">
            <input
              id="scan-code"
              name="code"
              class="me-input"
              [(ngModel)]="typed"
              autocomplete="off"
              autocapitalize="characters"
              placeholder="Type the code or use a handheld scanner"
              [disabled]="busy"
              />
              <button type="submit" class="me-btn me-btn-primary" [disabled]="!typed.trim() || busy">
                Verify
              </button>
            </div>
            <span class="me-hint">Handheld USB / Bluetooth scanners work here: scan with the cursor in this box.</span>
          </div>
    
          @if (detectorAvailable) {
            <label class="me-btn me-btn-outline photo-scan">
              <i class="pi pi-image" aria-hidden="true"></i> Scan from a photo
              <input type="file" accept="image/*" capture="environment" class="me-sr-only" (change)="scanFile($event)" />
            </label>
          }
        </form>
      </me-modal>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [
        `
      .scan-stage {
        position: relative;
        background: #111827;
        border-radius: 14px;
        overflow: hidden;
        aspect-ratio: 4 / 3;
        max-height: 55vh;
        width: 100%;
      }
      video {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .scan-frame {
        position: absolute;
        left: 12%;
        right: 12%;
        top: 22%;
        bottom: 22%;
        border: 3px solid rgba(167, 139, 250, 0.95);
        border-radius: 14px;
        box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.35);
      }
      .scan-status {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 10px;
        text-align: center;
        color: #fff;
        font-size: 13px;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
      }
      .scan-tools {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        margin: 12px 0 4px;
      }
      .manual-entry {
        margin-top: 14px;
      }
      .manual-entry .me-row {
        flex-wrap: nowrap;
      }
      .manual-entry .me-input {
        flex: 1;
        min-width: 0;
      }
    `,
    ]
})
export class BarcodeScannerComponent implements AfterViewInit, OnDestroy {
  @Input() title = 'Scan barcode / QR';
  @Input() subtitle = '';
  /** Disables input while the parent verifies a code with the server. */
  @Input() busy = false;
  @Output() scanned = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;

  state: ScanState = 'starting';
  notice = '';
  typed = '';
  torchSupported = false;
  torchOn = false;
  canSwitch = false;
  readonly detectorAvailable = typeof window !== 'undefined' && 'BarcodeDetector' in window;

  private facing: 'environment' | 'user' = 'environment';
  private stream: MediaStream | null = null;
  private detector: any = null;
  private loopHandle: any = null;
  private lastValue = '';

  ngAfterViewInit(): void {
    this.start();
  }

  ngOnDestroy(): void {
    this.stop();
  }

  async start(): Promise<void> {
    this.stop();
    if (!this.detectorAvailable) {
      this.state = 'unsupported';
      this.notice =
        'Live camera scanning isn’t available in this browser (it works in Chrome or Edge on Android). Type the code printed under the barcode, or use a handheld scanner, below.';
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      this.state = 'no-camera';
      this.notice = 'The camera can’t be opened on this page. Type the code below or scan from a photo.';
      return;
    }
    this.state = 'starting';
    try {
      this.detector = new BarcodeDetector();
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: this.facing },
        audio: false,
      });
      const track = this.stream.getVideoTracks()[0];
      const caps: any = (track as any).getCapabilities?.() || {};
      this.torchSupported = !!caps.torch;
      this.torchOn = false;
      const devices = await navigator.mediaDevices.enumerateDevices();
      this.canSwitch = devices.filter((d) => d.kind === 'videoinput').length > 1;

      setTimeout(async () => {
        const el = this.video?.nativeElement;
        if (!el || !this.stream) return;
        el.srcObject = this.stream;
        try {
          await el.play();
        } catch {
          /* muted autoplay */
        }
        this.state = 'scanning';
        this.loop();
      });
    } catch (err: any) {
      this.stop();
      this.state = 'no-camera';
      this.notice =
        err?.name === 'NotAllowedError'
          ? 'Camera permission required. Allow the camera in your browser’s site settings and reopen the scanner — or type the code below.'
          : 'No usable camera was found. Type the code below or scan from a photo.';
    }
  }

  async toggleTorch(): Promise<void> {
    const track = this.stream?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !this.torchOn } as any] });
      this.torchOn = !this.torchOn;
    } catch {
      this.torchSupported = false;
    }
  }

  switchCamera(): void {
    this.facing = this.facing === 'environment' ? 'user' : 'environment';
    this.start();
  }

  submitTyped(): void {
    const code = this.typed.trim();
    if (code && !this.busy) this.scanned.emit(code);
  }

  async scanFile(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.detectorAvailable) return;
    try {
      const bitmap = await createImageBitmap(file);
      const codes = await new BarcodeDetector().detect(bitmap);
      if (codes?.length) {
        this.typed = codes[0].rawValue;
        this.scanned.emit(codes[0].rawValue);
      } else {
        this.notice = 'No barcode was found in that photo. Try again closer, or type the code.';
        this.state = this.state === 'scanning' ? 'scanning' : 'no-camera';
      }
    } catch {
      this.notice = 'That photo could not be read. Type the code instead.';
    }
  }

  close(): void {
    this.stop();
    this.closed.emit();
  }

  /** Lets the parent re-arm the scanner after a failed verification. */
  resume(): void {
    this.lastValue = '';
  }

  private loop(): void {
    const el = this.video?.nativeElement;
    if (!el || !this.detector || this.state !== 'scanning') return;
    this.loopHandle = setTimeout(async () => {
      try {
        if (!this.busy && el.readyState >= 2) {
          const codes = await this.detector.detect(el);
          const value: string | undefined = codes?.[0]?.rawValue;
          if (value && value !== this.lastValue) {
            this.lastValue = value;
            this.typed = value;
            if (navigator.vibrate) navigator.vibrate(60);
            this.scanned.emit(value);
          }
        }
      } catch {
        /* a frame failed to decode — keep scanning */
      }
      this.loop();
    }, 250);
  }

  private stop(): void {
    clearTimeout(this.loopHandle);
    this.loopHandle = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
