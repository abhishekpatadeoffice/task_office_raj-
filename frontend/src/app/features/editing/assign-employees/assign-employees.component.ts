import { ActivatedRoute, Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import { Component, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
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
import { CommonService } from '../../../shared/services/common.service';
import { Location } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { CommonTableComponent } from '../../../shared/components/common-table/common-table.component';

@Component({
    selector: 'app-assign-employees',
    imports: [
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
    ],
    providers: [MessageService],
    templateUrl: './assign-employees.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './assign-employees.component.css'
})
export class AssignEmployeesComponent {
  summaryData: any = {};
  eventId: string = '';
  showTaskDialog = false;
  taskForm!: FormGroup;
  userRole!: string;
  loading = false;
  error = false;
  userId: any;
  isEditMode = false;
  selectedTask: any = null;
  eventColumns = [
    { field: 'task_name', header: 'Task Name' },
    { field: 'photos_count', header: 'Photos' },
    { field: 'videos_count', header: 'Videos' },
    { field: 'priority', header: 'Priority' },
    { field: 'weekly_deadline', header: 'Deadline', type: 'date' },
    { field: 'task_status', header: 'Status' },
  ];

  eventStatusClasses = {
    upcoming: 'status upcoming',
    'in progress': 'status pending',
    confirmed: 'status accepted',
    completed: 'status completed',
    cancelled: 'status rejected',
  };
  allTasks: any[] = [];

  constructor(
    // @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private apiService: CommonService,
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private location: Location,
    private messageService: MessageService,
  ) {
    // this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit() {
    this.taskForm = this.fb.group({
      event_details_id: [''],
      team_lead_id: [''],
      editor_id: [''],
      total_photos: [0],
      total_videos: [0],
      start_date: [''],
      end_date: [''],
      start_time: [null],
      end_time: [null],
      task_name: [''],
      status: [''],
      remarks: [''],
    });
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    const user = localStorage.getItem('user');

    if (user) {
      const parsedUser = JSON.parse(user);
      const rawRole = (parsedUser.rolename || '').toString().trim();
      // ✅ Normalize so it matches the 'Team Lead' comparisons used
      // throughout this component/template regardless of how the role
      // name is actually cased/spaced in the DB (e.g. "Teamlead").
      this.userRole =
        rawRole.toLowerCase() === 'teamlead' ? 'Team Lead' : rawRole;
      this.userId = parsedUser.id;
    }

    this.applyRoleValidators();

    this.getUsers();
    if (this.userRole === 'Admin') {
      this.getTaskListForAdmin();
    } else if (this.userRole === 'Team Lead') {
      this.getTeamLeadSummary();
    } else {
      this.getTasksForEditors();
    }
  }

  // ✅ Required fields differ by which flow this form is used for:
  // - Admin (assigning to a Team Lead): Event ID (guarded in createTaskForTeamLead),
  //   Team Lead, Start Date, End Date
  // - Team Lead (assigning to an Editor): Event Editing Assignment ID (guarded in
  //   createTaskForTeamLead), and every field of the task being created —
  //   Task Name, Editor, Total Photos, Total Videos, End Date
  applyRoleValidators() {
    const teamLeadId = this.taskForm.get('team_lead_id');
    const editorId = this.taskForm.get('editor_id');
    const startDate = this.taskForm.get('start_date');
    const endDate = this.taskForm.get('end_date');
    const taskName = this.taskForm.get('task_name');
    const totalPhotos = this.taskForm.get('total_photos');
    const totalVideos = this.taskForm.get('total_videos');

    if (this.userRole === 'Admin') {
      teamLeadId?.setValidators(Validators.required);
      startDate?.setValidators(Validators.required);
      endDate?.setValidators(Validators.required);

      editorId?.clearValidators();
      taskName?.clearValidators();
      totalPhotos?.clearValidators();
      totalVideos?.clearValidators();
    } else if (this.userRole === 'Team Lead') {
      editorId?.setValidators(Validators.required);
      taskName?.setValidators(Validators.required);
      totalPhotos?.setValidators(Validators.required);
      totalVideos?.setValidators(Validators.required);
      endDate?.setValidators(Validators.required);

      teamLeadId?.clearValidators();
      startDate?.clearValidators();
    }

    Object.keys(this.taskForm.controls).forEach((key) =>
      this.taskForm.get(key)?.updateValueAndValidity(),
    );
  }

  dashboardConfig: any = {
    Admin: {
      title: 'Admin Dashboard',
      showCreateBtn: true,
    },
    'Team Lead': {
      title: 'Post Production - Team Lead Dashboard',
      showCreateBtn: true,
    },
  };

  get currentConfig() {
    if (this.userRole === 'Admin') {
      return this.dashboardConfig['Admin'];
    }

    if (this.userRole === 'Team Lead') {
      return this.dashboardConfig['Team Lead'];
    }

    // ✅ fallback for any other role
    return {
      title: 'My Assigned Tasks',
      showCreateBtn: false,
    };
  }

  users: any[] = [];
  teamLeadOptions: any[] = [];

  getUsers() {
    this.apiService.getData('api/users/getUserDropdown').subscribe({
      next: (res: any) => {
        const users = res.data || [];

        let filteredUsers = [];

        const isTeamLead = (roleName: any) =>
          (roleName || '').toString().trim().toLowerCase() === 'teamlead';

        // ✅ Admin → only Team Leads
        if (this.userRole === 'Admin') {
          filteredUsers = users.filter((u: any) => isTeamLead(u.role_name));
        } else {
          // ✅ Team Lead → only users who report to this Team Lead
          filteredUsers = users.filter(
            (u: any) =>
              !isTeamLead(u.role_name) &&
              String(u.reporting_to) === String(this.userId),
          );
        }

        // ✅ Map for dropdown
        this.teamLeadOptions = filteredUsers.map((u: any) => ({
          label: u.name,
          value: u.id, // ✅ THIS WILL GO AS editor_id
        }));
      },
      error: () => {},
    });
  }

  getTasksForEditors() {
    this.loading = true;
    this.error = false;

    const payload = {
      user_id: this.userId,
    };

    this.apiService.getData('api/postProduction/getMyEditingTasks', payload).subscribe({
      next: (res: any) => {
        // ✅ FIX HERE
        this.allTasks = (res.data || []).map((item: any) => ({
          ...item,
          photos_count: Number(item.photos_count),
          videos_count: Number(item.videos_count),
        }));

        this.loading = false;
      },
      error: (err) => {
        console.error(err);
        this.loading = false;
        this.error = true;
      },
    });
  }

  markAsComplete(task: any) {
    const assignment_id = task.event_editing_assignment_id;

    this.apiService
      .getData('api/postProduction/completeEditingAssignment', assignment_id)
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Task Marked as Completed',
          });
          this.getTasksForEditors(); // refresh list
        },
        error: (err) => this.showApiError(err),
      });
  }

  searchText: string = '';
  onSearch() {}

 getTeamLeadSummary() {
    this.loading = true;
    this.error = false;

    this.apiService
      .getData(`api/postProduction/getEditingDashboardByTeamLead`, this.userId)
      .subscribe({
        next: (res: any) => {
          const apiData = res.data?.[0];

          if (!apiData) {
            this.summaryData = null;
            this.loading = false;
            return;
          }

          // ✅ Map tasks correctly from flat API response structure
          const mappedTasks = (apiData.tasks || []).map((task: any) => ({
            task_id: task.event_editing_task_id || task.task_id,
            task_name: task.task_name,
            status: task.task_status || task.status || 'pending',
            editor_name: task.editor_name || 'Unassigned',
            editor_id: task.editor_id,

            photos_count: Number(task.photos_count || task.assigned_photos || 0),
            videos_count: Number(task.videos_count || task.assigned_videos || 0),

            completed_photos: task.completed_photos || 0,
            completed_videos: task.completed_videos || 0,

            remaining_photos: task.remaining_photos || 0,
            remaining_videos: task.remaining_videos || 0,

            progress_percentage: Number(task.progress_percentage) || 0,
            weekly_deadline: task.weekly_deadline || apiData.end_date,
            deadline_time: task.deadline_time,
            start_date: apiData.start_date,
            end_date: apiData.end_date,
            start_time: apiData.start_time,
            end_time: apiData.end_time,
          }));

          const totalPhotos = Number(apiData.total_photos) || 0;
          const totalVideos = Number(apiData.total_videos) || 0;
          
          // Use summary object from API if available, fallback to zero
          const completedPhotos = Number(apiData.summary?.completed_photos || 0);
          const completedVideos = Number(apiData.summary?.completed_videos || 0);

          const completedTasks = mappedTasks.filter(
            (t: any) => t.status?.toLowerCase() === 'completed' || t.status?.toLowerCase() === 'complete'
          ).length;

          const progress = apiData.summary?.progress_percentage ?? (
            totalPhotos > 0 ? Math.round((completedPhotos / totalPhotos) * 100) : 0
          );

          // ✅ Construct summary object with direct root properties
          this.summaryData = {
            assignment: {
              id: apiData.event_editing_assignment_id,
              team_lead_name: apiData.team_lead_name,
              start_date: apiData.start_date,
              end_date: apiData.end_date,
              timeline_status: apiData.assignment_status || 'pending',
            },

            summary: {
              total_tasks: apiData.summary?.total_tasks ?? mappedTasks.length,
              completed_tasks: apiData.summary?.completed_tasks ?? completedTasks,
              total_photos_assigned: totalPhotos,
              total_videos_assigned: totalVideos,
              completed_photos: completedPhotos,
              completed_videos: completedVideos,
              remaining_photos: apiData.summary?.remaining_photos ?? (totalPhotos - completedPhotos),
              remaining_videos: apiData.summary?.remaining_videos ?? (totalVideos - completedVideos),
              progress_percentage: progress,
            },

            tasks: mappedTasks,
          };

          this.loading = false;
        },
        error: (err) => {
          console.error(err);
          this.loading = false;
          this.error = true;
        },
      });
  }

  getTaskListForAdmin() {
    this.loading = true;
    this.error = false;

    this.apiService
      .getData(`api/postProduction/getEditingDashboard`, this.eventId)
      .subscribe({
        next: (res: any) => {
          const rawData = res.data || res || [];

          // Map API data array to match Admin template requirements
          const teamLeads = rawData.map((item: any) => ({
            assignment_id: item.event_editing_assignment_id,
            team_lead_name: item.team_lead_name,
            start_date: item.start_date,
            end_date: item.end_date,
            total_photos: item.total_photos,
            total_videos: item.total_videos,
            completed_photos: item.summary?.completed_photos || 0,
            completed_videos: item.summary?.completed_videos || 0,
            remaining_photos: item.summary?.remaining_photos || 0,
            remaining_videos: item.summary?.remaining_videos || 0,
            activeTab: 'editors',
            open: true,
            tasks: (item.tasks || []).map((t: any) => ({
              ...t,
              status: t.task_status?.toLowerCase().replace(' ', '_'),
              photos: t.photos_count,
              videos: t.videos_count
            })),
            editors: (item.tasks || []).map((t: any) => ({
              editor_name: t.editor_name,
              assigned_photos: t.photos_count,
              completed_photos: 0,
              progress_percentage: 0,
              overall_status: t.task_status?.toLowerCase().replace(' ', '_')
            }))
          }));

          this.summaryData = {
            team_leads: teamLeads
          };

          this.loading = false;
        },
        error: (err) => {
          console.error(err);
          this.loading = false;
          this.error = true;
        },
      });
  }

  openTaskDialog() {
    this.showTaskDialog = true;
    this.isEditMode = false;
    this.selectedTask = null;
    this.taskForm.reset();

    // optional: auto-fill
    this.taskForm.patchValue({
      event_details_id: this.eventId,
      team_lead_id: this.summaryData?.assignment?.team_lead_id,
    });
  }

  createTaskForTeamLead() {
    if (this.taskForm.invalid) {
      this.taskForm.markAllAsTouched();
      return;
    }

    const formValue = this.taskForm.value;

    // ✅ ADMIN FLOW
    if (this.userRole === 'Admin') {
      // Event ID is required — it comes from the route, not a form field
      if (!this.eventId) {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Event ID is missing',
        });
        return;
      }

      const payload = {
        event_id: this.eventId,
        team_lead_id: formValue.team_lead_id,
        total_photos: formValue.total_photos,
        total_videos: formValue.total_videos,
        start_date: formValue.start_date,
        end_date: formValue.end_date,
        start_time: this.formatTime(formValue.start_time),
        end_time: this.formatTime(formValue.end_time),
      };

      this.apiService.postData('api/postProduction/createEditingAssignment', payload).subscribe({
        next: () => {
          this.showTaskDialog = false;
          this.getTaskListForAdmin(); // ✅ refresh admin UI
        },
        error: (err) => this.showApiError(err),
      });
    }

    // ✅ TEAM LEAD FLOW
    else if (this.userRole === 'Team Lead') {
      const assignmentId = this.summaryData?.assignment?.id;

      // Event Editing Assignment ID is required — it comes from the loaded
      // summary, not a form field
      if (!assignmentId) {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Editing assignment not found',
        });
        return;
      }

      const payload = {
        event_editing_assignment_id: assignmentId,
        tasks: [
          {
            task_name: formValue.task_name,
            editor_id: formValue.editor_id, // ✅ comes from dropdown
            photos_count: formValue.total_photos,
            videos_count: formValue.total_videos,
            priority: 'High',
            weekly_deadline: formValue.end_date,
            deadline_time: this.formatTime(formValue.end_time),
          },
        ],
      };

      this.apiService.postData('api/postProduction/createEditingTasks', payload).subscribe({
        next: () => {
          this.showTaskDialog = false;
          this.getTeamLeadSummary(); // ✅ refresh team lead UI
        },
        error: (err) => this.showApiError(err),
      });
    }
  }

  editTask(task: any) {
    
    this.isEditMode = true;
    this.selectedTask = task;
    this.showTaskDialog = true;

    this.taskForm.patchValue({
      task_name: task.task_name,
      editor_id: task.editor_id,

      total_photos: Number(task.photos_count),
      total_videos: Number(task.videos_count),

      // ✅ FIXED (now available in mappedTasks)
      start_date: task.start_date ? new Date(task.start_date) : null,
      // The task's own deadline (falls back to the assignment end date)
      end_date: task.weekly_deadline
        ? new Date(task.weekly_deadline)
        : task.end_date
          ? new Date(task.end_date)
          : null,
      start_time: this.convertToDate(task.start_time),
      end_time: this.convertToDate(task.deadline_time || task.end_time),

      // ✅ NEW
      status: task.status || 'pending',
      remarks: '',
    });
  }

  updateTask() {
    
    const formValue = this.taskForm.value;
    const payload = {
      event_editing_task_id: this.selectedTask?.task_id, // make sure id exists
      task_status: formValue.status,
      remarks: formValue.remarks,
      // ✅ Task details are saved too (the API keeps any field that is not sent)
      task_name: formValue.task_name,
      editor_id: formValue.editor_id,
      photos_count: Number(formValue.total_photos) || 0,
      videos_count: Number(formValue.total_videos) || 0,
      weekly_deadline: this.toLocalDate(formValue.end_date),
      deadline_time: this.formatTime(formValue.end_time),
    };

    this.apiService.updateData('api/postProduction/updateEditingTaskStatus', payload).subscribe({
      next: () => {
        this.showTaskDialog = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Task updated successfully',
        });
        this.getTeamLeadSummary();
      },
      error: (err) => this.showApiError(err),
    });
  }

  // Date -> "YYYY-MM-DD" in local time (avoids the UTC shift of toISOString)
  toLocalDate(value: any): string | null {
    if (!value) return null;
    const d = new Date(value);
    if (isNaN(d.getTime())) return null;
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${month}-${day}`;
  }

  // Shows the backend's error message (e.g. "Task quantities exceed the editing
  // assignment totals") as a toast instead of only logging it to the console.
  showApiError(err: any) {
    console.error(err);
    const detail =
      err?.error?.message ||
      err?.error?.errors?.[0]?.message ||
      (err?.status === 0 ? 'Unable to reach the server. Please try again.' : 'Something went wrong. Please try again.');
    this.messageService.add({ severity: 'error', summary: 'Error', detail });
  }

  convertToDate(time: string): Date | null {
    if (!time) return null;

    const [h, m, s] = time.split(':');
    const date = new Date();
    date.setHours(+h, +m, +(s || 0));

    return date;
  }

  formatTime(time: string): string | null {
    if (!time) return null;

    const date = new Date(time);
    return date.toTimeString().split(' ')[0]; // HH:MM:SS
  }

  goBack() {
    this.location.back();
  }

  assignTask(task: any) {
    console.log('Assign clicked:', task);
    // open assign modal OR call API
  }
}
