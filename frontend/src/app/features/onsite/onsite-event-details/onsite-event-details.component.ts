import { formatDataSize } from '../../my-events/core/my-events.format';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AfterViewInit, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CommonService } from '../../../shared/services/common.service';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';

@Component({
    selector: 'app-onsite-event-details',
    imports: [CommonModule, SelectModule, FormsModule],
    templateUrl: './onsite-event-details.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './onsite-event-details.component.css'
})
export class OnsiteEventDetailsComponent {
  // Data size is stored in GB; shows it as MB / GB / TB, e.g. "512 MB", "1.5 TB".
  readonly formatDataSize = formatDataSize;

  showImage = false;
  previewImageUrl: string | null = null;
  eventId: string = '';
  eventData: any = {};
  attendanceList: any[] = [];
  attendanceRecords: any[] = [];
  groupPhotos: any[] = [];
  deliverablesList: any[] = [];
  equipmentList: any[] = [];
  dataTransferList: any[] = [];
  completedCount = 0;
  totalCount = 0;
  completedDeliverables = 0;
  totalDeliverables = 0;
  activeEquipmentCount = 0;
  totalEquipmentCount = 0;
  selectedTeam: any = null;

  teamOptions = [
    { label: 'Operations Team', value: 1 },
    { label: 'Support Team', value: 2 },
    { label: 'Management Team', value: 3 },
  ];
  scheduleId: string | null = '';
  selectedTeamId: any;
  selectedScheduleId: any;
  eventSchedules: any;
  dateOptions: any;

  constructor(
    private location: Location,
    private route: ActivatedRoute,
    private router: Router,
    private apiService: CommonService,
  ) {}

  ngOnInit() {
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    this.getOnsiteOperationDetails();
    // this.getTeamsListByScheduledDates();
    this.getEventScheduleDates();
  }

  getEventScheduleDates() {
    this.apiService
      .getData(`api/team/getEventScheduleWithSkillsets/${this.eventId}`, {})
      .subscribe({
        next: (res: any) => {
          if (res?.status) {
            this.eventSchedules = res.data || [];

            this.dateOptions = this.eventSchedules.map((item: any) => ({
              label: `${this.formatDate(item.tentative_date)} (${item.shift || 'Shift'})`,
              value: item.event_schedule_id,
            }));

            // AUTO-SELECT FIRST SCHEDULE OR MATCH URL PARAMETER
            if (this.eventSchedules.length > 0) {
              const matchedSchedule = this.scheduleId
                ? this.eventSchedules.find((s: { event_schedule_id: any; }) => String(s.event_schedule_id) === String(this.scheduleId))
                : null;

              const selected = matchedSchedule || this.eventSchedules[0];

              this.selectedScheduleId = selected.event_schedule_id;
              this.scheduleId = String(selected.event_schedule_id);

              // Trigger team lookup for selected schedule
              this.onDateChange({ value: this.selectedScheduleId });
            }
          }
        },
        error: (err) => {
          console.error('Error fetching event schedules:', err);
        },
      });
  }

  // HANDLE SCHEDULE DATE CHANGE
  onDateChange(event: any) {
    this.selectedScheduleId = event.value;
    this.scheduleId = String(this.selectedScheduleId);

    // Reset teams and dependent operation details
    this.teamOptions = [];
    this.selectedTeamId = null;

    // Call Teams API with selected Schedule ID
    this.getTeamsListByScheduledDates(this.selectedScheduleId);
  }

  // 2. FETCH TEAMS BY SCHEDULE DATE
  getTeamsListByScheduledDates(scheduleId: any) {
    if (!scheduleId) return;

    const payload = {
      event_id: this.eventId,
      event_schedule_id: scheduleId,
    };

    this.apiService
      .getData('api/team/getTeamsListByScheduledDates', payload)
      .subscribe({
        next: (res: any) => {
          if (res?.status) {
            this.teamOptions = (res.data || []).map((team: any) => ({
              label: team.team_name,
              value: team.event_team_id || team.team_id,
            }));

            // AUTO-SELECT FIRST TEAM
            if (this.teamOptions.length > 0) {
              this.selectedTeamId = this.teamOptions[0].value;
              this.getOnsiteOperationDetails();
            } else {
              this.selectedTeamId = null;
              this.resetOperationData();
            }
          }
        },
        error: (err) => {
          console.error('Error fetching teams:', err);
        },
      });
  }

  // HANDLE TEAM CHANGE
  onTeamChange(event: any) {
    this.selectedTeamId = event.value;
    this.getOnsiteOperationDetails();
  }

