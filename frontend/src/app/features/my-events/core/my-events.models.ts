// ============================================================================
// My Events (crew / onsite) — request & response models.
//
// Field names are taken verbatim from the UAT document "Rajpal Event
// Management App — UAT Document", section 3 (API reference A2–A23). The
// backend returns most ids as strings, while several request payloads expect
// numbers; the API service converts ids exactly as the UAT samples show.
// ============================================================================

/** Standard response envelope used by every endpoint: `{ status, message, data }`. */
export interface ApiEnvelope<T> {
  status: boolean;
  message?: string;
  data?: T;
  // A18 / A19 return `transfer_id` at the top level instead of inside `data`.
  transfer_id?: string | number;
}

/** A2 filter values (Home tabs). */
export type EventFilter = 'all' | 'upcoming' | 'today' | 'completed';

/** A2 — GET /api/onsite/getUserAssignedEvents/{filter} */
export interface AssignedEvent {
  event_id: string;
  customer_id?: string;
  customer_name?: string | null;
  category?: string | null;
  event_status?: string | null;
  event_name?: string | null;
  schedule_date?: string | null;
  event_schedule_id: string;
  start_time?: string | null;
  end_time?: string | null;
  venue?: string | null;
  city?: string | null;
  dress_code?: string | null;
  shift?: string | null;
  event_team_id: string;
  team_name?: string | null;
  departure_time?: string | null;
  event_time?: string | null;
  event_team_assignment_id: string;
  is_group_photo?: boolean | string | number | null;
  deliverables?: { id: string; deliverable_name: string }[];
  group_photos?: unknown[];
}

/** A3 — GET /api/team/getUserEventRequests */
export interface EventRequest {
  event_team_assignment_id: string;
  assignment_status: 'pending' | 'accepted' | 'rejected' | string;
  rejection_reason?: string | null;
  assigned_at?: string | null;
  responded_at?: string | null;
  event_team_id?: string;
  team_name?: string | null;
  departure_time?: string | null;
  event_schedule_id?: string;
  occasion?: string | null;
  event_type?: string | null;
  venue?: string | null;
  city?: string | null;
  shift?: string | null;
  event_time?: string | null;
  tentative_date?: string | null;
  event_id?: string;
  event_name?: string | null;
  is_group_photo?: boolean;
  start_time?: string | null;
  end_time?: string | null;
  event_status?: string | null;
}

/** A5 — attendance record (check_in / check_out). A6 returns `lat` / `long`. */
export interface AttendanceRecord {
  event_attendance_id?: string;
  id?: string;
  event_team_assignment_id?: string;
  attendance_type?: 'check_in' | 'check_out' | string;
  geo_location?: string | null;
  city?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  lat?: string | null;
  long?: string | null;
  file_url?: string | null;
  file_name?: string | null;
  attendance_date?: string | null;
  attendance_time?: string | null;
  created_at?: string | null;
}

export interface EventAttendance {
  check_in: AttendanceRecord | null;
  check_out: AttendanceRecord | null;
  history?: AttendanceRecord[];
}

/** A7 — timeline stage */
export interface TimelineStage {
  event_stage_id: string;
  stage_name: string;
  sequence_no: number;
  stage_status: 'completed' | 'pending' | string;
  started_at?: string | null;
  completed_at?: string | null;
}

export interface EventFullDetails {
  event_id: string;
  event_name?: string;
  current_stage?: string;
  timeline?: TimelineStage[];
}

/** A8 — feedback question. Options may also arrive as plain strings. */
export interface FeedbackOption {
  option_id: string;
  option_text: string;
}

export interface FeedbackQuestion {
  feedback_question_id: string;
  question_title: string;
  question_type: 'text' | 'single_choice' | string;
  options: (FeedbackOption | string)[];
  status?: boolean;
  created_at?: string;
}

/**
 * A9 — one submitted answer. The live API returns a flat list of rows:
 * { feedback_response_id, event_schedule_id, user_id, user_name,
 *   feedback_question_id, question_title, question_type, options,
 *   selected_option, answer_text, created_at }
 * The API service normalises both that shape and the older grouped one to this.
 */
export interface FeedbackResponseItem {
  response_id?: string;
  question_id: string;
  question_title: string;
  question_type?: string | null;
  user_id?: string | null;
  user_name?: string | null;
  answer_id?: string | null;
  selected_option?: string | null;
  question_answer_text?: string | null;
  answer_text?: string | null;
  created_at?: string | null;
}

export interface FeedbackResponseGroup {
  user_id: string;
  user_name: string;
  responses: FeedbackResponseItem[];
}

/** A10 — feedback answer row */
/**
 * A10 — one answer. All three keys are always sent; exactly ONE of
 * `selected_option` / `answer_text` has a value and the other is null, e.g.
 * { "feedback_question_id": "1001", "selected_option": "Good", "answer_text": null }
 */
export interface FeedbackAnswer {
  feedback_question_id: string;
  selected_option: string | null;
  answer_text: string | null;
}

