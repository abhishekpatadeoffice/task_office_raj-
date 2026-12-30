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
import { MultiSelectModule } from 'primeng/multiselect';
import { Location } from '@angular/common';
import { CommonTableComponent } from '../../shared/components/common-table/common-table.component';

@Component({
    selector: 'app-user-management',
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
    MultiSelectModule,
    CommonTableComponent
],
    providers: [MessageService],
    templateUrl: './user-management.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './user-management.component.css'
})
export class UserManagementComponent {
  isBrowser = false;
  employmentTypes = [
    { label: 'Full Time', value: 'full_time' },
    { label: 'Part Time', value: 'part_time' },
    { label: 'Contract', value: 'contract' },
  ];

  statusList = [
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
  ];

  selectedRange: string = '';
  selectedDate: Date | null = null;

  chartOption: any; // Your ECharts config here

  users: any = [];
  activeTab = 0;

  showNewUserModal: boolean = false;

  userForm!: FormGroup;
  loadingTable: boolean = false;
  loading = false;
  roles: any[] = [];
  departments: any[] = [];
  isEditMode: boolean = false;
  selectedUserId: number | null = null;
  loadingUser: boolean = false;
  currentPage: number = 1;
  pageSize: number = 10;
  totalRecords: number = 0;
  searchText: string = '';

  userColumns = [
    { field: 'sr', header: 'S.No' },
    { field: 'full_name', header: 'Name' },
    { field: 'email', header: 'Email' },
    { field: 'phone_number', header: 'Phone' },
    { field: 'role_name', header: 'Role' },
    { field: 'department_name', header: 'Department' },
    { field: 'employment_type', header: 'Employment Type' },
    // { field: 'status_display', header: 'Status' },
  ];

  userStatusClasses = {
    active: 'status completed',
    inactive: 'status pending',
  };

  titles = [
  { label: 'Mr.', value: 'Mr.' },
  { label: 'Mrs.', value: 'Mrs.' },
  { label: 'Miss', value: 'Miss' },
];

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
    this.userForm = this.fb.group({
      first_name: ['', Validators.required],
      middle_name: [''],
      last_name: [''],
      email: ['', Validators.required],
      phone_number: [''],
      whatsapp_number: [''],
      employment_type: [''],
      user_name: ['', Validators.required],
      title: [''],
      joining_date: [null],
      current_address: [''],
      permanent_address:[''],
      // city: [''],
      role_id: ['', Validators.required],
      department_id: ['', Validators.required],
      reporting_to: [null],
      password: ['', Validators.required], // ✅ required only on create; cleared in edit mode
      // status: [''],
      skillsets: [[]],
    });

