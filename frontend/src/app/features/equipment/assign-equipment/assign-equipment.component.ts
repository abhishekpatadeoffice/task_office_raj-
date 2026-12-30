import { CheckboxModule } from 'primeng/checkbox';
import { Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import { Component, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  Validators,
} from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { NgxEchartsModule } from 'ngx-echarts';
import { isPlatformBrowser } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ActivatedRoute } from '@angular/router';
import { CommonService } from '../../../shared/services/common.service';
import { ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { CommonTableComponent } from '../../../shared/components/common-table/common-table.component';
import { MultiSelectModule } from 'primeng/multiselect';
import { Location } from '@angular/common';

@Component({
    selector: 'app-assign-equipment',
    imports: [
        CheckboxModule,
        CommonModule,
        GalleriaModule,
        DatePickerModule,
        FormsModule,
        SelectModule,
        NgxEchartsModule,
        DialogModule,
        InputTextModule,
        TextareaModule,
        TabsModule,
        RadioButtonModule,
        ReactiveFormsModule,
        TableModule,
        ToastModule,
        CommonTableComponent,
        MultiSelectModule,
    ],
    providers: [MessageService],
    templateUrl: './assign-equipment.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './assign-equipment.component.css'
})
export class AssignEquipmentComponent {
  availableEquipments: any[] = [];

  assignedEquipments: any[] = [];

  events = [
    { label: 'Wedding', value: 'wedding' },
    { label: 'Engagement', value: 'engagement' },
  ];
  eventId: string = '';
  eventDetails: any;
  isAssigning: boolean = false;
  userColumns = [
    { field: 'name', header: 'Name' },
    { field: 'equipments', header: 'Equipments' },
  ];
  userStatusClasses: any = {
    accepted: 'status accepted',
    rejected: 'status rejected',
    pending: 'status pending',
  };
  showAssignEquipmentModal: boolean = false;
  dateOptions: any[] = [];
  selectedDate: any = null;
  eventSchedules: any[] = [];
  selectedSchedule: any = null;
  teamOptions: any[] = [];
  selectedTeam: any;
  loadingTable: boolean = false;
  allUsers: any[] = [];
  assignForm!: FormGroup;
  requiredSkills: any[] = [];
  userOptions: any[] = [];
  loading: boolean = false;
  isEditMode: boolean = false;
  editingTeamId: any = null;
  searchText: any = '';
  showAssignDialog = false;
  selectedUser: any = null;

  equipmentOptions: any[] = [];
  selectedEquipments: any[] = [];
  selectedEquipmentsQty: any = {}; // { equipment_id: qty }

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private commonService: CommonService,
    private messageService: MessageService,
    private fb: FormBuilder,
    private location: Location,
  ) {}

  ngOnInit() {
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    this.getEventDetails();
    // this.getAssignedMembers();
    this.getEventScheduleWithSkillsets();
    // ✅ Required: event_team_assignment_id (guarded in assignEquipments() —
    // it comes from the selected user row, not a form field) and Equipments.
    // Dates/times are optional.
    this.assignForm = this.fb.group({
      equipments: [[], Validators.required],
      start_date: [null],
      start_time: [null],
      end_date: [null],
      end_time: [null],
    });
  }

  getEventScheduleWithSkillsets() {
    this.commonService
      .getData('api/team/getEventScheduleWithSkillsets', this.eventId, {})
      .subscribe({
        next: (res: any) => {
          // 1. Check for res.status instead of res.success
          if (res.status || res.success) {
            this.eventSchedules = res.data || [];

            this.dateOptions = this.eventSchedules.map((item: any) => ({
              label: `${this.formatDate(item.tentative_date)} (${item.shift})`,
              // 2. Use event_schedule_id from the API response
              value: item.event_schedule_id,
            }));

            // ✅ AUTO SELECT FIRST OPTION
            if (this.eventSchedules.length > 0) {
              const first = this.eventSchedules[0];

              this.selectedSchedule = first;
              // 3. Update to event_schedule_id here as well
              this.selectedDate = first.event_schedule_id;

              // ✅ Trigger everything (same as manual select)
              this.onDateChange(first.event_schedule_id);
            }
          }
        },
      });
  }

  onDateChange(scheduleId: any) {
    this.selectedSchedule = this.eventSchedules.find(
      (s: any) => s.event_schedule_id == scheduleId, // Updated key here
    );

    this.getAvailableMembers(scheduleId);
    this.getTeamsListByScheduledDates(scheduleId);
  }

  getUsersWithAssignedEquipment(teamId: any) {
    const param = teamId;

    this.loadingTable = true;

    this.commonService
      .getData('api/equipment/getUsersWithAssignedEquipment', param)
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.allUsers = res.data.map((user: any) => ({
              user_id: user.user_id,
              name: user.user_name,
              event_team_assignment_id: user.event_team_assignment_id,

              // ✅ Access e.equipment property safely
              equipments:
                user.equipments
                  ?.map((e: any) => {
                    const eq = e.equipment || {};
                    const name = eq.equipment_name || 'Unknown';
                    const serial = eq.serial_no ? ` (${eq.serial_no})` : '';
                    return `${name}${serial}`;
                  })
                  .join(', ') || 'None',
            }));
          } else {
            this.allUsers = [];
          }

          this.loadingTable = false;
        },
        error: () => {
          this.loadingTable = false;
        },
      });
  }

  formatDate(date: string): string {
    const d = new Date(date);

    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  getEquipmentList(userId: number) {
    this.loadingTable = true;

    const payload = {
      user_id: Number(userId),
    };

    this.commonService
      .postData('api/equipment/getAvailableEquipmentByUser', payload)
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.equipmentOptions = res.data.map((e: any) => ({
              label: `${e.equipment_name} (${e.serial_no})`,
              value: e.equipment_id,
              maxQty: e.available_qty || 1, // optional
            }));
          } else {
            this.equipmentOptions = [];
          }

          this.loadingTable = false;
        },
        error: () => {
          this.loadingTable = false;
        },
      });
  }

  openAssignDialog(user: any) {
    this.selectedUser = user;
    this.selectedEquipments = [];
    this.showAssignEquipmentModal = true;
    this.assignForm.reset();

    // 🔥 USER BASED EQUIPMENT LOAD
    this.getEquipmentList(user.user_id);
  }

  onTeamChange(teamId: any) {
    this.selectedTeam = teamId;

    // ✅ direct main API call
    this.getUsersWithAssignedEquipment(teamId);
  }

  getUsersByTeamId(teamId: any) {
    const payload = {
      team_id: teamId,
    };

    this.loadingTable = true;

    this.commonService
      .postData('api/teamAllocation/getUserAssignedToTeamByTeamId', payload)
      .subscribe({
        next: (res: any) => {
          if (res.status && res.data?.length) {
            const team = res.data[0]; // 👈 only one team comes

            // 🔥 map users array
            this.allUsers = team.users.map((user: any) => ({
              user_id: user.user_id,
              name: user.user_name,
              status: user.status,
              rejection_reason: user.rejection_reason,

              // 🔥 REQUIRED FOR EDIT
              team_id: team.team_id,
              team_name: team.team_name,
              departure_time: team.departure_time,
              date: team.event_time,
              users: team.users.map((u: any) => u.user_id),
            }));
          } else {
            this.allUsers = [];
          }

          this.loadingTable = false;
        },
        error: () => {
          this.loadingTable = false;
        },
      });
  }

  getAvailableMembers(scheduleId: any) {
    const payload = {
      event_id: this.eventId,
      event_schedule_id: scheduleId,
    };

    this.commonService
      .getData('api/team/getAvailableTeamMembers', payload)
      .subscribe({
        next: (res: any) => {
          if (res) {
            this.userOptions = res.users.map((u: any) => ({
              label: u.name,
              value: u.id,
            }));
          }
        },
        error: (err) => {
          console.error('Error fetching team members', err);
        },
      });
  }

  parseSkills(skillStr: string): string[] {
    if (!skillStr) return [];

    return skillStr
      .replace(/[{}]/g, '') // remove {}
      .split(',')
      .map((s) => s.trim());
  }

  getEventDetails() {
    this.commonService
      .getData('api/event/getEventById', this.eventId, {})
      .subscribe({
        next: (res: any) => {
          // Fallback to res.data if res.event does not exist
          if (res.success || res.status) {
            this.eventDetails = res.event || res.data;
          }
        },
        error: (err) => {
          console.error('Error fetching event details:', err);
        },
      });
  }

  getAvailableEquipments() {
    this.commonService
      .postData('api/equipmentAllocation/getAvailableEquipment', {})
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.availableEquipments = res.data.map((item: any) => ({
              ...item,
              selected: false,
            }));
          }
        },
        error: (err) => {
          console.error('Error fetching equipment', err);
        },
      });
  }

  assignTeam() {
    this.router.navigate(['team/assign-members', this.eventId]);
  }

  getAssignedEquipments() {
    const params = {
      event_details_id: this.eventId,
    };

    this.commonService
      .postDataWithParams(
        'api/equipmentAllocation/getAssignedEquipmentStatus',
        params,
      )
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.assignedEquipments = res.data.map((item: any) => ({
              ...item,
              selected: false,
            }));
          }
        },
        error: (err) => {
          console.error('Error fetching assigned equipment', err);
        },
      });
  }

  onEquipmentChange(selectedIds: number[]) {
    selectedIds.forEach((id) => {
      // ✅ initialize only if not exists
      if (!this.selectedEquipmentsQty[id]) {
        this.selectedEquipmentsQty[id] = 1;
      }
    });

    // ✅ remove unselected
    Object.keys(this.selectedEquipmentsQty).forEach((id) => {
      if (!selectedIds.includes(Number(id))) {
        delete this.selectedEquipmentsQty[id];
      }
    });
  }

  increaseQty(id: number) {
    this.selectedEquipmentsQty[id]++;
  }

  decreaseQty(id: number) {
    if (this.selectedEquipmentsQty[id] > 1) {
      this.selectedEquipmentsQty[id]--;
    }
  }

  assignEquipments() {
    if (this.assignForm.invalid) {
      this.assignForm.markAllAsTouched();
      return;
    }

    // ✅ event_team_assignment_id is required — it comes from the selected
    // user row (not a form field), so guard it explicitly.
    if (!this.selectedUser?.event_team_assignment_id) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'No team member selected to assign equipment to',
      });
      return;
    }

    const formValues = this.assignForm.value;

    // Format dates strictly to YYYY-MM-DD
    const formattedStartDate = this.formatDate2(formValues.start_date);
    const formattedEndDate = this.formatDate2(formValues.end_date);
    const formattedStartTime = this.formatTime2(formValues.start_time);
    const formattedEndTime = this.formatTime2(formValues.end_time);

    // Format equipments array
    const equipmentsPayload = formValues.equipments.map((id: any) => {
      const qty =
        this.selectedEquipmentsQty[id] ||
        this.selectedEquipmentsQty[Number(id)];

      return {
        equipment_id: Number(id),
        qty: Number(qty) || 1,
        start_date: formattedStartDate,
        start_time: formattedStartTime,
        end_date: formattedEndDate,
        end_time: formattedEndTime,
      };
    });

    const payload = {
      event_team_assignment_id: Number(
        this.selectedUser?.event_team_assignment_id,
      ),
      start_date: formattedStartDate,
      start_time: formattedStartTime,
      end_date: formattedEndDate,
      end_time: formattedEndTime,
      equipments: equipmentsPayload,
    };

    this.loading = true;

    this.commonService
      .postData('api/equipment/assignEquipmentToUser', payload)
      .subscribe({
        next: () => {
          this.loading = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Equipment assigned successfully',
          });

          this.showAssignEquipmentModal = false;
          this.resetForm();

          this.getUsersWithAssignedEquipment(this.selectedTeam);
        },

        error: (err) => {
          this.loading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to assign equipment',
          });

          console.error('Error assigning equipment:', err);
        },
      });
  }

  // Fixed Date Formatter (Prevents timezone shift issues)
  formatDate2(dateVal: any): string | null {
    if (!dateVal) return null;

    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return null;

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`; // Always YYYY-MM-DD
  }

  // Time Formatter
  formatTime2(timeVal: any): string | null {
    if (!timeVal) return null;

    const d = new Date(timeVal);
    if (isNaN(d.getTime())) return null;

    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');

    return `${hours}:${minutes}:${seconds}`; // HH:mm:ss
  }

  onScheduleChange(scheduleId: any) {
    const selected = this.eventSchedules.find(
      (s: any) => s.schedule_id == scheduleId,
    );

    if (selected) {
      this.selectedSchedule = selected;

      // ✅ skills
      this.requiredSkills =
        selected.skillsets?.map((skill: any) => ({
          name: skill.skillset_name,
          count: skill.required_count,
        })) || [];

      // 🔥 IMPORTANT → load users for dropdown
      this.getAvailableMembers(scheduleId);
    } else {
      this.requiredSkills = [];
      this.userOptions = [];
    }
  }

  formatTime(date: Date): string {
    if (!date) return '';

    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');

    return `${hours}:${minutes}:00`;
  }

  loadingTeams: boolean = false;

  getTeamsListByScheduledDates(scheduleId: any) {
    this.loadingTeams = true;
    this.teamOptions = [];
    this.selectedTeam = null;
    const payload = {
      event_id: this.eventId,
      event_schedule_id: scheduleId,
    };

    this.commonService
      .getData('api/team/getTeamsListByScheduledDates', payload)
      .subscribe({
        next: (res: any) => {
          this.loadingTeams = false;
          if (res.status && res.data && res.data.length > 0) {
            this.teamOptions = res.data.map((team: any) => ({
              label: team.team_name,
              value: team.event_team_id,
            }));

            // Auto-select first team
            this.selectedTeam = this.teamOptions[0].value;
            this.onTeamChange(this.selectedTeam);
          } else {
            this.teamOptions = [];
            this.selectedTeam = null;
            this.allUsers = []; // Clear grid data
          }
        },
        error: (err) => {
          this.loadingTeams = false;
          this.teamOptions = [];
          this.selectedTeam = null;
          console.error('Error fetching teams:', err);
        },
      });
  }

  // Action button handler or navigation handler
  navigateToCreateTeam() {
    // Add your routing logic or modal trigger to open Team Creation
    // e.g., this.router.navigate(['/teams/create'], { queryParams: { scheduleId: this.selectedDate } });
  }

  getEquipmentLabel(eqId: number): string {
    const item = this.equipmentOptions.find((e) => e.value === eqId);
    return item ? item.label : '';
  }

  resetForm() {
    this.assignForm.reset();
    this.requiredSkills = [];
    this.userOptions = [];
    this.isEditMode = false;
    this.editingTeamId = null;
  }

  convertToDate(timeStr: string): Date | null {
    if (!timeStr) return null;

    const [h, m, s] = timeStr.split(':');
    const date = new Date();
    date.setHours(+h, +m, +s);

    return date;
  }

  // updateTeam() {
  //   if (this.teamForm.invalid) return;

  //   const formValue = this.teamForm.value;

  //   const payload = {
  //     team_id: this.editingTeamId,
  //     team_name: formValue.team_name,
  //     departure_time: this.formatTime(formValue.departure_time),
  //     event_time: this.formatTime(formValue.event_time),
  //     users: formValue.users,
  //   };

  //   this.loading = true;

  //   this.commonService
  //     .postData('api/teamAllocation/updateTeam', payload) // 🔁 confirm API
  //     .subscribe({
  //       next: (res: any) => {
  //         this.loading = false;

  //         if (res.status) {
  //           this.messageService.add({
  //             severity: 'success',
  //             summary: 'Success',
  //             detail: 'Team updated successfully',
  //           });

  //           this.showNewTeamModal = false;
  //           this.resetForm();

  //           // refresh
  //           this.getTeamsListByScheduledDates(this.selectedDate);
  //         }
  //       },
  //       error: (err) => {
  //         this.loading = false;

  //         this.messageService.add({
  //           severity: 'error',
  //           summary: 'Error',
  //           detail: err?.error?.message || 'Update failed',
  //         });
  //       },
  //     });
  // }

  goToViewEquipments() {
    this.router.navigateByUrl('equipment/assign-equipment/all-equipments');
  }

  goBack() {
    this.location.back();
  }

  // Generic download method using POST with responseType: 'blob'
  downloadFile(endpoint: string, defaultFileName: string) {
    if (!this.selectedSchedule) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select a schedule date first',
      });
      return;
    }

    const payload = {
      event_schedule_id: Number(this.selectedSchedule.event_schedule_id),
      scheduled_date: this.selectedSchedule.tentative_date
        ? new Date(this.selectedSchedule.tentative_date)
            .toISOString()
            .split('T')[0]
        : '',
    };

    // Request PDF/Excel file blob via POST
    this.commonService
      .postData(endpoint, payload, { responseType: 'blob' })
      .subscribe({
        next: (response: Blob | any) => {
          const blob = new Blob([response], {
            type: endpoint.includes('Pdf')
              ? 'application/pdf'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          });
          const url = window.URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = defaultFileName;
          anchor.click();
          window.URL.revokeObjectURL(url);

          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Download started successfully',
          });
        },
        error: (err: any) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to download file',
          });
          console.error('Download error:', err);
        },
      });
  }

  downloadPdf() {
    this.downloadFile(
      'api/equipment/downloadScheduledEquipmentDetailsPdf',
      `Team_Details_${this.selectedSchedule?.event_schedule_id || 'Schedule'}.pdf`,
    );
  }

  downloadExcel() {
    this.downloadFile(
      'api/equipment/downloadScheduledEquipmentDetailsExcel',
      `Team_Details_${this.selectedSchedule?.event_schedule_id || 'Schedule'}.xlsx`,
    );
  }
}
