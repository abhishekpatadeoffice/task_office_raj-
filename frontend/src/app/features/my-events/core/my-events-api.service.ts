import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpEvent } from '@angular/common/http';
import { Observable, TimeoutError, throwError, timer } from 'rxjs';
import { map, retry, timeout } from 'rxjs/operators';
import { CommonService } from '../../../shared/services/common.service';
import { environment } from '../../../../environments/environment';
import {
  ApiEnvelope,
  AssignedEquipment,
  AssignedEvent,
  AttendanceLocationPayload,
  CreateDataTransferPayload,
  DataTransfer,
  EventAttendance,
  EventFilter,
  EventFullDetails,
  EventMedia,
  EventRequest,
  FeedbackAnswer,
  FeedbackQuestion,
  FeedbackResponseItem,
  OnsiteDeliverable,
  ScheduleUserWithChips,
  UpdateDataTransferPayload,
} from './my-events.models';

/**
 * Typed wrapper around the 22 crew / onsite endpoints documented in the UAT
 * document (A2–A23; A1 Login already lives in login-page.component.ts).
 *
 * - All calls go through the existing CommonService, so the existing
 *   authInterceptor adds `Authorization: Bearer <token>` and handles 401.
 * - Response envelope `{ status, message, data }`: a body with
 *   `status: false` is turned into an error carrying the server message.
 * - Timeouts: 20 s like the mobile app (uploads get longer, see UPLOAD_TIMEOUT).
 * - Retries: GET requests are retried up to 3 times (0.5 s / 1 s / 1.5 s) on
 *   timeouts and network failures, as the mobile app does. POST / PUT calls
 *   are NOT retried automatically, so a slow response can never create a
 *   duplicate check-in, punch, transfer or upload.
 */
@Injectable({ providedIn: 'root' })
export class MyEventsApiService {
  private static readonly TIMEOUT = 20_000;
  /** Multi-photo uploads and selfies can be several MB; 20 s is too short on mobile data. */
  private static readonly UPLOAD_TIMEOUT = 120_000;

  constructor(private common: CommonService) {}

  // ------------------------------------------------------------------
  // Home / notifications
  // ------------------------------------------------------------------

  /** A2 */
  getAssignedEvents(filter: EventFilter): Observable<AssignedEvent[]> {
    return this.get<AssignedEvent[]>(`api/onsite/getUserAssignedEvents/${filter}`).pipe(
      map((d) => toArray(d)),
    );
  }

  /** A3 */
  getEventRequests(): Observable<EventRequest[]> {
    return this.get<EventRequest[]>('api/team/getUserEventRequests').pipe(map((d) => toArray(d)));
  }

  /** A4 — response is the updated request list (same shape as A3). */
  respondToEventRequest(
    assignmentId: string,
    status: 'accepted' | 'rejected',
    rejectionReason = '',
  ): Observable<ApiEnvelope<EventRequest[]>> {
    return this.post<EventRequest[]>('api/team/respondToEventRequest', {
      event_team_assignment_id: Number(assignmentId),
      rejection_reason: status === 'rejected' ? rejectionReason.trim() : '',
      assignment_status: status,
    });
  }

  // ------------------------------------------------------------------
  // Attendance: check-in / check-out / feedback
  // ------------------------------------------------------------------

  /** A5 */
  getEventAttendance(assignmentId: string): Observable<EventAttendance> {
    return this.get<EventAttendance>(`api/onsite/getEventAttendance/${assignmentId}`).pipe(
      map((d) => ({
        check_in: d?.check_in || null,
        check_out: d?.check_out || null,
        history: d?.history || [],
      })),
    );
  }

