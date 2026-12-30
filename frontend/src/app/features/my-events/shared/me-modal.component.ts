import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';


let nextId = 0;

/** Open modals, newest last — only the top one reacts to Escape / Tab. */
const openStack: MeModalComponent[] = [];

/**
 * Lightweight accessible modal used by the My Events screens:
 * role="dialog" + aria-modal, focus moves into the dialog and returns to the
 * opener on close, Escape / backdrop click close it (unless `locked`), Tab is
 * kept inside the dialog. On phones it becomes a bottom sheet.
 */
@Component({
    selector: 'me-modal',
    imports: [],
    styleUrls: ['./my-events.shared.css'],
    template: `
    <div class="me-modal-backdrop" (mousedown)="onBackdrop($event)">
      <div
        #dialog
        class="me-modal"
        [class.wide]="wide"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="titleId"
        tabindex="-1"
        >
        <div class="me-modal-header">
          <div>
            <h2 [id]="titleId">{{ title }}</h2>
            @if (subtitle) {
              <p class="me-hint" style="margin: 4px 0 0">{{ subtitle }}</p>
            }
          </div>
          @if (!locked) {
            <button
              type="button"
              class="me-icon-btn me-back-btn"
              aria-label="Close"
              (click)="closed.emit()"
              >
              <i class="pi pi-times"></i>
            </button>
          }
        </div>
        <ng-content></ng-content>
      </div>
    </div>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [
        `
    `,
    ]
})
export class MeModalComponent implements AfterViewInit, OnDestroy {
  @Input() title = '';
  @Input() subtitle = '';
  @Input() wide = false;
  /** When true (e.g. while a request is running) Escape / backdrop / X do nothing. */
  @Input() locked = false;
  @Output() closed = new EventEmitter<void>();

  @ViewChild('dialog') dialog!: ElementRef<HTMLElement>;

  readonly titleId = `me-modal-title-${++nextId}`;
  private opener: Element | null = null;

  ngAfterViewInit(): void {
    openStack.push(this);
    this.opener = document.activeElement;
    const first = this.focusables()[0];
    // Focus the first form control if there is one, else the dialog itself.
    setTimeout(() => (first && first.tagName !== 'BUTTON' ? first : this.dialog.nativeElement).focus());
    document.body.style.overflow = 'hidden';
  }

  ngOnDestroy(): void {
    const i = openStack.indexOf(this);
    if (i >= 0) openStack.splice(i, 1);
    if (!openStack.length) document.body.style.overflow = '';
    if (this.opener instanceof HTMLElement) this.opener.focus();
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    // Stacked dialogs (e.g. Punch Option over Save Status): only the top one responds.
    if (openStack[openStack.length - 1] !== this) return;
    if (e.key === 'Escape' && !this.locked) {
      e.stopPropagation();
      this.closed.emit();
      return;
    }
    if (e.key === 'Tab') {
      const items = this.focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        last.focus();
        e.preventDefault();
      } else if (!e.shiftKey && document.activeElement === last) {
        first.focus();
        e.preventDefault();
      }
    }
  }

  onBackdrop(e: MouseEvent): void {
    if (e.target === e.currentTarget && !this.locked) this.closed.emit();
  }

  private focusables(): HTMLElement[] {
    if (!this.dialog) return [];
    return Array.from(
      this.dialog.nativeElement.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null);
  }
}