 getOnsiteOperationDetails() {
  if (!this.selectedScheduleId || !this.selectedTeamId) return;

  const params = {
    event_schedule_id: this.selectedScheduleId,
    event_team_id: this.selectedTeamId,
  };

  this.apiService
    .postData('api/onsite/getOnsiteOperationDetails', {}, { params })
    .subscribe({
      next: (res: any) => {
        if (res?.status && res.data) {
          const data = res.data;

          // 1. EVENT BANNER DATA
          this.eventData = {
            title: data.event_name || 'Event',
            date: data.tentative_date
              ? new Date(data.tentative_date).toLocaleDateString()
              : '-',
            location: `${data.venue || ''}${data.city ? ', ' + data.city : ''}` || '-',
            status: data.event_status || 'Onsite',
            customer_name: data.customer_name,
            team_name: data.team_name,
          };

          // 2. TEAM MEMBERS / ATTENDANCE
          // Mapping 'members' array from backend
          this.attendanceList = (data.members || []).map((m: any) => ({
            name: m.user_name,
            assignment_status: m.assignment_status,
            is_group_photo: m.is_group_photo,
          }));
          this.totalCount = this.attendanceList.length;
          this.completedCount = this.attendanceList.filter(
            (a: any) => a.assignment_status?.toLowerCase() === 'accepted'
          ).length;

          // 2b. ATTENDANCE LOG (check-in / check-out records per member)
          this.attendanceRecords = (data.members || []).flatMap((m: any) =>
            (m.attendance || []).map((a: any) => ({
              member_name: m.user_name,
              type: a.attendance_type,
              date: a.attendance_date,
              time: a.attendance_time,
              location: a.geo_location,
              city: a.city,
              photo: this.getFileUrl(a.file_url),
            })),
          );

          // 3. MEDIA / GROUP PHOTOS
          this.groupPhotos = (data.media || []).map((m: any) => ({
            ...m,
            file_url: this.getFileUrl(m.file_url),
          }));

          // 4. DELIVERABLES
          this.deliverablesList = (data.deliverables || []).map((d: any) => ({
            id: d.event_deliverable_id,
            name: d.deliverable_name,
            category: d.deliverable_category,
            status: d.deliverable_status?.toLowerCase(), // 'completed' | 'pending'
            completed_at: d.completed_at,
          }));
          this.totalDeliverables = this.deliverablesList.length;
          this.completedDeliverables = this.deliverablesList.filter(
            (d: any) => d.status === 'completed'
          ).length;

          // 5. EQUIPMENT
          // Flatten equipment from members list
          this.equipmentList = (data.members || []).flatMap((member: any) =>
            (member.equipment || []).map((eq: any) => ({
              ...eq,
              assigned_user: member.user_name,
              name: eq.equipment_name,
              qty: eq.qty,
              serial_no: eq.serial_no,
              status: eq.assignment_status,
            }))
          );
          this.totalEquipmentCount = this.equipmentList.length;
          this.activeEquipmentCount = this.equipmentList.filter(
            (e: any) => e.status?.toLowerCase() === 'assigned'
          ).length;

          // 6. DATA TRANSFER LOGS
          this.dataTransferList = (data.data_transfers || []).map((t: any) => {
            const stages = t.stages || [];
            const completedStages = stages.filter(
              (s: any) => s.stage_status?.toLowerCase() === 'completed',
            ).length;

            return {
              equipment_name: t.equipment_name,
              serial_no: t.serial_no,
              assigned_user_name: t.assigned_user_name,
              data_type: t.data_type,
              data_size_gb: t.data_size_gb,
              transfer_status: t.transfer_status,
              remarks: t.remarks,
              stages,
              stagesLabel: `${completedStages}/${stages.length} Stages`,
            };
          });
        }
      },
      error: (err) => {
        console.error('Error fetching onsite details:', err);
      },
    });
}

  // Helper method to reset operational UI state if no teams exist
  resetOperationData() {
    this.attendanceList = [];
    this.groupPhotos = [];
    this.deliverablesList = [];
    this.equipmentList = [];
    this.dataTransferList = [];
    this.totalCount = 0;
    this.completedCount = 0;
    this.totalDeliverables = 0;
    this.completedDeliverables = 0;
    this.totalEquipmentCount = 0;
    this.activeEquipmentCount = 0;
  }

  // Helper method to resolve complete file URLs dynamically (replaces
  // any localhost/relative path returned by the API with the current
  // environment's base URL)
  getFileUrl(rawUrl: string): string {
    if (!rawUrl) return '';

    try {
      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        const urlObj = new URL(rawUrl);
        return `${environment._url}${urlObj.pathname}`;
      }
      const path = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
      return `${environment._url}${path}`;
    } catch {
      return rawUrl;
    }
  }

  // Helper to format date label
  formatDate(dateStr: string): string {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  getCompletedCount(): number {
    return this.attendanceList?.filter((a) => a.status === 'Completed').length || 0;
  }

  getTotalCount(): number {
    return this.attendanceList?.length || 0;
  }

  goBack() {
    this.location.back();
  }

  openImage() {
    this.previewImageUrl = this.groupPhotos[0]?.file_url || null;
    this.showImage = true;
  }

  // ✅ Generalized preview — used by both Media Uploads and Attendance Log photos
  openImagePreview(url: string) {
    if (!url) return;
    this.previewImageUrl = url;
    this.showImage = true;
  }

  closeImage() {
    this.showImage = false;
    this.previewImageUrl = null;
  }
}