  /** A6 — multipart/form-data, field names exactly as documented. */
  eventCheckIn(fields: AttendanceLocationPayload, selfie: File): Observable<ApiEnvelope<any>> {
    const form = new FormData();
    form.append('event_team_assignment_id', fields.event_team_assignment_id);
    form.append('geo_location', fields.geo_location);
    form.append('latitude', fields.latitude);
    form.append('longitude', fields.longitude);
    form.append('city', fields.city);
    form.append('attendance_date', fields.attendance_date);
    form.append('attendance_time', fields.attendance_time);
    form.append('attendance', selfie, selfie.name);
    return this.post<any>('api/onsite/eventCheckIn', form, MyEventsApiService.UPLOAD_TIMEOUT);
  }

  /** A7 */
  getEventFullDetails(eventId: string): Observable<EventFullDetails> {
    return this.get<EventFullDetails>(`api/event/getEventFullDetails/${eventId}`);
  }

  /** A8 — only active questions are shown (status !== false). */
  getFeedbackQuestions(): Observable<FeedbackQuestion[]> {
    return this.get<FeedbackQuestion[]>('api/onsite/getFeedbackQuestions').pipe(
      map((d) => toArray(d).filter((q) => q && q.status !== false)),
    );
  }

  /**
   * A9 — keyed by the event's `event_schedule_id` (from getUserAssignedEvents/all).
   * Returns every crew member's answers for the schedule as flat rows; the
   * older grouped shape `[{ user_id, responses: [...] }]` is flattened too.
   */
  getEventFeedbackResponses(eventScheduleId: string): Observable<FeedbackResponseItem[]> {
    return this.get<any[]>(`api/onsite/getEventFeedbackResponses/${eventScheduleId}`).pipe(
      map((d) =>
        toArray(d).flatMap((row: any) =>
          Array.isArray(row?.responses)
            ? row.responses.map((r: any) => toFeedbackItem(r, row))
            : row
              ? [toFeedbackItem(row)]
              : [],
        ),
      ),
    );
  }

  /**
   * A10. `event_schedule_id` is the event's schedule id taken from
   * getUserAssignedEvents/all (A2) — NOT the team assignment id (fixes UAT D-04).
   *
   * The live API also requires `user_id` (the logged-in user) — it answers
   * "User ID is required." without it.
   */
  submitEventFeedback(eventScheduleId: string, userId: string | number, feedbacks: FeedbackAnswer[]) {
    return this.post<any>('api/onsite/submitEventFeedback', {
      event_schedule_id: Number(eventScheduleId),
      user_id: Number(userId),
      feedbacks,
    });
  }

  /** A11 — JSON, no photo. */
  eventCheckOut(payload: AttendanceLocationPayload) {
    return this.post<any>('api/onsite/eventCheckOut', payload);
  }

  // ------------------------------------------------------------------
  // Equipment
  // ------------------------------------------------------------------

  /** A12 — `data` may be a single object. */
  getAssignedEquipment(assignmentId: string): Observable<AssignedEquipment[]> {
    return this.get<AssignedEquipment[] | AssignedEquipment>(
      `api/onsite/getAssignedEquipmentList/${assignmentId}`,
    ).pipe(map((d) => toArray(d)));
  }

  /** A13 */
  getEquipmentPunchHistory(eventTeamId: string, equipmentId: string) {
    return this.post<AssignedEquipment[] | AssignedEquipment>(
      'api/onsite/getEquipmentPunchHistory',
      { event_team_id: String(eventTeamId), equipment_id: String(equipmentId) },
    ).pipe(map((res) => toArray(res.data)));
  }

  /** A14 */
  manualPunchEquipment(body: {
    punch_type: string;
    latitude: number;
    longitude: number;
    geo_location: string;
    event_equipment_assignment_id: string;
  }) {
    return this.post<any>('api/onsite/manualPunchEquipment', {
      punch_type: body.punch_type,
      latitude: body.latitude,
      longitude: body.longitude,
      geo_location: body.geo_location,
      event_equipment_assignment_id: Number(body.event_equipment_assignment_id),
    });
  }

