import { Router } from '@angular/router';
import { SelectItem } from 'primeng/api';
import {
  Component,
  AfterViewInit,
  Inject,
  PLATFORM_ID,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';

import { DatePickerModule } from 'primeng/datepicker';
import { FormBuilder, FormGroup, FormsModule, Validators } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { NgxEchartsModule } from 'ngx-echarts';
import { isPlatformBrowser } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ReactiveFormsModule } from '@angular/forms';
import { CommonService } from '../../shared/services/common.service';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Location } from '@angular/common';
import { CommonTableComponent } from '../../shared/components/common-table/common-table.component';

@Component({
    selector: 'app-leave-management',
    imports: [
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
    CommonTableComponent
],
    providers: [MessageService],
    templateUrl: './leave-management.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './leave-management.component.css'
})
export class LeaveManagementComponent {
  isBrowser = false;

  leaveForm!: FormGroup;
  showNewLeaveModal: boolean = false;
  leaves: any = [];
  users: any = [];
  loadingTable = false;
  loading = false;
  isEditMode: boolean = false;
  selectedLeaveId: any;
  @ViewChild('table') table: any;
  currentPage: number = 1;
  pageSize: number = 5;
  totalRecords: number = 0;
  searchText: string = '';

  // Filter shown above the table (uses the same leave_status field the API accepts)
  statusFilter: string = '';

  leaveTypeOptions = [
    { label: 'Sick Leave', value: 'Sick Leave' },
    { label: 'Casual Leave', value: 'Casual Leave' },
    { label: 'Paid Leave', value: 'Paid Leave' },
    { label: 'Unpaid Leave', value: 'Unpaid Leave' },
  ];

  leaveStatusOptions = [
    { label: 'Requested', value: 'Requested' },
    { label: 'Approved', value: 'Approved' },
    { label: 'Rejected', value: 'Rejected' },
    { label: 'Cancelled', value: 'Cancelled' },
  ];

  leaveStatusFilterOptions = [
    { label: 'All', value: '' },
    { label: 'Requested', value: 'Requested' },
    { label: 'Approved', value: 'Approved' },
    { label: 'Rejected', value: 'Rejected' },
    { label: 'Cancelled', value: 'Cancelled' },
  ];

  leaveColumns = [
    { field: 'sr', header: 'S.No' },
    { field: 'user_name', header: 'Employee Name' },
    { field: 'leave_type', header: 'Leave Type' },
    { field: 'start_date', header: 'From Date', type: 'date' },
    { field: 'end_date', header: 'To Date', type: 'date' },
    { field: 'reason', header: 'Reason' },
    { field: 'leave_status', header: 'Status', type: 'status' },
  ];

  leaveStatusClasses = {
    requested: 'status pending',
    approved: 'status completed',
    rejected: 'status upcoming',
    cancelled: 'status upcoming',
  };

  constructor(
    private router: Router,
    private fb: FormBuilder,
    private commonService: CommonService,
    private messageService: MessageService,
    private location: Location,
  ) {}

  ngOnInit() {
    this.leaveForm = this.fb.group({
      user_id: ['', Validators.required],
      leave_type: [''],
      start_date: ['', Validators.required],
      end_date: ['', Validators.required],
      leave_status: ['Requested'],
      reason: [''],
    });

    this.getUsers();
    this.getLeaves();
  }

  getUsers() {
    this.commonService.getData('api/users/getUserDropdown').subscribe({
      next: (res: any) => {
        this.users = res.data || [];
      },
      error: () => {},
    });
  }

