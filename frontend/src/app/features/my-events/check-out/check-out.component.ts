import { Component, OnDestroy, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { Observable, firstValueFrom, forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { EventPageBase } from '../core/event-page.base';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import { DeviceLocationService, LocationError } from '../core/device-location.service';
import {
  EventAttendance,
  FeedbackAnswer,
  FeedbackQuestion,
  FeedbackResponseItem,
  TimelineStage,
} from '../core/my-events.models';
import { apiDate, apiTime, formatDate, formatDateTime, formatTime, joinPlace, statusKey, statusLabel } from '../core/my-events.format';
import { EventSummaryCardComponent } from '../shared/event-summary-card.component';
import { EventPageStatesComponent } from '../shared/event-page-states.component';

interface QuestionVm {
  id: string;
  title: string;
  isText: boolean;
  options: { value: string; label: string }[];
}

/**
 * Check-out with feedback (UAT 4.9).
 * Timeline: A7. Feedback: A9 first (already submitted → read-only), else A8.
 * Submit: A10 submitEventFeedback, then — only if that succeeded — A11
 * eventCheckOut with the current date / time / location, then A5 refresh.
 */
@Component({
    selector: 'app-check-out',
    imports: [CommonModule, FormsModule, RouterModule, ToastModule, EventSummaryCardComponent, EventPageStatesComponent],
    providers: [MessageService],
    templateUrl: './check-out.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './check-out.component.css']
})
export class CheckOutComponent extends EventPageBase implements OnInit, OnDestroy {
  private api = inject(MyEventsApiService);
  private locator = inject(DeviceLocationService);
  private toast = inject(MessageService);

  // Attendance
  attendance: EventAttendance | null = null;

  // Timeline
  timeline: TimelineStage[] = [];
  timelineLoading = true;
  timelineError = '';

  // Feedback
  loading = true;
  loadError = '';
  submittedAnswers: FeedbackResponseItem[] = [];
  questions: QuestionVm[] = [];
  answers: Record<string, { option: string; text: string }> = {};
  showValidation = false;

  // Submit
  phase: 'idle' | 'feedback' | 'locating' | 'checkout' = 'idle';
  checkoutError = '';
  locationError = '';
  done = false;
  private redirectTimer: any;

  readonly formatDate = formatDate;
  readonly formatDateTime = formatDateTime;
  readonly formatTime = formatTime;
  readonly joinPlace = joinPlace;
  readonly statusKey = statusKey;
  readonly statusLabel = statusLabel;

  ngOnInit(): void {
    this.initEvent();
  }

  ngOnDestroy(): void {
    clearTimeout(this.redirectTimer);
  }

  protected onEventLoaded(): void {
    this.loadTimeline();
    this.loadFeedback();
  }

  get checkedIn(): boolean {
    return !!this.attendance?.check_in;
  }

  get checkedOut(): boolean {
    return !!this.attendance?.check_out;
  }

  get feedbackSubmitted(): boolean {
    return this.submittedAnswers.length > 0;
  }

  get busy(): boolean {
    return this.phase !== 'idle';
  }

  loadTimeline(): void {
    if (!this.event) return;
    this.timelineLoading = true;
    this.timelineError = '';
    this.api
      .getEventFullDetails(this.event.event_id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (d) => {
          this.timeline = [...(d?.timeline || [])].sort((a, b) => (a.sequence_no ?? 0) - (b.sequence_no ?? 0));
          this.timelineLoading = false;
        },
        error: (err) => {
          this.timelineError = apiErrorMessage(err, 'Could not load the event timeline.');
          this.timelineLoading = false;
        },
      });
  }

  /** A5 + A9, then A8 only when there is no feedback yet and the user hasn't checked out. */
  loadFeedback(): void {
    this.loading = true;
    this.loadError = '';
    forkJoin({
      attendance: this.api.getEventAttendance(this.assignmentId),
      // A9 is keyed by the event's schedule id from getUserAssignedEvents/all.
      responses: this.api.getEventFeedbackResponses(String(this.event?.event_schedule_id ?? '')),
    })
      .pipe(
        switchMap(({ attendance, responses }) => {
          this.attendance = attendance;
          // The schedule holds every crew member's feedback — use only this user's.
          const me = this.userId;
          this.submittedAnswers = responses
            .filter((r) => !me || r.user_id === me)
            .sort((a, b) => Number(a.question_id) - Number(b.question_id));
          // Show the form whenever no feedback is stored yet — also after check-out,
          // so a user who checked out without feedback can still give it.
          const needQuestions = !this.submittedAnswers.length && !!attendance.check_in;
          return needQuestions ? this.api.getFeedbackQuestions() : (of([]) as Observable<FeedbackQuestion[]>);
        }),
        map((qs) => qs.map((q) => this.toVm(q))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (qs) => {
          this.questions = qs;
          this.answers = {};
          qs.forEach((q) => (this.answers[q.id] = { option: '', text: '' }));
          this.loading = false;
        },
        error: (err) => {
          this.loadError = apiErrorMessage(err, 'Could not load the feedback form.');
          this.loading = false;
        },
      });
  }

  isAnswered(q: QuestionVm): boolean {
    const a = this.answers[q.id];
    return q.isText ? !!a?.text.trim() : !!a?.option.trim();
  }

  /**
   * The questions are alternatives: the user answers exactly ONE of them —
   * picks an option OR writes feedback, never both (backend rule: each
   * answer has either selected_option or answer_text, and not empty).
   */
  get answeredQuestions(): QuestionVm[] {
    return this.questions.filter((q) => this.isAnswered(q));
  }

  get formError(): string {
    return this.answeredQuestions.length ? '' : 'Please select an option or enter your feedback.';
  }

  /** Logged-in user's id, required by submitEventFeedback. */
  private get userId(): string {
    try {
      return String(JSON.parse(localStorage.getItem('user') || '{}').id ?? '');
    } catch {
      return '';
    }
  }

  /** Picking an option clears the other answer(s). Clicking it again unselects it. */
  selectOption(q: QuestionVm, value: string): void {
    if (this.busy) return;
    const next = this.answers[q.id].option === value ? '' : value;
    if (next) this.clearOthers(q);
    this.answers[q.id].option = next;
  }

  /** Typing feedback clears the selected option(s). */
  onTextChange(q: QuestionVm, value: string): void {
    if (value.trim()) this.clearOthers(q);
    this.answers[q.id].text = value;
  }

  private clearOthers(keep: QuestionVm): void {
    this.questions
      .filter((q) => q.id !== keep.id)
      .forEach((q) => (this.answers[q.id] = { option: '', text: '' }));
  }

  /** Arrow keys move between options of a question (radio-group pattern). */
  onOptionKey(e: KeyboardEvent, q: QuestionVm, index: number): void {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(e.key)) return;
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const next = (index + step + q.options.length) % q.options.length;
    this.selectOption(q, q.options[next].value);
    document.getElementById(`opt-${q.id}-${next}`)?.focus();
    e.preventDefault();
  }

  async submit(): Promise<void> {
    if (this.busy) return;
    this.showValidation = true;
    if (this.questions.length && this.formError) {
      this.toast.add({ severity: 'warn', summary: 'Feedback needed', detail: this.formError });
      document.getElementById('feedback-questions')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const userId = this.userId;
    if (!userId) {
      this.toast.add({
        severity: 'error',
        summary: 'Session problem',
        detail: 'Your user ID could not be found. Please log out and log in again.',
      });
      return;
    }

    // Send only the field that applies: empty strings are rejected by the API.
    // Each answer carries exactly ONE of selected_option / answer_text.
    // Every item carries all three keys; only one of selected_option /
    // answer_text has a value, the other is null (choice question → option,
    // text question → text). Only the answered question is sent.
    const answered = this.answeredQuestions;
    const feedbacks: FeedbackAnswer[] = answered.map((q) => ({
      feedback_question_id: q.id,
      selected_option: q.isText ? null : this.answers[q.id].option.trim(),
      answer_text: q.isText ? this.answers[q.id].text.trim() : null,
    }));

    // Already checked out: only the feedback is saved, no second check-out.
    const alreadyOut = this.checkedOut;

    // Otherwise get the location first, so feedback is never saved when check-out can't follow.
    const location = alreadyOut ? null : await this.getLocation();
    if (!alreadyOut && !location) return;

    // A10 needs the event's real schedule id, as returned by
    // getUserAssignedEvents/all (A2) — not the team assignment id.
    const scheduleId = this.event?.event_schedule_id;
    if (scheduleId === undefined || scheduleId === null || String(scheduleId).trim() === '') {
      this.toast.add({
        severity: 'error',
        summary: 'Feedback not submitted',
        detail: 'The event schedule could not be found. Please go back to My Events and open the event again.',
        life: 6000,
      });
      return;
    }

    this.phase = 'feedback';
    try {
      await firstValueFrom(this.api.submitEventFeedback(String(scheduleId), userId, feedbacks));
    } catch (err) {
      this.phase = 'idle';
      this.toast.add({
        severity: 'error',
        summary: 'Feedback not submitted',
        detail: apiErrorMessage(
          err,
          alreadyOut ? 'Feedback could not be submitted.' : 'Feedback could not be submitted. You have not been checked out.',
        ),
        life: 6000,
      });
      return;
    }

    // Feedback is saved: show it read-only from now on, whatever happens next.
    this.submittedAnswers = answered.map((q) => ({
      question_id: q.id,
      question_title: q.title,
      question_answer_text: this.answers[q.id].option
        ? q.options.find((o) => o.value === this.answers[q.id].option)?.label || this.answers[q.id].option
        : null,
      answer_text: this.answers[q.id].option ? null : this.answers[q.id].text.trim(),
      created_at: new Date().toISOString(),
    }));
    this.questions = [];
    if (alreadyOut || !location) {
      this.phase = 'idle';
      this.toast.add({ severity: 'success', summary: 'Feedback submitted', detail: 'Thank you for your feedback.' });
      return;
    }
    await this.checkOut(location);
  }

  /** A11 only — used after A10 succeeded, or to retry a failed check-out. */
  async retryCheckOut(): Promise<void> {
    if (this.busy) return;
    const location = await this.getLocation();
    if (location) await this.checkOut(location);
  }

  private async checkOut(location: { area: string; city: string; latitude: number; longitude: number }): Promise<void> {
    this.phase = 'checkout';
    this.checkoutError = '';
    const at = new Date();
    try {
      await firstValueFrom(
        this.api.eventCheckOut({
          event_team_assignment_id: String(this.assignmentId),
          geo_location: location.area,
          latitude: String(location.latitude),
          longitude: String(location.longitude),
          city: location.city,
          attendance_date: apiDate(at),
          attendance_time: apiTime(at),
        }),
      );
    } catch (err) {
      this.phase = 'idle';
      this.checkoutError = apiErrorMessage(err, 'Check-out failed.');
      return;
    }

    this.phase = 'idle';
    this.done = true;
    this.toast.add({ severity: 'success', summary: 'Checked out', detail: 'Feedback submitted and checked out.' });
    // Refresh attendance (A5) so the hub shows Check Out as done.
    this.api
      .getEventAttendance(this.assignmentId)
      .pipe(catchError(() => of(null)))
      .subscribe((a) => a && (this.attendance = a));
    this.store.forget(this.assignmentId);
    // Mobile app: success screen for 3 s, then back to Home.
    this.redirectTimer = setTimeout(() => this.router.navigate(['/my-events']), 3000);
  }

  private async getLocation() {
    this.phase = 'locating';
    this.locationError = '';
    try {
      const loc = await this.locator.resolve({ force: true });
      this.phase = 'idle';
      return loc;
    } catch (err) {
      this.phase = 'idle';
      const problem = err instanceof LocationError ? err.problem : 'unavailable';
      this.locationError = DeviceLocationService.describe(problem);
      return null;
    }
  }

  answerText(r: FeedbackResponseItem): string {
    return r.selected_option || r.question_answer_text || r.answer_text || '—';
  }

  /** When this user's feedback was last submitted (latest answer's created_at). */
  get feedbackSubmittedAt(): string | null {
    const times = this.submittedAnswers.map((r) => r.created_at).filter((t): t is string => !!t);
    return times.length ? times.sort().reverse()[0] : null;
  }

  private toVm(q: FeedbackQuestion): QuestionVm {
    const isText = statusKey(q.question_type) === 'text';
    const options = (q.options || []).map((o) =>
      typeof o === 'string' ? { value: o, label: o } : { value: String(o.option_id), label: o.option_text },
    );
    return { id: String(q.feedback_question_id), title: q.question_title, isText, options };
  }
}