  /** A15 */
  scanBarcodeAndPunchEquipment(body: {
    punch_type: string;
    latitude: number;
    longitude: number;
    geo_location: string;
    barcode_value: string;
    event_equipment_assignment_id: string;
  }) {
    return this.post<any>('api/onsite/scanBarcodeAndPunchEquipment', {
      punch_type: body.punch_type,
      latitude: body.latitude,
      longitude: body.longitude,
      geo_location: body.geo_location,
      barcode_value: body.barcode_value.trim(),
      event_equipment_assignment_id: body.event_equipment_assignment_id
    });
  }

  // ------------------------------------------------------------------
  // Chip data transfer
  // ------------------------------------------------------------------

  /** A16 */
  getDataTransfers(eventScheduleId: string): Observable<DataTransfer[]> {
    return this.get<DataTransfer[]>(`api/onsite/getDataTransfers/${eventScheduleId}`).pipe(
      map((d) => toArray(d)),
    );
  }

  /** A17 */
  getScheduleUsersWithChips(eventScheduleId: string): Observable<ScheduleUserWithChips[]> {
    return this.get<ScheduleUserWithChips[]>(
      `api/onsite/getScheduleUsersWithAssignedEquipment/${eventScheduleId}`,
    ).pipe(map((d) => toArray(d)));
  }

  /** A18 — success response carries `transfer_id` at the top level. */
  createDataTransfer(payload: CreateDataTransferPayload) {
    return this.post<any>('api/onsite/createDataTransfer', payload);
  }

  /** A19 */
  updateDataTransfer(payload: UpdateDataTransferPayload) {
    return this.put<any>(`api/onsite/updateDataTransfer/${payload.data_transfer_id}`, payload);
  }

  // ------------------------------------------------------------------
  // Photos
  // ------------------------------------------------------------------

  /** A20 */
  getEventMedia(eventTeamId: string): Observable<EventMedia[]> {
    return this.get<EventMedia[]>(`api/onsite/getEventMedia/${eventTeamId}`).pipe(
      map((d) => toArray(d)),
    );
  }

  /**
   * A21 — multipart/form-data with a repeated `media_files` field. Emits raw
   * HttpEvents so the caller can show upload progress.
   */
  uploadEventMedia(fields: {
    files: File[];
    latitude: number;
    longitude: number;
    geo_location: string;
    captured_at: string;
    event_team_id: string;
  }): Observable<HttpEvent<any>> {
    const form = new FormData();
    fields.files.forEach((f) => form.append('media_files', f, f.name));
    form.append('latitude', String(fields.latitude));
    form.append('longitude', String(fields.longitude));
    form.append('geo_location', fields.geo_location);
    form.append('captured_at', fields.captured_at);
    form.append('event_team_id', String(fields.event_team_id));

    return (
      this.common.postData('api/onsite/uploadEventMedia', form, {
        reportProgress: true,
        observe: 'events',
      }) as unknown as Observable<HttpEvent<any>>
    ).pipe(timeout(MyEventsApiService.UPLOAD_TIMEOUT));
  }

  // ------------------------------------------------------------------
  // Deliverables
  // ------------------------------------------------------------------

  /** A22 */
  getEventDeliverables(assignmentId: string): Observable<OnsiteDeliverable[]> {
    return this.get<OnsiteDeliverable[]>(`api/onsite/getEventDeliverables/${assignmentId}`).pipe(
      map((d) => toArray(d)),
    );
  }

  /** A23 — documented for ONE deliverable per call. */
  markDeliverableComplete(eventDeliverableId: string) {
    return this.post<any>('api/onsite/markDeliverableComplete', {
      event_deliverable_id: Number(eventDeliverableId),
      is_completed: true,
    });
  }

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  /** Turns a relative `file_url` ("/uploads/...") into an absolute URL on the API host. */
  fileUrl(url?: string | null): string {
    if (!url) return '';
    if (/^(https?:|blob:|data:)/i.test(url)) return url;
    const base = environment._url.replace(/\/+$/, '');
    return `${base}/${url.replace(/^\/+/, '')}`;
  }

