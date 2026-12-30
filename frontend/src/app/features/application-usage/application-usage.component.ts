import { Component, Inject, OnInit, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { DrawerModule } from 'primeng/drawer';
import { NgxEchartsModule } from 'ngx-echarts';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { CommonService } from '../../shared/services/common.service';
import {
  ActivityStatus,
  ActivityStatusSummary,
  AppArea,
  DateRangePreset,
  KpiCard,
  PlatformBreakdown,
  TechnicalEndpointRow,
  TechnicalSummary,
  UserActivityRow,
  UserUsageDetail,
} from './application-usage.models';

// ================================================================
// Application Usage Dashboard — Admin role only (see app.routes.ts).
//
// Business-facing view of application usage. Technical/API data
// (endpoints, HTTP methods, API call counts) is deliberately kept out
// of the main page and only rendered inside the collapsible
// "Technical Details" section.
//
// Uses the same three CommonService wrappers as before:
//   getAppUsageDashboard — KPIs, activity trend, platforms, areas, users
//   getActiveSessions    — session summary + sessions (user activity fallback)
//   getUserUsageDetail   — on-demand per-user drawer (never polled)
//
// The updated backend field names are read defensively via `pick()` —
// every value shown comes from the API; nothing is hardcoded. Missing
// data renders an empty state, never a placeholder number.
// ================================================================

type SortKey = 'name' | 'department' | 'role' | 'lastActiveAt' | 'sessions' | 'status';

// Accepted backend keys, in priority order.
const K = {
  areasList: ['application_area_usage', 'application_areas', 'app_areas', 'module_usage', 'top_modules', 'areas', 'modules'],
  lowAreasList: ['low_usage_areas', 'least_used_areas', 'low_usage_modules'],
  areaName: ['area_name', 'module_name', 'application_area', 'area', 'module', 'display_name', 'name', 'label'],
  areaActivities: ['activities', 'activity_count', 'total_activities', 'usage_count', 'count', 'hits', 'total'],
  areaUsers: ['users', 'unique_users', 'user_count', 'active_users'],
  userList: ['user_activity', 'users_activity', 'user_summary', 'users'],
  trendDate: ['date', 'day', 'activity_date', 'usage_date', 'period'],
  trendUsers: ['active_users', 'users', 'unique_users', 'daily_active_users', 'user_count'],
  trendSessions: ['sessions', 'total_sessions', 'session_count'],
  trendActivities: ['activities', 'activity_count', 'total_activities', 'actions', 'api_calls', 'total_api_calls', 'calls', 'hits'],
  department: ['department', 'department_name', 'dept_name', 'dept'],
  role: ['role', 'role_name', 'rolename'],
  lastActive: ['last_active_at', 'last_active', 'last_seen', 'last_activity_at'],
  sessionsCount: ['sessions', 'total_sessions', 'session_count'],
  status: ['activity_status', 'status', 'current_status'],
  statusSummary: ['activity_status', 'activity_status_summary', 'user_activity_status', 'status_summary'],
  endpointPath: ['endpoint', 'path', 'route', 'url', 'api_endpoint'],
  endpointMethod: ['method', 'http_method', 'request_method'],
  endpointCalls: ['hit_count', 'hits', 'calls', 'api_calls', 'count', 'total_calls'],
  endpointUsers: ['unique_users', 'users', 'user_count'],
};

// "Recently Active" fallback window — used ONLY when the backend does not
// send an explicit activity status for a user.
const RECENT_WINDOW_HOURS = 24;

const COLORS = {
  purple: '#6D4AFF',
  blue: '#3B82F6',
  green: '#16A34A',
  amber: '#F59E0B',
  slate: '#64748B',
  grid: '#f1f5f9',
  axis: '#e5e7eb',
  axisText: '#64748B',
};

@Component({
    selector: 'app-application-usage',
    imports: [CommonModule, FormsModule, DatePickerModule, SelectModule, DrawerModule, NgxEchartsModule, ToastModule],
    providers: [MessageService],
    templateUrl: './application-usage.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './application-usage.component.css'
})
export class ApplicationUsageComponent implements OnInit {
  isBrowser = false;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private commonService: CommonService,
    private messageService: MessageService,
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  // ===============================================================
  // Filters
  // ===============================================================
  dateRangeOptions: Array<{ label: string; value: DateRangePreset }> = [
    { label: 'Today', value: 'today' },
    { label: 'Last 7 Days', value: 'last7' },
    { label: 'Last 30 Days', value: 'last30' },
    { label: 'This Month', value: 'thisMonth' },
    { label: 'Custom Range', value: 'custom' },
  ];
  selectedDatePreset: DateRangePreset = 'last30';
  dateFrom: Date | null = null;
  dateTo: Date | null = null;
  today = new Date();
  showMobileFilters = false;

  // Web / Mobile are always offered. When the backend reports a platform
  // whose name matches case-insensitively, its exact string becomes the
  // filter value so filtering keeps working with whatever casing the API
  // uses. Any other platform the API reports is appended.
  platformFilterOptions: Array<{ label: string; value: string | null }> = [
    { label: 'All Platforms', value: null },
    { label: 'Web', value: 'Web' },
    { label: 'Mobile', value: 'Mobile' },
  ];
  selectedPlatform: string | null = null;

  userFilterOptions: Array<{ label: string; value: any }> = [];
  selectedUserId: any = null;

  // Still required by the API (null is rejected). Not a business-facing
  // concept, so it is no longer shown as a filter; the previous default
  // (7 days) is kept.
  private readonly sessionValidityDays = 7;

  lastUpdated: Date | null = null;

  get lastUpdatedDisplay(): string {
    if (!this.lastUpdated) return '—';
    const d = this.lastUpdated.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    const t = this.lastUpdated.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    return `${d} • ${t}`;
  }

  get selectedUserLabel(): string {
    return this.userFilterOptions.find((u) => u.value === this.selectedUserId)?.label || '';
  }

  get isAnyLoading(): boolean {
    return this.appUsageLoading || this.sessionsLoading;
  }

  ngOnInit() {
    if (!this.isBrowser) return;
    this.applyDatePreset(this.selectedDatePreset);
    this.loadUserOptions();
    this.refreshAll();
  }

  private applyDatePreset(preset: DateRangePreset) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    switch (preset) {
      case 'today':
        this.dateFrom = start;
        break;
      case 'last7':
        this.dateFrom = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 6);
        break;
      case 'last30':
        this.dateFrom = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 29);
        break;
      case 'thisMonth':
        this.dateFrom = new Date(start.getFullYear(), start.getMonth(), 1);
        break;
      case 'custom':
        // Keep whatever range is currently selected as the starting point.
        return;
    }
    this.dateTo = now;
  }

  onDatePresetChange() {
    this.applyDatePreset(this.selectedDatePreset);
    if (this.selectedDatePreset !== 'custom') this.refreshAll();
  }

  onCustomDateChange() {
    if (this.dateFrom && this.dateTo && this.dateFrom > this.dateTo) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid date range',
        detail: '"From" date must be on or before the "To" date.',
      });
      return;
    }
    if (this.dateFrom && this.dateTo) this.refreshAll();
  }

  onPlatformChange() {
    this.refreshAll();
  }

  onUserFilterChange() {
    this.refreshAll();
  }

  clearUserFilter() {
    this.selectedUserId = null;
    this.refreshAll();
  }

  refreshAll() {
    this.fetchAppUsageDashboard();
    this.fetchActiveSessions();
    if (this.detailVisible && this.detailUserId != null) this.fetchUserUsageDetail();
  }

  private formatApiDate(d: Date | null | undefined): string | null {
    if (!d) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private buildFilters() {
    return {
      date_from: this.formatApiDate(this.dateFrom),
      date_to: this.formatApiDate(this.dateTo),
      platform: this.selectedPlatform || null,
      user_id: this.selectedUserId ?? null,
      session_validity_days: this.sessionValidityDays,
    };
  }

  // Same source as before: the User Management dropdown list.
  loadUserOptions() {
    this.commonService.getData('api/users/getUserDropdown').subscribe({
      next: (res: any) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        this.userFilterOptions = list.map((u: any) => ({
          label:
            u.full_name ||
            u.name ||
            [u.first_name, u.last_name].filter(Boolean).join(' ').trim() ||
            u.user_name ||
            u.email ||
            `User ${u.id ?? u.user_id}`,
          value: u.id ?? u.user_id,
        }));
      },
      error: (err: any) => console.error(err),
    });
  }

  // ===============================================================
  // API 1 — Application Usage Dashboard
  // ===============================================================
  appUsageLoading = false;
  appUsageError: string | null = null;
  private dashboardKpis: any = null;

  activityChartOption: any = null;
  activityHasData = false;

  platform: PlatformBreakdown = { legend: [], total: 0, chartOption: null };

  appAreas: AppArea[] = [];
  appAreasChartOption: any = null;
  lowUsageAreas: AppArea[] = [];

  private dashboardUsers: UserActivityRow[] | null = null;
  private dashboardStatusSummary: ActivityStatusSummary | null = null;

  technical: TechnicalSummary = { totalApiCalls: null, uniqueEndpoints: null, endpoints: [] };
  showTechnical = false;

  fetchAppUsageDashboard() {
    if (!this.isBrowser) return;
    this.appUsageLoading = true;
    this.appUsageError = null;

    this.commonService.getAppUsageDashboard(this.buildFilters()).subscribe({
      next: (res: any) => {
        this.appUsageLoading = false;
        if (res?.status && (res?.kpis || res?.widgets)) {
          this.applyAppUsageDashboard(res);
        } else {
          this.appUsageError = res?.message || 'We could not load application usage right now.';
        }
      },
      error: (err: any) => {
        this.appUsageLoading = false;
        this.appUsageError = err?.error?.message || 'We could not load application usage right now.';
        console.error(err);
      },
    });
  }

  private applyAppUsageDashboard(res: any) {
    const k = res.kpis || {};
    const w = res.widgets || {};
    this.lastUpdated = new Date();
    this.dashboardKpis = k;

    // Application Activity — Active Users + Sessions only.
    const trend = this.buildTrend(this.arr(w.daily_usage_trend), [
      { keys: K.trendUsers, name: 'Active Users', color: COLORS.purple },
      { keys: K.trendSessions, name: 'Sessions', color: COLORS.blue },
    ]);
    this.activityHasData = !!trend;
    this.activityChartOption = trend;

    // How Users Access the Application
    const platformRows = this.arr(w.platform_breakdown);
    this.platform = this.buildPlatformBreakdown(platformRows, 'users');
    this.mergePlatformFilterOptions(platformRows.map((p) => p?.platform));

    // Most Used / Low Usage Application Areas
    this.appAreas = this.mapAreas(this.pickArr(w, K.areasList) ?? this.pickArr(res, K.areasList) ?? []).sort(
      (a, b) => this.areaScore(b) - this.areaScore(a),
    );
    this.appAreasChartOption = this.appAreas.length ? this.buildAreasChart(this.appAreas.slice(0, 8)) : null;

    const explicitLow = this.pickArr(w, K.lowAreasList) ?? this.pickArr(res, K.lowAreasList);
    this.lowUsageAreas = explicitLow
      ? this.mapAreas(explicitLow)
      : this.appAreas.length > 1
        ? this.appAreas
            .slice()
            .sort((a, b) => this.lowScore(a) - this.lowScore(b))
            // Bottom half only (max 5), so a busy area never shows as "low".
            .slice(0, Math.min(5, Math.floor(this.appAreas.length / 2)))
        : [];

    // User Activity (preferred source; falls back to sessions API).
    const userRows = this.pickArr(w, K.userList) ?? this.pickArr(res, K.userList);
    this.dashboardUsers = userRows ? userRows.map((r) => this.mapUserRow(r)) : null;

    const statusSrc = this.pickObj(w, K.statusSummary) ?? this.pickObj(res, K.statusSummary) ?? this.pickObj(k, K.statusSummary);
    this.dashboardStatusSummary = statusSrc ? this.mapStatusSummary(statusSrc) : this.mapStatusSummary(k, true);

    // Technical Details (admin-only, collapsed).
    this.technical = {
      totalApiCalls: this.num(k.total_api_calls),
      uniqueEndpoints: this.num(k.unique_endpoints_hit),
      endpoints: this.mapEndpoints(this.arr(w.top_endpoints)),
    };

    this.rebuildUserActivity();
  }

  // ===============================================================
  // API 2 — Sessions
  // ===============================================================
  sessionsLoading = false;
  sessionsError: string | null = null;
  private sessionsSummary: any = null;
  private sessionUsers: UserActivityRow[] = [];

  fetchActiveSessions() {
    if (!this.isBrowser) return;
    this.sessionsLoading = true;
    this.sessionsError = null;

    this.commonService.getActiveSessions(this.buildFilters()).subscribe({
      next: (res: any) => {
        this.sessionsLoading = false;
        if (res?.status) {
          this.sessionsSummary = res.summary || {};
          this.sessionUsers = this.aggregateSessionsByUser(this.arr(res.sessions));
          this.rebuildUserActivity();
        } else {
          this.sessionsError = res?.message || 'We could not load user activity right now.';
        }
      },
      error: (err: any) => {
        this.sessionsLoading = false;
        this.sessionsError = err?.error?.message || 'We could not load user activity right now.';
        console.error(err);
      },
    });
  }

  /** One row per user, built from the session list the API returns. */
  private aggregateSessionsByUser(sessions: any[]): UserActivityRow[] {
    const byUser = new Map<any, { row: UserActivityRow; anyActive: boolean; explicit: ActivityStatus | null }>();

    sessions.forEach((s) => {
      const id = s?.user_id;
      if (id == null) return;
      const lastActive = this.pick(s, K.lastActive) ?? s?.login_at ?? null;
      const existing = byUser.get(id);

      if (!existing) {
        byUser.set(id, {
          row: {
            userId: id,
            name: s.user_name || s.name || '—',
            email: s.email || '',
            department: this.pick(s, K.department),
            role: this.pick(s, K.role),
            lastActiveAt: lastActive,
            sessions: 1,
            status: 'inactive',
          },
          anyActive: !!s.is_active,
          explicit: this.normalizeStatus(this.pick(s, K.status)),
        });
      } else {
        existing.row.sessions += 1;
        existing.anyActive = existing.anyActive || !!s.is_active;
        if (this.isAfter(lastActive, existing.row.lastActiveAt)) existing.row.lastActiveAt = lastActive;
        existing.row.department ??= this.pick(s, K.department);
        existing.row.role ??= this.pick(s, K.role);
      }
    });

    return Array.from(byUser.values()).map(({ row, anyActive, explicit }) => ({
      ...row,
      status: explicit ?? this.deriveStatus(anyActive, row.lastActiveAt),
    }));
  }

  // ===============================================================
  // KPI cards (combine both APIs; prefer the dashboard's own values)
  // ===============================================================
  get kpisReady(): boolean {
    return !!this.dashboardKpis || !!this.sessionsSummary;
  }

  get kpiCards(): KpiCard[] {
    const k = this.dashboardKpis || {};
    const s = this.sessionsSummary || {};

    const activeNow =
      this.num(this.pick(k, ['active_now', 'active_users_now', 'currently_active_users'])) ??
      this.num(this.pick(s, ['active_users', 'active_users_now', 'active_now'])) ??
      (this.statusSummary ? this.statusSummary.active : null);

    const totalSessions = this.num(k.total_sessions) ?? this.num(s.total_sessions);

    return [
      {
        label: 'Active Users',
        value: this.num(k.total_active_users) ?? this.num(s.unique_users) ?? '—',
        icon: 'pi-users',
        color: 'au-kpi-purple',
        subtitle: 'Users who used the application during this period',
      },
      {
        label: 'Active Now',
        value: activeNow ?? '—',
        icon: 'pi-circle-fill',
        color: 'au-kpi-green',
        subtitle: 'Users currently active or recently active',
      },
      {
        label: 'Total Sessions',
        value: totalSessions ?? '—',
        icon: 'pi-desktop',
        color: 'au-kpi-blue',
        subtitle: 'Application sessions during this period',
      },
      {
        label: 'Average Daily Users',
        value: this.num(k.avg_daily_active_users) ?? '—',
        icon: 'pi-chart-line',
        color: 'au-kpi-amber',
        subtitle: 'Average users per day',
      },
    ];
  }

  // ===============================================================
  // User Activity table + status summary
  // ===============================================================
  userActivity: UserActivityRow[] = [];
  statusSummary: ActivityStatusSummary | null = null;
  sortKey: SortKey = 'lastActiveAt';
  sortDir: 'asc' | 'desc' = 'desc';

  private rebuildUserActivity() {
    let rows = this.dashboardUsers ?? this.sessionUsers;

    // Enrich from the other source when the chosen one lacks department/role.
    if (this.dashboardUsers && this.sessionUsers.length) {
      const bySession = new Map(this.sessionUsers.map((u) => [u.userId, u]));
      rows = rows.map((r) => {
        const s = bySession.get(r.userId);
        return s ? { ...r, department: r.department ?? s.department, role: r.role ?? s.role } : r;
      });
    }

    this.userActivity = this.sortRows(rows);
    this.statusSummary =
      this.dashboardStatusSummary ??
      this.mapStatusSummary(this.sessionsSummary || {}, true) ??
      (rows.length ? this.countStatuses(rows) : null);
  }

  get statusTotal(): number {
    const s = this.statusSummary;
    return s ? s.active + s.recent + s.inactive : 0;
  }

  statusPct(v: number): number {
    return this.statusTotal ? Math.round((v / this.statusTotal) * 100) : 0;
  }

  sortBy(key: SortKey) {
    if (this.sortKey === key) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDir = key === 'name' || key === 'department' || key === 'role' ? 'asc' : 'desc';
    }
    this.userActivity = this.sortRows(this.userActivity);
  }

  sortIcon(key: SortKey): string {
    if (this.sortKey !== key) return 'pi-sort-alt';
    return this.sortDir === 'asc' ? 'pi-sort-amount-up-alt' : 'pi-sort-amount-down';
  }

  private sortRows(rows: UserActivityRow[]): UserActivityRow[] {
    const dir = this.sortDir === 'asc' ? 1 : -1;
    const statusRank: Record<ActivityStatus, number> = { active: 3, recent: 2, inactive: 1 };
    return rows.slice().sort((a, b) => {
      let av: any;
      let bv: any;
      switch (this.sortKey) {
        case 'sessions':
          av = a.sessions;
          bv = b.sessions;
          break;
        case 'lastActiveAt':
          av = this.time(a.lastActiveAt);
          bv = this.time(b.lastActiveAt);
          break;
        case 'status':
          av = statusRank[a.status];
          bv = statusRank[b.status];
          break;
        default:
          av = (a[this.sortKey] || '').toString().toLowerCase();
          bv = (b[this.sortKey] || '').toString().toLowerCase();
      }
      return av < bv ? -dir : av > bv ? dir : 0;
    });
  }

  private countStatuses(rows: UserActivityRow[]): ActivityStatusSummary {
    return rows.reduce(
      (acc, r) => {
        acc[r.status] += 1;
        return acc;
      },
      { active: 0, recent: 0, inactive: 0 } as ActivityStatusSummary,
    );
  }

  statusLabel(s: ActivityStatus): string {
    return s === 'active' ? 'Active Now' : s === 'recent' ? 'Recently Active' : 'Inactive';
  }

  // ===============================================================
  // API 3 — User Usage Detail drawer
  // ===============================================================
  detailVisible = false;
  detailUserId: any = null;
  private detailRow: UserActivityRow | null = null;
  userDetailLoading = false;
  userDetailError: string | null = null;
  userDetail: UserUsageDetail | null = null;
  showDetailTechnical = false;

  get detailTitle(): string {
    const name = this.userDetail?.name || this.detailRow?.name || this.selectedUserLabel || 'User';
    return `${name} - Usage Details`;
  }

  openUserDetail(row: UserActivityRow) {
    if (row?.userId == null) return;
    this.detailRow = row;
    this.openDetailFor(row.userId);
  }

  openSelectedUserDetail() {
    if (this.selectedUserId == null) return;
    this.detailRow = this.userActivity.find((u) => u.userId === this.selectedUserId) ?? null;
    this.openDetailFor(this.selectedUserId);
  }

  private openDetailFor(userId: any) {
    this.detailUserId = userId;
    this.userDetail = null;
    this.showDetailTechnical = false;
    this.detailVisible = true;
    this.fetchUserUsageDetail();
  }

  onDetailHide() {
    this.detailUserId = null;
    this.detailRow = null;
    this.userDetail = null;
    this.userDetailError = null;
  }

  fetchUserUsageDetail() {
    if (!this.isBrowser || this.detailUserId == null) return;
    this.userDetailLoading = true;
    this.userDetailError = null;
    const requestedId = this.detailUserId;

    this.commonService
      .getUserUsageDetail({
        date_from: this.formatApiDate(this.dateFrom),
        date_to: this.formatApiDate(this.dateTo),
        user_id: requestedId,
        session_validity_days: this.sessionValidityDays,
      })
      .subscribe({
        next: (res: any) => {
          if (requestedId !== this.detailUserId) return; // drawer switched/closed meanwhile
          this.userDetailLoading = false;
          if (res?.status) {
            this.userDetail = this.mapUserDetail(res);
          } else {
            this.userDetailError = res?.message || 'We could not load this user’s usage details.';
          }
        },
        error: (err: any) => {
          if (requestedId !== this.detailUserId) return;
          this.userDetailLoading = false;
          this.userDetailError = err?.error?.message || 'We could not load this user’s usage details.';
          console.error(err);
        },
      });
  }

  private mapUserDetail(res: any): UserUsageDetail {
    const p = res.user || res.profile || res.data || {};
    const k = res.kpis || {};
    const w = res.widgets || {};
    const row = this.detailRow;
    const sessions = this.arr(w.sessions);

    const lastUsed = res.last_seen ?? k.last_seen ?? this.pick(p, K.lastActive) ?? row?.lastActiveAt ?? null;
    const activeNow = this.num(k.active_sessions_now);
    const explicitStatus = this.normalizeStatus(this.pick(p, K.status) ?? this.pick(k, K.status));
    const status =
      explicitStatus ??
      (activeNow != null || sessions.length
        ? this.deriveStatus((activeNow ?? 0) > 0 || sessions.some((s) => s?.is_active), lastUsed)
        : row?.status ?? this.deriveStatus(false, lastUsed));

    return {
      userId: p.id ?? p.user_id ?? this.detailUserId,
      name: p.name || p.full_name || p.user_name || row?.name || this.selectedUserLabel || '—',
      email: p.email || row?.email || null,
      department: this.pick(p, K.department) ?? row?.department ?? null,
      role: this.pick(p, K.role) ?? row?.role ?? null,
      status,
      lastActiveAt: lastUsed,
      totalSessions: this.num(k.total_sessions) ?? sessions.length,
      // "Activities" = number of actions the user performed in the app.
      totalActivities: this.num(this.pick(k, ['total_activities', 'activities', 'total_actions', 'total_api_calls'])),
      firstUsed: res.first_seen ?? k.first_seen ?? null,
      lastUsed,
      ...(() => {
        const trend = this.buildTrend(this.arr(w.daily_usage_trend), [
          { keys: K.trendActivities, name: 'Activities', color: COLORS.purple },
          { keys: K.trendSessions, name: 'Sessions', color: COLORS.blue },
        ]);
        return { trendHasData: !!trend, trendChartOption: trend };
      })(),
      areas: this.mapAreas(this.pickArr(w, K.areasList) ?? this.pickArr(res, K.areasList) ?? []).sort(
        (a, b) => this.areaScore(b) - this.areaScore(a),
      ),
      platform: this.buildPlatformBreakdown(this.arr(w.platform_breakdown), 'sessions'),
      technical: {
        totalApiCalls: this.num(k.total_api_calls),
        uniqueEndpoints: this.num(k.unique_endpoints_used),
        endpoints: this.mapEndpoints(this.arr(w.top_endpoints)),
      },
    };
  }

  maxAreaActivities(areas: AppArea[]): number {
    return areas.reduce((m, a) => Math.max(m, this.areaScore(a)), 0) || 1;
  }

  // ===============================================================
  // Response mapping helpers
  // ===============================================================
  private arr(v: any): any[] {
    return Array.isArray(v) ? v : [];
  }

  private pick(obj: any, keys: string[]): any {
    if (!obj || typeof obj !== 'object') return null;
    for (const key of keys) {
      const v = obj[key];
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return null;
  }

  private pickArr(obj: any, keys: string[]): any[] | null {
    if (!obj || typeof obj !== 'object') return null;
    for (const key of keys) {
      if (Array.isArray(obj[key])) return obj[key];
    }
    return null;
  }

  private pickObj(obj: any, keys: string[]): any | null {
    if (!obj || typeof obj !== 'object') return null;
    for (const key of keys) {
      const v = obj[key];
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    }
    return null;
  }

  private num(v: any): number | null {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return isNaN(n) ? null : n;
  }

  private time(iso: string | null): number {
    if (!iso) return 0;
    const t = new Date(iso).getTime();
    return isNaN(t) ? 0 : t;
  }

  private isAfter(a: string | null, b: string | null): boolean {
    return this.time(a) > this.time(b);
  }

  /** Guards against ever rendering an API path as an "application area". */
  private looksLikeEndpoint(name: string): boolean {
    return /^\s*(GET|POST|PUT|PATCH|DELETE)\s/i.test(name) || /^\s*\//.test(name) || /\bapi\//i.test(name);
  }

  private mapAreas(rows: any[]): AppArea[] {
    return rows
      .map((r) => ({
        name: String(this.pick(r, K.areaName) ?? '').trim(),
        activities: this.num(this.pick(r, K.areaActivities)),
        users: this.num(this.pick(r, K.areaUsers)),
      }))
      .filter((a) => a.name && !this.looksLikeEndpoint(a.name));
  }

  private areaScore(a: AppArea): number {
    return a.activities ?? a.users ?? 0;
  }

  private lowScore(a: AppArea): number {
    return a.users ?? a.activities ?? 0;
  }

  private mapUserRow(r: any): UserActivityRow {
    const lastActive = this.pick(r, K.lastActive);
    return {
      userId: r.user_id ?? r.id,
      name: r.user_name || r.name || r.full_name || '—',
      email: r.email || '',
      department: this.pick(r, K.department),
      role: this.pick(r, K.role),
      lastActiveAt: lastActive,
      sessions: this.num(this.pick(r, K.sessionsCount)) ?? 0,
      status:
        this.normalizeStatus(this.pick(r, K.status)) ??
        this.deriveStatus(!!(r.is_active ?? r.active_now), lastActive),
    };
  }

  /**
   * Reads {active_now, recently_active, inactive}-style counts.
   * With `requireAll`, returns null unless at least one known key exists
   * (used when probing objects like `kpis` that may not carry them).
   */
  private mapStatusSummary(src: any, requireAll = false): ActivityStatusSummary | null {
    const active = this.num(this.pick(src, ['active_now', 'active', 'active_now_users']));
    const recent = this.num(this.pick(src, ['recently_active', 'recent', 'recently_active_users']));
    const inactive = this.num(this.pick(src, ['inactive', 'inactive_users']));
    if (requireAll && (recent === null || inactive === null)) return null;
    if (active === null && recent === null && inactive === null) return null;
    return { active: active ?? 0, recent: recent ?? 0, inactive: inactive ?? 0 };
  }

  private normalizeStatus(v: any): ActivityStatus | null {
    if (v === null || v === undefined || typeof v === 'boolean') return null;
    const s = String(v).toLowerCase();
    if (s.includes('inactive') || s.includes('offline')) return 'inactive';
    if (s.includes('recent') || s.includes('idle') || s.includes('away')) return 'recent';
    if (s.includes('active') || s.includes('online')) return 'active';
    return null;
  }

  private deriveStatus(isActive: boolean, lastActiveAt: string | null): ActivityStatus {
    if (isActive) return 'active';
    const t = this.time(lastActiveAt);
    if (t && Date.now() - t <= RECENT_WINDOW_HOURS * 3600 * 1000) return 'recent';
    return 'inactive';
  }

  private mapEndpoints(rows: any[]): TechnicalEndpointRow[] {
    return rows
      .map((r) => {
        let endpoint = String(this.pick(r, K.endpointPath) ?? this.pick(r, ['name', 'label']) ?? '—');
        let method = this.pick(r, K.endpointMethod);
        // "GET /api/x" style labels → split method from path.
        const m = /^\s*(GET|POST|PUT|PATCH|DELETE)\s+(.*)$/i.exec(endpoint);
        if (!method && m) {
          method = m[1].toUpperCase();
          endpoint = m[2];
        }
        return {
          endpoint,
          method: method ? String(method).toUpperCase() : null,
          calls: this.num(this.pick(r, K.endpointCalls)) ?? 0,
          uniqueUsers: this.num(this.pick(r, K.endpointUsers)),
        };
      })
      .sort((a, b) => b.calls - a.calls);
  }

  private mergePlatformFilterOptions(names: Array<string | undefined>) {
    let changed = false;
    const opts = this.platformFilterOptions.slice();
    names.forEach((n) => {
      if (!n) return;
      const match = opts.find((o) => o.value !== null && o.label.toLowerCase() === String(n).toLowerCase());
      if (match) {
        if (match.value !== n) {
          // Keep the current selection pointing at the same option.
          if (this.selectedPlatform === match.value) this.selectedPlatform = n;
          match.value = n;
          changed = true;
        }
      } else {
        opts.push({ label: this.titleCase(n), value: n });
        changed = true;
      }
    });
    if (changed) this.platformFilterOptions = opts;
  }

  private titleCase(s: string): string {
    return String(s).replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // ===============================================================
  // Chart builders
  // ===============================================================
  private buildTrend(
    rows: any[],
    seriesDefs: Array<{ keys: string[]; name: string; color: string }>,
  ): any | null {
    if (!rows.length) return null;

    // Only include a series if the backend actually sends that field.
    const present = seriesDefs
      .map((def) => ({ ...def, key: def.keys.find((k) => rows.some((r) => this.num(r?.[k]) !== null)) }))
      .filter((d) => !!d.key);
    if (!present.length) return null;

    const categories = rows.map((r) => this.formatAxisDate(this.pick(r, K.trendDate)));
    const multi = present.length > 1;

    return {
      tooltip: { trigger: 'axis', confine: true },
      legend: multi
        ? {
            data: present.map((p) => p.name),
            top: 0,
            right: 0,
            icon: 'circle',
            itemWidth: 8,
            itemHeight: 8,
            textStyle: { fontSize: 12, color: COLORS.axisText },
          }
        : undefined,
      grid: { left: 6, right: 12, top: multi ? 36 : 16, bottom: 8, containLabel: true },
      xAxis: {
        type: 'category',
        data: categories,
        boundaryGap: false,
        axisLine: { lineStyle: { color: COLORS.axis } },
        axisTick: { show: false },
        axisLabel: { color: COLORS.axisText, fontSize: 11, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: COLORS.grid } },
        axisLabel: { color: '#94a3b8', fontSize: 11 },
      },
      series: present.map((p, i) => ({
        name: p.name,
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        showSymbol: categories.length <= 31,
        data: rows.map((r) => this.num(r?.[p.key as string]) ?? 0),
        lineStyle: { width: 2.5, color: p.color },
        itemStyle: { color: p.color },
        areaStyle:
          i === 0
            ? {
                color: {
                  type: 'linear',
                  x: 0,
                  y: 0,
                  x2: 0,
                  y2: 1,
                  colorStops: [
                    { offset: 0, color: 'rgba(109,74,255,0.18)' },
                    { offset: 1, color: 'rgba(109,74,255,0)' },
                  ],
                },
              }
            : undefined,
      })),
    };
  }

  private buildAreasChart(areas: AppArea[]): any {
    const ordered = areas.slice().reverse(); // largest on top
    const unit = areas.some((a) => a.activities !== null) ? 'activities' : 'users';
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        confine: true,
        formatter: (params: any[]) => {
          const p = params?.[0];
          const a = ordered[p?.dataIndex];
          if (!a) return '';
          const usersLabel = a.users !== null ? `${a.users} user${a.users === 1 ? '' : 's'}` : '';
          return `<strong>${a.name}</strong>${usersLabel ? `<br/>${usersLabel}` : ''}`;
        },
      },
      grid: { left: 4, right: 40, top: 4, bottom: 4, containLabel: true },
      xAxis: { type: 'value', show: false },
      yAxis: {
        type: 'category',
        data: ordered.map((a) => a.name),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#1f2333', fontSize: 12, width: 150, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          name: unit === 'activities' ? 'Activities' : 'Users',
          data: ordered.map((a) => (unit === 'activities' ? a.activities ?? 0 : a.users ?? 0)),
          barWidth: 14,
          showBackground: true,
          backgroundStyle: { color: '#f1edff', borderRadius: 7 },
          itemStyle: { color: COLORS.purple, borderRadius: 7 },
          // ✅ Bar length still reflects activity count, but the number
          // itself is not shown (label + tooltip omit it) per request.
          label: { show: false },
        },
      ],
    };
  }

  private buildPlatformBreakdown(rows: any[], unit: 'users' | 'sessions'): PlatformBreakdown {
    const palette = [COLORS.purple, COLORS.blue, COLORS.green, COLORS.amber, COLORS.slate];
    const mapped = rows.map((p) => ({
      label: this.titleCase(p?.platform || p?.name || '—'),
      value: this.num(p?.users ?? p?.sessions ?? p?.count) ?? 0,
    }));
    const total = mapped.reduce((sum, p) => sum + p.value, 0);
    const legend = mapped.map((p, i) => ({ ...p, color: palette[i % palette.length] }));
    const centerLabel = unit === 'users' ? 'Users' : 'Sessions';

    const chartOption = total
      ? {
          tooltip: { trigger: 'item', confine: true, formatter: `{b}: {c} ${unit} ({d}%)` },
          legend: { show: false },
          series: [
            {
              type: 'pie',
              radius: ['62%', '85%'],
              avoidLabelOverlap: true,
              itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
              label: { show: false },
              emphasis: { scale: true, scaleSize: 6, label: { show: false } },
              data: legend.map((p) => ({ value: p.value, name: p.label, itemStyle: { color: p.color } })),
            },
          ],
          graphic: {
            type: 'text',
            left: 'center',
            top: 'center',
            style: {
              text: `{value|${total}}\n{label|${centerLabel}}`,
              textAlign: 'center',
              rich: {
                value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 28 },
                label: { fontSize: 11, fill: '#94a3b8', lineHeight: 16 },
              },
            },
          },
        }
      : null;

    return { legend, total, chartOption };
  }

  // ===============================================================
  // Display formatting
  // ===============================================================
  private formatAxisDate(v: any): string {
    if (v === null || v === undefined) return '—';
    const d = new Date(v);
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) && !isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    return String(v);
  }

  /** "10:42 AM" today, "Yesterday", otherwise "Sep 12, 2026". */
  formatLastActive(iso: string | null | undefined): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const t = d.getTime();
    if (t >= startToday) return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    if (t >= startToday - 86400000) return 'Yesterday';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  formatDateTime(iso: string | null | undefined): string {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  initials(name: string | null | undefined): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  plural(n: number | null, word: string): string {
    return `${n ?? 0} ${word}${n === 1 ? '' : 's'}`;
  }

  activitiesLabel(n: number | null): string {
    return `${n ?? 0} ${n === 1 ? 'activity' : 'activities'}`;
  }

  trackByUser = (_: number, r: UserActivityRow) => r.userId;
  trackByName = (_: number, a: { name: string }) => a.name;
}
