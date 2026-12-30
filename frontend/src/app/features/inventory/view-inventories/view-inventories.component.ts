import { Component, ChangeDetectionStrategy } from '@angular/core';
import { Location } from '@angular/common';
import { AfterViewInit, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule } from '@angular/common';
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
import { TooltipModule } from 'primeng/tooltip';
import { environment } from '../../../../environments/environment.prod';

@Component({
    selector: 'app-view-inventories',
    imports: [
        CommonModule,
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
        RadioButtonModule,
        TooltipModule,
    ],
    providers: [MessageService],
    templateUrl: './view-inventories.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './view-inventories.component.css'
})
export class ViewInventoriesComponent {
  loadingTable: boolean = false;
  selectedDate: any[] = [];
  allEvents: any;
  searchText: string = '';
  currentPage = 1;
  pageSize = 5;
  first = 0;

  selectedCategory: string = '';
  selectedOwnership: string = '';
  showAddEquipmentModal = false;

  equipmentColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'equipment_name', header: 'Name' }, // Changed from 'name'
    { field: 'category', header: 'Category' },
    { field: 'brand', header: 'Brand' },
    { field: 'model', header: 'Model' },
    { field: 'serial_no', header: 'Serial No' },
    { field: 'ownership_type', header: 'Ownership' },
    { field: 'price_per_day', header: 'Price/Day' }, // Changed from 'per_day_price'
    { field: 'total_qty', header: 'Total Qty' },
    // { field: 'in_use_qty', header: 'In Use Qty' },
    // { field: 'maintenance_qty', header: 'Maintenance Qty' },
    // { field: 'customer_name', header: 'Client' }, // Changed from 'client_name'
    // { field: 'assigned_at', header: 'Assigned At' },
    // { field: 'expected_available_datetime', header: 'Expected Return' },
    // { field: 'status_label', header: 'Status' }, // Changed to 'status_label' for string display
  ];

  eventStatusClasses = {
    available: 'status completed',
    'in-use': 'status pending',
    maintenance: 'status upcoming',
  };
  totalRecords: any;
  equipmentForm!: FormGroup;
  isCreatingEquipment: boolean = false;
  // Ownership options in the Add / Edit Equipment form ("Owned" replaces "In House")
  ownershipTypes = [
    { label: 'Owned', value: 'Owned' },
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
  loadingHistory: boolean = false;
  equipmentHistory: any[] = [];
  showHistoryModal: boolean = false;

  constructor(
    private location: Location,
    private commonService: CommonService,
    private fb: FormBuilder,
    private messageService: MessageService,
  ) {}

  ngOnInit() {
    this.equipmentForm = this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      category: [''],
      brand: [''],
      model: [''],
      serial_no: [''],

      ownership_type: ['Owned', Validators.required],

      vendor_name: [''],
      vendor_email: [
        '',
        [
          Validators.email,
          Validators.pattern(
            /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[A-Za-z]{2,}$/,
          ),
        ],
      ],
      // ✅ Optional, but when filled it must be in international format with
      // the country code (+ then 8–15 digits), e.g. +919876543210 — the
      // backend rejects vendor_mobileno without it.
      vendor_contact: ['', [Validators.pattern(/^\+[1-9][0-9]{7,14}$/)]],

      price_per_day: [0],
      total_quantity: [1, [Validators.min(1)]],

      description: [''],
      status: [true],
    });

    // ✅ Vendor Name is required only when Ownership Type is "Rental"
    this.equipmentForm.get('ownership_type')?.valueChanges.subscribe((value) => {
      const vendorNameControl = this.equipmentForm.get('vendor_name');
      if (value === 'Rental') {
        vendorNameControl?.setValidators(Validators.required);
      } else {
        vendorNameControl?.clearValidators();
      }
      vendorNameControl?.updateValueAndValidity();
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

    // Keep one leading "+" and digits only; max "+" + 15 digits.
    const raw = String(control.value || '').trim();
    const digits = raw.replace(/\D/g, '').slice(0, 15);
    const value = raw.startsWith('+') ? '+' + digits : digits;

    control.setValue(value, { emitEvent: false });
  }

  onSearch() {
    this.currentPage = 1; // reset page
    this.getEquipmentList();
  }

  onFilterChange() {
    this.currentPage = 1; // reset page
    this.getEquipmentList();
  }

  onPageChange(event: any) {
    console.log(event);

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
      .postData('api/inventory/getEquipmentInventory', payload)
      .subscribe({
        next: (res: any) => {
          const list = res?.data || [];
          const pagination = res?.pagination || {};

          this.allEvents = list.map((item: any, index: number) => {
            const currentPage = pagination.page || 1;
            const limit = pagination.limit || 10;

            return {
              ...item,

              // ✅ Correct Serial Number calculation
              sr: index + 1 + (currentPage - 1) * limit,

              // ✅ Fix: Use price_per_day instead of per_day_price
              price_per_day: item.price_per_day
                ? Number(item.price_per_day)
                : 0,

              // ✅ Preserve ownership type string as returned by API
              ownership_type: item.ownership_type || '-',

              // ✅ Date formatting
              assigned_at: item.assigned_at
                ? new Date(item.assigned_at).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '-',

              expected_available_datetime: item.expected_available_datetime
                ? new Date(item.expected_available_datetime).toLocaleString(
                    'en-IN',
                    {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    },
                  )
                : '-',

              returned_at: item.returned_at
                ? new Date(item.returned_at).toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : '-',

              // ✅ Fix: Use customer_name instead of client_name
              customer_name: item.customer_name || '-',
              event_name: item.event_name || '-',

              // ✅ Fix: Handle boolean status properly for CSS classes or text
              status_label: item.status ? 'Active' : 'Inactive',
              status: item.status ? 'active' : 'inactive',
            };
          });

          this.totalRecords = pagination.total || 0;
          this.loadingTable = false;
        },
        error: (err) => {
          console.error('Error loading equipment inventory:', err);
          this.loadingTable = false;
        },
      });
  }

  resetFilters() {
    // reset filters
    this.selectedCategory = '';
    this.selectedOwnership = '';

    // reset search (optional but recommended)
    this.searchText = '';

    // reset pagination
    this.currentPage = 1;

    // call API again
    this.getEquipmentList();
  }

  groupedHistory: any[] = [];

  //  prepareGroupedData(data: any[]) {
  //   const map: any = {};

  //   data.forEach((item) => {
  //     // Fallback to 'default' if event_id is null
  //     const key = item.event_id || 'default';

  //     if (!map[key]) {
  //       map[key] = {
  //         event_name: item.event_name || 'General Inventory Log',
  //         client_name: item.customer_name || item.client_name || 'N/A',
  //         items: [],
  //       };
  //     }

  //     map[key].items.push(item);
  //   });

  //   this.groupedHistory = Object.values(map);
  // }

  equipmentDetails: any = null;

  viewEquipmentHistory(row: any) {
    const equipmentId = row.equipment_id;
    this.loadingHistory = true;

    this.commonService
      .getData(`api/inventory/getEquipmentLifecycle/${equipmentId}`, {})
      .subscribe({
        next: (res: any) => {
          if (res.status) {
            // Store equipment info for display in cards
            this.equipmentDetails = res.data?.equipment || null;

            // Store logs array for lifecycle
            this.equipmentHistory = res.data?.logs || [];

            this.prepareGroupedData(this.equipmentHistory);
            this.showHistoryModal = true;
          }
          this.loadingHistory = false;
        },
        error: (err) => {
          console.error(err);
          this.loadingHistory = false;
        },
      });
  }

  prepareGroupedData(data: any[]) {
    const map: any = {};

    data.forEach((item) => {
      // Fallback key if event_id is null in log response
      const key = item.event_id || 'default';

      if (!map[key]) {
        map[key] = {
          event_name: item.event_name || 'General / Inventory Logs',
          client_name: item.customer_name || 'N/A',
          items: [],
        };
      }

      map[key].items.push(item);
    });

    this.groupedHistory = Object.values(map);
  }

  // Add file state management in ViewInventoriesComponent
  uploadedFiles: File[] = [];
  maxFileLimit: number = 3;

  // 1. File Selection Handler
  onFileSelect(event: any) {
    const files: FileList = event.target.files;
    if (!files || files.length === 0) return;

    const currentCount = this.uploadedFiles.length;
    const remainingSlots = this.maxFileLimit - currentCount;

    if (remainingSlots <= 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Limit Exceeded',
        detail: `You can only upload up to ${this.maxFileLimit} attachments.`,
      });
      return;
    }

    const filesToAdd = Array.from(files).slice(0, remainingSlots);

    // Validate size (e.g. max 5MB each)
    const validFiles = filesToAdd.filter((file) => {
      if (file.size > 5 * 1024 * 1024) {
        this.messageService.add({
          severity: 'error',
          summary: 'File Too Large',
          detail: `${file.name} exceeds 5MB size limit.`,
        });
        return false;
      }
      return true;
    });

    this.uploadedFiles = [...this.uploadedFiles, ...validFiles];
    // Reset file input value so selecting the same file again triggers (change)
    event.target.value = '';
  }

  // 2. Remove File
  removeFile(index: number) {
    this.uploadedFiles.splice(index, 1);
  }

  // 3. Updated Create Equipment using FormData
  // 1. Create Equipment Method
  createEquipment() {
    if (this.equipmentForm.invalid) {
      this.equipmentForm.markAllAsTouched();
      return;
    }

    this.isCreatingEquipment = true;

    const formValue = this.equipmentForm.value;
    const formData = new FormData();

    // Append Text Fields
    formData.append('equipment_name', formValue.name || '');
    formData.append('category', formValue.category || '');
    formData.append('brand', formValue.brand || '');
    formData.append('model', formValue.model || '');
    formData.append('serial_no', formValue.serial_no || '');
    // Sends exactly what was selected: 'Owned' or 'Rental'
    formData.append('ownership_type', formValue.ownership_type || 'Owned');
    formData.append('vendor_name', formValue.vendor_name || '');
    formData.append('vendor_email', formValue.vendor_email || '');
    formData.append('vendor_mobileno', formValue.vendor_contact || '');
    formData.append('price_per_day', String(formValue.price_per_day || 0));
    formData.append('total_quantity', String(formValue.total_quantity || 0));
    formData.append('description', formValue.description || '');

    // Append File Attachments using backend key names
    if (this.warrantyFile) {
      formData.append(
        'warranty_card',
        this.warrantyFile,
        this.warrantyFile.name,
      );
    }
    if (this.invoiceFile) {
      formData.append('invoice', this.invoiceFile, this.invoiceFile.name);
    }
    if (this.extendedWarrantyFile) {
      formData.append(
        'extended_warranty_card',
        this.extendedWarrantyFile,
        this.extendedWarrantyFile.name,
      );
    }

    this.commonService
      .postData('api/inventory/createEquipment', formData)
      .subscribe({
        next: (res: any) => {
          this.isCreatingEquipment = false;
          if (res.status) {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Equipment added successfully',
            });
            this.resetForm();
          }
        },
        error: (err) => {
          this.handleError(err);
        },
      });
  }

  // 2. Update Equipment Method
  updateEquipment() {
    if (this.equipmentForm.invalid) {
      this.equipmentForm.markAllAsTouched();
      return;
    }

    this.isCreatingEquipment = true;

    const formValue = this.equipmentForm.value;
    const formData = new FormData();

    // Append Text Fields
    formData.append('equipment_name', formValue.name || '');
    formData.append('category', formValue.category || '');
    formData.append('brand', formValue.brand || '');
    formData.append('model', formValue.model || '');
    formData.append('serial_no', formValue.serial_no || '');
    formData.append('ownership_type', formValue.ownership_type || '');
    formData.append('vendor_name', formValue.vendor_name || '');
    formData.append('vendor_email', formValue.vendor_email || '');
    formData.append('vendor_mobileno', formValue.vendor_contact || '');
    formData.append('price_per_day', String(formValue.price_per_day || 0));
    formData.append('total_quantity', String(formValue.total_quantity || 0));
    formData.append('description', formValue.description || '');

    // Append File Attachments using backend key names
    if (this.warrantyFile) {
      formData.append(
        'warranty_card',
        this.warrantyFile,
        this.warrantyFile.name,
      );
    }
    if (this.invoiceFile) {
      formData.append('invoice', this.invoiceFile, this.invoiceFile.name);
    }
    if (this.extendedWarrantyFile) {
      formData.append(
        'extended_warranty_card',
        this.extendedWarrantyFile,
        this.extendedWarrantyFile.name,
      );
    }

    this.commonService
      .updateData(
        `api/inventory/updateEquipment/${this.selectedEquipmentId}`,
        formData,
      )
      .subscribe({
        next: (res: any) => {
          this.isCreatingEquipment = false;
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

  // 3. Reset Form (Updated to clear individual file states)
  resetForm() {
    this.showAddEquipmentModal = false;
    this.isCreatingEquipment = false;
    this.isEditMode = false;
    this.selectedEquipmentId = null;

    // Clear single file references
    this.warrantyFile = null;
    this.invoiceFile = null;
    this.extendedWarrantyFile = null;

    // Reset tab index to first step
    this.activeTabIndex = 0;

    this.equipmentForm.reset({
      ownership_type: 'Owned',
      price_per_day: 0,
      total_quantity: 1,
    });

    this.getEquipmentList(); // refresh table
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

  // Existing files fetched from backend (stores attachment metadata)
  existingWarrantyFile: any = null;
  existingInvoiceFile: any = null;
  existingExtendedWarrantyFile: any = null;

  // Track deleted attachment IDs if needed by backend for cleanup
  deletedAttachmentIds: number[] = [];

  // Base URL for viewing/downloading uploaded files (Adjust as per your backend configuration)
  fileBaseUrl: string = environment._url+'/';

  patchEquipmentForm(data: any) {
    debugger
    // 1. Reset file containers
    this.warrantyFile = null;
    this.invoiceFile = null;
    this.extendedWarrantyFile = null;
    this.existingWarrantyFile = null;
    this.existingInvoiceFile = null;
    this.existingExtendedWarrantyFile = null;
    this.deletedAttachmentIds = [];

    // 2. Patch standard form values
    this.equipmentForm.patchValue({
      name: data.equipment_name,
      category: data.category,
      brand: data.brand,
      model: data.model,
      serial_no: data.serial_no,
      // Older records saved as "In House" open as "Owned"
      ownership_type: /^in[\s_-]?house$/i.test(String(data.ownership_type || '').trim())
        ? 'Owned'
        : data.ownership_type,
      vendor_name: data.vendor_name,
      vendor_email: data.vendor_email,
      vendor_contact: data.vendor_mobileno,
      price_per_day: Number(data.price_per_day),
      total_quantity: Number(data.total_quantity),
      description: data.description || '',
      status: data.status,
    });
    // 3. Map backend attachments to respective single file holders
    if (data.attachments && Array.isArray(data.attachments)) {
      data.attachments.forEach((att: any) => {
        if (att.attachment_type === 'warranty_card') {
          this.existingWarrantyFile = att;
        } else if (att.attachment_type === 'invoice') {
          this.existingInvoiceFile = att;
        } else if (att.attachment_type === 'extended_warranty_card') {
          this.existingExtendedWarrantyFile = att;
        }
      });
    }
  }

  // Remove File Handler (handles both existing backend files & newly selected local files)
  removeSingleFile(type: 'warranty' | 'invoice' | 'extendedWarranty') {
    if (type === 'warranty') {
      if (this.existingWarrantyFile) {
        this.deletedAttachmentIds.push(
          this.existingWarrantyFile.equipment_attachment_id,
        );
        this.existingWarrantyFile = null;
      }
      this.warrantyFile = null;
    } else if (type === 'invoice') {
      if (this.existingInvoiceFile) {
        this.deletedAttachmentIds.push(
          this.existingInvoiceFile.equipment_attachment_id,
        );
        this.existingInvoiceFile = null;
      }
      this.invoiceFile = null;
    } else if (type === 'extendedWarranty') {
      if (this.existingExtendedWarrantyFile) {
        this.deletedAttachmentIds.push(
          this.existingExtendedWarrantyFile.equipment_attachment_id,
        );
        this.existingExtendedWarrantyFile = null;
      }
      this.extendedWarrantyFile = null;
    }
  }

  // Open File Preview (Handles both local File objects & remote URL strings)
  previewFile(fileOrUrl: File | string) {
    if (typeof fileOrUrl === 'string') {
      // Existing file preview from server
      const fullUrl = fileOrUrl.startsWith('http')
        ? fileOrUrl
        : `${this.fileBaseUrl}${fileOrUrl}`;
      window.open(fullUrl, '_blank');
    } else if (fileOrUrl instanceof File) {
      // Local file preview blob
      const fileURL = URL.createObjectURL(fileOrUrl);
      window.open(fileURL, '_blank');
    }
  }

  // Updated Error Handler
  handleError(err: any) {
    this.isCreatingEquipment = false;

    let errorMessage = 'Something went wrong!';

    // 1. Check array of errors (validation lists)
    if (
      err?.error?.errors &&
      Array.isArray(err.error.errors) &&
      err.error.errors.length
    ) {
      errorMessage = err.error.errors.join(', ');
    }
    // 2. Check direct backend error message (e.g. "Equipment serial number already exists")
    else if (err?.error?.message) {
      errorMessage = err.error.message;
    }
    // 3. Fallback for string response
    else if (typeof err?.error === 'string') {
      errorMessage = err.error;
    }

    // Display toast message
    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: errorMessage,
      life: 5000, // Display duration in ms
    });
  }

  // Add active tab tracking property
  activeTabIndex: number = 0;

  // Tab change handler
  onTabChange(event: any) {
    this.activeTabIndex = event.index;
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
  openAddEquipmentForm() {
    this.showAddEquipmentModal = true;
  }

  goBack() {
    this.location.back();
  }

  downloadQrCode(row: any) {
    if (!row?.equipment_id) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Warning',
        detail: 'Equipment ID is missing.',
      });
      return;
    }

    // Calls GET /downloadEquipmentBarcode/{equipment_id} and expects a Blob
    this.commonService
      .getBlobData('api/inventory/downloadEquipmentBarcode', row.equipment_id)
      .subscribe({
        next: (blobResponse: Blob) => {
          // Create Blob object for PDF
          const blob = new Blob([blobResponse], { type: 'application/pdf' });
          const blobUrl = window.URL.createObjectURL(blob);

          // Trigger file download in browser
          const anchor = document.createElement('a');
          anchor.href = blobUrl;
          anchor.download = `Barcode_${row.equipment_name || 'Equipment'}_${row.equipment_id}.pdf`;
          document.body.appendChild(anchor);
          anchor.click();

          // Cleanup DOM and URL memory
          document.body.removeChild(anchor);
          window.URL.revokeObjectURL(blobUrl);

          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Barcode PDF downloaded successfully.',
          });
        },
        error: (err) => {
          console.error('Error downloading Barcode PDF:', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to download Barcode PDF.',
          });
        },
      });
  }

  warrantyFile: File | null = null;
  invoiceFile: File | null = null;
  extendedWarrantyFile: File | null = null;

  // Handle file selection for specific document types
  onSingleFileSelect(
    event: any,
    type: 'warranty' | 'invoice' | 'extendedWarranty',
  ) {
    const file = event.target.files[0];
    if (!file) return;

    // Max 5MB size check
    if (file.size > 5 * 1024 * 1024) {
      this.messageService.add({
        severity: 'warn',
        summary: 'File Too Large',
        detail: 'File size must not exceed 5MB.',
      });
      return;
    }

    if (type === 'warranty') {
      this.warrantyFile = file;
    } else if (type === 'invoice') {
      this.invoiceFile = file;
    } else if (type === 'extendedWarranty') {
      this.extendedWarrantyFile = file;
    }

    // Clear input value so selecting the same file again triggers change
    event.target.value = '';
  }
  // Helper to get PrimeIcons based on file type
  getFileIcon(mimeType: string): string {
    if (mimeType.includes('image')) return 'pi-image';
    if (mimeType.includes('pdf')) return 'pi-file-pdf';
    if (mimeType.includes('word') || mimeType.includes('document'))
      return 'pi-file-word';
    return 'pi-file';
  }

  // Helper to make MIME types human-readable
  getReadableFileType(mimeType: string): string {
    if (mimeType.includes('image/png')) return 'PNG Image';
    if (mimeType.includes('image/jpeg')) return 'JPEG Image';
    if (mimeType.includes('pdf')) return 'PDF Document';
    if (mimeType.includes('word') || mimeType.includes('officedocument'))
      return 'Word Document';
    return 'File';
  }
}