  private get<T>(endpoint: string): Observable<T> {
    return (this.common.getData(endpoint) as unknown as Observable<ApiEnvelope<T>>).pipe(
      timeout(MyEventsApiService.TIMEOUT),
      retry({
        count: 3,
        delay: (err, attempt) =>
          isRetryable(err) ? timer(500 * attempt) : throwError(() => err),
      }),
      map((res) => unwrap(res).data as T),
    );
  }

  private post<T>(endpoint: string, body: any, ms = MyEventsApiService.TIMEOUT) {
    return (this.common.postData(endpoint, body) as unknown as Observable<ApiEnvelope<T>>).pipe(
      timeout(ms),
      map((res) => unwrap(res)),
    );
  }

  private put<T>(endpoint: string, body: any) {
    return (this.common.updateData(endpoint, body) as unknown as Observable<ApiEnvelope<T>>).pipe(
      timeout(MyEventsApiService.TIMEOUT),
      map((res) => unwrap(res)),
    );
  }
}

/** Error raised when the HTTP call succeeded but the body says `status: false`. */
export class ApiStatusError extends Error {
  constructor(message: string, public readonly body: unknown) {
    super(message);
  }
}

function unwrap<T>(res: ApiEnvelope<T> | null | undefined): ApiEnvelope<T> {
  if (!res || typeof res !== 'object') {
    return { status: true, data: res as any };
  }
  if (res.status === false) {
    throw new ApiStatusError(res.message || 'Request failed', res);
  }
  return res;
}

/** Unique entries of a response's `errors` array (from a 200 status:false body or a 4xx body). */
function validationErrors(err: unknown): string[] {
  const body: any =
    err instanceof ApiStatusError ? err.body : err instanceof HttpErrorResponse ? err.error : null;
  const list = Array.isArray(body?.errors) ? body.errors : [];
  return [...new Set<string>(list.map((e: any) => (typeof e === 'string' ? e : e?.message || '')).filter(Boolean))];
}

function isRetryable(err: unknown): boolean {
  if (err instanceof TimeoutError) return true;
  return err instanceof HttpErrorResponse && err.status === 0;
}

export function toArray<T>(d: T | T[] | null | undefined): T[] {
  if (Array.isArray(d)) return d;
  if (d && typeof d === 'object') return [d as T];
  return [];
}

/**
 * Converts any error from MyEventsApiService into a user-facing sentence.
 * Server messages are shown as-is (they carry backend validation text).
 */
export function apiErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  // Validation responses carry details: { status:false, message:"Validation failed", errors:[...] }
  const details = validationErrors(err);
  if (details.length) return details.join(' ');
  if (err instanceof ApiStatusError) return err.message || fallback;
  if (err instanceof TimeoutError) {
    return 'The server took too long to respond. Check your connection and try again.';
  }
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Unable to reach the server. Check your internet connection.';
    if (err.status === 401) return 'Session expired. Please login again.';
    const serverMsg = err.error?.message || err.error?.error;
    if (typeof serverMsg === 'string' && serverMsg.trim()) return serverMsg;
    if (err.status >= 500) return 'Server error. Please try again in a moment.';
    return fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** Normalises one A9 answer row (flat live shape or grouped UAT shape). */
function toFeedbackItem(r: any, group?: any): FeedbackResponseItem {
  const str = (v: unknown) => (v === undefined || v === null ? null : String(v));
  return {
    response_id: str(r?.feedback_response_id ?? r?.response_id) ?? undefined,
    question_id: String(r?.feedback_question_id ?? r?.question_id ?? ''),
    question_title: r?.question_title ?? '',
    question_type: r?.question_type ?? null,
    user_id: str(r?.user_id ?? group?.user_id),
    user_name: r?.user_name ?? group?.user_name ?? null,
    answer_id: str(r?.answer_id),
    selected_option: r?.selected_option ?? null,
    question_answer_text: r?.question_answer_text ?? null,
    answer_text: r?.answer_text ?? null,
    created_at: r?.created_at ?? null,
  };
}
