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
    selector: 'app-dept-management',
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
    templateUrl: './dept-management.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './dept-management.component.css'
})
export class DeptManagementComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date | null = null;

  chartOption: any; // Your ECharts config here
  deptForm!: FormGroup;
  showNewDeptModal: boolean = false;
  departments: any = [];
  users: any = [];
  loadingTable = false;
  loading = false;
  isEditMode: boolean = false;
  selectedDeptId: any;
  status: any;
  @ViewChild('table') table: any;
  currentPage: number = 1;
  pageSize: number = 5;
  totalRecords: number = 0;
  searchText: string = '';

  deptColumns = [
    { field: 'sr', header: 'S.No' },
    { field: 'department_name', header: 'Department Name' },
    { field: 'department_head_name', header: 'Department Head' },
    // { field: 'status_display', header: 'Status' },
    { field: 'created_at', header: 'Created At', type: 'date' },
    // { field: 'updated_at', header: 'Updated At', type: 'date' },
  ];

  deptStatusClasses = {
    active: 'status completed',
    inactive: 'status pending',
  };

  constructor(
    // @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private fb: FormBuilder,
    private commonService: CommonService,
    private messageService: MessageService,
    private location: Location,
  ) {
    // this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit() {
    this.deptForm = this.fb.group({
      department_name: ['', Validators.required],
      department_head_id: [''],
    });
    this.getDepartments();
    this.getUsers();
  }

  getUsers() {
    this.loadingTable = true;

    this.commonService.getData('api/users/getUserList').subscribe({
      next: (res: any) => {
        console.log(res);
        this.users = res.data || [];
        this.loadingTable = false;
      },
      error: () => {
        this.loadingTable = false;
      },
    });
  }

  getDepartments() {
    this.loadingTable = true;

    const params =
      `?page=${this.currentPage}&limit=${this.pageSize}` +
      (this.searchText ? `&search=${encodeURIComponent(this.searchText)}` : '');

    this.commonService
      .getData(`api/master/department/getDepartmentList${params}`)
      .subscribe({
        next: (res: any) => {
          const data = res.data || res;

          this.departments = (data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
            status_display: item.status ? 'Active' : 'Inactive',
          }));

          this.totalRecords =
            res.pagination?.totalRecords ||
            res.pagination?.total ||
            this.departments.length;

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
    this.getDepartments();
  }

  onSearch() {
    this.currentPage = 1;
    this.getDepartments();
  }

  createDept() {
    if (this.deptForm.invalid) {
      this.deptForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const formValue = this.deptForm.value;
    const payload = {
      ...formValue,
      department_head_id: formValue.department_head_id || null,
    };

    this.commonService
      .postData('api/master/department/createDepartment', payload)
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Department created successfully',
          });

          // refresh user list
          this.getDepartments();

          // close modal
          this.showNewDeptModal = false;

          // reset form
          this.deptForm.reset();

          this.loading = false;
        },

        error: (err) => {
          console.log(err);

          this.loading = false;

          // API validation message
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
              detail: 'Department creation failed',
            });
          }
        },
      });
  }

  openEditDeptDialogue(id: number) {
    this.isEditMode = true;
    this.selectedDeptId = id;

    this.showNewDeptModal = true;

    this.getDepartmentById(id);
  }

  getDepartmentById(department_id: number) {
    this.commonService
      .getData(`api/master/department/getDepartmentById/${department_id}`)
      .subscribe({
        next: (res: any) => {
          if (!res.status) {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: res.message,
            });
            return;
          }

          const dept = res.data;

          this.deptForm.patchValue({
            department_name: dept.department_name,
            department_head_id: dept.department_head_id,
            status: dept.status,
          });

          this.status = dept.status;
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
              detail: 'Failed to load department details',
            });
          }
        },
      });
  }

  updateDept() {
    if (this.deptForm.invalid) {
      this.deptForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const formValue = this.deptForm.value;
    const payload = {
      ...formValue,
      department_head_id: formValue.department_head_id || null,
      status: this.status,
    };

    this.commonService
      .updateData(
        `api/master/department/updateDepartment/${this.selectedDeptId}`,
        payload,
      )
      .subscribe({
        next: (res: any) => {
          if (!res.status) {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: res.message,
            });
            this.loading = false;
            return;
          }

          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Department updated successfully',
          });

          // Refresh department table
          this.getDepartments();

          // Close modal
          this.showNewDeptModal = false;

          // Reset form
          this.deptForm.reset();

          this.isEditMode = false;
          this.selectedDeptId = null;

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
              detail: 'Department update failed',
            });
          }
        },
      });
  }

  resetForm() {
    this.deptForm.reset({
      department_name: '',
      department_head_id: null,
    });

    this.isEditMode = false;
  }

  openNewDeptForm() {
    this.showNewDeptModal = true;
  }

  enquiries = [
    {
      id: 'ENQ001',
      name: 'Rajesh Sharma',
      phone: '+9123456789',
      type: 'Social',
      category: 'Wedding',
      source: 'WhatsApp',
      date: '31 Jan, 2026',
      city: 'Pune',
      budget: '₹5L',
      status: 'New',
    },
    {
      id: 'ENQ002',
      name: 'Tech Company',
      phone: '+9123456789',
      type: 'Corporate',
      category: 'Opening',
      source: 'WhatsApp',
      date: '1 Feb, 2026',
      city: 'Mumbai',
      budget: '₹12L',
      status: 'In negotiation',
    },
  ];

  goBack() {
    this.location.back();
  }
}
