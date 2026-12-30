import { Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import {
  Component,
  AfterViewInit,
  Inject,
  PLATFORM_ID,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { NgxEchartsModule } from 'ngx-echarts';
import { isPlatformBrowser } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { RadioButtonModule } from 'primeng/radiobutton';
import { FormBuilder, FormGroup, FormArray, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { CommonService } from '../../shared/services/common.service';
import { ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { CommonTableComponent } from '../../shared/components/common-table/common-table.component';
import { TooltipModule } from 'primeng/tooltip';
import { ElementRef } from '@angular/core';
import { Location } from '@angular/common';

// Accepts: 9876543210 | +919876543210 | +91 9876543210 | +91-9876543210
//          +971 501234567 | +1 2025550123 (other country codes)
const PHONE_WITH_COUNTRY_CODE =
  /^(?:(?:\+91[\s-]?)?[6-9]\d{9}|\+(?!91)\d{1,3}[\s-]?\d{6,12})$/;

// Phone Number must be in international format with the country code,
// e.g. +919876543210. Spaces and dashes typed by the user are ignored here
// and stripped before the payload is sent.
const INTL_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

function cleanPhone(value: any): string {
  return (value ?? '').toString().replace(/[\s-]/g, '');
}

function intlPhoneValidator(control: AbstractControl): ValidationErrors | null {
  const phone = cleanPhone(control.value);
  if (!phone) return null; // "required" is handled by Validators.required
  return INTL_PHONE_REGEX.test(phone) ? null : { intlPhone: true };
}

@Component({
    selector: 'app-clients',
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
        TooltipModule,
    ],
    providers: [MessageService],
    templateUrl: './clients.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './clients.component.css'
})
export class ClientsComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date[] | null = null;
  clientForm!: FormGroup;

  chartOption: any; // Your ECharts config here
  loadingTable: boolean = false;

  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  days: number[] = [];
  blanks: number[] = [];

  @ViewChild('familyTable') familyTable!: ElementRef;

  hasScrolledToFamily = false; // ✅ track first time

  genders = [
    { label: 'Male', value: 'Male' },
    { label: 'Female', value: 'Female' },
    { label: 'Other', value: 'Other' },
  ];

  family = {
    name: '',
    dob: null,
    relation: '',
  };

  familyList: any[] = [];

  dob: Date | null = null;
  searchText: string = '';

  onSearch() {
    this.currentPage = 1;
    this.getClients();
  }

  events = [
    { label: 'Wedding', value: 'Wedding' },
    { label: 'Birthday', value: 'Birthday' },
    { label: 'Corporate', value: 'Corporate' },
    { label: 'Baby Shower', value: 'Baby Shower' },
  ];

  categories = [
    { label: 'Corporate', value: 'Corporate' },
    { label: 'Lens Poetry', value: 'Lens Poetry' },
    { label: 'Weddings', value: 'Weddings' },
    { label: 'BTS', value: 'BTS' },
    { label: 'Interior Exterior', value: 'Interior Exterior' },
    { label: 'Others', value: 'Others' },
  ];

  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';

  showFilter = false;

  clients = [];
  activeTab = 0;

  showNewClientModal: boolean = false;

  budgets = [
    { label: '50k - 1L', value: '50k-1l' },
    { label: '1L - 3L', value: '1l-3l' },
    { label: '3L+', value: '3l+' },
  ];

  deliverables = [
    { label: 'Photography', value: 'photo' },
    { label: 'Video', value: 'video' },
    { label: 'Album', value: 'album' },
  ];

  priorities = [
    { label: 'High', value: 'high' },
    { label: 'Medium', value: 'medium' },
    { label: 'Low', value: 'low' },
  ];

  sources = [
    { label: 'Instagram', value: 'insta' },
    { label: 'Website', value: 'web' },
    { label: 'Reference', value: 'ref' },
    { label: 'WhatsApp', value: 'WhatsApp' },
    { label: 'Call', value: 'Call' },
    { label: 'Other', value: 'Other' },
  ];

  assignTo = [
    { label: 'Rahul', value: 'rahul' },
    { label: 'Amit', value: 'amit' },
  ];

  followUpDate: Date | undefined;

  contactModes = [
    { label: 'Phone', value: 'phone' },
    { label: 'WhatsApp', value: 'whatsapp' },
    { label: 'Email', value: 'email' },
  ];

  eventRows = [
    {
      date: null,
      shift: '',
      location: '',
    },
  ];

  occasions = [
    { label: 'Wedding', value: 'Wedding' },
    { label: 'Birthday', value: 'Birthday' },
    { label: 'Corporate', value: 'Corporate' },
  ];

  eventTypes = [
    { label: 'Wedding Events', value: 'Wedding Events' },
    { label: 'Pre-Wedding Shoots', value: 'Pre-Wedding Shoots' },
    { label: 'Engagement Ceremonies', value: 'Engagement Ceremonies' },
    { label: 'Reception', value: 'Reception' },
    { label: 'Corporate Events', value: 'Corporate Events' },
    { label: 'Birthday Celebrations', value: 'Birthday Celebrations' },
    { label: 'Baby Showers', value: 'Baby Showers' },
    { label: 'Haldi & Mehendi Ceremonies', value: 'Haldi & Mehendi Ceremonies' },
    { label: 'Sangeet & Cocktail Events', value: 'Sangeet & Cocktail Events' },
    { label: 'Award Functions', value: 'Award Functions' },
    { label: 'Fashion & Portfolio Shoots', value: 'Fashion & Portfolio Shoots' },
    { label: 'Product & Brand Events', value: 'Product & Brand Events' },
    { label: 'School & College Events', value: 'School & College Events' },
    { label: 'Social & Cultural Events', value: 'Social & Cultural Events' },
    { label: 'Destination Weddings', value: 'Destination Weddings' },
    { label: 'Naming Ceremony', value: 'Naming Ceremony' },
    { label: 'Anniversaries', value: 'Anniversaries' },
    { label: 'Bhumi Pujan', value: 'Bhumi Pujan' },
    { label: 'Project Handover / Possession Event', value: 'Project Handover / Possession Event' },
    { label: 'Corporate - Annual Day/ Foundation Day', value: 'Corporate - Annual Day/ Foundation Day' },
    { label: 'Drone Shoot', value: 'Drone Shoot' },
    { label: 'BTS Shoot', value: 'BTS Shoot' },
    { label: 'Tila/Roka', value: 'Tila/Roka' },
    { label: 'Diwali Party/Laxmi Pujan', value: 'Diwali Party/Laxmi Pujan' },
    { label: 'Relgious / Festive Events', value: 'Relgious / Festive Events' },
    { label: 'Matrimonial Shoot', value: 'Matrimonial Shoot' },
    { label: 'Maternity Shoot', value: 'Maternity Shoot' },
    { label: 'Baby/Kids Photoshoot', value: 'Baby/Kids Photoshoot' },
    { label: 'Family Photoshoot', value: 'Family Photoshoot' },
    { label: 'Interior Exterior Shoot', value: 'Interior Exterior Shoot' },
    { label: 'Exhibitions', value: 'Exhibitions' },
    { label: 'Shok Sabha', value: 'Shok Sabha' },
    { label: 'House Warming Puja', value: 'House Warming Puja' },
    { label: 'Dandiya', value: 'Dandiya' },
    { label: 'CP Meet', value: 'CP Meet' },
    { label: 'Get-Together', value: 'Get-Together' },
    { label: 'Inaugurations', value: 'Inaugurations' },
  ];

  familyForm!: FormGroup;

  kpis = {
    total_customers: 0,
    active_customers: 0,
    new_this_month: 0,
    total_revenue: 0
  };

  isEditMode = false;
  editClientId: string | null = null;

  clientColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'customer_name', header: 'Client Name' },
    { field: 'phone_number', header: 'Mobile No.' },
    { field: 'email', header: 'Email Id' },
    { field: 'designation', header: 'Designation' },
    // { field: 'latest_event_category', header: 'Recent Event Category' },
    // { field: 'location', header: 'Location' },
  ];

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

  toggleFilter() {
    this.showFilter = !this.showFilter;
  }


  // =========================
  // ✅ DELETE CUSTOMER — only these roles see the delete icon
  // (must match the backend's permission check)
  // =========================
  canDeleteCustomers: boolean = false;
  private readonly canDeleteCustomersRoles = ['admin', 'director', 'md', 'managing director'];

  showDeleteDialog: boolean = false;
  rowToDelete: any = null;
  deleting: boolean = false;

  setCanDeleteCustomers() {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const roleName = (user?.rolename || '').toString().trim().toLowerCase();
      this.canDeleteCustomers = this.canDeleteCustomersRoles.includes(roleName);
    } catch {
      this.canDeleteCustomers = false;
    }
  }

  confirmDelete(row: any) {
    if (!this.canDeleteCustomers || !row) return;
    this.rowToDelete = row;
    this.showDeleteDialog = true;
  }

  closeDeleteDialog() {
    if (this.deleting) return;
    this.showDeleteDialog = false;
    this.rowToDelete = null;
  }

  deleteCustomer() {
    const id = this.rowToDelete?.customer_id;
    if (!id || this.deleting) return;

    this.deleting = true;
    this.commonService.deleteData(`api/master/customer/deleteCustomer/${id}`).subscribe({
      next: (res: any) => {
        this.deleting = false;
        this.showDeleteDialog = false;
        this.rowToDelete = null;

        if (res?.status === false) {
          this.messageService.add({
            severity: 'error',
            summary: 'Not deleted',
            detail: res?.message || 'Unable to delete. Please try again.',
          });
          return;
        }

        this.messageService.add({
          severity: 'success',
          summary: 'Deleted',
          detail: res?.message || 'Customer deleted successfully',
        });

        // Keep the current page; go back one if this was its last row.
        if (this.clients.length === 1 && this.currentPage > 1) {
          this.currentPage--;
        }
        this.getClients(); // reloads the list and the KPI cards
      },
      error: (err: any) => {
        this.deleting = false;
        this.showDeleteDialog = false;
        this.rowToDelete = null;

        // Any 4xx (400 / 403 / 404 / 409 / 422 …) → show the API message
        // exactly as returned; it tells the user what to do next
        // (e.g. "This enquiry is linked to Event #1023. Delete the event first…").
        // The body can arrive as JSON or as a JSON string.
        let body: any = err?.error;
        if (typeof body === 'string') {
          try {
            body = JSON.parse(body);
          } catch {
            body = { message: body };
          }
        }
        const apiMessage = (body?.message || '').toString().trim();
        const is4xx = err?.status >= 400 && err?.status < 500;
        const detail = is4xx && apiMessage ? apiMessage : 'Unable to delete. Please try again.';
        console.error('Delete failed:', err?.status, body);

        this.messageService.add({ severity: 'error', summary: 'Not deleted', detail });
      },
    });
  }

  ngOnInit() {
    this.setCanDeleteCustomers();
    this.clientForm = this.fb.group({
      title: ['Mr'],

      name: ['', [Validators.required, Validators.minLength(3)]],

      phone_number: [
        '',
        [
          Validators.required,
          // Must include the country code, e.g. +919876543210
          // (same rule as the Enquiry form).
          intlPhoneValidator,
        ],
      ],

      email: ['', [Validators.email]],

      designation: [''],

      company_name: [''],

      dob: [''],
      anniversary:[''],

      age: [{ value: '', disabled: true }], // auto-calculated

      ea_contact_phone: ['', [Validators.pattern(PHONE_WITH_COUNTRY_CODE)]],
      ea_contact_name: [''],

      addresses: this.fb.array([this.createAddress()]),

      family_details: this.fb.array([]),
    });

    this.familyForm = this.fb.group({
      name: [''],
      blood_relation: [''],
      dob: [''],
    });
    // 👇 add this block
    this.clientForm.get('dob')?.valueChanges.subscribe((dobValue) => {
      const age = this.calculateAge(dobValue);
      this.clientForm.get('age')?.patchValue(age, { emitEvent: false });
    });
    // ✅ Show ALL customers on load — the date range starts empty and is
    // only applied once the user picks both dates.
    this.selectedDate = null;
    this.getClients();
  }

  calculateAge(dob: Date | string | null): number | '' {
    if (!dob) return '';

    const birthDate = new Date(dob);
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    return age;
  }

  getClients() {
    this.loadingTable = true;

    // ✅ Only page + limit by default → backend returns all active customers.
    // search / location / dates are added only when they have a value.
    const payload: any = {
      page: this.currentPage,
      limit: Math.min(this.pageSize, 100), // API allows at most 100
    };

    const search = (this.searchText || '').trim();
    if (search) payload.search = search;

    const location = (this.locationFilter || '').trim();
    if (location) payload.location = location;

    // Dates only when BOTH are selected (YYYY-MM-DD); one date → send neither.
    if (this.hasDateRange) {
      payload.start_date = this.formatDate(this.selectedDate![0]);
      payload.end_date = this.formatDate(this.selectedDate![1]);
    }

    this.commonService
      .postData('api/master/customer/getCustomerList', payload)
      .subscribe({
        next: (res: any) => {
          this.clients = (res.data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
          }));

          this.kpis = res.kpis || {};

          // Update according to your API response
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
    this.pageSize = Math.min(event.rows, 100);

    this.getClients();
  }

  // Location filter (sent only when it has a value)
  locationFilter: string = '';

  /** True only when both start and end dates are picked. */
  get hasDateRange(): boolean {
    return (
      Array.isArray(this.selectedDate) &&
      this.selectedDate.length === 2 &&
      !!this.selectedDate[0] &&
      !!this.selectedDate[1]
    );
  }

  /** Text for the selected-range chip, e.g. "30 Nov 2026 – 06 Dec 2026". */
  get dateRangeLabel(): string {
    if (!this.hasDateRange) return '';
    const fmt = (d: Date) =>
      new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    return `${fmt(this.selectedDate![0])} – ${fmt(this.selectedDate![1])}`;
  }

  onDateRangeSelect() {
    // The range picker fires on the first click too (end date still empty) —
    // filter only once both dates are picked.
    if (this.hasDateRange) {
      this.currentPage = 1;
      this.getClients();
    }
  }

  /** Clears both dates and goes back to all customers. */
  clearDateRange() {
    this.selectedDate = null;
    this.currentPage = 1;
    this.getClients();
  }

  isAddressValid(index: number): boolean {
    const group = this.addresses.at(index);

    return (
      group.get('address')?.value?.trim() && group.get('address_type')?.value
    );
  }

  isBasicDetailsValid(): boolean {
    const form = this.familyForm;

    // Only Name is required to enable the Add button — DOB and Blood
    // Relation are optional and don't gate submission.
    return !!form.get('name')?.value?.trim();
  }

  refreshData() {
    // ✅ Reset = back to all customers (no dates, no search), page 1.
    this.selectedDate = null;
    this.searchText = '';
    this.locationFilter = '';
    this.currentPage = 1;
    this.getClients();
  }

  @ViewChild('table') table: any;

  applyFilter(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.table.filterGlobal(value, 'contains');
    this.currentPage = 1;
    this.getClients();
  }

  setCurrentWeek() {
    const today = new Date();

    const day = today.getDay(); // 0 = Sunday

    const diffToMonday = today.getDate() - day + (day === 0 ? -6 : 1);

    const startOfWeek = new Date(today.setDate(diffToMonday));

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    this.selectedDate = [startOfWeek, endOfWeek];
  }

  openEditClient(id: string) {
    this.isEditMode = true;
    this.editClientId = id;
    this.showNewClientModal = true;

    this.commonService
      .getData(`api/master/customer/getCustomerById/${id}`)
      .subscribe({
        next: (res: any) => {
          const client = res.data;

          // Patch main form
          this.clientForm.patchValue({
            title: client.title,
            name: client.customer_name,
            phone_number: client.phone_number,
            email: client.email,
            designation: client.designation,
            company_name: client.company_name,
            dob: client.dob ? new Date(client.dob) : null,
            age: client.age,
            anniversary: client.anniversary
              ? new Date(client.anniversary)
              : null,
            ea_contact_name: client.ea_contact_name,
            ea_contact_phone: client.ea_contact_phone,
          });

          // Patch addresses
          this.addresses.clear();

          if (client.addresses?.length) {
            client.addresses.forEach((addr: any) => {
              this.addresses.push(
                this.fb.group({
                  address: [addr.address],
                  address_type: [addr.address_type?.toLowerCase()],
                  // city: [addr.city],
                  // state: [addr.state],
                  // pincode: [addr.pincode],
                }),
              );
            });
          } else {
            this.addresses.push(this.createAddress());
          }

          // Patch family details
          this.familyDetails.clear();

          if (client.family_details?.length) {
            client.family_details.forEach((f: any) => {
              this.familyDetails.push(
                this.fb.group({
                  name: [f.name],
                  blood_relation: [f.blood_relation],
                  dob: [f.dob ? new Date(f.dob) : null],
                }),
              );
            });
          }
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to load customer details',
          });
        },
      });
  }

  createAddress(): FormGroup {
    return this.fb.group({
      address: [''],

      address_type: ['home'],

      // city: [''],

      // state: [''],

      // pincode: [''],
    });
  }

  deleteFamily(i: number) {
    this.familyDetails.removeAt(i);
  }

  get addresses(): FormArray {
    return this.clientForm.get('addresses') as FormArray;
  }

  addAddress() {
    this.addresses.push(this.createAddress());
  }

  removeAddress(index: number) {
    this.addresses.removeAt(index);
  }

  createFamily(): FormGroup {
    return this.fb.group({
      name: ['', [Validators.required]],
      blood_relation: ['', [Validators.required]],
      dob: ['', [Validators.required]],
    });
  }

  get familyDetails(): FormArray {
    return this.clientForm.get('family_details') as FormArray;
  }

  addFamily() {
    if (this.familyForm.invalid) {
      return;
    }

    this.familyDetails.push(
      this.fb.group({
        name: this.familyForm.value.name,
        blood_relation: this.familyForm.value.blood_relation,
        dob: this.familyForm.value.dob,
      }),
    );

    this.familyForm.reset();

    // ✅ Scroll only first time
    if (!this.hasScrolledToFamily) {
      setTimeout(() => {
        this.familyTable?.nativeElement.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 100); // wait for DOM render

      this.hasScrolledToFamily = true;
    }
  }

  addEventRow() {
    this.eventRows.push({
      date: null,
      shift: '',
      location: '',
    });
  }

  openCalendar(cal: any) {
    cal.toggle();
  }

  openNewClientForm() {
    this.isEditMode = false;
    this.editClientId = null;

    this.clientForm.reset();
    this.addresses.clear();
    this.addresses.push(this.createAddress());

    this.familyDetails.clear();

    this.showNewClientModal = true;
  }
  isSubmitting = false;

  submitClient() {
    if (this.clientForm.invalid) {
      this.clientForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;

    const form = this.clientForm.getRawValue();

    const payload = {
      title: form.title,

      customer_name: form.name,

      phone_number: cleanPhone(form.phone_number),

      email: form.email,

      designation: form.designation,

      company_name: form.company_name,

      dob: form.dob ? this.formatDate(form.dob) : null,

      age: form.age ? Number(form.age) : null,

      anniversary: form.anniversary ? this.formatDate(form.anniversary) : null,

      ea_contact_name: form.ea_contact_name,

      ea_contact_phone: form.ea_contact_phone,

      addresses: form.addresses.map((address: any) => ({
        address_type:
          address.address_type.charAt(0).toUpperCase() +
          address.address_type.slice(1),

        address: address.address,

        // city: address.city,

        // state: address.state,

        // pincode: address.pincode,
      })),

      family_details: form.family_details.map((member: any) => ({
        name: member.name,

        blood_relation: member.blood_relation,

        dob: member.dob ? this.formatDate(member.dob) : null,
      })),
    };

    const request$ = this.isEditMode
      ? this.commonService.updateData(
          `api/master/customer/updateCustomer/${this.editClientId}`,
          payload,
        )
      : this.commonService.postData(
          'api/master/customer/createCustomer',
          payload,
        );

    request$.subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: this.isEditMode
            ? 'Customer updated successfully'
            : 'Customer created successfully',
        });

        this.showNewClientModal = false;
        this.clientForm.reset();

        this.addresses.clear();
        this.addresses.push(this.createAddress());

        this.familyDetails.clear();

        this.isSubmitting = false;

        this.getClients();
      },

      error: (err) => {
        this.isSubmitting = false;

        if (err.status === 400 && err.error?.errors?.length) {
          this.messageService.add({
            severity: 'error',
            summary: 'Validation Error',
            detail: err.error.errors.join(', '),
          });
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to process request',
          });
        }
      },
    });
  }

  formatDate(date: any) {
    if (!date) return null;

    const d = new Date(date);
    const year = d.getFullYear();
    const month = ('0' + (d.getMonth() + 1)).slice(-2);
    const day = ('0' + d.getDate()).slice(-2);

    return `${year}-${month}-${day}`;
  }

  goBack() {
    this.location.back();
  }

  showBulkUploadForm: boolean = false;

  openBulkUploadForm() {
    this.showBulkUploadForm = true;
  }

   downloadExcel() {
    const payload = {
      start_date: this.selectedDate?.[0]
        ? this.formatDate(this.selectedDate[0])
        : null,
      end_date: this.selectedDate?.[1]
        ? this.formatDate(this.selectedDate[1])
        : null,
    };

    this.commonService
      .postData('api/master/customer/downloadCustomerExcel', payload, {
        responseType: 'blob' as 'json',
      })
      .subscribe({
        next: (response: any) => {
          const blob = new Blob([response], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          });

          const url = window.URL.createObjectURL(blob);

          const a = document.createElement('a');
          a.href = url;
          a.download = 'Customers.xlsx';
          a.click();

          window.URL.revokeObjectURL(url);
        },
        error: (err) => {
          console.error(err);
        },
      });
  }
}
