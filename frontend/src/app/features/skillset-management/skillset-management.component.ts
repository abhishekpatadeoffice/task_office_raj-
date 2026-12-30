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
import { ReactiveFormsModule } from '@angular/forms';
import { CommonService } from '../../shared/services/common.service';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { MultiSelectModule } from 'primeng/multiselect';
import { CommonTableComponent } from '../../shared/components/common-table/common-table.component';
import { Location } from '@angular/common';

@Component({
    selector: 'app-skillset-management',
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
    templateUrl: './skillset-management.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './skillset-management.component.css'
})
export class SkillsetManagementComponent {
  isBrowser = false;

  showNewUserModal: boolean = false;

  skillsetForm!: FormGroup;
  loadingTable: boolean = false;
  loading = false;
  roles: any[] = [];
  departments: any[] = [];
  isEditMode: boolean = false;
  selectedUserId: number | null = null;
  loadingUser: boolean = false;
  equipmentList: any[] = [];
  searchText: string = '';

  allSkillSets: [] = [];
  skillsetColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'name', header: 'Skillset Name' },
    { field: 'description', header: 'Description' },
    { field: 'equipment_list', header: 'Equipments' },
    { field: 'equipment_count', header: 'Count' },
    // { field: 'status', header: 'Status' },
    { field: 'created_at', header: 'Created At' },
  ];

  eventStatusClasses = {
    active: 'status completed',
    inactive: 'status pending',
  };
 currentPage = 1;
  pageSize = 10;
  totalRecords = 0;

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
    this.skillsetForm = this.fb.group({
      skillset_name: ['', Validators.required],
      equipment_ids: [[]],
      description: [''],
    });
    this.getAllSkillsets();
    this.getEquipmentList();
  }
  

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;

    this.getAllSkillsets();
  }

  onSearch() {
    this.currentPage = 1;
    this.getAllSkillsets();
  }

  getEquipmentList() {
    this.loadingTable = true;

    this.commonService
      .getData('api/inventory/getAllEquipmentDropdown')
      .subscribe({
        next: (res: any) => {
          this.equipmentList = res.data;

          this.totalRecords = res.pagination?.total || 0;

          this.loadingTable = false;
        },
        error: (err) => {
          console.error(err);
          this.loadingTable = false;
        },
      });
  }

 getAllSkillsets() {
  this.loadingTable = true;

  const payload = {
    page: this.currentPage,
    limit: this.pageSize,
    search: this.searchText || '',
  };

  this.commonService
    .postData('api/master/skillset/getAllSkillsets', payload)
    .subscribe({
      next: (res: any) => {
        console.log(res);

        this.allSkillSets = (res.data || []).map(
          (item: any, index: number) => {
            // Parse PostgreSQL array string format e.g. '{"Godox Camera", "Lens"}'
            let parsedEquipments: string[] = [];

            if (item.equipment_names) {
              try {
                parsedEquipments = item.equipment_names
                  .replace(/^\{|\}$/g, '') // Remove curly braces
                  .split(',')
                  .map((s: string) => s.trim().replace(/^"|"$/g, '')) // Remove outer quotes
                  .filter(Boolean);
              } catch (e) {
                parsedEquipments = [];
              }
            }

            return {
              sr: (this.currentPage - 1) * this.pageSize + index + 1,
              id: item.skillset_id,
              name: item.skillset_name,
              description: item.description || '',
              status: item.status ? 'Active' : 'Inactive',
              equipment_count: Number(item.equipment_count || 0),
              equipment_list: parsedEquipments, // Pass array for table rendering
              created_at: new Date(item.created_at).toLocaleDateString(),
            };
          }
        );

        // API pagination count
        this.totalRecords =
          res.pagination?.totalRecords || res.pagination?.total || 0;

        this.loadingTable = false;
      },
      error: (err) => {
        console.error('Error fetching skillsets:', err);
        this.loadingTable = false;
      },
    });
}

  parseEquipmentNames(names: string): string {
    if (!names) return '';

    return names
      .replace(/[{}"]/g, '') // remove { } "
      .split(',')
      .join(', ');
  }

  createSkill() {
    if (this.skillsetForm.invalid) {
      this.skillsetForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const formValue = this.skillsetForm.value;

    const payload = {
      skillset_name: formValue.skillset_name,
      description: formValue.description,
      // status: 'active',
      equipment_ids: formValue.equipment_ids || [],
    };

    this.commonService
      .postData('api/master/skillset/createSkillset', payload)
      .subscribe({
        next: (res: any) => {
          console.log('Skillset Created', res);

          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Skillset created successfully',
          });

          this.getAllSkillsets(); // you can rename later → getSkillsets()

          this.showNewUserModal = false;

          this.skillsetForm.reset({
            equipment_ids: [], // reset properly
          });

          this.loading = false;
        },

        error: (err) => {
          console.log(err);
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
              detail: 'Skillset creation failed',
            });
          }
        },
      });
  }

  openEditSkillSetDialogue(skill: any) {
    this.isEditMode = true;
    this.selectedUserId = skill.id;

    this.showNewUserModal = true;

    this.getSkillsetDetailsById(this.selectedUserId);
  }

  getSkillsetDetailsById(skillset_id: any) {
    this.loadingUser = true;

    this.commonService
      .getData(`api/master/skillset/getSkillsetById/${skillset_id}`)
      .subscribe({
        next: (res: any) => {
          const skillset = res.data;

          this.skillsetForm.patchValue({
            skillset_name: skillset.skillset_name,
            description: skillset.description,
            equipment_ids: skillset.equipment_ids || [],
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
              detail: 'Failed to load skill set details',
            });
          }
        },
      });
  }

  updateSkill() {
    if (this.skillsetForm.invalid) {
      this.skillsetForm.markAllAsTouched();
      return;
    }

    this.loading = true;

    const formValue = this.skillsetForm.value;

    const payload = {
      skillset_name: formValue.skillset_name,
      description: formValue.description,
      status: 'true',
      equipment_ids: formValue.equipment_ids || [],
    };

    this.commonService
      .updateData(
        `api/master/skillset/updateSkillset/${this.selectedUserId}`,
        payload,
      )
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res.message || 'Skill set updated successfully',
          });

          // Refresh table
          this.getAllSkillsets();

          // Close dialog
          this.showNewUserModal = false;

          // Reset form
          this.skillsetForm.reset({
            equipment_ids: [],
          });

          this.isEditMode = false;
          this.selectedUserId = null;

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
              detail: 'Skill set update failed',
            });
          }
        },
      });
  }

  resetForm() {
    this.skillsetForm.reset();

    this.isEditMode = false;
  }

  openCalendar(cal: any) {
    cal.toggle();
  }

  openNewskillsetForm() {
    this.showNewUserModal = true;
  }

  goBack() {
    this.location.back();
  }
}
