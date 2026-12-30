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
    selector: 'app-role-management',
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
    templateUrl: './role-management.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './role-management.component.css'
})
export class RoleManagementComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date | null = null;

  showNewRoleModal: boolean = false;

  roleForm!: FormGroup;

  statuses = [
    { label: 'Active', value: true },
    { label: 'Inactive', value: false },
  ];
  roles: any = [];
  isEditMode = false;
  selectedRoleId: string = '';
  loading = false;
  loadingTable = false;
  currentPage: number = 1;
  pageSize: number = 5;
  totalRecords: number = 0;
  searchText: string = '';

  roleColumns = [
    { field: 'sr', header: 'S.No' },
    { field: 'role_name', header: 'Role Name' },
    // { field: 'status_display', header: 'Status' },
    { field: 'created_at', header: 'Created At', type: 'date' },
    // { field: 'updated_at', header: 'Updated At', type: 'date' },
  ];

  roleStatusClasses = {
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
    this.roleForm = this.fb.group({
      role_name: ['', Validators.required],
      // status: [''],
    });

    this.getRoles();
  }

  getRoles() {
    this.loadingTable = true;

    const params =
      `?page=${this.currentPage}&limit=${this.pageSize}` +
      (this.searchText ? `&search=${encodeURIComponent(this.searchText)}` : '');

    this.commonService
      .getData(`api/master/role/getAllRole${params}`)
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.roles = (res.data || []).map((item: any, index: number) => ({
              ...item,
              sr: (this.currentPage - 1) * this.pageSize + index + 1,
              status_display: item.status ? 'Active' : 'Inactive',
            }));

            this.totalRecords =
              res.pagination?.totalRecords || res.pagination?.total || 0;
          }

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
    this.getRoles();
  }

  onSearch() {
    this.currentPage = 1;
    this.getRoles();
  }

  @ViewChild('table') table: any;

  applyFilter(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.table.filterGlobal(value, 'contains');
  }
  createRole() {
    if (this.roleForm.invalid) {
      this.roleForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const payload = {
      role_name: this.roleForm.value.role_name,
    };

    this.commonService
      .postData('api/master/role/createRole', payload)
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res.message || 'Role created successfully',
            life: 3000,
          });

          this.roleForm.reset();
          this.showNewRoleModal = false;
          this.getRoles();
          this.loading = false;
        },

        error: (err) => {
          let errorMessage = 'Something went wrong';

          if (err.status === 400 && err.error) {
            errorMessage = err.error.errors?.length
              ? err.error.errors.join(', ')
              : err.error.message;
          }

          this.messageService.add({
            severity: 'error',
            summary: 'Validation Error',
            detail: errorMessage,
            life: 4000,
          });

          this.loading = false;
        },
      });
  }

  openNewRoleForm() {
    this.showNewRoleModal = true;
  }

  openEditDialogue(role_id: string) {
    this.showNewRoleModal = true;
    this.isEditMode = true;
    this.selectedRoleId = role_id;

    this.commonService
      .getData(`api/master/role/getRoleById/${role_id}`)
      .subscribe({
        next: (res: any) => {
          const role = res.data;

          this.roleForm.patchValue({
            role_name: role.role_name,
            status: role.status,
          });
        },
        error: (err) => {
          console.error(err);
        },
      });
  }

  updateRole() {
    if (this.roleForm.invalid) {
      this.roleForm.markAllAsTouched();
      return;
    }

    const payload = {
      role_name: this.roleForm.value.role_name,
      status: this.roleForm.value.status,
    };

    this.loading = true;

    this.commonService
      .updateData(`api/master/role/updateRole/${this.selectedRoleId}`, payload)
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res.message || 'Role updated successfully',
            life: 3000,
          });

          this.showNewRoleModal = false;
          this.isEditMode = false;
          this.roleForm.reset();
          this.selectedRoleId = '';
          this.loading = false;

          this.getRoles(); // Refresh table
        },

        error: (err) => {
          let errorMessage = 'Something went wrong';

          if (err.status === 400 && err.error) {
            errorMessage = err.error.errors?.length
              ? err.error.errors.join(', ')
              : err.error.message;
          }

          this.messageService.add({
            severity: 'error',
            summary: 'Validation Error',
            detail: errorMessage,
            life: 4000,
          });

          this.loading = false;
        },
      });
  }

  resetForm() {
    this.roleForm.reset({
      role_name: '',
      status: null,
    });

    this.isEditMode = false;
  }

  goBack() {
    this.location.back();
  }
}
