import { ActivatedRoute, Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import { Component, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';
import { AbstractControl, FormArray, FormBuilder, FormGroup, FormsModule, Validators } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { NgxEchartsModule } from 'ngx-echarts';
import { isPlatformBrowser } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { RadioButtonModule } from 'primeng/radiobutton';
import { CommonService } from '../../shared/services/common.service';
import { ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { CommonTableComponent } from '../../shared/components/common-table/common-table.component';
import { environment } from '../../../environments/environment.prod';
import { TooltipModule } from 'primeng/tooltip';
import { Location } from '@angular/common';

@Component({
    selector: 'app-events',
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
    templateUrl: './events.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './events.component.css'
})
export class EventsComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date[] | null = null;

  chartOption: any; // Your ECharts config here

  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';

  showFilter = false;

  eventsDetails = [
    {
      event_id: '10194F',
      client_name: 'Pradeep Joshi',
      event_name: 'Patel Wedding',
      category: 'Social',
      date: '07/03/26',
      location: 'Pune',
      venue: 'Harshad hall, FC road, Pune.',
      payment: 'Completed',
      status: 'Ongoing',
    },
    {
      event_id: '10194F',
      client_name: 'Pradeep Joshi',
      event_name: 'Joshi’s Wedding',
      category: 'Social',
      date: '07/03/26',
      location: 'Pune',
      venue: 'Harshad hall, FC road, Pune.',
      payment: 'Completed',
      status: 'Pending',
    },
    {
      event_id: '10194F',
      client_name: 'Pradeep Joshi',
      event_name: 'Patel Wedding',
      category: 'Social',
      date: '07/03/26',
      location: 'Pune',
      venue: 'Harshad hall, FC road, Pune.',
      payment: 'Completed',
      status: 'Ongoing',
    },
  ];
  activeTab = 0;

  showNewEventModal: boolean = false;

  budgets = [
    { label: '50k - 1L', value: '50k-1l' },
    { label: '1L - 3L', value: '1l-3l' },
    { label: '3L+', value: '3l+' },
  ];

  priorities = [
    { label: 'High', value: 'high' },
    { label: 'Medium', value: 'medium' },
    { label: 'Low', value: 'low' },
  ];

  sources = [
    { label: 'Instagram', value: 'Instagram' },
    { label: 'Website', value: 'Website' },
    { label: 'Reference', value: 'Reference' },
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

  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  days: number[] = [];
  blanks: number[] = [];

  familyList: any[] = [];

  dob: Date | null = null;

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

  clients = [
    { label: 'John Doe', value: 'John Doe' },
    { label: 'Megha Mathuria', value: 'Megha Mathuria' },
    { label: 'Rahul Sharma', value: 'Rahul Sharma' },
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

  tentativeDate: Date | undefined;

  activeTabs = 'All';
  eventForm!: FormGroup;
  loadingTable: boolean = false;
  eventList: any[] = [];
  isSubmitting: boolean = false;

  // KPIs from getEventsByStageWithKPIs (stage "Event")
  kpis = {
    total_events: 0,
    in_progress_events: 0,
    completed_events: 0,
    cancelled_events: 0,
  };
  isEditMode: boolean = false;
  selectedEventId: number | null = null;
  allEvents: any[] = []; // API se aayi original list
  eventColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'event_name', header: 'Event Name' },
    { field: 'customer_name', header: 'Customer Name' },
    { field: 'category', header: 'Category' },
    { field: 'tentative_date', header: 'Date', type: 'date' },
    { field: 'event_budget', header: 'Budget', type: 'currency' },
    { field: 'event_status', header: 'Status', type: 'status' },
  ];

  // ✅ Only Admin (role) and Managing Director (department) get full
  // access — commercials (Budget), Edit and Download Excel are hidden
  // from every other department that has been given access to Events.
  isFullAccess: boolean = false;

  // ✅ Who can see the "New Event" and Edit buttons: everyone with full
  // access, plus the Sales and Client Servicing department. (Sales and
  // Client Servicing still don't see the Budget column or Download Excel.)
  canCreateEditEvents: boolean = false;

  // ✅ Who can delete events: Admin (role) and the Sales and Client
  // Servicing department. The backend also checks this (403 otherwise).
  canDeleteEvents: boolean = false;

  // Delete confirmation dialog state
  showDeleteDialog: boolean = false;
  eventToDelete: any = null;
  deletingEvent: boolean = false;

  get visibleEventColumns() {
    return this.isFullAccess
      ? this.eventColumns
      : this.eventColumns.filter((c) => c.field !== 'event_budget');
  }

  setAccessFlags() {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const roleName = (user?.rolename || '').trim().toLowerCase();
      const departmentName = (user?.department_name || '').trim().toLowerCase();
      this.isFullAccess = roleName === 'admin' || departmentName === 'managing director';
      this.canCreateEditEvents =
        this.isFullAccess || departmentName === 'sales and client servicing';
      this.canDeleteEvents =
        roleName === 'admin' || departmentName === 'sales and client servicing';
    } catch {
      this.isFullAccess = false;
      this.canCreateEditEvents = false;
      this.canDeleteEvents = false;
    }
  }

  eventStatusClasses = {
    upcoming: 'status upcoming',
    'in progress': 'status pending',
    confirmed: 'status accepted',
    completed: 'status completed',
    cancelled: 'status rejected',
  };

  searchText: string = '';

  currentPage = 1;
  pageSize = 10;
  totalRecords = 0;

  constructor(
    // @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private commonService: CommonService,
    private messageService: MessageService,
    private location: Location,
  ) {
    // this.isBrowser = isPlatformBrowser(this.platformId);
  }


  // =========================
  // ✅ DATE RANGE FILTER — empty by default, so ALL events are listed.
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
      this.getEventList();
    }
  }

  clearDateRange() {
    this.selectedDate = null;
    this.currentPage = 1;
    this.getEventList();
  }

  ngOnInit() {
    this.setAccessFlags();
    this.initForm();
    this.selectedDate = null; // ✅ no default range → all events
    this.applySearchFromUrl();
    this.getClients();
    this.getEventList();
    this.getSkills();
  }

  initForm() {
    // ✅ Only Customer Name, Event Name, Category, Event Type and
    // Deliverable Name (below) are required for now — everything else optional.
    this.eventForm = this.fb.group({
      customer_id: ['', Validators.required],
      category: ['', Validators.required],
      source: [''],
      source_email: [''],
      source_mobileno: [''],
      event_budget: [''],
      // status: ['active'],
      event_status: ['in-progress'],
      event_name: ['', Validators.required],

      occasion: [''],
      event_type: ['', Validators.required],
      deliverables: this.fb.array([this.createDeliverable()]),

      event_schedules: this.fb.array([this.createSchedule()]),

      payment_terms: this.fb.array([this.createPaymentTerm()]),
    });
  }

  createPaymentTerm(): FormGroup {
    return this.fb.group({
      // Hidden: DB id when editing an existing term (null for new rows)
      payment_milestone_id: [null],
      percentage: [''],
      description: [''],
      tentative_date: [''],
    });
  }

  get paymentTerms(): FormArray {
    return this.eventForm.get('payment_terms') as FormArray;
  }

  addPaymentTerm() {
    this.paymentTerms.push(this.createPaymentTerm());
  }

  removePaymentTerm(i: number) {
    this.paymentTerms.removeAt(i);
  }

  createDeliverable(): FormGroup {
    return this.fb.group({
      // Hidden, server-managed values — kept so an edit doesn't reset them.
      // All null for new rows.
      event_deliverable_id: [null],
      deliverable_status: [null],
      sent_to_client_date: [null],
      client_approval_date: [null],
      deliverable_name: ['', Validators.required],
      deliverable_category: [null],
      deliverable_type: [null],
      duration: [''],
      duration_unit: [null],
      remark: [''],
    });
  }
  get deliverables(): FormArray {
    return this.eventForm.get('deliverables') as FormArray;
  }

  addDeliverable() {
    this.deliverables.push(this.createDeliverable());
  }

  removeDeliverable(index: number) {
    const row = this.deliverables.at(index)?.value;
    // ✅ Ask first if this deliverable already has delivery / approval dates
    if (this.isEditMode && (row?.sent_to_client_date || row?.client_approval_date)) {
      this.askConfirm(
        'Remove deliverable?',
        'This deliverable has delivery/approval dates recorded. Remove it?',
        () => this.deliverables.removeAt(index),
      );
      return;
    }
    this.deliverables.removeAt(index);
  }

  // =========================
  // ✅ Generic confirm dialog (used before removing saved rows in edit mode)
  // =========================
  confirmBox: { visible: boolean; title: string; message: string; onConfirm: (() => void) | null } = {
    visible: false,
    title: '',
    message: '',
    onConfirm: null,
  };

  askConfirm(title: string, message: string, onConfirm: () => void) {
    this.confirmBox = { visible: true, title, message, onConfirm };
  }

  confirmBoxYes() {
    const action = this.confirmBox.onConfirm;
    this.confirmBoxClose();
    action?.();
  }

  confirmBoxClose() {
    this.confirmBox = { visible: false, title: '', message: '', onConfirm: null };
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

  getClients() {
    // this.loadingTable = true;

    this.commonService
      .getData('api/master/customer/getCustomerListForDropdown')
      .subscribe({
        next: (res: any) => {
          console.log(res);
          this.clients = res.data.map((client: any) => ({
            label: client.customer_name,
            value: client.customer_id,
          }));

          // this.kpis = res.kpis || {};
        },

        error: () => {
          // this.loadingTable = false;
        },
      });
  }

  onTabChange(tab: string) {
    this.activeTabs = tab;
    this.currentPage = 1;
    this.getEventList();
  }

  onSearch() {
    this.currentPage = 1;
    this.getEventList();
  }

  // Opened with /events?search=<text> (e.g. "Go to event" on the Enquiries page):
  // pre-fill the search box on the "All" tab, then remove the parameter from the
  // address so a later refresh shows the normal list.
  applySearchFromUrl() {
    const search = (this.route.snapshot.queryParamMap.get('search') || '').trim();
    if (!search) return;

    this.searchText = search;
    this.activeTabs = 'All';
    this.currentPage = 1;
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  getEventList() {

    this.loadingTable = true;

    const payload = {
      ...this.dateRangePayload(),
      category: '',
      event_status: this.activeTabs || '',
      customer_id: null,
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
      stage_name: 'Event',
    };

    this.commonService
      .postData('api/event/getEventsByStageWithKPIs', payload)
      .subscribe({
        next: (res: any) => {
          this.allEvents = (res.data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
            client_name: item.client_name || 'N/A',
            event_status: item.event_status?.toLowerCase(),
          }));

          this.eventList = this.allEvents;

          this.kpis = {
            total_events: Number(res.kpis?.total_events) || 0,
            in_progress_events: Number(res.kpis?.in_progress_events) || 0,
            completed_events: Number(res.kpis?.completed_events) || 0,
            cancelled_events: Number(res.kpis?.cancelled_events) || 0,
          };

          this.totalRecords =
            res.pagination?.totalRecords || res.pagination?.total || 0;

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

    this.getEventList();
  }

  changeTab(status: string) {
    this.activeTabs = status;
    this.getEventList(); // ✅ API call on tab change
  }

  formatDate(date: any) {
    if (!date) return null;

    const d = new Date(date);
    const year = d.getFullYear();
    const month = ('0' + (d.getMonth() + 1)).slice(-2);
    const day = ('0' + d.getDate()).slice(-2);

    return `${year}-${month}-${day}`;
  }

  completedTabs: boolean[] = [false, false, false];

  nextTab() {
    this.completedTabs[this.activeTab] = true;
    this.activeTab++;

    if (this.activeTab > 3) {
      this.activeTab = 3;
    }
  }

  toggleFilter() {
    this.showFilter = !this.showFilter;
  }

  isSkillsetValid(eventIndex: number, skillIndex: number): boolean {
    const skillForm = this.getSkillsets(eventIndex).at(skillIndex);

    return (
      skillForm.get('skillset_id')?.value &&
      skillForm.get('required_count')?.value
    );
  }

  isDateRowValid(eventIndex: number, dateIndex: number): boolean {
    const dateForm = this.getDates(eventIndex).at(dateIndex);

    return (
      dateForm.get('tentative_date')?.value &&
      dateForm.get('shift')?.value &&
      dateForm.get('start_time')?.value &&
      dateForm.get('end_time')?.value &&
      dateForm.get('venue')?.value
      // dateForm.get('city')?.value
    );
  }

  // =========================
  // ✅ DELETE EVENT
  // DELETE api/event/deleteEvent/{event_id}
  // =========================
  confirmDeleteEvent(row: any) {
    if (!this.canDeleteEvents || !row) return;
    this.eventToDelete = row;
    this.showDeleteDialog = true;
  }

  closeDeleteDialog() {
    if (this.deletingEvent) return;
    this.showDeleteDialog = false;
    this.eventToDelete = null;
  }

  deleteEvent() {
    const id = Number(this.eventToDelete?.event_id);
    if (!id || this.deletingEvent) return;

    this.deletingEvent = true;
    this.commonService.deleteData(`api/event/deleteEvent/${id}`).subscribe({
      next: (res: any) => {
        this.deletingEvent = false;

        if (res?.status === false) {
          this.messageService.add({
            severity: 'error',
            summary: 'Not deleted',
            detail: res?.message || 'Unable to delete event',
          });
          return;
        }

        this.messageService.add({
          severity: 'success',
          summary: 'Deleted',
          detail: res?.message || 'Event deleted successfully',
        });
        this.showDeleteDialog = false;
        this.eventToDelete = null;

        // If this was the only row on a later page, go back one page.
        if (this.eventList.length === 1 && this.currentPage > 1) {
          this.currentPage--;
        }
        this.getEventList();
      },
      error: (err: any) => {
        this.deletingEvent = false;
        const status = err?.status;
        let detail = err?.error?.message || 'Unable to delete event';

        if (status === 403) {
          detail = err?.error?.message || 'You do not have permission to delete events';
        } else if (status === 404) {
          // Already gone — close the dialog and refresh so the list is correct.
          detail = err?.error?.message || 'Event not found or already deleted';
          this.showDeleteDialog = false;
          this.eventToDelete = null;
          this.getEventList();
        } else if (status === 0) {
          detail = 'Unable to reach the server. Please check your connection.';
        }

        this.messageService.add({
          severity: 'error',
          summary: 'Not deleted',
          detail,
        });
      },
    });
  }

  editEvent(id: number) {
    this.isEditMode = true;
    this.selectedEventId = id;
    this.showNewEventModal = true;
    this.activeTab = 0;

    this.commonService.getData(`api/event/getEventById/${id}`, '').subscribe({
      next: (res: any) => {
        // ✅ FIX 1: Response returns 'res.data', not 'res.event'
        const data = res.data;

        if (!data) {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Event data not found',
          });
          return;
        }

        // =========================
        // ✅ BASIC FORM PATCH
        // =========================
        this.eventForm.patchValue({
          customer_id: data.customer_id,
          category: data.category,
          source: data.source,
          source_email: data.source_email || null,
          source_mobileno: data.source_mobileno || null,
          event_budget: data.event_budget,
          event_status: data.event_status,
          event_name: data.event_name,
          event_type: data.event_type || null,
          occasion: data.occasion || null,
          enquiry_id: data.enquiry_id || null,
          status: data.status,
        });

        // =========================
        // ✅ DELIVERABLES
        // =========================
        this.deliverables.clear();

        if (data.deliverables?.length) {
          data.deliverables.forEach((d: any) => {
            // ✅ build via createDeliverable() so the required validators
            // are attached in edit mode too, not just for a brand new row
            const group = this.createDeliverable();

            group.patchValue({
              event_deliverable_id: d.event_deliverable_id ?? null,
              deliverable_status: d.deliverable_status || null,
              sent_to_client_date: d.sent_to_client_date || null,
              client_approval_date: d.client_approval_date || null,
              deliverable_name: d.deliverable_name || '',
              deliverable_category: d.deliverable_category || null,
              deliverable_type: d.deliverable_type || null,
              duration_unit: d.duration_unit || null,
              duration: d.duration || '',
              remark: d.remark || '',
            });

            this.deliverables.push(group);
          });
        } else {
          this.addDeliverable();
        }

        // =========================
        // ✅ FILE PATCH
        // =========================
        // ✅ FIX 2: Check 'uploaded_files' instead of 'uploadedFile'
        if (data.uploaded_files?.length) {
          const file = data.uploaded_files[0];

          this.quotation = {
            file: null,
            preview: this.getFullFileUrl(file.file_path),
            name: file.file_name,
          };
        } else {
          this.quotation = { file: null, preview: null, name: null };
        }

        // =========================
        // ✅ EVENT SCHEDULES
        // =========================
        const schedulesArray = this.getSchedules();
        schedulesArray.clear();

        if (data.schedules?.length) {
          data.schedules.forEach((sch: any) => {
            const scheduleGroup = this.createSchedule();

            // Patch basic schedule properties
            scheduleGroup.patchValue({
              occasion: data.occasion || sch.occasion,
            });

            // 🔹 Skillsets
            const skillArray = scheduleGroup.get('skillsets') as FormArray;
            skillArray.clear();

            if (sch.skillsets && sch.skillsets.length > 0) {
              sch.skillsets.forEach((s: any) => {
                const skillGroup = this.createSkillset();

                skillGroup.patchValue({
                  skillset_id: String(s.skillset_id),
                  required_count: s.required_count,
                });

                skillArray.push(skillGroup);
              });
            } else {
              skillArray.push(this.createSkillset());
            }

            // 🔹 Dates
            const dateArray = scheduleGroup.get('dates') as FormArray;
            dateArray.clear();

            const dateGroup = this.createDate();

            dateGroup.patchValue({
              event_schedule_id: sch.event_schedule_id ?? null,
              tentative_date: sch.tentative_date
                ? new Date(sch.tentative_date)
                : null,
              shift: sch.shift,
              start_time: this.convertToDate(sch.start_time),
              end_time: this.convertToDate(sch.end_time),
              venue: sch.venue,
              city: sch.city || '',
              dress_code: sch.dress_code,
            });

            dateArray.push(dateGroup);

            schedulesArray.push(scheduleGroup);
          });
        } else {
          this.addSchedule();
        }

        // =========================
        // ✅ PAYMENT TERMS
        // =========================
        const paymentArray = this.paymentTerms;
        paymentArray.clear();

        // ✅ FIX 3: Iterate over payment_terms array
        if (data.payment_terms?.length) {
          data.payment_terms.forEach((p: any) => {
            const group = this.createPaymentTerm();

            group.patchValue({
              payment_milestone_id: p.payment_milestone_id ?? null,
              percentage: Number(p.percentage) || 0,
              description: p.description || '',
              tentative_date: p.tentative_date
                ? new Date(p.tentative_date)
                : null,
            });

            paymentArray.push(group);
          });
        } else {
          this.addPaymentTerm();
        }
      },

      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to fetch event details',
        });
      },
    });
  }

  getFullFileUrl(path: string): string {
    if (!path) return '';

    // If path is already a fully-qualified URL, return as-is
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }

    // Ensure trailing slash on base URL and remove leading slash on path
    const baseUrl =
      (environment as any)._url || (environment as any).baseUrl || '';
    const cleanBaseUrl = baseUrl.replace(/\/+$/, '');
    const cleanPath = path.replace(/^\/+/, '');

    return `${cleanBaseUrl}/${cleanPath}`;
  }

  convertToDate(time: string): Date | null {
    if (!time) return null;

    const [h, m, s] = time.split(':');
    const date = new Date();
    date.setHours(+h, +m, +s);

    return date;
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

  formatTime(time: string): string {
    if (!time) return '';

    const date = new Date(time);
    return date.toTimeString().split(' ')[0]; // HH:MM:SS
  }

  createSchedule(): FormGroup {
    return this.fb.group({
      occasion: [''],
      event_type: [''],

      skillsets: this.fb.array([this.createSkillset()]),
      dates: this.fb.array([this.createDate()]),
    });
  }

  createSkillset(): FormGroup {
    return this.fb.group({
      skillset_id: [null], // ✅ added
      required_count: [''],
    });
  }

  createDate(): FormGroup {
    return this.fb.group({
      // Hidden: DB id of this schedule date when editing (null for new rows).
      // Each date row = one schedule in the database.
      event_schedule_id: [null],
      tentative_date: [''],
      shift: [''],
      start_time: [''],
      end_time: [''],
      venue: [''],
      city: [''], // hidden — kept so an edit doesn't clear the saved city
      dress_code: [''],
    });
  }

  // SCHEDULE
  getSchedules(): FormArray {
    return this.eventForm.get('event_schedules') as FormArray;
  }

  // SKILLSETS PER SCHEDULE
  getSkillsets(i: number): FormArray {
    return this.getSchedules().at(i).get('skillsets') as FormArray;
  }

  // DATES PER SCHEDULE
  getDates(i: number): FormArray {
    return this.getSchedules().at(i).get('dates') as FormArray;
  }

  addSchedule() {
    this.getSchedules().push(this.createSchedule());
  }

  removeSchedule(i: number) {
    const dates = (this.getSchedules().at(i)?.value?.dates || []) as any[];
    // ✅ Saved schedule dates → warn, deleting them also removes their teams/equipment
    if (this.isEditMode && dates.some((d) => d?.event_schedule_id)) {
      this.askConfirm(
        'Remove schedule?',
        'Removing this date will also remove its team members and equipment assignments when you save. Continue?',
        () => this.getSchedules().removeAt(i),
      );
      return;
    }
    this.getSchedules().removeAt(i);
  }

  addSkillset(i: number) {
    this.getSkillsets(i).push(this.createSkillset());
  }

  removeSkillset(i: number, j: number) {
    this.getSkillsets(i).removeAt(j);
  }

  addDateRow(i: number) {
    this.getDates(i).push(this.createDate());
  }

  removeDateRow(i: number, k: number) {
    const row = this.getDates(i).at(k)?.value;
    if (this.isEditMode && row?.event_schedule_id) {
      this.askConfirm(
        'Remove date?',
        'Removing this date will also remove its team members and equipment assignments when you save. Continue?',
        () => this.getDates(i).removeAt(k),
      );
      return;
    }
    this.getDates(i).removeAt(k);
  }

  skills: any[] = [];

  getSkills() {
    this.commonService
      .getData('api/master/skillSet/getAllSkillForDropdown')
      .subscribe({
        next: (res: any) => {
          this.skills = (res?.data || []).map((s: any) => ({
            label: s.skillset_name,
            value: String(s.skillset_id), // ✅ force string
          }));
        },
      });
  }

  createEvent() {
    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      return;
    }
    this.isSubmitting = true;

    const form = this.eventForm.value;

    const payload = {
      customer_id: form.customer_id,
      enquiry_id: form.enquiry_id || null,
      event_name: form.event_name,
      category: form.category,
      event_type: form.event_type,
      occasion: form.occasion || null,
      source: form.source,
      source_email: form.source_email || null,
      source_mobileno: form.source_mobileno || null,
      event_budget: form.event_budget ? Number(form.event_budget) : 0,
      event_status: form.event_status || 'In Progress',

      // Flattening schedules and mapping to target keys
      event_schedules: form.event_schedules.flatMap((schedule: any) =>
        schedule.dates.map((d: any) => {
          // Filter out skill sets that do not have a skillset_id or required_count
          const validSkillsets = (schedule.skillsets || []).filter(
            (s: any) => s.skillset_id && s.required_count
          );

          return {
            // ✅ Existing row → backend UPDATEs it (keeps teams, equipment, media).
            // New row (no id) → INSERT.
            ...(d.event_schedule_id ? { event_schedule_id: d.event_schedule_id } : {}),
            tentative_date: this.formatDate(d.tentative_date),
            shift: d.shift,
            venue: d.venue,
            city: d.city || null,
            start_time: d.start_time ? this.formatTime(d.start_time) : null,
            end_time: d.end_time ? this.formatTime(d.end_time) : null,
            dress_code: d.dress_code,
            // Returns an empty array [] if no valid skill sets were entered
            skillsets: validSkillsets.map((s: any) => ({
              skillset_id: s.skillset_id,
              required_count: s.required_count,
            })),
          };
        }),
      ),

      // Deliverables structure matched to expected payload
      deliverables: form.deliverables.map((d: any) => ({
        // ✅ Existing deliverable: send id + its status/dates back unchanged
        // (the backend overwrites them on update).
        ...(d.event_deliverable_id
          ? {
              event_deliverable_id: d.event_deliverable_id,
              deliverable_status: d.deliverable_status || 'Pending',
              sent_to_client_date: d.sent_to_client_date || null,
              client_approval_date: d.client_approval_date || null,
            }
          : {}),
        deliverable_name: d.deliverable_name,
        deliverable_category: d.deliverable_category,
        deliverable_type: d.deliverable_type,
        duration_unit: d.duration_unit,
        duration: d.duration ? Number(d.duration) : 0,
        remark: d.remark || null,
      })),

      // Payment terms structure
      payment_terms: form.payment_terms.map((p: any) => ({
        ...(p.payment_milestone_id ? { payment_milestone_id: p.payment_milestone_id } : {}),
        percentage: p.percentage ? Number(p.percentage) : 0,
        description: p.description,
        tentative_date: this.formatDate(p.tentative_date),
      })),
    };

    if (this.isEditMode) {
      // UPDATE FLOW
      this.commonService
        .updateData(`api/event/updateEvent/${this.selectedEventId}`, payload)
        .subscribe({
          next: () => {
            this.uploadQuotationIfExists(this.selectedEventId);
            this.isSubmitting = false;
          },
          error: () => {
            this.handleError('Failed to update event');
            this.isSubmitting = false;
          },
        });
    } else {
      // CREATE FLOW
      this.commonService.postData(`api/event/createEvent`, payload).subscribe({
        next: (res: any) => {
          const eventId = res?.data.event_id;

          if (!eventId) {
            this.handleError('Event created but ID not found');
            return;
          }

          this.uploadQuotationIfExists(eventId);
          this.isSubmitting = false;
        },

        error: (err) => {
          const errors = err?.error?.errors;

          if (errors && Array.isArray(errors)) {
            this.isSubmitting = false;
            errors.forEach((e: string) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Validation Error',
                detail: e,
              });
            });
          } else {
            this.isSubmitting = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'Something went wrong',
            });
          }
        },
      });
    }
  }

  uploadQuotationIfExists(eventId: any) {
    if (!this.quotation?.file) {
      // No file → directly success
      this.handleSuccess('Event Created Successfully');
      return;
    }

    const formData = new FormData();
    formData.append('attachment', this.quotation.file);
    formData.append('event_id', String(eventId));

    this.commonService
      .postData('api/event/uploadQuotationFile', formData)
      .subscribe({
        next: () => {
          this.handleSuccess('Event Created Successfully');
        },
        error: () => {
          this.handleError('Event created but file upload failed');
        },
      });
  }

  handleSuccess(message: string) {
    this.messageService.add({
      severity: 'success',
      summary: 'Success',
      detail: message,
    });

    this.showNewEventModal = false;
    this.getEventList();

    this.eventForm.reset();
    this.isEditMode = false;
    this.selectedEventId = null;
  }

  handleError(message: string) {
    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: message,
    });
  }

  refreshData() {
    this.selectedDate = null; // ✅ no default range → all events
    this.currentPage = 1;
    this.getEventList();
  }

  openCalendar(cal: any) {
    cal.toggle();
  }

  openNewEventForm() {
    this.isEditMode = false;
    this.selectedEventId = null;

    this.eventForm.reset();
    this.showNewEventModal = true;
  }

  goToViewAll() {
    this.router.navigate(['events/calendar-view']);
  }

  goToEventDetails(event: any) {
    const eventId = event.event_id;
    this.router.navigate(['events/calendar-view/event-details', eventId]);
    console.log(event);
  }

  quotation: any = {
    file: null,
    preview: null,
    name: null, // ✅ ADD THIS
  };

  // 📌 Remove file
  removeQuotation(event: Event) {
    event.stopPropagation();
    this.quotation = { file: null, preview: null, name: null };
  }

  // 📌 Open file
  openFile(url: string) {
    window.open(url, '_blank');
  }

  onQuotationSelect(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    this.quotation.file = file;
    this.quotation.preview = URL.createObjectURL(file);
    this.quotation.name = file.name; // ✅ IMPORTANT
  }

  goBack() {
    this.location.back();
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
      .postData('api/event/downloadEventExcel', payload, {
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
          a.download = 'Events.xlsx';
          a.click();

          window.URL.revokeObjectURL(url);
        },
        error: (err) => {
          console.error(err);
        },
      });
  }
}
