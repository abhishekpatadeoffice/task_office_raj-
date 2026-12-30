// ================================================================
// Application Usage Dashboard — view models.
// These describe what the TEMPLATE renders, not the raw backend shape.
// Raw responses are mapped into these in application-usage.component.ts
// (see the "Response mapping" section), so the business-facing page
// never needs to know about endpoints / HTTP methods / API calls.
// ================================================================

export type DateRangePreset = 'today' | 'last7' | 'last30' | 'thisMonth' | 'custom';

export type ActivityStatus = 'active' | 'recent' | 'inactive';

export interface KpiCard {
  label: string;
  value: number | string;
  icon: string;
  color: string;
  subtitle: string;
}

export interface LegendItem {
  label: string;
  value: number;
  color: string;
}

export interface PlatformBreakdown {
  legend: LegendItem[];
  total: number;
  chartOption: any;
}

/** A user-friendly application module (e.g. "Customer Management"). */
export interface AppArea {
  name: string;
  activities: number | null;
  users: number | null;
}

export interface UserActivityRow {
  userId: any;
  name: string;
  email: string;
  department: string | null;
  role: string | null;
  lastActiveAt: string | null;
  sessions: number;
  status: ActivityStatus;
}

export interface ActivityStatusSummary {
  active: number;
  recent: number;
  inactive: number;
}

/** Admin/developer-only data, shown inside "Technical Details". */
export interface TechnicalEndpointRow {
  endpoint: string;
  method: string | null;
  calls: number;
  uniqueUsers: number | null;
}

export interface TechnicalSummary {
  totalApiCalls: number | null;
  uniqueEndpoints: number | null;
  endpoints: TechnicalEndpointRow[];
}

export interface UserUsageDetail {
  userId: any;
  name: string;
  email: string | null;
  department: string | null;
  role: string | null;
  status: ActivityStatus;
  lastActiveAt: string | null;
  totalSessions: number;
  totalActivities: number | null;
  firstUsed: string | null;
  lastUsed: string | null;
  trendHasData: boolean;
  trendChartOption: any;
  areas: AppArea[];
  platform: PlatformBreakdown;
  technical: TechnicalSummary;
}
