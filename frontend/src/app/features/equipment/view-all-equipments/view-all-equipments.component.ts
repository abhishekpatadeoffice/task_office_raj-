import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Location } from '@angular/common';
import { AfterViewInit, Inject, PLATFORM_ID } from '@angular/core';

import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { CommonTableComponent } from '../../../shared/components/common-table/common-table.component';
import { CommonService } from '../../../shared/services/common.service';
import { FormBuilder, FormsModule } from '@angular/forms';
import { DatePickerModule } from 'primeng/datepicker';
import { ReactiveFormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { RadioButtonModule } from 'primeng/radiobutton';
import { FormGroup, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';

@Component({
    selector: 'app-view-all-equipments',
    imports: [
    TableModule,
    ToastModule,
    CommonTableComponent,
    FormsModule,
    DatePickerModule,
    ReactiveFormsModule,
    SelectModule,
    DialogModule,
    InputTextModule,
    TextareaModule,
    TabsModule,
    RadioButtonModule
],
    providers: [MessageService],
    templateUrl: './view-all-equipments.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './view-all-equipments.component.css'
})
export class ViewAllEquipmentsComponent {
  loadingTable: boolean = false;
  selectedDate: any[] = [];
  allEvents: any;
  searchText: string = '';
  currentPage = 1;
  pageSize = 5;
  first = 0;
  totalRecords = 0;

  selectedCategory: string = '';
  selectedOwnership: string = '';
  showAddEquipmentModal = false;

  equipmentColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'equipment_name', header: 'Name' },
    { field: 'category', header: 'Category' },
    { field: 'brand', header: 'Brand' },
    { field: 'model', header: 'Model' },
    { field: 'serial_no', header: 'Serial No' },
    { field: 'ownership_type', header: 'Ownership' },
    { field: 'price_per_day', header: 'Price/Day', type: 'currency' },
    { field: 'available_qty', header: 'Available Qty' },
    { field: 'inventory_status', header: 'Status', type: 'status' },
  ];

  eventStatusClasses = {
    available: 'status completed',
    'in-use': 'status pending',
    maintenance: 'status upcoming',
  };
  equipmentForm!: FormGroup;
  isCreatingEquipment: boolean = false;
  ownershipTypes = [
    { label: 'In House', value: 'In House' },
    { label: 'Rental', value: 'Rental' },
  ];
  categoryOptions = [
    { label: 'Camera', value: 'camera' },
    { label: 'Light', value: 'light' },
    { label: 'Mic', value: 'mic' },
  ];

  ownershipOptions = [
    { label: 'In House', value: 'In House' },
    { label: 'Rental', value: 'Rental' },
  ];
  isEditLoading: boolean = false;
  isEditMode: boolean = false;
  selectedEquipmentId: any;

  constructor(
    private location: Location,
    private commonService: CommonService,
    private fb: FormBuilder,
    private messageService: MessageService,
  ) {}

  ngOnInit() {
    this.equipmentForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      category: ['', Validators.required],
      brand: ['', Validators.required],
      model: ['', Validators.required],
      serial_no: ['', Validators.required],

      ownership_type: ['In House', Validators.required],

      vendor_name: ['', Validators.required],
      vendor_email: ['', [
    Validators.required,
    Validators.email,
    Validators.pattern(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[A-Za-z]{2,}$/
    )
  ]],
      vendor_contact: [
        '',
        Validators.required,
        Validators.pattern(/^[0-9]{10}$/),
      ],

      price_per_day: [0, Validators.required],
      total_quantity: [1, [Validators.required, Validators.min(1)]],

      description: [''],
      status: [true],
    });

    this.getEquipmentList();
  }

  isInvalid(controlName: string): boolean {
    const control = this.equipmentForm.get(controlName);
    return !!(control && control.invalid && (control.touched || control.dirty));
  }

  onContactInput(): void {
    const control = this.equipmentForm.get('vendor_contact');

    if (!control) return;

    const value = (control.value || '')
      .replace(/\D/g, '') // Remove non-digits
      .slice(0, 10); // Limit to 10 digits

    control.setValue(value, { emitEvent: false });
  }

  onSearch() {
    this.currentPage = 1;
    this.first = 0;
    this.getEquipmentList();
  }

  onFilterChange() {
    this.currentPage = 1;
    this.first = 0;
    this.getEquipmentList();
  }

  resetFilters() {
    this.selectedCategory = '';
    this.selectedOwnership = '';
    this.searchText = '';

    this.currentPage = 1;
    this.first = 0;

    this.getEquipmentList();
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;
    this.first = (this.currentPage - 1) * this.pageSize;

    this.getEquipmentList();
  }

  getEquipmentList() {
    this.loadingTable = true;

    const payload = {
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
      category: this.selectedCategory || '',
      ownership_type: this.selectedOwnership || '',
    };

    this.commonService
      .postData('api/inventory/getEquipmentList', payload)
      .subscribe({
        next: (res: any) => {
          console.log('Equipment API Response:', res);

          if (res?.status) {
            this.allEvents = (res.data || []).map(
              (item: any, index: number) => ({
                ...item,
                sr:
                  index + 1 + (res.pagination.page - 1) * res.pagination.limit,
                price_per_day: Number(item.price_per_day || 0),
              }),
            );

            this.totalRecords = res.pagination?.total || 0;
          } else {
            this.allEvents = [];
            this.totalRecords = 0;
          }

          console.log('Table Data:', this.allEvents);
          this.loadingTable = false;
        },
        error: (err) => {
          console.error('Equipment List Error:', err);
          this.allEvents = [];
          this.totalRecords = 0;
          this.loadingTable = false;
        },
      });
  }

  createEquipment() {
    if (this.equipmentForm.invalid) return;

    this.isCreatingEquipment = true;

    const formValue = this.equipmentForm.value;

    const payload = {
      equipment_name: formValue.name,
      category: formValue.category,
      brand: formValue.brand,
      model: formValue.model,
      serial_no: formValue.serial_no,

      ownership_type:
        formValue.ownership_type === 'rental' ? 'Rental' : 'In House',

      vendor_name: formValue.vendor_name || '',
      vendor_email: formValue.vendor_email || '',
      vendor_mobileno: formValue.vendor_contact || '',

      price_per_day: Number(formValue.price_per_day || 0),
      total_quantity: Number(formValue.total_quantity || 0),

      description: formValue.description || '',
      // status: formValue.status,
    };

    this.commonService
      .postData('api/inventory/createEquipment', payload)
      .subscribe({
        next: (res: any) => {
          this.isCreatingEquipment = false;

          if (res.status) {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Equipment added successfully',
            });

            this.showAddEquipmentModal = false;
            this.getEquipmentList();
            this.equipmentForm.reset();
          }
        },

        error: (err) => {
          this.isCreatingEquipment = false;

          let errorMessage = 'Equipment addition failed';

          if (err?.error?.errors?.length) {
            errorMessage = err.error.errors.join(', ').replace(/"/g, '');
          } else if (err?.error?.message) {
            errorMessage = err.error.message;
          }

          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: errorMessage,
          });

          console.error('API Error:', err);
        },
      });
  }

  editEquipment(row: any) {
    this.isEditMode = true;
    this.selectedEquipmentId = row.equipment_id;

    this.showAddEquipmentModal = true;

    this.commonService
      .getData(`api/inventory/getEquipmentById/${this.selectedEquipmentId}`, {})
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.patchEquipmentForm(res.data);
          }
        },
        error: (err) => {
          console.error(err);
        },
      });
  }

  patchEquipmentForm(data: any) {
    this.equipmentForm.patchValue({
      name: data.equipment_name,
      category: data.category,
      brand: data.brand,
      model: data.model,
      serial_no: data.serial_no,

      ownership_type: data.ownership_type,

      vendor_name: data.vendor_name,
      vendor_email: data.vendor_email,
      vendor_contact: data.vendor_mobileno,

      price_per_day: Number(data.price_per_day),
      total_quantity: Number(data.total_quantity),

      description: data.description,
      status: data.status,
    });
  }

  updateEquipment() {
    if (this.equipmentForm.invalid) return;

    this.isCreatingEquipment = true;

    const formValue = this.equipmentForm.value;

    const payload = {
      equipment_name: formValue.name,
      category: formValue.category,
      brand: formValue.brand,
      model: formValue.model,
      serial_no: formValue.serial_no,

      ownership_type: formValue.ownership_type,

      vendor_name: formValue.vendor_name,
      vendor_email: formValue.vendor_email,
      vendor_mobileno: formValue.vendor_contact,

      price_per_day: Number(formValue.price_per_day),
      total_quantity: Number(formValue.total_quantity),

      description: formValue.description,
      // status: formValue.status,
    };

    this.commonService
      .updateData(
        `api/inventory/updateEquipment/${this.selectedEquipmentId}`,
        payload,
      )
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: res.message || 'Equipment updated successfully',
            });

            this.resetForm();
          }
        },
        error: (err) => {
          this.handleError(err);
        },
      });
  }

  handleError(err: any) {
    this.isCreatingEquipment = false;

    let errorMessage = 'Something went wrong!';

    if (err?.error?.errors?.length) {
      errorMessage = err.error.errors.join(', ');
    } else if (err?.error?.message) {
      errorMessage = err.error.message;
    }

    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: errorMessage,
    });
  }

  resetForm() {
    this.showAddEquipmentModal = false;
    this.isCreatingEquipment = false;
    this.isEditMode = false;
    this.selectedEquipmentId = null;

    this.equipmentForm.reset({
      ownership_type: 'In House',
      price_per_day: 0,
      total_quantity: 1,
    });

    this.getEquipmentList(); // refresh table
  }

  downloadExcel() {
    // this.loading = true;

    this.commonService
      .postData(
        'api/inventory/downloadInventoryExcel',
        {},
        { responseType: 'blob' as 'json' }, // 🔥 FIX
      )
      .subscribe({
        next: (res: any) => {
          // this.loading = false;

          const blob = new Blob([res], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          });

          const url = window.URL.createObjectURL(blob);

          const a = document.createElement('a');
          a.href = url;
          a.download = 'Inventory.xlsx';
          a.click();

          window.URL.revokeObjectURL(url);
        },
        error: () => {
          // this.loading = false;
        },
      });
  }

  viewEquipmentDetails(equip: any) {}

  openAddEquipmentForm() {
    this.showAddEquipmentModal = true;
  }

  goBack() {
    this.location.back();
  }

  eventsDetails = [
    {
      equi_name: 'Sony A7IV',
      equi_code: 'E0001',
      serial_num: '1466789089',
      Sub_cat: 'Mirrorless',
      status: 'In Use',
      event_name: 'Joshi Wedding',
      date: '07/03/26',
    },
    {
      equi_name: 'Sony A7IV',
      equi_code: 'E0001',
      serial_num: '1466789089',
      Sub_cat: 'Mirrorless',
      status: 'Available',
      event_name: 'Joshi Wedding',
      date: '07/03/26',
    },
    {
      equi_name: 'Sony A7IV',
      equi_code: 'E0001',
      serial_num: '1466789089',
      Sub_cat: 'Mirrorless',
      status: 'Repair',
      event_name: 'Joshi Wedding',
      date: '07/03/26',
    },
    {
      equi_name: 'Sony A7IV',
      equi_code: 'E0001',
      serial_num: '1466789089',
      Sub_cat: 'Mirrorless',
      status: 'Missing',
      event_name: 'Joshi Wedding',
      date: '07/03/26',
    },
  ];
}