  getLeaves() {
    this.loadingTable = true;

    const payload = {
      user_id: null,
      leave_status: this.statusFilter || '',
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
    };

    this.commonService
      .postData('api/master/userLeaves/getAllLeaves', payload)
      .subscribe({
        next: (res: any) => {
          this.leaves = (res.data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
            user_name:
              item.user_name ||
              item.employee_name ||
              [item.first_name, item.last_name].filter(Boolean).join(' ') ||
              item.user?.first_name ||
              'N/A',
            leave_status: item.leave_status?.toLowerCase(),
          }));

          this.totalRecords =
            res.pagination?.totalRecords ||
            res.pagination?.total ||
            this.leaves.length;

          this.loadingTable = false;
        },
        error: (err) => {
          console.error(err);
          this.loadingTable = false;
        },
      });
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;
    this.getLeaves();
  }

  onSearch() {
    this.currentPage = 1;
    this.getLeaves();
  }

  onStatusFilterChange() {
    this.currentPage = 1;
    this.getLeaves();
  }

  formatDate(date: any) {
    if (!date) return null;

    const d = new Date(date);
    const year = d.getFullYear();
    const month = ('0' + (d.getMonth() + 1)).slice(-2);
    const day = ('0' + d.getDate()).slice(-2);

    return `${year}-${month}-${day}`;
  }

  createLeave() {
    if (this.leaveForm.invalid) {
      this.leaveForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const form = this.leaveForm.value;

    const payload = {
      user_id: form.user_id,
      leave_type: form.leave_type,
      start_date: this.formatDate(form.start_date),
      end_date: this.formatDate(form.end_date),
      leave_status: form.leave_status,
      reason: form.reason,
    };

    this.commonService
      .postData('api/master/userLeaves/createUserLeaves', payload)
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Leave created successfully',
          });

          this.getLeaves();
          this.showNewLeaveModal = false;
          this.leaveForm.reset();
          this.loading = false;
        },

        error: (err) => {
          this.loading = false;

          if (err.status === 400 && err.error?.errors?.length) {
            this.messageService.add({
              severity: 'error',
              summary: 'Validation Error',
              detail: err.error.errors[0],
            });
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Leave creation failed',
            });
          }
        },
      });
  }

  openEditLeaveDialogue(id: number) {
    this.isEditMode = true;
    this.selectedLeaveId = id;

    this.showNewLeaveModal = true;

    this.getLeaveById(id);
  }

  getLeaveById(user_leave_id: number) {
    this.commonService
      .getData(`api/master/userLeaves/getLeaveDetailsById/${user_leave_id}`)
      .subscribe({
        next: (res: any) => {
          const leave = res.data;

          if (!leave) {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: res.message || 'Leave data not found',
            });
            return;
          }

          this.leaveForm.patchValue({
            user_id: leave.user_id,
            leave_type: leave.leave_type,
            start_date: leave.start_date ? new Date(leave.start_date) : null,
            end_date: leave.end_date ? new Date(leave.end_date) : null,
            leave_status: leave.leave_status,
            reason: leave.reason,
          });
        },

        error: (err) => {
          if (err.status === 400 && err.error?.errors?.length) {
            this.messageService.add({
              severity: 'error',
              summary: 'Validation Error',
              detail: err.error.errors[0],
            });
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to load leave details',
            });
          }
        },
      });
  }

  updateLeave() {
    if (this.leaveForm.invalid) {
      this.leaveForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const form = this.leaveForm.value;

    const payload = {
      user_id: form.user_id,
      leave_type: form.leave_type,
      start_date: this.formatDate(form.start_date),
      end_date: this.formatDate(form.end_date),
      leave_status: form.leave_status,
      reason: form.reason,
    };

    this.commonService
      .updateData(
        `api/master/userLeaves/updateUserLeaves/${this.selectedLeaveId}`,
        payload,
      )
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Leave updated successfully',
          });

          this.getLeaves();
          this.showNewLeaveModal = false;
          this.leaveForm.reset();
          this.isEditMode = false;
          this.selectedLeaveId = null;
          this.loading = false;
        },

        error: (err) => {
          this.loading = false;

          if (err.status === 400 && err.error?.errors?.length) {
            this.messageService.add({
              severity: 'error',
              summary: 'Validation Error',
              detail: err.error.errors[0],
            });
          } else {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Leave update failed',
            });
          }
        },
      });
  }

  resetForm() {
    this.leaveForm.reset({
      user_id: '',
      leave_type: '',
      start_date: '',
      end_date: '',
      leave_status: 'Requested',
      reason: '',
    });

    this.isEditMode = false;
    this.selectedLeaveId = null;
  }

  openNewLeaveForm() {
    this.isEditMode = false;
    this.selectedLeaveId = null;
    this.leaveForm.reset({ leave_status: 'Requested' });
    this.showNewLeaveModal = true;
  }

  goBack() {
    this.location.back();
  }
}
