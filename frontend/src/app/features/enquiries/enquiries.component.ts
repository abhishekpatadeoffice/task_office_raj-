import { Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import {
  Component,
  AfterViewInit,
  Inject,
  PLATFORM_ID,
  ViewChild,
  ElementRef, // <-- Added
  HostListener,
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
import { CommonService } from '../../shared/services/common.service';
import { FormBuilder, FormGroup, FormArray, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ReactiveFormsModule } from '@angular/forms';
import { MultiSelectModule } from 'primeng/multiselect';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { FormControl } from '@angular/forms';
import { CommonTableComponent } from '../../shared/components/common-table/common-table.component';
import { TooltipModule } from 'primeng/tooltip';
import { Location } from '@angular/common';

// Backend requires phone numbers in international format with the country
// code, e.g. +919876543210. Spaces and dashes typed by the user are ignored
// here and stripped before the payload is sent.
const INTL_PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

function cleanPhone(value: any): string {
  return (value ?? '').toString().replace(/[\s-]/g, '');
}

function intlPhoneValidator(control: AbstractControl): ValidationErrors | null {
  const phone = cleanPhone(control.value);
  if (!phone) return null; // field is optional
  return INTL_PHONE_REGEX.test(phone) ? null : { intlPhone: true };
}

@Component({
    selector: 'app-enquiries',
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
        MultiSelectModule,
        TableModule,
        ToastModule,
        CommonTableComponent,
        TooltipModule,
    ],
    providers: [MessageService],
    templateUrl: './enquiries.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './enquiries.component.css'
})
export class EnquiriesComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date[] | null = null;

  chartOption: any; // Your ECharts config here
  loadingTable: boolean = false;
  enquiryForm!: FormGroup;
  categories: any = [
    { label: 'Corporate', value: 'Corporate' },
    { label: 'Lens Poetry', value: 'Lens Poetry' },
    { label: 'Weddings', value: 'Weddings' },
    { label: 'BTS', value: 'BTS' },
    { label: 'Interior Exterior', value: 'Interior Exterior' },
    { label: 'Others', value: 'Others' },
  ];
  budgets = [
    { label: '50k - 1L', value: '50k-1l' },
    { label: '1L - 3L', value: '1l-3l' },
    { label: '3L+', value: '3l+' },
  ];

  // Same list as the Deliverable Category dropdown in the Events form.
  deliverables = [
    { label: 'Google Drive Link', value: 'Google Drive Link' },
    { label: 'Face Detection Link', value: 'Face Detection Link' },
    { label: 'Edited Photos Link', value: 'Edited Photos Link' },
    { label: 'Pen-Drive', value: 'Pen-Drive' },
    { label: 'HDD', value: 'HDD' },
    { label: 'Teaser', value: 'Teaser' },
    { label: 'Short Video', value: 'Short Video' },
    { label: 'Long Video', value: 'Long Video' },
    { label: 'Highlight', value: 'Highlight' },
    { label: 'Film', value: 'Film' },
    { label: 'Reel', value: 'Reel' },
    { label: 'Album', value: 'Album' },
    { label: 'Frame', value: 'Frame' },
    { label: 'Magazine', value: 'Magazine' },
    { label: 'Raw Data', value: 'Raw Data' },
  ];

  priorities = [
    { label: 'Hot', value: 'Hot' },
    { label: 'Cold', value: 'Cold' },
    { label: 'Warm', value: 'Warm' },
  ];

  sources = [
    { label: 'Instagram', value: 'Instagram' },
    { label: 'Website', value: 'Website' },
    { label: 'Reference', value: 'Reference' },
    { label: 'WhatsApp', value: 'WhatsApp' },
    { label: 'Call', value: 'Call' },
    { label: 'Other', value: 'Other' },
  ];

  assignTo = [];

  // Only this department's users can be assigned an enquiry.
  private readonly assignToDepartments = ['sales and client servicing'];

  followUpDate: Date | undefined;

  enquiryColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'customer_name', header: 'Customer' },
    { field: 'occasion', header: 'Occasion' },
    { field: 'event_type', header: 'Event Type' },
    { field: 'category', header: 'Category' },
    { field: 'source', header: 'Source' },
    { field: 'first_event_date', header: 'Date', type: 'date' },
    { field: 'budget_range', header: 'Budget' },
    { field: 'enquiry_status', header: 'Status', type: 'status' },
  ];

  enquiryStatusClasses = {
    new: 'status upcoming',
    contacted: 'status pending',
    'in discussion': 'status pending',
    'quotation sent': 'status pending',
    negotiation: 'status pending',
    confirmed: 'status completed',
    completed: 'status completed',
    closed: 'status rejected',
    rejected: 'status rejected',
  };

  contactModes = [
    { label: 'Call', value: 'Call' },
    { label: 'WhatsApp', value: 'WhatsApp' },
    { label: 'Email', value: 'Email' },
  ];

  eventRows = [
    {
      date: null,
      shift: '',
      location: '',
    },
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

  noteTypes = [
    { label: 'Client Requirement', value: 'client_requirement' },
    { label: 'Internal Note', value: 'internal_note' },
  ];

  isEditMode: boolean = false;
  currentEnquiryId: number | null = null;
  loading: boolean = false;
  entities = [
    { label: 'Wedding', value: 'wedding' },
    { label: 'Corporate', value: 'corporate' },
  ];

  clients = [];
  filters: any = {
    event_type: '',
    category: '',
    source: '',
    enquiry_status: '',
  };

  eventTypeOptions = [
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

  categoryOptions = [
    { label: 'Corporate', value: 'Corporate' },
    { label: 'Personal', value: 'Personal' },
  ];

  sourceOptions = [
    { label: 'Instagram', value: 'insta' },
    { label: 'Referral', value: 'referral' },
    { label: 'Website', value: 'website' },
  ];

  statusOptions = [
    { label: 'New', value: 'New' },
    { label: 'Negotiation', value: 'Negotiation' },
    { label: 'Confirmed', value: 'Confirmed' },
  ];

  eventStatuses = [
    { label: 'New', value: 'New' },
    { label: 'Contacted', value: 'Contacted' },
    { label: 'In Discussion', value: 'In Discussion' },
    { label: 'Quotation Sent', value: 'Quotation Sent' },
    { label: 'Negotiation', value: 'Negotiation' },
    { label: 'Confirmed', value: 'Confirmed' },
    { label: 'Completed', value: 'Completed' },
    { label: 'Closed', value: 'Closed' },
    { label: 'Rejected', value: 'Rejected' },
  ];

  currentPage = 1;
  pageSize = 10;
  totalRecords = 0;

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private commonService: CommonService,
    private fb: FormBuilder,
    private messageService: MessageService,
    private location: Location,
    private elementRef: ElementRef,
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }


  // =========================
  // ✅ DATE RANGE FILTER — empty by default, so ALL enquiries are listed.
  // Dates are sent only when BOTH are picked (YYYY-MM-DD).
  // =========================
  get hasDateRange(): boolean {
    return (
      Array.isArray(this.selectedDate) &&
      this.selectedDate.length === 2 &&
      !!this.selectedDate[0] &&
      !!this.selectedDate[1]
    );
  }

  dateRangePayload(): { start_date?: string; end_date?: string } {
    if (!this.hasDateRange) return {};
    const ymd = (d: Date) => {
      const x = new Date(d);
      return `${x.getFullYear()}-${('0' + (x.getMonth() + 1)).slice(-2)}-${('0' + x.getDate()).slice(-2)}`;
    };
    const [start, end] = this.selectedDate as Date[];
    return { start_date: ymd(start), end_date: ymd(end) };
  }

  onDateRangeSelect() {
    // The range picker also fires after the first click — wait for both dates.
    if (this.hasDateRange) {
      this.currentPage = 1;
      this.getEnquiries();
    }
  }

  clearDateRange() {
    this.selectedDate = null;
    this.currentPage = 1;
    this.getEnquiries();
  }


  // =========================
  // ✅ DELETE ENQUIRY — only these roles see the delete icon
  // (must match the backend's permission check)
  // =========================
  canDeleteEnquiries: boolean = false;
  private readonly canDeleteEnquiriesRoles = ['admin', 'director', 'md', 'managing director', 'sales and client servicing'];

  showDeleteDialog: boolean = false;
  rowToDelete: any = null;
  deleting: boolean = false;
  // Set when the backend refuses the delete because the enquiry was converted into an event.
  // The dialog then switches to its "can't delete yet" state and offers "Go to event".
  linkedEvent: any = null;

  setCanDeleteEnquiries() {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const roleName = (user?.rolename || '').toString().trim().toLowerCase();
      this.canDeleteEnquiries = this.canDeleteEnquiriesRoles.includes(roleName);
    } catch {
      this.canDeleteEnquiries = false;
    }
  }

  confirmDelete(row: any) {
    if (!this.canDeleteEnquiries || !row) return;
    this.rowToDelete = row;
    this.linkedEvent = null;
    this.showDeleteDialog = true;
  }

  closeDeleteDialog() {
    if (this.deleting) return;
    this.showDeleteDialog = false;
    this.rowToDelete = null;
    this.linkedEvent = null;
  }

  // "Venue, City" of the event that blocks the delete (either part may be empty)
  get linkedEventPlace(): string {
    return [this.linkedEvent?.venue, this.linkedEvent?.city].filter(Boolean).join(', ');
  }

  // Opens the Events list already searched for the blocking event, where it can be deleted.
  goToLinkedEvent() {
    const search = (this.linkedEvent?.event_name || this.linkedEvent?.customer_name || '').trim();
    this.showDeleteDialog = false;
    this.rowToDelete = null;
    this.linkedEvent = null;
    this.router.navigate(['events'], search ? { queryParams: { search } } : {});
  }

  deleteEnquiry() {
    const id = this.rowToDelete?.enquiry_id;
    if (!id || this.deleting) return;

    this.deleting = true;
    this.commonService.deleteData(`api/enquiry/deleteEnquiry/${id}`).subscribe({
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
          detail: res?.message || 'Enquiry deleted successfully',
        });

        // Keep the current page; go back one if this was its last row.
        if (this.enquiries.length === 1 && this.currentPage > 1) {
          this.currentPage--;
        }
        this.getEnquiries(); // reloads the list and the KPI cards
      },
      error: (err: any) => {
        this.deleting = false;

        // The body can arrive as JSON or as a JSON string.
        let body: any = err?.error;
        if (typeof body === 'string') {
          try {
            body = JSON.parse(body);
          } catch {
            body = { message: body };
          }
        }

        // Enquiry already converted into an event → keep the dialog open and switch it to
        // the "can't delete yet" state, showing the event and a "Go to event" button.
        const linkedEvent = body?.data?.event;
        if (err?.status === 400 && linkedEvent) {
          this.linkedEvent = linkedEvent;
          return;
        }

        this.showDeleteDialog = false;
        this.rowToDelete = null;

        // Any other 4xx (400 / 403 / 404 …) → show the API message exactly as returned.
        const apiMessage = (body?.message || '').toString().trim();
        const is4xx = err?.status >= 400 && err?.status < 500;
        const detail = is4xx && apiMessage ? apiMessage : 'Unable to delete. Please try again.';
        console.error('Delete failed:', err?.status, body);

        this.messageService.add({ severity: 'error', summary: 'Not deleted', detail });
      },
    });
  }

  ngOnInit() {
    this.setCanDeleteEnquiries();
    this.initForm();

    this.selectedDate = null; // ✅ no default range → all enquiries
    this.getEnquiries();
    this.getUsers();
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

  resetFilters() {
    this.filters = {
      event_type: '',
      category: '',
      source: '',
      enquiry_status: '',
    };

    this.getEnquiries();
  }

  closeFilter() {
    this.showFilter = false;
  }

  // Detect click outside panel
  @HostListener('document:click', ['$event'])
  onClickOutside(event: Event) {
    if (this.showFilter) {
      const target = event.target as HTMLElement | null;

      // The filter dropdown lists open at page level (outside the panel), so a
      // click on a list option must not count as "outside". The option may
      // also already be removed from the page when this runs.
      if (
        !target ||
        !document.contains(target) ||
        target.closest(
          '.p-select-overlay, .p-multiselect-overlay, .p-datepicker-panel, .p-autocomplete-overlay, .p-overlay, .p-connected-overlay'
        )
      ) {
        return;
      }

      const clickedInsidePanel = this.elementRef.nativeElement
        .querySelector('.filter-panel')
        ?.contains(event.target);
      const clickedFilterButton = this.elementRef.nativeElement
        .querySelector('.filter-btn')
        ?.contains(event.target);

      if (!clickedInsidePanel && !clickedFilterButton) {
        this.showFilter = false;
      }
    }
  }

  @ViewChild('table') table: any;

  applyFilter(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.table.filterGlobal(value, 'contains');
  }

  isDateRowValid(i: number, j: number): boolean {
    const row = this.getDates(i).at(j);

    return (
      row.get('tentative_date')?.value &&
      row.get('shift')?.value &&
      row.get('start_time')?.value &&
      row.get('end_time')?.value &&
      row.get('venue')?.value?.trim()
      // row.get('city')?.value?.trim()
    );
  }

  isPaymentTermValid(index: number): boolean {
    const group = this.paymentTerms.at(index);

    return (
      group.get('percentage')?.value &&
      group.get('tentative_date')?.value
    );
  }

  getUsers() {
    this.loadingTable = true;

    this.commonService.getData('api/users/getUserDropdown').subscribe({
      next: (res: any) => {
        const users = res.data || [];
        this.assignTo = users.filter((u: any) =>
          this.assignToDepartments.includes(
            (u.department_name || '').trim().toLowerCase()
          )
        );
        this.loadingTable = false;
      },
      error: () => {
        this.loadingTable = false;
      },
    });
  }

  initForm() {
    // ✅ Only Customer Name, Priority and Status (enquiry_status, inside each
    // event below) are required for now — everything else is optional.
    this.enquiryForm = this.fb.group({
      client_name: ['', Validators.required],
      phone_number: ['', [intlPhoneValidator]],
      whatsapp_number: [''],
      email: [''],
      city: [''],
      address: [''],
      preferred_contact_mode: [''],

      category: [''],
      budget_range: [''],
      priority: ['', Validators.required],
      assigned_to: [''],

      deliverables: [[]],

      payment_terms: this.fb.array([this.createPaymentTerm()]),

      events: this.fb.array([this.createEvent()]),
      followups: this.fb.array([this.createFollowup()]),

      notes: this.fb.array([this.createNote()]),
    });
  }

  getClients() {
    // this.loadingTable = true;

    let startDate: string | null = null;
    let endDate: string | null = null;

    if (this.selectedDate && this.selectedDate.length === 2) {
      startDate = this.formatDate(this.selectedDate[0]);
      endDate = this.formatDate(this.selectedDate[1]);
    }

    const payload = {
      start_date: startDate,
      end_date: endDate,
      location: '',
    };

    this.commonService
      .postData('api/client/getClientsList', payload)
      .subscribe({
        next: (res: any) => {
          console.log(res);
          this.clients = res.data.map((client: any) => ({
            label: client.name,
            value: client.client_id,
          }));

          // this.kpis = res.kpis || {};
        },

        error: () => {
          // this.loadingTable = false;
        },
      });
  }

  createPaymentTerm(): FormGroup {
    return this.fb.group({
      percentage: [''],
      description: [''],
      tentative_date: [''],
    });
  }

  get paymentTerms(): FormArray {
    return this.enquiryForm.get('payment_terms') as FormArray;
  }

  addPaymentTerm() {
    this.paymentTerms.push(this.createPaymentTerm());
  }

  removePaymentTerm(i: number) {
    this.paymentTerms.removeAt(i);
  }

  createFollowup(): FormGroup {
    return this.fb.group({
      followup_datetime: [''],
      notes: [''],
    });
  }

  createNote(): FormGroup {
    return this.fb.group({
      note_type: ['client_requirement'],
      note: [''],
    });
  }

  createEvent(): FormGroup {
    return this.fb.group({
      occasion: [''],
      event_type: [''],

      source: [''],
      source_email: [''],
      source_mobileno: [''],
      entity: [''],
      reference_name: [''], // ✅ match HTML
      enquiry_status: ['New', Validators.required], // ✅ Status — required

      dates: this.fb.array([this.createEventDate()]),
    });
  }

  createEventDate(): FormGroup {
    return this.fb.group({
      tentative_date: [''],
      shift: ['Morning'], // default selection
      venue: [''],
      // city: [''],
      start_time: [null],
      end_time: [null],
      dress_code: [''],
    });
  }

  get events(): FormArray {
    return this.enquiryForm.get('events') as FormArray;
  }

  getDates(index: number): FormArray {
    return this.events.at(index).get('dates') as FormArray;
  }

  get followups(): FormArray {
    return this.enquiryForm.get('followups') as FormArray;
  }

  get notesArray(): FormArray {
    return this.enquiryForm.get('notes') as FormArray;
  }

  addFollowup() {
    this.followups.push(this.createFollowup());
  }

  removeFollowup(i: number) {
    this.followups.removeAt(i);
  }

  addNote() {
    this.notesArray.push(this.createNote());
  }

  removeNote(i: number) {
    this.notesArray.removeAt(i);
  }

  addEventRow(eventIndex: number) {
    const dates = this.getDates(eventIndex);
    dates.push(this.createEventDate());
  }

  removeEventRow(eventIndex: number, rowIndex: number) {
    const dates = this.getDates(eventIndex);

    if (dates.length > 1) {
      dates.removeAt(rowIndex);
    }
  }

  trackByIndex(index: number): number {
    return index;
  }

  submitForm() {
    if (this.enquiryForm.invalid) {
      this.enquiryForm.markAllAsTouched();

      // Phone No sits on the first tab, so tell the user why nothing happened
      // if they're currently on another tab.
      if (this.enquiryForm.get('phone_number')?.hasError('intlPhone')) {
        this.messageService.add({
          severity: 'error',
          summary: 'Invalid Phone No',
          detail: 'Phone number must include the country code, e.g. +919876543210.',
        });
      }
      return;
    }

    const form = this.enquiryForm.value;

    // ✅ TAKE DATA FROM FIRST EVENT
    const firstEvent = form.events?.[0] || {};

    const payload = {
      customer_name: form.client_name,
      phone_number: cleanPhone(form.phone_number),
      whatsapp_number: form.whatsapp_number,
      email: form.email,
      address: form.address,
      preferred_contact_mode: form.preferred_contact_mode,

      category: form.category,

      // Take from first event
      source: firstEvent.source,
      source_email: firstEvent.source_email,
      source_mobileno: firstEvent.source_mobileno,
      entity: firstEvent.entity,
      reference_name: firstEvent.reference_name,

      budget_range: form.budget_range,
      priority: form.priority,
      assigned_to: form.assigned_to ? Number(form.assigned_to) : null,

      enquiry_status: firstEvent.enquiry_status,

      deliverables: form.deliverables || [],

      events: (form.events || []).map((event: any) => ({
        occasion: event.occasion,
        event_type: event.event_type,

        dates: (event.dates || []).map((date: any) => ({
          tentative_date: date.tentative_date
            ? this.formatDate(date.tentative_date)
            : null,
          shift: date.shift,
          venue: date.venue,
          // city: date.city,
          start_time: this.formatTime(date.start_time),
          end_time: this.formatTime(date.end_time),
          dress_code: date.dress_code,
        })),
      })),

      payment_terms: (form.payment_terms || []).map((p: any) => ({
        percentage: Number(p.percentage),
        description: p.description,
        tentative_date: p.tentative_date
          ? this.formatDate(p.tentative_date)
          : null,
      })),

      followups: (form.followups || []).map((f: any) => ({
        followup_datetime: f.followup_datetime
          ? this.formatDateTime(f.followup_datetime)
          : null,
        notes: f.notes,
      })),

      notes: (form.notes || []).map((n: any) => ({
        note_type: n.note_type,
        note: n.note,
      })),

      negotiations: (form.negotiations || []).map((n: any) => ({
        quoted_amount: Number(n.quoted_amount),
        discount_amount: Number(n.discount_amount),
        reason: n.reason,
        notes: n.notes,
      })),
    };

    const apiUrl = this.isEditMode
      ? `api/enquiry/updateEnquiry/${this.currentEnquiryId}`
      : 'api/enquiry/createEnquiry';

    const request = this.isEditMode
      ? this.commonService.updateData(apiUrl, payload)
      : this.commonService.postData(apiUrl, payload);

    request.subscribe({
      next: (res: any) => {
        this.loading = false;

        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Enquiry created successfully',
        });

        this.showNewEnquiryModal = false;
        this.enquiryForm.reset();
        this.getEnquiries();
      },
      error: (err: any) => {
        this.loading = false;

        if (err.status === 400 && err.error?.errors?.length) {
          const errorMsg = err.error.errors.join(', ');

          this.messageService.add({
            severity: 'error',
            summary: 'Validation Error',
            detail: errorMsg,
          });
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to create enquiry',
          });
        }
      },
    });
  }

  // Date-only values (enquiry dates, payment term dates, date filter) → "YYYY-MM-DD"
  // using the LOCAL calendar day. toISOString() converts to UTC first, which turned
  // a date picked in India (midnight IST = previous day 18:30 UTC) into the day before.
  formatDate(date: Date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /** Lets users type a time (e.g. 10:30 AM, 10:30, 1030, 6pm, 18:00) instead of only using the picker. */
  onTimeTyped(event: Event, control: AbstractControl | null): void {
    const text = ((event?.target as HTMLInputElement)?.value || '').trim();
    if (!text || !control) return;
    const parsed = this.parseTypedTime(text);
    if (parsed) {
      control.setValue(parsed);
      control.markAsDirty();
    }
  }

  private parseTypedTime(text: string): Date | null {
    const m = text
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/\./g, ':')
      .match(/^(\d{1,2}):?(\d{2})?(?::?\d{2})?(am|pm|a|p)?$/);
    if (!m) return null;

    let hours = Number(m[1]);
    const minutes = m[2] ? Number(m[2]) : 0;
    const ampm = m[3];
    if (minutes > 59) return null;

    if (ampm) {
      if (hours < 1 || hours > 12) return null;
      if (ampm.startsWith('p') && hours < 12) hours += 12;
      if (ampm.startsWith('a') && hours === 12) hours = 0;
    } else if (hours > 23) {
      return null;
    }

    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return date;
  }

  formatTime(date: Date): string {
    if (!date) return '';

    const h = date.getHours().toString().padStart(2, '0');
    const m = date.getMinutes().toString().padStart(2, '0');
    const s = date.getSeconds().toString().padStart(2, '0');

    return `${h}:${m}:${s}`;
  }

  formatDateTime(date: Date) {
    const d = new Date(date);
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }

  images = [
    {
      itemImageSrc: 'https://picsum.photos/1200/400?random=1',
      alt: 'Image 1',
    },
    {
      itemImageSrc: 'https://picsum.photos/1200/400?random=2',
      alt: 'Image 2',
    },
    {
      itemImageSrc: 'https://picsum.photos/1200/400?random=3',
      alt: 'Image 3',
    },
    {
      itemImageSrc: 'https://picsum.photos/1200/400?random=4',
      alt: 'Image 4',
    },
  ];

  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';

  showFilter = false;

  toggleFilter() {
    this.showFilter = !this.showFilter;
  }

  enquiries: any[] = [];
  activeTab = 0;

  showNewEnquiryModal: boolean = false;

  // addEventRow() {
  //   this.eventRows.push({
  //     date: null,
  //     shift: '',
  //     location: '',
  //   });
  // }

  openCalendar(cal: any) {
    cal.toggle();
  }
  completedTabs: boolean[] = [false, false, false, false];

  nextTab() {
    this.completedTabs[this.activeTab] = true;
    this.activeTab++;

    if (this.activeTab > 4) {
      this.activeTab = 4;
    }
  }

  openNewEnquiryForm() {
    this.enquiryForm.reset();
    this.events.clear();
    this.events.push(this.createEvent());

    this.followups.clear();
    this.followups.push(this.createFollowup());

    this.notesArray.clear();
    this.notesArray.push(this.createNote());

    this.showNewEnquiryModal = true;
    this.isEditMode = false;
  }
  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  days: number[] = [];
  blanks: number[] = [];
  kpis: any = {
    total_enquiries: 0,
    new_enquiries: 0,
    negotiation_enquiries: 0,
    confirmed_enquiries: 0,
  };

  searchText: string = '';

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
      .postData('api/enquiry/downloadEnquiryExcel', payload, {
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
          a.download = 'Enquiries.xlsx';
          a.click();

          window.URL.revokeObjectURL(url);
        },
        error: (err) => {
          console.error(err);
        },
      });
  }

  applyFilters() {
    this.showFilter = false; // close the filter panel once filters are applied
    this.getEnquiries();
  }

  refreshData() {
    this.selectedDate = null; // ✅ no default range → all enquiries
    this.currentPage = 1;
    this.getEnquiries();
  }

  getEnquiries() {
    this.loadingTable = true;

    const payload: any = {
      ...this.dateRangePayload(),
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
    };

    if (this.filters.event_type) payload.event_type = this.filters.event_type;
    if (this.filters.category) payload.category = this.filters.category;
    if (this.filters.source) payload.source = this.filters.source;
    if (this.filters.enquiry_status)
      payload.enquiry_status = this.filters.enquiry_status; // ✅ string now

    console.log('FILTER PAYLOAD:', payload);

    this.commonService
      .postData('api/enquiry/getEnquiryList', payload)
      .subscribe({
        next: (res: any) => {
          this.enquiries = (res.data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
          }));

          this.kpis = res.kpis || this.kpis;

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

    this.getEnquiries();
  }

  onSearch() {
    this.currentPage = 1;
    this.getEnquiries();
  }

  convertTimeToDate(time: string): Date | null {
    if (!time) return null;

    const [hours, minutes, seconds] = time.split(':').map(Number);

    const date = new Date();
    date.setHours(hours, minutes, seconds || 0, 0);

    return date;
  }

  openEditEnquiry(data: any) {
    this.showNewEnquiryModal = true;
    this.isEditMode = true;
    this.activeTab = 0;
    this.currentEnquiryId = data.enquiry_id;

    this.commonService
      .getData(`api/enquiry/getEnquiryById/${this.currentEnquiryId}`)
      .subscribe({
        next: (res: any) => {
          this.patchEnquiryForm(res.data);
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to fetch enquiry details',
          });
        },
      });
  }
  patchEnquiryForm(data: any) {
    const enquiry = data.enquiry;

    this.enquiryForm.patchValue({
      client_name: enquiry.customer_name,
      phone_number: enquiry.phone_number,
      whatsapp_number: enquiry.whatsapp_number,
      email: enquiry.email,
      address: enquiry.address,
      preferred_contact_mode: enquiry.preferred_contact_mode,

      category: enquiry.category,
      budget_range: enquiry.budget_range,
      priority: enquiry.priority,
      assigned_to: enquiry.assigned_to ? enquiry.assigned_to : null,

      deliverables: data.deliverables || [],
    });

    this.setEvents(data.events || [], enquiry);
    this.setFollowups(data.followups || []);
    this.setNotes(data.notes || []);
    this.setPaymentTerms(data.payment_terms || []);
  }

  onStatusChange(selectedStatus: string) {
    if (selectedStatus?.toLowerCase() === 'confirmed') {
      this.createEventFromEnquiry();
    }
  }
  createEventFromEnquiry() {
    if (!this.currentEnquiryId) return;

    const payload = {
      enquiry_id: this.currentEnquiryId,
    };

    this.commonService
      .postData('api/event/createEventFromEnquiry', payload)
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Event created from enquiry successfully',
          });

          console.log('Event created:', res);
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to create event',
          });
        },
      });
  }

  setPaymentTerms(paymentTerms: any[]) {
    const paymentArray = this.enquiryForm.get('payment_terms') as FormArray;

    paymentArray.clear(); // ❗ important

    if (!paymentTerms || paymentTerms.length === 0) {
      paymentArray.push(this.createPaymentTerm());
      return;
    }

    paymentTerms.forEach((p) => {
      // ✅ build via createPaymentTerm() so the required validators are
      // attached in edit mode too, not just when adding a brand new row
      const group = this.createPaymentTerm();

      group.patchValue({
        percentage: p.percentage,
        description: p.description,
        tentative_date: p.tentative_date ? new Date(p.tentative_date) : null,
      });

      paymentArray.push(group);
    });
  }

  setEvents(events: any[], enquiry: any) {
    const eventArray = this.enquiryForm.get('events') as FormArray;
    eventArray.clear();

    if (!events || events.length === 0) {
      eventArray.push(this.createEvent());
      return;
    }

    events.forEach((event) => {
      // ✅ build via createEvent() so the required validators are attached
      // in edit mode too, not just when adding a brand new event
      const eventGroup = this.createEvent();

      eventGroup.patchValue({
        occasion: event.occasion,
        event_type: event.event_type,

        // ✅ ADD THESE (CRITICAL FIX)
        source: enquiry.source,
        source_email: enquiry.source_email,
        source_mobileno: enquiry.source_mobileno,
        entity: enquiry.entity,
        reference_name: enquiry.reference_name,
        enquiry_status: enquiry.enquiry_status,
      });

      const datesArray = eventGroup.get('dates') as FormArray;
      datesArray.clear(); // createEvent() seeds one empty date row — replace it with the real data below

      event.dates?.forEach((date: any) => {
        const dateGroup = this.createEventDate();

        dateGroup.patchValue({
          tentative_date: date.tentative_date
            ? new Date(date.tentative_date)
            : null,
          shift: date.shift,
          venue: date.venue,
          // city: date.city,
          start_time: this.convertTimeToDate(date.start_time), // ✅ API uses start_time
          end_time: this.convertTimeToDate(date.end_time),
          dress_code: date.dress_code,
        });

        datesArray.push(dateGroup);
      });

      // ✅ FIX: the Tentative Date / Shift / Start / End / Venue fields
      // (and the "+ Add" button, which lives inside each date row) only
      // render when the "dates" FormArray has at least one control. If
      // this event came back from the API with no dates yet, always give
      // it one empty row so the section is visible and editable instead
      // of disappearing entirely in the update form.
      if (datesArray.length === 0) {
        datesArray.push(this.createEventDate());
      }

      eventArray.push(eventGroup);
    });
  }

  setFollowups(followups: any[]) {
    const followupArray = this.enquiryForm.get('followups') as FormArray;
    followupArray.clear();

    if (!followups || followups.length === 0) {
      followupArray.push(this.createFollowup());
      return;
    }

    followups.forEach((f) => {
      const group = this.createFollowup();

      group.patchValue({
        followup_datetime: f.followup_datetime
          ? new Date(f.followup_datetime)
          : null,
        notes: f.notes,
      });

      followupArray.push(group);
    });
  }

  setNotes(notes: any[]) {
    const noteArray = this.enquiryForm.get('notes') as FormArray;
    noteArray.clear();

    notes?.forEach((n) => {
      const group = this.createNote();

      group.patchValue({
        note_type: n.note_type,
        note: n.note,
      });

      noteArray.push(group);
    });
  }

  onDialogClose() {
    // ✅ Reset tab to first
    this.activeTab = 0;

    // ✅ Reset loading state
    this.loading = false;

    // ✅ Reset form completely
    this.enquiryForm.reset();

    // ✅ Optional: reset edit mode if used
    this.isEditMode = false;
  }

  goBack() {
    this.location.back();
  }
}
