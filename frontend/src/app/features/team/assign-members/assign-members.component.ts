import { CheckboxModule } from 'primeng/checkbox';
import { Router } from '@angular/router';
import { SelectItem } from 'primeng/api';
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
import { CommonTableComponent } from '../../../shared/components/common-table/common-table.component';
import { MessageService } from 'primeng/api';
import { ActivatedRoute } from '@angular/router';
import { CommonService } from '../../../shared/services/common.service';
import { ToastModule } from 'primeng/toast';
import { ReactiveFormsModule } from '@angular/forms';
import { MultiSelectModule } from 'primeng/multiselect';
import { Location } from '@angular/common';

@Component({
    selector: 'app-assign-members',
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
        ToastModule,
        CommonTableComponent,
        ReactiveFormsModule,
        MultiSelectModule,
    ],
    providers: [MessageService],
    templateUrl: './assign-members.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './assign-members.component.css'
})
export class AssignMembersComponent {
  assignedTeamMembers = [
    {
      avatar: 'https://randomuser.me/api/portraits/men/11.jpg',
      name: 'Ajinkya Manurkar',
      selected: true,
    },
    {
      avatar: 'https://randomuser.me/api/portraits/men/32.jpg',
      name: 'Nilesh Deshpande',
      selected: true,
    },
  ];

  events = [
    { label: 'Wedding', value: 'wedding' },
    { label: 'Engagement', value: 'engagement' },
  ];
  eventId: string = '';
  assignedMembers = [
    {
      name: 'Ajinkya Manurkar',
      role: 'Photographer',
      type: 'inhouse',
      avatar: 'https://randomuser.me/api/portraits/men/11.jpg',
      selected: false,
      status: '',
    },
  ];