/** A6 / A11 — location + clock fields shared by check-in and check-out. */
export interface AttendanceLocationPayload {
  event_team_assignment_id: string;
  geo_location: string;
  latitude: string;
  longitude: string;
  city: string;
  attendance_date: string; // yyyy-MM-dd
  attendance_time: string; // HH:mm:ss
}

/** A12 / A13 — equipment */
export interface EquipmentPunch {
  event_equipment_tracking_id: string | number;
  punch_type: string;
  geo_location?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  punched_at?: string | null;
  punched_by_name?: string | null;
}

export interface AssignedEquipment {
  event_equipment_assignment_id: string;
  equipment_id: string;
  equipment_name?: string | null;
  category?: string | null;
  model?: string | null;
  serial_no?: string | null;
  barcode_value?: string | null;
  brand?: string | null;
  qty?: string | number | null;
  assignment_status?: string | null;
  assigned_at?: string | null;
  returned_at?: string | null;
  punches?: EquipmentPunch[];
  next_punch?: string | null;
}

/** A14 / A15 punch types, in the order they must happen. */
export const PUNCH_SEQUENCE = [
  'Office Check Out',
  'Site Check In',
  'Site Check Out',
  'Office Check In',
] as const;
export type PunchType = (typeof PUNCH_SEQUENCE)[number];

export const PUNCH_DESCRIPTIONS: Record<PunchType, string> = {
  'Office Check Out': 'Leaving warehouse',
  'Site Check In': 'Arrived at location',
  'Site Check Out': 'Leaving location',
  'Office Check In': 'Back at warehouse',
};

/** A16 — chip data transfer */
export interface TransferStage {
  data_transfer_stage_id: number | string;
  transfer_stage: string;
  stage_status: 'completed' | string;
  transferred_by?: number | string | null;
  transferred_by_name?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface DataTransfer {
  data_transfer_id: string;
  event_equipment_assignment_id: string;
  received_by?: string | null;
  received_by_name?: string | null;
  data_type?: string | null;
  data_size_gb?: string | number | null;
  transfer_status?: string | null;
  remarks?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  equipment_id?: string;
  equipment_name?: string | null;
  serial_no?: string | null;
  barcode_value?: string | null;
  event_team_assignment_id?: string;
  user_id?: string;
  assigned_user_name?: string | null;
  event_team_id?: string;
  team_name?: string | null;
  event_schedule_id?: string;
  tentative_date?: string | null;
  venue?: string | null;
  city?: string | null;
  event_id?: string;
  event_name?: string | null;
  customer_id?: string;
  customer_name?: string | null;
  stages?: TransferStage[];
}

/** A17 — users with assigned chips */
export interface ScheduleUserWithChips {
  user_id: string;
  user_name: string;
  event_team_assignment_id: string;
  equipment: {
    equipment_id: string | number;
    equipment_name: string;
    event_equipment_assignment_id: string | number;
    /** Live API: id of an existing transfer for this chip, if any. */
    data_transfer_id?: string | number | null;
    transfer_status?: string | null;
  }[];
}

/** A18 / A19 — chip data values */
export const SHOOT_TYPES = ['Photo', 'Video', 'Both'] as const;

/** Storage stages: `value` is what the API expects, `label` what the mobile app shows. */
export const STORAGE_STAGES = [
  { value: 'Client Hard Disk', label: 'Hard disk' },
  { value: 'SSD', label: 'SSD' },
  { value: 'Internal Storage', label: 'Internal Storage' },
] as const;

export interface CreateDataTransferPayload {
  data_type: string;
  data_size_gb: number;
  transfer_status: string;
  remarks: string;
  event_equipment_assignment_id: number;
  stage: string;
}

export interface UpdateDataTransferPayload {
  data_type: string;
  data_size_gb: number;
  transfer_status: string;
  remarks: string;
  data_transfer_id: number;
  stage: string;
}

/** A20 — event media */
export interface EventMedia {
  event_media_id: string;
  event_team_id: string;
  file_name?: string | null;
  file_url?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  geo_location?: string | null;
  captured_at?: string | null;
  uploaded_by?: string | null;
  created_at?: string | null;
  /** UAT sample: "active"; live API: true. */
  status?: string | boolean | null;
}

/** A22 — onsite deliverable */
export interface OnsiteDeliverable {
  step?: number;
  event_deliverable_id: string;
  event_id?: string;
  deliverable_name?: string | null;
  /** UAT sample field … */
  category?: string | null;
  /** … the live API sends `deliverable_category` instead (cause of UAT D-23). */
  deliverable_category?: string | null;
  deliverable_status?: string | null;
  duration?: string | number | null;
  duration_unit?: string | null;
  completed_at?: string | null;
  completed_by?: string | null;
  completed_by_name?: string | null;
}

/** Resolved device location, ready for any of the attendance / punch / upload payloads. */
export interface ResolvedLocation {
  available: boolean;
  latitude: number;
  longitude: number;
  /** Area / locality ("Koregaon Park"). */
  area: string;
  city: string;
  /** Human-readable label used for `geo_location`. */
  label: string;
  accuracy?: number;
}

export type LocationProblem = 'denied' | 'unavailable' | 'timeout' | 'unsupported' | 'insecure';