    this.getUsers();
    this.getRoles();
    this.getDepartments();
    this.getSkills();
    this.getUserDropdownList();
  }

  skills: any[] = [];

  getSkills() {
    this.commonService
      .getData('api/master/skillset/getAllSkillForDropdown')
      .subscribe({
        next: (res: any) => {
          this.skills = (res?.data || []).map((s: any) => ({
            label: s.skillset_name,
            value: s.skillset_id,
          }));
        },
      });
  }

  getUsers() {
    this.loadingTable = true;

    const params =
      `?page=${this.currentPage}&limit=${this.pageSize}` +
      (this.searchText ? `&search=${encodeURIComponent(this.searchText)}` : '');

    this.commonService.getData(`api/users/getUserList${params}`).subscribe({
      next: (res: any) => {
        this.users = (res.data || []).map((item: any, index: number) => ({
          ...item,
          sr: (this.currentPage - 1) * this.pageSize + index + 1,
          full_name: `${item.first_name} ${item.last_name}`,
          status_display: item.status ? 'Active' : 'Inactive',
        }));

        this.totalRecords =
          res.pagination?.totalRecords || res.pagination?.total || 0;

        this.loadingTable = false;
      },
      error: () => {
        this.loadingTable = false;
      },
    });
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;
    this.getUsers();
  }

  onSearch() {
    this.currentPage = 1;
    this.getUsers();
  }

  getRoles() {
    this.commonService.getData('api/master/role/getRoleDropdown').subscribe({
      next: (res: any) => {
        console.log(res);

        // API returns roles inside data
        this.roles = res.data || [];
      },
      error: (err) => {
        console.error(err);
      },
    });
  }

  getDepartments() {
    this.commonService
      .getData('api/master/department/getDepartmentDropdown')
      .subscribe({
        next: (res: any) => {
          console.log(res);

          // adjust if response structure is different
          this.departments = res.data || res;
        },
        error: (err) => {
          console.error(err);
        },
      });
  }

  // ✅ Dedicated dropdown list for Reporting Manager (separate from the
  // paginated/search-filtered `users` table array)
  reportingManagers: any[] = [];

  getUserDropdownList() {
    this.commonService.getData('api/users/getUserDropdown').subscribe({
      next: (res: any) => {
        this.reportingManagers = res.data || [];
      },
      error: (err) => {
        console.error(err);
      },
    });
  }

  @ViewChild('table') table: any;

  applyFilter(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.table.filterGlobal(value, 'contains');
  }

  createUser() {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const payload = {
      ...this.userForm.value,
      skillsets: this.userForm.value.skillsets || [], // ✅ send empty array if none selected
    };

    this.commonService.postData('api/users/createUser', payload).subscribe({
      next: (res: any) => {
        console.log('User Created', res);

        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'User created successfully',
        });

        // refresh user list
        this.getUsers();

        // close modal
        this.showNewUserModal = false;

        // reset form
        this.userForm.reset();

        this.loading = false;
      },

      error: (err) => {
        console.log(err);

        this.loading = false;

        // Surface whatever message the API sends back (e.g. field-level
        // "errors" array, or a plain top-level "message" like
        // { "message": "Username already exists" }).
        const detail =
          (err.error?.errors?.length && err.error.errors[0]) ||
          err.error?.message ||
          'User creation failed';

        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail,
        });
      },
    });
  }

  openEditUserDialogue(id: number) {
    this.isEditMode = true;
    this.selectedUserId = id;
    this.showNewUserModal = true;

    // ✅ Password field is hidden while editing, so it shouldn't block submit
    this.userForm.get('password')?.clearValidators();
    this.userForm.get('password')?.updateValueAndValidity();

    // ✅ Load skills FIRST, then patch user
    this.commonService
      .getData('api/master/skillset/getAllSkillForDropdown')
      .subscribe({
        next: (res: any) => {
          this.skills = (res?.data || []).map((s: any) => ({
            label: s.skillset_name,
            value: s.skillset_id, // ✅ ensure number
          }));

          // ✅ NOW call user API AFTER skills loaded
          this.getUserDetailsById(id);
        },
      });
  }

  getUserDetailsById(id: number) {
    this.loadingUser = true;

    this.commonService.getData(`api/users/getUserDetailsById/${id}`).subscribe({
      next: (res: any) => {
        const user = res.data;

        // Convert skillsets → ids array
        const skillIds = (user.skillsets || []).map((s: any) => s.skillset_id);

        this.userForm.patchValue({
          first_name: user.first_name,
          middle_name: user.middle_name,
          last_name: user.last_name,
          email: user.email,
          phone_number: user.phone_number,
          whatsapp_number: user.whatsapp_number,
          employment_type: user.employment_type,
          user_name: user.user_name,
          title: user.title,
          joining_date: user.joining_date ? new Date(user.joining_date) : null,
          current_address: user.current_address,
          permanent_address: user.permanent_address,
          // city: user.city,
          role_id: user.role_id,
          department_id: user.department_id,
          reporting_to: user.reporting_to,
          skillsets: skillIds,
        });

        this.loadingUser = false;
      },
      error: (err) => {
        this.loadingUser = false;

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
            detail: 'Failed to load user details',
          });
        }
      },
    });
  }

  updateUser() {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    // Exclude password from payload
    const { password, ...rest } = this.userForm.value;

    // ✅ FIX: include the user id in the payload body (previously it was
    // only present in the URL, so the backend never received it in the payload)
    const payload = {
      ...rest,
      id: this.selectedUserId,
      skillsets: rest.skillsets || [], // ✅ send empty array if none selected
    };

    this.commonService
      .updateData(`api/users/updateUser/${this.selectedUserId}`, payload)
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'User updated successfully',
          });

          this.getUsers();
          this.showNewUserModal = false;
          this.userForm.reset();
          this.isEditMode = false;
          this.selectedUserId = null;
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;

          const detail =
            (err.error?.errors?.length && err.error.errors[0]) ||
            err.error?.message ||
            'User update failed';

          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail,
          });
        },
      });
  }

  resetForm() {
    this.userForm.reset();

    this.isEditMode = false;
  }

  openCalendar(cal: any) {
    cal.toggle();
  }

  openNewUserForm() {
    this.isEditMode = false;
    this.selectedUserId = null;

    // ✅ Password is required again when creating a new user
    this.userForm.get('password')?.setValidators(Validators.required);
    this.userForm.get('password')?.updateValueAndValidity();

    this.showNewUserModal = true;
  }

  goBack() {
    this.location.back();
  }
}