  availableMembers = [
    {
      name: '',
      role: '',
      type: '',
      avatar: '',
      selected: false,
      user_id: '',
      skillsets: '',
    },
  ];
  eventDetails: any;
  isAssigningMembers: boolean = false;
  dateOptions: any[] = [];
  selectedDate: any = null;
  showCreateModal: boolean = false;
  searchText: any = '';
  eventSchedules: any[] = [];
  teamOptions: any[] = [];
  selectedSchedule: any = null;
  selectedTeam: any;
  loadingTable: boolean = false;
  allUsers: any[] = [];
  userColumns = [
    { field: 'name', header: 'Name' },
    { field: 'departure_time', header: 'Departure Time' },
    { field: 'date', header: 'Event Time' },
    { field: 'status', header: 'Status' },
    { field: 'rejection_reason', header: 'Rejection Reason' },
  ];
  userStatusClasses: any = {
    accepted: 'status accepted',
    rejected: 'status rejected',
    pending: 'status pending',
  };
  showNewTeamModal: boolean = false;
  teamForm!: FormGroup;
  requiredSkills: any[] = [];
  userOptions: any[] = [];
  loading: boolean = false;
  isEditMode: boolean = false;
  editingTeamId: any = null;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private commonService: CommonService,
    private messageService: MessageService,
    private location: Location,
  ) {}

  ngOnInit() {
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    this.getEventDetails();
    this.getAssignedMembers();
    this.getEventScheduleDates();
    // ✅ Required: Event ID (implicit via route/this.eventId), Event Schedule ID,
    // Team Name, and Users (at least 1). Everything else optional.
    this.teamForm = this.fb.group({
      schedule_id: [null, Validators.required],
      team_name: ['', Validators.required],
      departure_time: [''],
      event_time: [''],
      users: [[], Validators.required],
    });
  }

  markGroupPhoto(row: any) {
    const payload = {
      event_team_assignment_id: Number(row.event_team_assignment_id),
    };

    this.commonService.postData('api/team/markGroupPhoto', payload).subscribe({
      next: (res: any) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'This team member marked to upload Group photo successfully',
        });

        // 1. Immediately mutate local row state so the UI button changes instantly
        row.is_group_photo = true;

        // 2. Fetch latest team members table data if a team is currently selected
        if (this.selectedTeam) {
          this.getUsersByTeamId(this.selectedTeam);
        }
      },
      error: (err: any) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to mark group photo',
        });
      },
    });
  }

  getEventScheduleDates() {
    this.commonService
      .getData('api/team/getEventScheduleWithSkillsets', this.eventId)
      .subscribe({
        next: (res: any) => {
          // 1. Fix condition: use res.status instead of res.success
          if (res?.status) {
            this.eventSchedules = res.data || [];

            // 2. Fix key mapping: use event_schedule_id
            this.dateOptions = this.eventSchedules.map((item: any) => ({
              label: `${this.formatDate(item.tentative_date)} (${item.shift})`,
              value: item.event_schedule_id,
            }));

            // ✅ AUTO SELECT FIRST OPTION
            if (this.eventSchedules.length > 0) {
              const first = this.eventSchedules[0];

              this.selectedSchedule = first;
              this.selectedDate = first.event_schedule_id;

              // Patch form control if using Reactive Forms
              if (this.teamForm?.get('schedule_id')) {
                this.teamForm.patchValue({
                  schedule_id: first.event_schedule_id,
                });
              }

              // ✅ Trigger change callback
              this.onDateChange(first.event_schedule_id);
            }
          }
        },
        error: (err) => {
          console.error('Error fetching event schedules:', err);
        },
      });
  }

  onDateChange(scheduleId: any) {
    if (!scheduleId) return;

    // Fix property lookup: check event_schedule_id instead of schedule_id
    this.selectedSchedule = this.eventSchedules.find(
      (s: any) => s.event_schedule_id == scheduleId,
    );

    // Update required skills for selected schedule
    if (this.selectedSchedule?.skillsets) {
      this.requiredSkills = this.selectedSchedule.skillsets.map(
        (skill: any) => ({
          name: skill.skillset_name,
          count: skill.required_count,
        }),
      );
    } else {
      this.requiredSkills = [];
    }

    // Trigger dependant dropdowns and member fetching
    if (!this.isEditMode) {
      this.getAvailableMembers(scheduleId);
    }
    this.getTeamsListByScheduledDates(scheduleId);
  }

  onScheduleChange(scheduleId: any) {
    this.onDateChange(scheduleId);
  }

  getTeamsListByScheduledDates(scheduleId: any) {
    const payload = {
      event_id: this.eventId,
      event_schedule_id: scheduleId,
    };

    this.commonService
      .getData('api/team/getTeamsListByScheduledDates', payload)
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.teamOptions = res.data.map((team: any) => ({
              label: team.team_name,
              value: team.event_team_id,
            }));

            // ✅ AUTO SELECT FIRST TEAM
            if (this.teamOptions.length > 0) {
              this.selectedTeam = this.teamOptions[0].value;

              // 🔥 CALL NEXT API AUTOMATICALLY
              this.getUsersByTeamId(this.selectedTeam);
            } else {
              // optional: reset if no teams
              this.selectedTeam = null;
              this.allUsers = [];
            }
          }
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

  getEventDetails() {
    if (!this.eventId) return;

    this.commonService
      .getData('api/event/getEventById', this.eventId)
      .subscribe({
        next: (res: any) => {
          // ✅ Check res.status and extract res.data
          if (res?.status && res.data) {
            this.eventDetails = res.data;
          } else {
            this.eventDetails = null;
          }
        },
        error: (err) => {
          console.error('Error fetching event details:', err);
          this.eventDetails = null;
        },
      });
  }

  onTeamChange(teamId: any) {
    this.getUsersByTeamId(teamId);
  }

  getUsersByTeamId(teamId: any) {
    if (!teamId) return;

    this.loadingTable = true;

    this.commonService
      .getData('api/team/getUserAssignedToTeamByTeamId', teamId)
      .subscribe({
        next: (res: any) => {
          // ✅ Check if res.data exists and has a users array
          if (res?.status && res.data?.users) {
            const team = res.data; // res.data is directly the team object

            // Map users array for the common table
            this.allUsers = team.users.map((user: any) => ({
              user_id: user.user_id,
              name: user.user_name,
              status: user.assignment_status, // 👈 Maps 'assignment_status' to 'status' for table/badges
              rejection_reason: user.rejection_reason,
              is_group_photo: user.is_group_photo,
              event_team_assignment_id: user.event_team_assignment_id,

              // Fields required for edit mode
              team_id: team.event_team_id || team.team_id,
              team_name: team.team_name,
              departure_time: this.formatTime12Hour(team.departure_time),
              date: team.event_time,
              users: team.users.map((u: any) => u.user_id),
            }));
          } else {
            this.allUsers = [];
          }

          this.loadingTable = false;
        },
        error: (err) => {
          console.error('Error fetching assigned team users:', err);
          this.allUsers = [];
          this.loadingTable = false;
        },
      });
  }

  // 💡 Helper function to convert "11:13:00" to readable "11:13 AM" format
  formatTime12Hour(timeStr: string): string {
    if (!timeStr) return '-';
    const [hours, minutes] = timeStr.split(':');
    let h = parseInt(hours, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${minutes} ${ampm}`;
  }

  getAvailableMembers(
    scheduleId: any,
    selectedUsers: any[] = [],
    callback?: Function,
  ) {
    if (!scheduleId) return;

    const params = {
      event_id: this.eventId,
      event_schedule_id: scheduleId,
    };

    // Uses your updated getData signature with params
    this.commonService
      .getData('api/team/getAvailableTeamMembers', params)
      .subscribe({
        next: (res: any) => {
          if (res && res.status) {
            const availableUsers = res.data || res.users || [];
            this.userOptions = this.mergeUsers(availableUsers, selectedUsers);
          } else {
            this.userOptions = this.mergeUsers([], selectedUsers);
          }

          // Trigger callback after loading options if provided
          if (callback) {
            callback();
          }
        },
        error: (err) => {
          console.error('Error fetching team members', err);
          this.userOptions = this.mergeUsers([], selectedUsers);
          if (callback) {
            callback();
          }
        },
      });
  }

  mergeUsers(available: any[], selected: any[]) {
    const map = new Map();

    // ✅ Available users (Normalize IDs to String)
    available.forEach((u: any) => {
      const rawId = u.user_id || u.id;
      const name = u.user_name || u.name;

      if (rawId !== undefined && rawId !== null) {
        const id = String(rawId);
        map.set(id, {
          label: name,
          value: id,
        });
      }
    });

    // ✅ Selected users (Force add if missing during edit mode)
    selected.forEach((u: any) => {
      const rawId = u.user_id || u.id;
      const name = u.user_name || u.name;

      if (rawId !== undefined && rawId !== null) {
        const id = String(rawId);
        if (!map.has(id)) {
          map.set(id, {
            label: name,
            value: id,
          });
        }
      }
    });

    return Array.from(map.values());
  }

  parseSkills(skillStr: string): string[] {
    if (!skillStr) return [];

    return skillStr
      .replace(/[{}]/g, '') // remove {}
      .split(',')
      .map((s) => s.trim());
  }

  formatTime(date: Date): string {
    if (!date) return '';

    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');

    return `${hours}:${minutes}:00`;
  }

  createTeam() {
    if (this.teamForm.invalid) {
      this.teamForm.markAllAsTouched();
      return;
    }

    const formValue = this.teamForm.value;

    const payload = {
      event_id: this.eventId,
      event_schedule_id: formValue.schedule_id,
      team_name: formValue.team_name,
      departure_time: this.formatTime(formValue.departure_time),
      event_time: this.formatTime(formValue.event_time),
      users: formValue.users,
    };

    this.loading = true;

    this.commonService
      .postData('api/team/createTeamAndAssignUsers', payload)
      .subscribe({
        next: (res: any) => {
          this.loading = false;

          if (res) {
            // ✅ SUCCESS TOAST
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: res.message || 'Team created successfully',
            });

            // ✅ CLOSE MODAL
            this.showNewTeamModal = false;

            // ✅ RESET FORM
            this.teamForm.reset();
            this.requiredSkills = [];
            this.userOptions = [];

            // ✅ REFRESH TEAM LIST
            this.getTeamsListByScheduledDates(formValue.schedule_id);
          }
        },

        error: (err) => {
          this.loading = false;

          let errorMessage = 'Something went wrong';

          if (err?.error) {
            // API message
            if (err.error.message) {
              errorMessage = err.error.message;
            }
            // validation errors
            else if (Array.isArray(err.error.errors)) {
              errorMessage = err.error.errors.join(', ');
            }
          }

          // ❌ ERROR TOAST
          this.messageService.add({
            severity: 'error',
            summary: `Error ${err.status || ''}`,
            detail: errorMessage,
          });

          console.error('Create Team Error:', err);
        },
      });
  }

  resetForm() {
    this.teamForm.reset();
    this.requiredSkills = [];
    this.userOptions = [];
    this.isEditMode = false;
    this.editingTeamId = null;
  }

  assignTeam(id: any) {}

  getAssignedMembers() {
    this.commonService
      .getData('api/team/getAssignedTeamMembers', this.eventId)
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.assignedMembers = res.data.map((item: any) => ({
              user_id: item.user_id,
              name: item.name,

              // map correctly
              role: item.employment_type?.replace('_', ' '),
              status: item.status,

              avatar: 'https://randomuser.me/api/portraits/men/11.jpg', // fallback image
              selected: false,
            }));
          }
        },
        error: (err) => {
          console.error('Error fetching assigned members', err);
        },
      });
  }

  assignMembers() {
    const selectedMembers = this.availableMembers.filter((m) => m.selected);

    if (!selectedMembers.length) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Please select at least one member',
      });
      return;
    }

    const payload = {
      user_ids: selectedMembers.map((m) => Number(m.user_id)),
    };

    this.isAssigningMembers = true;

    this.commonService
      .putDataWithParam('api/team/assignTeamToEvent', this.eventId, payload)
      .subscribe({
        next: (res: any) => {
          this.isAssigningMembers = false;

          // ✅ SUCCESS MESSAGE FROM API
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res?.message || 'Members assigned successfully',
          });

          // refresh list
          this.getAssignedMembers();
          this.getAvailableMembers(this.selectedSchedule);

          // reset selection
          this.availableMembers.forEach((m) => (m.selected = false));
        },

        error: (err) => {
          this.isAssigningMembers = false;

          // ✅ HANDLE 400 / VALIDATION / OTHER ERRORS
          let errorMessage = 'Something went wrong';

          if (err?.error) {
            // Case 1: message present
            if (err.error.message) {
              errorMessage = err.error.message;
            }

            // Case 2: validation errors array
            else if (Array.isArray(err.error.errors)) {
              errorMessage = err.error.errors.join(', ');
            }
          }

          this.messageService.add({
            severity: 'error',
            summary: `Error ${err.status || ''}`,
            detail: errorMessage,
          });

          console.error('Assign Members Error:', err);
        },
      });
  }

  editTeam(row: any) {
    this.isEditMode = true;
    this.showNewTeamModal = true;
    this.editingTeamId = row.team_id || row.event_team_id;

    this.commonService
      .getData('api/team/getTeamById', this.editingTeamId)
      .subscribe({
        next: (res: any) => {
          if (res?.status && res.data) {
            const team = res.data;

            // 1. Get schedule ID
            const scheduleId = team.event_schedule_id || team.schedule_id;
            this.selectedDate = scheduleId;

            // ✅ 2. FIX: Map required skills for the modal display
            this.selectedSchedule = this.eventSchedules.find(
              (s: any) => s.event_schedule_id == scheduleId,
            );

            if (this.selectedSchedule?.skillsets) {
              this.requiredSkills = this.selectedSchedule.skillsets.map(
                (skill: any) => ({
                  name: skill.skillset_name,
                  count: skill.required_count,
                }),
              );
            } else {
              this.requiredSkills = [];
            }

            const selectedUsers = team.users || [];

            // Convert IDs consistently to String to match userOptions
            const userIds = selectedUsers.map((u: any) => String(u.user_id));

            // 3. Fetch available members and patch the form
            this.getAvailableMembers(scheduleId, selectedUsers, () => {
              const depTime = this.convertToDate(team.departure_time);
              const eventTime = this.convertToDate(team.event_time);

              this.teamForm.patchValue({
                schedule_id: scheduleId,
                team_name: team.team_name || '',
                departure_time: depTime,
                event_time: eventTime,
                users: userIds,
              });
            });
          }
        },
        error: (err) => {
          console.error('Error fetching team by ID:', err);
        },
      });
  }

  convertToDate(timeStr: string): Date | null {
    if (!timeStr) return null;

    const [h, m, s] = timeStr.split(':');
    const date = new Date();
    date.setHours(+h, +m, +s);

    return date;
  }

  updateTeam() {
    if (this.teamForm.invalid) {
      this.teamForm.markAllAsTouched();
      return;
    }

    const formValue = this.teamForm.value;

    // Build the payload per endpoint specification
    const payload = {
      team_name: formValue.team_name,
      departure_time: this.formatTime(formValue.departure_time),
      event_time: this.formatTime(formValue.event_time),
      status: true,
      // Ensure user IDs are passed as numbers in the array
      users: (formValue.users || []).map((id: any) => Number(id)),
    };

    this.loading = true;

    // Assuming updateData accepts (endpoint, id, payload) or (endpointWithId, payload)
    this.commonService
      .updateData(
        `api/team/updateTeamAndAssignUsers/${this.editingTeamId}`,
        payload,
      )
      .subscribe({
        next: (res: any) => {
          this.loading = false;

          if (res?.status) {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: res.message || 'Team updated successfully',
            });

            this.showNewTeamModal = false;
            this.resetForm();

            // Refresh teams list
            this.getTeamsListByScheduledDates(this.selectedDate);
          }
        },
        error: (err: any) => {
          this.loading = false;

          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Update failed',
          });
        },
      });
  }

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
      'api/team/downloadScheduledTeamDetailsPdf',
      `Team_Details_${this.selectedSchedule?.event_schedule_id || 'Schedule'}.pdf`,
    );
  }

  downloadExcel() {
    this.downloadFile(
      'api/team/downloadScheduledTeamDetailsExcel',
      `Team_Details_${this.selectedSchedule?.event_schedule_id || 'Schedule'}.xlsx`,
    );
  }
}
