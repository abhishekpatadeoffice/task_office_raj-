import { Component, AfterViewInit, HostListener, Inject, PLATFORM_ID, ChangeDetectionStrategy, OnDestroy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';
import { CommonModule } from '@angular/common';
import { DatePickerModule } from 'primeng/datepicker';
import { FormsModule, Validators } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { NgxEchartsModule } from 'ngx-echarts';
import { isPlatformBrowser } from '@angular/common';
import { MessageService, SelectItem } from 'primeng/api';
import { Router } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ActivatedRoute } from '@angular/router';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { CommonService } from '../../shared/services/common.service';
import { ToastModule } from 'primeng/toast';
import { MultiSelectModule } from 'primeng/multiselect';
import { Location } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';

@Component({
    selector: 'app-dashboard',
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
        ToastModule,
        ReactiveFormsModule,
        MultiSelectModule,
        TooltipModule,
    ],
    providers: [MessageService],
    templateUrl: './dashboard.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnDestroy {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedDate: Date[] | null = null;

  chartOption: any; // Your ECharts config here

  // ===== Banner carousel =====
  // The dashboard owns the current slide and the autoplay timer; Galleria
  // just shows `bannerIndex`. (PrimeNG 21's own autoplay doesn't redraw.)
  bannerIndex = 0;
  private bannerTimer: ReturnType<typeof setInterval> | null = null;
  private readonly bannerIntervalMs = 4000;

  startBannerAutoplay() {
    this.stopBannerAutoplay();
    if (!this.isBrowser || !this.images?.length) return;
    this.bannerTimer = setInterval(() => {
      this.bannerIndex = (this.bannerIndex + 1) % this.images.length;
    }, this.bannerIntervalMs);
  }

  stopBannerAutoplay() {
    if (this.bannerTimer) {
      clearInterval(this.bannerTimer);
      this.bannerTimer = null;
    }
  }

  /** Arrow / dot click: show that slide; autoplay resumes when the mouse leaves. */
  goToBanner(index: number) {
    const n = this.images?.length || 0;
    if (!n) return;
    this.bannerIndex = ((index % n) + n) % n;
  }

  nextBanner() {
    this.goToBanner(this.bannerIndex + 1);
  }

  prevBanner() {
    this.goToBanner(this.bannerIndex - 1);
  }

  ngOnDestroy() {
    this.stopBannerAutoplay();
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

  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  days: number[] = [];
  blanks: number[] = [];

  selectedDay: number | null = null;
  highlightedDays: any[] = [];
  activeTab = 0;

  donutOptions = {
    tooltip: {
      trigger: 'item',
    },
    series: [
      {
        type: 'pie',
        radius: ['60%', '80%'],
        label: {
          show: true,
          formatter: '{b}\n{d}%',
        },
        data: [
          { value: 15, name: 'Pending', itemStyle: { color: '#f59e0b' } },
          { value: 50, name: 'Completed', itemStyle: { color: '#22c55e' } },
          { value: 35, name: 'Upcoming', itemStyle: { color: '#7c3aed' } },
        ],
      },
    ],
    graphic: {
      type: 'text',
      left: 'center',
      top: 'center',
      style: {
        text: '389.46',
        fontSize: 22,
        fontWeight: 'bold',
      },
    },
  };

  eventss = [
    {
      event_name: '',
      tentative_date: '',
      event_status: '',
      city: '',
      venue: '',
    },
  ];

  rangeOptions2 = [
    { label: 'Last 3 Months', value: 3 },
    { label: 'Last 6 Months', value: 6 },
    { label: 'Last 8 Months', value: 8 },
    { label: 'Last 12 Months', value: 12 },
  ];

  contactModes = [
    { label: 'Call', value: 'Call' },
    { label: 'WhatsApp', value: 'WhatsApp' },
    { label: 'Email', value: 'Email' },
  ];

  showNewEnquiryModal: boolean = false;

  // ✅ Only Admin (role) and Managing Director (department) get full
  // access — same check used on the Events page.
  isFullAccess: boolean = false;

  setAccessFlags() {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const roleName = (user?.rolename || '').trim().toLowerCase();
      const departmentName = (user?.department_name || '').trim().toLowerCase();
      this.isFullAccess = roleName === 'admin' || departmentName === 'managing director';
    } catch {
      this.isFullAccess = false;
    }
  }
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

  deliverables = [
    { label: 'Photography', value: 'Photography' },
    { label: 'LED Setup', value: 'LED Setup' },
    { label: 'Short Video', value: 'Short Video' },
    { label: 'photo', value: 'photo' },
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
  followUpDate: Date | undefined;
  dashboardData: any = {};
  loading = false;
  totalEnquiries = 0;
  activeClients = 0;
  upcomingEvents = 0;
  revenue = 0;

  recentEnquiries: any[] = [];
  upcomingEventsData: any[] = [];
  upcomingEventList: any[] = [];
  enquiryForm!: FormGroup;
  revenueDate: Date[] | null = null; // revenue chart
  eventOverview!: {
    total: any;
    completed: any;
    upcoming: any;
    pending: any;
    events: any;
  };
  overviewStart!: Date;
  overviewEnd!: Date;
  overviewMonth!: number;
  overviewYear!: number;
  selectedRange: number = 3; // default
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
  adminOverview: any = {};
  categorySummary: any[] = [];
  enquirySourceSummary: any[] = [];
  operationsAttentionItems: any[] = [];
  revenueSummary: any = {};

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private route: ActivatedRoute,
    private commonService: CommonService,
    private fb: FormBuilder,
    private messageService: MessageService,
    private location: Location,
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
  }

  openCalendar(cal: any) {
    cal.toggle();
  }

  ngOnInit() {
    this.startBannerAutoplay();
    this.setAccessFlags();
    this.detectDepartmentDashboard(); // ✅ department-wise dashboard (static, non-admin departments)
    this.generateCalendar();
    this.getUsers();
    this.initForm();
    const today = new Date();

    if (
      today.getMonth() === this.currentMonth &&
      today.getFullYear() === this.currentYear
    ) {
      this.selectedDay = today.getDate();
    }

    this.chartOption = {
      grid: { left: '5%', right: '8%', bottom: '15%', top: '10%' },

      xAxis: {
        type: 'category',
        data: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'],
        axisLine: { show: false },
        axisTick: { show: false },
      },

      yAxis: {
        type: 'value',
        splitLine: {
          lineStyle: { color: '#f1f5f9' },
        },
      },

      tooltip: {
        trigger: 'axis',
      },

      series: [
        {
          type: 'bar',
          data: [50, 70, 80, 60, 85, 90, 95, 100],
          barWidth: 18,

          // Default grey bars
          itemStyle: {
            color: '#e5e7eb',
            borderRadius: [6, 6, 0, 0],
          },

          // 🔥 Hover purple
          emphasis: {
            itemStyle: {
              color: '#7C63CD',
            },
          },
        },

        {
          type: 'line',
          data: [55, 75, 85, 55, 90, 80, 95, 72],
          smooth: true,
          symbol: 'none',
          lineStyle: {
            color: '#745FD3',
            width: 3,
          },
        },
      ],
    };
    this.setDefaultDateRange(); // ✅ FY set
    this.fetchDashboardData('all'); // ✅ single API call
    this.overviewMonth = today.getMonth();
    this.overviewYear = today.getFullYear();

    // default load
    // this.onOverviewRangeChange({ value: this.selectedRange });
  }

  isDateRowValid(i: number, j: number): boolean {
    const row = this.getDates(i).at(j);

    return (
      row.get('tentative_date')?.value &&
      row.get('shift')?.value &&
      row.get('start_time')?.value &&
      row.get('end_time')?.value &&
      row.get('venue')?.value?.trim()
    );
  }

  isPaymentTermValid(index: number): boolean {
    const group = this.paymentTerms.at(index);

    return (
      group.get('percentage')?.value &&
      group.get('description')?.value?.trim() &&
      group.get('tentative_date')?.value
    );
  }

  fetchDashboardData(type: 'all' | 'overview' = 'all') {
    let startDate: string | null = null;
    let endDate: string | null = null;

    if (this.selectedDate?.length === 2) {
      startDate = this.formatDate(this.selectedDate[0]);
      endDate = this.formatDate(this.selectedDate[1]);
    }

    const payload = {
      fy_start: startDate,
      fy_end: endDate,

      // ✅ ALWAYS CURRENT MONTH/YEAR
      upcoming_month: this.currentMonth + 1,
      upcoming_year: this.currentYear,

      // overview_month: this.currentMonth + 1,
      // overview_year: this.currentYear,
    };

    console.log('FINAL PAYLOAD 👉', payload); // 🔥 DEBUG

    this.commonService
      .postData('api/dashboard/getDashboardData', payload)
      .subscribe({
        next: (res: any) => {
          if (type === 'all') {
            this.dashboardData = res || {};
            this.mapDashboardData(); // full page update
          }

          if (type === 'overview') {
            const overview = res?.event_overview || {};

            this.eventOverview = {
              total: overview.total || 0,
              completed: overview.completed || 0,
              upcoming: overview.upcoming || 0,
              pending: overview.pending || 0,
              events: overview.events || [],
            };

            this.eventss = overview.events || [];
            this.updateDonutChart(overview);
          }
        },
        error: (err) => console.error(err),
      });
  }
  mapEventOverview() {
    const overview = this.dashboardData.event_overview || {};

    this.eventOverview = {
      total: overview.total || 0,
      completed: overview.completed || 0,
      upcoming: overview.upcoming || 0,
      pending: overview.pending || 0,
      events: overview.events || [],
    };
  }

  onOverviewRangeChange(event: any) {
    const months = Number(event.value);
    const today = new Date();

    // ✅ START
    const start = new Date(
      today.getFullYear(),
      today.getMonth() - (months - 1),
      1,
    );

    // ✅ END = TODAY (dynamic)
    const end = new Date();

    this.overviewStart = start;
    this.overviewEnd = end;

    // ✅ MAIN FIX → use END (dynamic, not fixed previous)
    this.overviewMonth = end.getMonth();
    this.overviewYear = end.getFullYear();

    console.log('FINAL MONTH:', this.overviewMonth + 1);
    console.log('FINAL YEAR:', this.overviewYear);

    this.getEventOverviewData();
  }

  getEventOverviewData() {
    const payload = {
      fy_start: this.formatDate(this.overviewStart),
      fy_end: this.formatDate(this.overviewEnd),

      // overview_month: this.overviewMonth + 1,
      // overview_year: this.overviewYear,

      upcoming_month: this.currentMonth + 1,
      upcoming_year: this.currentYear,
    };

    console.log('FINAL PAYLOAD:', payload); // 🔥 DEBUG

    this.commonService
      .postData('api/dashboard/getDashboardData', payload)
      .subscribe({
        next: (res: any) => {
          const overview = res?.event_overview || {};

          this.updateDonutChart(overview);
          this.eventss = overview.events || [];
        },
      });
  }

  setDefaultDateRange() {
    const today = new Date();
    const currentYear = today.getFullYear();

    let start: Date;
    let end: Date;

    // ✅ Financial Year: Apr → Mar
    if (today.getMonth() >= 3) {
      // Apr (3) to Dec → same year start
      start = new Date(currentYear, 3, 1); // 1 April
      end = new Date(currentYear + 1, 2, 31); // 31 March next year
    } else {
      // Jan–Mar → previous FY
      start = new Date(currentYear - 1, 3, 1);
      end = new Date(currentYear, 2, 31);
    }

    this.selectedDate = [start, end];
  }

  onDateChange() {
    if (this.selectedDate?.length === 2) {
      this.fetchDashboardData('all'); // ✅ full refresh
    }
  }

  getUsers() {
    this.commonService.getData('api/users/getUserDropdown').subscribe({
      next: (res: any) => {
        this.assignTo = res.data || [];
      },
      error: () => {},
    });
  }

  // ✅ Only Client Name, Priority and Status (enquiry_status, inside each
  // event below) are required — matching enquiries.component exactly.
  initForm() {
    this.enquiryForm = this.fb.group({
      client_name: ['', Validators.required],
      phone_number: [''],
      whatsapp_number: [''],
      email: [''],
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

  createEvent(): FormGroup {
    return this.fb.group({
      occasion: [''],
      event_type: [''],

      source: [''],
      source_email: [''],
      source_mobileno: [''],
      entity: [''],
      reference_name: [''],
      enquiry_status: ['New', Validators.required], // ✅ Status — required

      dates: this.fb.array([this.createEventDate()]),
    });
  }

  createEventDate(): FormGroup {
    return this.fb.group({
      tentative_date: [''],
      shift: ['Morning'], // default selection
      venue: [''],
      start_time: [null],
      end_time: [null],
      dress_code: [''],
    });
  }

  createPaymentTerm(): FormGroup {
    return this.fb.group({
      percentage: [''],
      description: [''],
      tentative_date: [''],
    });
  }

  get events(): FormArray {
    return this.enquiryForm.get('events') as FormArray;
  }

  getDates(index: number): FormArray {
    return this.events.at(index).get('dates') as FormArray;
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
      return;
    }

    const form = this.enquiryForm.value;

    // ✅ TAKE DATA FROM FIRST EVENT
    const firstEvent = form.events?.[0] || {};

    const payload = {
      customer_name: form.client_name,
      phone_number: form.phone_number,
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
    };

    const apiUrl = 'api/enquiry/createEnquiry';

    const request = this.commonService.postData(apiUrl, payload);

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
        this.fetchDashboardData();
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

  setCurrentWeek() {
    const today = new Date();
    const day = today.getDay();

    const diffToMonday = day === 0 ? -6 : 1 - day;

    const start = new Date(today);
    start.setDate(today.getDate() + diffToMonday);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    this.selectedDate = [start, end]; // ✅ range set
  }

  hasRevenueData = true;

  updateChart(data: any[]) {
    if (!data || data.length === 0) {
      this.hasRevenueData = false;

      // reset chart safely
      this.chartOption = {
        ...this.chartOption,
        xAxis: { data: [] },
        series: [
          { ...this.chartOption.series[0], data: [] },
          { ...this.chartOption.series[1], data: [] },
        ],
      };
      return;
    }

    this.hasRevenueData = true;

    const months = data.map((d) => d.month);
    const revenue = data.map((d) => d.revenue);

    this.chartOption = {
      ...this.chartOption,
      xAxis: { ...this.chartOption.xAxis, data: months },
      series: [
        { ...this.chartOption.series[0], data: revenue },
        { ...this.chartOption.series[1], data: revenue },
      ],
    };
  }

  getCurrentWeekDates() {
    const today = new Date();

    const day = today.getDay(); // 0 (Sun) - 6 (Sat)

    const diffToMonday = day === 0 ? -6 : 1 - day; // adjust if Sunday

    const start = new Date(today);
    start.setDate(today.getDate() + diffToMonday);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    return {
      start: this.formatDate(start),
      end: this.formatDate(end),
    };
  }

  formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  mapDashboardData() {
    const data = this.dashboardData;

    // ✅ KPIs (THIS IS YOUR MAIN CHANGE)
    this.totalEnquiries = data?.kpis?.total_enquiries || 0;
    this.activeClients = data?.kpis?.active_customers || 0;
    this.upcomingEvents = data?.kpis?.upcoming_events || 0;
    this.revenue = data?.kpis?.total_revenue || 0;

    // ✅ Recent Enquiries
    this.recentEnquiries = data?.recent_enquiries || [];

    // ✅ Upcoming Events (calendar + right section)
    this.upcomingEventsData = data?.upcoming_events_month || [];
    this.updateHighlightedDays();

    this.revenueSummary = data?.kpis?.total_revenue_summary || {};
    this.revenue = this.revenueSummary.amount || 0;

    // ✅ Event Overview Table
    this.eventss = data?.event_overview?.events || [];

    // ✅ Highlight calendar dates
    this.highlightedDays = this.upcomingEventsData.map((e: any) =>
      Number(e.day),
    );

    this.upcomingEventList = this.upcomingEventsData.flatMap((d: any) =>
      (d.events || []).map((e: any) => ({ ...e, date: d.date })),
    );
    this.updateDonutChart(data?.event_overview);

    // ✅ Chart
    this.updateChart(data?.revenue_graph || []);

    // ✅ Admin Overview (NEW)
    this.mapAdminOverview(data?.admin_overview || {});
  }

  mapAdminOverview(adminOverview: any) {
    this.adminOverview = adminOverview;

    this.categorySummary = adminOverview.category_summary || [];
    this.enquirySourceSummary = adminOverview.enquiry_source_summary || [];

    this.buildRevenueByCategoryChartOption();
    this.buildEnquirySourceChartOption();

    const ops = adminOverview.operations_attention || {};

    this.operationsAttentionItems = [
      {
        label: 'Unassigned Schedules',
        value: ops.unassigned_upcoming_schedules || 0,
        icon: 'pi-calendar-times',
      },
      {
        label: 'Pending Team Responses',
        value: ops.pending_team_responses || 0,
        icon: 'pi-reply',
      },
      {
        label: 'Pending Checklists',
        value: ops.pending_checklists || 0,
        icon: 'pi-list',
      },
      {
        label: 'Overdue Deliverables',
        value: ops.overdue_deliverables || 0,
        icon: 'pi-exclamation-triangle',
      },
      {
        label: 'Overdue Editing',
        value: ops.overdue_editing_assignments || 0,
        icon: 'pi-pencil',
      },
      {
        label: 'Equipment Pending Return',
        value: ops.equipment_pending_return || 0,
        icon: 'pi-box',
      },
    ];
  }

  // Used to size the enquiry-source bars relative to the largest source
  get maxSourceTotal(): number {
    if (!this.enquirySourceSummary?.length) return 1;
    return Math.max(
      ...this.enquirySourceSummary.map((s: any) => Number(s.total) || 0),
      1,
    );
  }

  // Payment-received percentage per category (for the progress bar)
  getReceivedPercentage(cat: any): number {
    const booking = Number(cat.booking_value) || 0;
    const received = Number(cat.received_amount) || 0;
    if (booking <= 0) return 0;
    return Math.min(100, Math.round((received / booking) * 100));
  }

  // Maps event status text to a CSS class for the pill color
  getStatusClass(status: string): string {
    const key = (status || '').toLowerCase().replace(/\s+/g, '-');
    return key;
  }

  // ✅ Revenue by Category — horizontal grouped bar chart (Received vs
  // Total Booking Value per category). Bars communicate value comparisons
  // far more clearly than a plain progress-bar list.
  revenueByCategoryChartOption: any = {};

  buildRevenueByCategoryChartOption() {
    const categories = this.categorySummary || [];
    const names = categories.map((c: any) => c.category);
    const received = categories.map((c: any) => Number(c.received_amount) || 0);
    const booking = categories.map((c: any) => Number(c.booking_value) || 0);

    this.revenueByCategoryChartOption = {
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: { type: 'shadow' },
        valueFormatter: (v: number) => `₹${v.toLocaleString('en-IN')}`,
      },
      legend: {
        data: ['Received', 'Total Booking Value'],
        bottom: 0,
        icon: 'circle',
        textStyle: { fontSize: 12, color: '#6b7280' },
      },
      grid: {
        left: 10,
        right: 20,
        top: 10,
        bottom: 36,
        containLabel: true,
      },
      xAxis: {
        type: 'value',
        axisLabel: {
          formatter: (v: number) =>
            v >= 100000 ? `₹${v / 100000}L` : `₹${v}`,
          color: '#9ca3af',
        },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        type: 'category',
        data: names,
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: '#374151', fontSize: 12 },
      },
      series: [
        {
          name: 'Total Booking Value',
          type: 'bar',
          data: booking,
          barWidth: 10,
          itemStyle: { color: '#e9d5ff', borderRadius: [0, 6, 6, 0] },
        },
        {
          name: 'Received',
          type: 'bar',
          data: received,
          barWidth: 10,
          itemStyle: {
            color: '#7c3aed',
            borderRadius: [0, 6, 6, 0],
          },
        },
      ],
    };
  }

  // ✅ Enquiry Sources — donut chart with a side legend (replaces the plain
  // progress-bar list)
  enquirySourceColors = [
    '#7c3aed',
    '#0ea5e9',
    '#f59e0b',
    '#ec4899',
    '#14b8a6',
    '#ef4444',
    '#6366f1',
  ];

  enquirySourceChartOption: any = {};
  enquirySourceTotal = 0;

  buildEnquirySourceChartOption() {
    const data = (this.enquirySourceSummary || []).map((s: any, index: number) => ({
      name: s.source,
      value: Number(s.total) || 0,
      itemStyle: {
        color: this.enquirySourceColors[index % this.enquirySourceColors.length],
      },
    }));

    this.enquirySourceTotal = data.reduce((sum: number, d: any) => sum + d.value, 0);

    this.enquirySourceChartOption = {
      tooltip: {
        trigger: 'item',
        confine: true,
        formatter: '{b}: {c} ({d}%)',
      },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['62%', '85%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 6,
            label: { show: false },
          },
          data,
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `${this.enquirySourceTotal}\nEnquiries`,
          fontSize: 15,
          fontWeight: 'bold',
          textAlign: 'center',
          fill: '#1f2937',
        },
      },
    };
  }

  updateDonutChart(eventOverview: any) {
    const completed = eventOverview?.completed || 0;
    const pending = eventOverview?.pending || 0;
    const upcoming = eventOverview?.upcoming || 0;
    const total = eventOverview?.total || 0;
    const safeData =
      completed + pending + upcoming === 0
        ? [{ value: 1, name: 'No Data', itemStyle: { color: '#e5e7eb' } }]
        : [
            {
              value: pending,
              name: 'Pending',
              itemStyle: { color: '#f59e0b' },
            },
            {
              value: completed,
              name: 'Completed',
              itemStyle: { color: '#22c55e' },
            },
            {
              value: upcoming,
              name: 'Upcoming',
              itemStyle: { color: '#7c3aed' },
            },
          ];

    this.donutOptions = {
      tooltip: {
        trigger: 'item',
      },
      series: [
        {
          type: 'pie',
          radius: ['60%', '80%'],
          label: {
            show: true,
            formatter: '{b}\n{d}%',
          },
          data: safeData,
        },
      ],

      // ✅ Center text = total events
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: total.toString(),
          fontSize: 22,
          fontWeight: 'bold',
        },
      },
    };
  }

  completedTabs: boolean[] = [false, false, false, false];

  nextTab() {
    this.completedTabs[this.activeTab] = true;
    this.activeTab++;

    if (this.activeTab > 4) {
      this.activeTab = 4;
    }
  }

  generateCalendar() {
    const firstDay = new Date(this.currentYear, this.currentMonth, 1).getDay();
    const totalDays = new Date(
      this.currentYear,
      this.currentMonth + 1,
      0,
    ).getDate();

    // Convert Sunday start to Monday start
    const startDay = firstDay === 0 ? 6 : firstDay - 1;

    this.blanks = Array(startDay).fill(0);
    this.days = Array.from({ length: totalDays }, (_, i) => i + 1);
  }

  get monthName() {
    return new Date(this.currentYear, this.currentMonth).toLocaleString(
      'default',
      {
        month: 'long',
      },
    );
  }

  nextMonth() {
    this.currentMonth++;

    if (this.currentMonth > 11) {
      this.currentMonth = 0;
      this.currentYear++;
    }

    this.generateCalendar();
    this.updateHighlightedDays();
    this.fetchDashboardData();
  }

  prevMonth() {
    this.currentMonth--;

    if (this.currentMonth < 0) {
      this.currentMonth = 11;
      this.currentYear--;
    }

    this.generateCalendar();
    this.updateHighlightedDays();
    this.fetchDashboardData();
  }

  selectDay(day: number) {
    this.selectedDay = day;
  }

  months = [{ name: 'Last 8 months' }, { name: 'Last Year' }];

  selectedMonth = this.months[0];

  chartOptions: any = {
    series: [
      {
        name: 'Revenue',
        data: [50, 70, 65, 80, 60, 75, 95, 70],
      },
    ],
    chart: {
      height: 250,
      type: 'line',
      toolbar: { show: false },
    },
    stroke: {
      curve: 'smooth',
      width: 3,
    },
    colors: ['#7B2CBF'],
    xaxis: {
      categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug'],
    },
    grid: {
      borderColor: '#eee',
    },
  };

  goToViewAll() {
    this.router.navigate(['/dashboard/view-all']);
  }

  openNewEnquiryForm() {
    this.showNewEnquiryModal = true;
  }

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

  noteTypes = [
    { label: 'Client Requirement', value: 'client_requirement' },
    { label: 'Internal Note', value: 'internal_note' },
  ];

  updateHighlightedDays() {
    this.highlightedDays = (this.upcomingEventsData || [])
      .filter((e: any) => {
        const eventDate = new Date(e.date);

        return (
          eventDate.getMonth() === this.currentMonth &&
          eventDate.getFullYear() === this.currentYear
        );
      })
      .map((e: any) => Number(e.day));
  }

  refreshData() {
    this.setDefaultDateRange(); // ✅ correct reset
    this.fetchDashboardData();
  }

  onDialogClose() {
    this.activeTab = 0; // ✅ Reset tab

    this.enquiryForm.reset(); // ✅ Reset form values

    // ✅ Reset FormArrays properly (IMPORTANT)
    this.enquiryForm.setControl('events', this.fb.array([this.createEvent()]));
    this.enquiryForm.setControl(
      'followups',
      this.fb.array([this.createFollowup()]),
    );
    this.enquiryForm.setControl('notes', this.fb.array([this.createNote()]));

    this.loading = false; // reset loader if any
  }

  goBack() {
    this.location.back();
  }

  // ================================================================
  // DEPARTMENT-WISE DASHBOARDS (STATIC DATA)
  // ----------------------------------------------------------------
  // Per "EMS Department-wise Dashboard Requirements": every department
  // gets its own dashboard view. Keyed by the EXACT department_name
  // values used across the app (as stored by department-management /
  // saved on the logged-in user in localStorage), lower-cased. Managing
  // Director / any department not listed here keeps seeing the existing
  // admin dashboard above, completely unchanged.
  // Data here is static placeholder data — wire up real APIs later.
  // ================================================================

  activeDepartmentDashboard: any = null;

  // Managing Director dashboard — live data state (api/dashboard/getMDDashboard).
  mdDashboardLoading = false;
  mdDashboardError: string | null = null;

  // Newly-wired department dashboards — live data state, same
  // loading/error pattern as MD above (api/dashboard/get<Dept>Dashboard).
  hrDashboardLoading = false;
  hrDashboardError: string | null = null;
  accountsDashboardLoading = false;
  accountsDashboardError: string | null = null;
  salesDashboardLoading = false;
  salesDashboardError: string | null = null;
  storeDashboardLoading = false;
  storeDashboardError: string | null = null;
  socialMediaDashboardLoading = false;
  socialMediaDashboardError: string | null = null;
  // Photo Editing and Video Editing share one endpoint
  // (getEditingDashboard returns both res.photo and res.video in a
  // single call) — one loading/error pair covers whichever of the two
  // departments is active.
  editingDashboardLoading = false;
  editingDashboardError: string | null = null;
  officeAssistantDashboardLoading = false;
  officeAssistantDashboardError: string | null = null;

  // Resolves to whichever live-wired department dashboard is currently
  // active, so the one shared filter toolbar (Apply Filters button,
  // generic-widgets loading/error banner) reflects the right dept's
  // in-flight request instead of only ever checking MD's. Departments
  // with no live API yet (Video Data, Photo Editing, Video Editing)
  // simply return false/null here — unchanged, no regression, since
  // they never had a loading/error state before.
  get activeDashboardLoading(): boolean {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return false;
    if (dept.mdLayout) return this.mdDashboardLoading;
    if (dept.hrLayout) return this.hrDashboardLoading;
    switch (dept.apiKey) {
      case 'accounts':
        return this.accountsDashboardLoading;
      case 'sales':
        return this.salesDashboardLoading;
      case 'store':
        return this.storeDashboardLoading;
      case 'socialMedia':
        return this.socialMediaDashboardLoading;
      case 'editing':
        return this.editingDashboardLoading;
      case 'officeAssistant':
        return this.officeAssistantDashboardLoading;
      default:
        return false;
    }
  }

  get activeDashboardError(): string | null {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return null;
    if (dept.mdLayout) return this.mdDashboardError;
    if (dept.hrLayout) return this.hrDashboardError;
    switch (dept.apiKey) {
      case 'accounts':
        return this.accountsDashboardError;
      case 'sales':
        return this.salesDashboardError;
      case 'store':
        return this.storeDashboardError;
      case 'socialMedia':
        return this.socialMediaDashboardError;
      case 'editing':
        return this.editingDashboardError;
      case 'officeAssistant':
        return this.officeAssistantDashboardError;
      default:
        return null;
    }
  }

  // Single dispatch point: calls whichever department's fetch method
  // matches the currently active dashboard. Used by detectDepartmentDashboard()
  // (initial load) and by applyFilters()/clearAllFilters() (re-fetch on
  // filter change) for every newly-wired department. MD keeps its own
  // separate, untouched `if (dept.mdLayout) this.fetchMDDashboardData()`
  // check at each of those call sites — this dispatcher only ever runs
  // for the other departments, so MD's existing behavior is unaffected.
  private dispatchActiveDashboardFetch() {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;
    if (dept.hrLayout) {
      this.fetchHRDashboardData();
      return;
    }
    switch (dept.apiKey) {
      case 'accounts':
        this.fetchAccountsDashboardData();
        break;
      case 'sales':
        this.fetchSalesDashboardData();
        break;
      case 'store':
        this.fetchStoreDashboardData();
        break;
      case 'socialMedia':
        this.fetchSocialMediaDashboardData();
        break;
      case 'editing':
        this.fetchEditingDashboardData();
        break;
      case 'officeAssistant':
        this.fetchOfficeAssistantDashboardData();
        break;
    }
  }

  get showAdminDashboard(): boolean {
    return !this.activeDepartmentDashboard;
  }

  // ================================================================
  // Common EMS Dashboard Structure — shared across every department
  // dashboard below (compact filter toolbar). The controls below are
  // wired to real data/APIs for the Managing Director dashboard (the
  // only one with a live backend so far — see fetchMDDashboardData());
  // for every other department the same toolbar is shown but "Apply
  // Filters" only updates local UI state, since there's no live API
  // to call for them yet (matches the previous, pre-existing behavior).
  //
  // IMPORTANT — nothing here calls the API on change. Every control
  // (primary pills + the More Filters drawer) just updates `mdFilters`.
  // Only applyFilters() (the Apply Filters button, in the toolbar and
  // in the drawer footer) and clearAllFilters() actually call the API.
  // ================================================================

  // Single source of truth for every MD dashboard filter control. Chips,
  // the toolbar pills, and the drawer all read/write this same object.
  mdFilters: {
    dateRange: Date[] | null; // [start, end] — Date Range (primary)
    eventDate: Date | null; // single date — Event Date (More Filters)
    eventStatus: string | null; // display label, e.g. 'Ongoing' (primary)
    departmentId: number | null; // Department (primary)
    customerId: number | null; // Client (More Filters)
    city: string | null; // Location (More Filters)
  } = {
    dateRange: null,
    eventDate: null,
    eventStatus: null,
    departmentId: null,
    customerId: null,
    city: null,
  };

  // Event Status options — unchanged display labels from the existing
  // filter UI. Mapped to the API's UPPERCASE enum in buildMDDashboardPayload().
  eventStatusOptions: string[] = ['Upcoming', 'Ongoing', 'Completed', 'Overdue', 'Cancelled'];

  // Department — loaded from the existing department master-data API
  // (api/master/department/getDepartmentList), same one used by
  // Department Management. No static/dummy department data.
  departmentOptions: { id: number; name: string }[] = [];
  departmentOptionsLoading = false;
  private departmentOptionsLoaded = false;

  // Client — loaded from the existing customer master-data API
  // (api/master/customer/getCustomerList), same one used by the
  // Clients page. No static/dummy client data.
  clientOptions: { id: number; name: string }[] = [];
  clientOptionsLoading = false;
  private clientOptionsLoaded = false;

  // Location — the app has no dedicated city/location list API, so this
  // is derived from the distinct `location` values already present on
  // the same customer list response used for the Client filter above
  // (reusing existing data instead of adding a new endpoint).
  cityOptions: string[] = [];

  dateRangeValidationMessage: string | null = null;
  isMoreFiltersOpen = false;

  // "More Filters" badge — count of the drawer-only filters currently set.
  get activeSecondaryFilterCount(): number {
    const f = this.mdFilters;
    return [f.eventDate, f.customerId, f.city].filter((v) => v !== null && v !== undefined).length;
  }

  get activeFilterChips(): { key: string; icon: string; label: string; value: string }[] {
    const f = this.mdFilters;
    const chips: { key: string; icon: string; label: string; value: string }[] = [];

    if (f.dateRange && f.dateRange[0] && f.dateRange[1]) {
      chips.push({
        key: 'dateRange',
        icon: 'pi-calendar',
        label: 'Date Range',
        value: `${this.formatChipDate(f.dateRange[0])} – ${this.formatChipDate(f.dateRange[1])}`,
      });
    }
    if (f.eventStatus) {
      chips.push({ key: 'eventStatus', icon: 'pi-flag', label: 'Event Status', value: f.eventStatus });
    }
    if (f.departmentId !== null) {
      const dep = this.departmentOptions.find((d) => d.id === f.departmentId);
      chips.push({ key: 'department', icon: 'pi-sitemap', label: 'Department', value: dep?.name || `#${f.departmentId}` });
    }
    if (f.eventDate) {
      chips.push({ key: 'eventDate', icon: 'pi-calendar-plus', label: 'Event Date', value: this.formatChipDate(f.eventDate) });
    }
    if (f.customerId !== null) {
      const client = this.clientOptions.find((c) => c.id === f.customerId);
      chips.push({ key: 'client', icon: 'pi-user', label: 'Client', value: client?.name || `#${f.customerId}` });
    }
    if (f.city) {
      chips.push({ key: 'city', icon: 'pi-map-marker', label: 'Location', value: f.city });
    }

    return chips;
  }

  get hasActiveFilters(): boolean {
    return this.activeFilterChips.length > 0;
  }

  // Compact label shown inside the Date Range pill itself (distinct from
  // the chip row, which only appears once a full range is applied/selected).
  get dateRangeChipLabel(): string | null {
    const r = this.mdFilters.dateRange;
    if (r && r[0] && r[1]) return `${this.formatChipDate(r[0])} – ${this.formatChipDate(r[1])}`;
    if (r && r[0]) return `${this.formatChipDate(r[0])} – …`;
    return null;
  }

  private formatChipDate(d: Date): string {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  openMoreFilters() {
    this.isMoreFiltersOpen = true;
  }

  closeMoreFilters() {
    this.isMoreFiltersOpen = false;
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    if (this.isMoreFiltersOpen) this.closeMoreFilters();
  }

  // Drawer "Reset" — clears only the drawer's own filters (Event Date,
  // Client, Location), without closing the drawer and without calling
  // the API (the same "no API call until Apply Filters" rule applies).
  resetDraftFilters() {
    this.mdFilters.eventDate = null;
    this.mdFilters.customerId = null;
    this.mdFilters.city = null;
  }

  // Removing a chip only clears that control's value — per spec this must
  // NOT call the API; the change only takes effect on the next Apply Filters.
  removeFilterChip(chip: { key: string }) {
    switch (chip.key) {
      case 'dateRange':
        this.mdFilters.dateRange = null;
        break;
      case 'eventStatus':
        this.mdFilters.eventStatus = null;
        break;
      case 'department':
        this.mdFilters.departmentId = null;
        break;
      case 'eventDate':
        this.mdFilters.eventDate = null;
        break;
      case 'client':
        this.mdFilters.customerId = null;
        break;
      case 'city':
        this.mdFilters.city = null;
        break;
    }
  }

  // The ONLY two actions that call the MD Dashboard API with the current
  // filter selection: the "Apply Filters" button (toolbar + drawer footer)
  // and "Clear Filters" (which resets, then reloads with defaults).
  applyFilters() {
    const f = this.mdFilters;

    // Date Range validation — a start date without an end date (or a
    // start after the end) must not be submitted.
    if (f.dateRange && f.dateRange[0] && !f.dateRange[1]) {
      this.dateRangeValidationMessage = 'Please select an end date to complete the date range.';
      return;
    }
    if (f.dateRange && f.dateRange[0] && f.dateRange[1] && f.dateRange[0] > f.dateRange[1]) {
      this.dateRangeValidationMessage = 'Start date cannot be after end date.';
      return;
    }
    this.dateRangeValidationMessage = null;

    this.isMoreFiltersOpen = false;

    if (this.activeDepartmentDashboard?.mdLayout) {
      this.fetchMDDashboardData();
    } else {
      this.dispatchActiveDashboardFetch();
    }
  }

  clearAllFilters() {
    this.mdFilters = {
      dateRange: null,
      eventDate: null,
      eventStatus: null,
      departmentId: null,
      customerId: null,
      city: null,
    };
    this.dateRangeValidationMessage = null;
    this.isMoreFiltersOpen = false;

    if (this.activeDepartmentDashboard?.mdLayout) {
      this.fetchMDDashboardData();
    } else {
      this.dispatchActiveDashboardFetch();
    }
  }

  // ---- Department dropdown — reuses the existing Department Management
  // list API (api/master/department/getDepartmentList). Loaded once. ----
  loadDepartmentOptions() {
    if (!this.isBrowser || this.departmentOptionsLoaded || this.departmentOptionsLoading) return;
    this.departmentOptionsLoading = true;

    this.commonService.getData('api/master/department/getDepartmentList?page=1&limit=100').subscribe({
      next: (res: any) => {
        const data = res?.data || res || [];
        this.departmentOptions = (Array.isArray(data) ? data : []).map((d: any) => ({
          id: d.department_id,
          name: d.department_name,
        }));
        this.departmentOptionsLoaded = true;
        this.departmentOptionsLoading = false;
      },
      error: (err: any) => {
        this.departmentOptionsLoading = false;
        console.error(err);
      },
    });
  }

  // ---- Client dropdown — reuses the existing Clients list API
  // (api/master/customer/getCustomerList). Loaded once. The Location
  // dropdown's options are derived from this same response (the app has
  // no separate city/location list API). ----
  loadClientOptions() {
    if (!this.isBrowser || this.clientOptionsLoaded || this.clientOptionsLoading) return;
    this.clientOptionsLoading = true;

    const payload = {
      start_date: null,
      end_date: null,
      location: '',
      search: '',
      page: 1,
      limit: 500,
    };

    this.commonService.postData('api/master/customer/getCustomerList', payload).subscribe({
      next: (res: any) => {
        const data = Array.isArray(res?.data) ? res.data : [];

        this.clientOptions = data.map((c: any) => ({
          id: c.customer_id,
          name: c.customer_name,
        }));

        const cities = new Set<string>();
        data.forEach((c: any) => {
          const city = (c.location || c.city || '').toString().trim();
          if (city) cities.add(city);
        });
        this.cityOptions = Array.from(cities).sort((a, b) => a.localeCompare(b));

        this.clientOptionsLoaded = true;
        this.clientOptionsLoading = false;
      },
      error: (err: any) => {
        this.clientOptionsLoading = false;
        console.error(err);
      },
    });
  }

  // Keys MUST exactly match `department_name` (lower-cased, trimmed) as
  // returned by the department-management API / stored on the user object.
  private departmentDashboards: { [key: string]: any } = {
    'managing director': {
      title: 'Managing Director Dashboard',
      subtitle: 'Business performance, department bottlenecks & exceptions',
      icon: 'pi-chart-line',
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 214, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 22, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 3, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 9, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 14, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 168, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 6, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 5, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'done' },
        { label: 'Equipment', state: 'done' },
        { label: 'Onsite', state: 'done' },
        { label: 'Editing', state: 'done' },
        { label: 'Payment', state: 'active' },
        { label: 'Closure', state: 'pending' },
      ],
      // MD gets its own bento-grid widget layout (donut + bar charts,
      // a notification-style alert feed, and a CTA banner) instead of
      // the generic pipeline/mini-stat/table/alert widgets every other
      // department uses below.
      mdLayout: true,
      kpis: [
        { label: 'Total Events Registered', value: 214, icon: 'pi-calendar', color: 'kpi-violet', trend: '+12%' },
        { label: 'Upcoming Events', value: 22, icon: 'pi-clock', color: 'kpi-blue', trend: '+8%' },
        { label: 'Ongoing Events', value: 9, icon: 'pi-spinner', color: 'kpi-blue', trend: '+15%' },
        { label: 'Completed Events', value: 168, icon: 'pi-check-circle', color: 'kpi-green', trend: '+10%' },
        { label: 'Delivery Delayed Events', value: 6, icon: 'pi-exclamation-triangle', color: 'kpi-amber', trend: '+5%' },
        { label: 'Cancelled Events', value: 5, icon: 'pi-times-circle', color: 'kpi-red', trend: '+3%' },
        { label: 'Payment Pending', value: '₹22,40,000', icon: 'pi-wallet', color: 'kpi-amber', trend: '+9%' },
        { label: 'Events Requiring Urgent Attention', value: 4, icon: 'pi-flag', color: 'kpi-red', trend: '+7%' },
      ],
      pipeline: null,
      miniStats: [],

      // ---- Event Status Overview (donut + legend) ----
      eventStatusTotal: 210,
      eventStatusLegend: [
        { label: 'Total', value: 210, color: 'bar-violet' },
        { label: 'Upcoming', value: 22, color: 'bar-blue' },
        { label: 'Ongoing', value: 9, color: 'bar-violet' },
        { label: 'Completed', value: 168, color: 'bar-green' },
        { label: 'Delayed', value: 6, color: 'bar-amber' },
        { label: 'Cancelled', value: 5, color: 'bar-red' },
      ],
      eventStatusChartOption: {
        tooltip: { trigger: 'item', confine: true },
        legend: { show: false },
        series: [
          {
            type: 'pie',
            radius: ['62%', '85%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            emphasis: { scale: true, scaleSize: 6, label: { show: false } },
            data: [
              { value: 22, name: 'Upcoming', itemStyle: { color: '#38bdf8' } },
              { value: 9, name: 'Ongoing', itemStyle: { color: '#7c3aed' } },
              { value: 168, name: 'Completed', itemStyle: { color: '#22c55e' } },
              { value: 6, name: 'Delayed', itemStyle: { color: '#f59e0b' } },
              { value: 5, name: 'Cancelled', itemStyle: { color: '#ef4444' } },
            ],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'center',
          style: {
            text: '{label|Total Events}\n{value|210}',
            textAlign: 'center',
            rich: {
              label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
              value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
            },
          },
        },
      },

      // ---- Department Performance (stacked bar) ----
      departmentPerformanceChartOption: {
        tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
        legend: {
          data: ['Pending', 'In Progress', 'Completed'],
          top: 0,
          right: 0,
          icon: 'circle',
          itemWidth: 8,
          itemHeight: 8,
          textStyle: { fontSize: 11, color: '#6b7280' },
        },
        grid: { left: 6, right: 6, top: 34, bottom: 10, containLabel: true },
        xAxis: {
          type: 'category',
          data: ['Sales/Admin', 'HR', 'Store', 'Video Data', 'Photo Edit', 'Video Edit', 'Social', 'Accounts'],
          axisLine: { lineStyle: { color: '#e5e7eb' } },
          axisTick: { show: false },
          axisLabel: { color: '#6b7280', fontSize: 10, interval: 0, rotate: 30 },
        },
        yAxis: {
          type: 'value',
          splitLine: { lineStyle: { color: '#f1f5f9' } },
          axisLabel: { color: '#9ca3af', fontSize: 10 },
        },
        series: [
          {
            name: 'Pending',
            type: 'bar',
            stack: 'total',
            barMaxWidth: 22,
            data: [4, 9, 5, 6, 15, 18, 9, 12],
            itemStyle: { color: '#f59e0b' },
          },
          {
            name: 'In Progress',
            type: 'bar',
            stack: 'total',
            barMaxWidth: 22,
            data: [9, 5, 24, 8, 12, 10, 12, 8],
            itemStyle: { color: '#38bdf8' },
          },
          {
            name: 'Completed',
            type: 'bar',
            stack: 'total',
            barMaxWidth: 22,
            data: [78, 47, 210, 22, 39, 46, 54, 26],
            itemStyle: { color: '#22c55e', borderRadius: [4, 4, 0, 0] },
          },
        ],
      },
      // Demo-data default for the "no data" placeholder check — matches
      // the 8 categories in departmentPerformanceChartOption above.
      departmentPerformanceCount: 8,

      // ---- Payment Overview (stat list + donut) ----
      paymentSummary: [
        { label: 'Total Event Value', value: '₹2,10,00,000' },
        { label: 'Received Amount', value: '₹1,42,00,000', color: 'text-green' },
        { label: 'Pending Amount', value: '₹52,00,000', color: 'text-amber' },
        { label: 'Overdue Amount', value: '₹16,00,000', color: 'text-red' },
      ],
      // Demo-data default for the "no data" placeholder check — matches
      // paymentSummary's Total Event Value above (₹2,10,00,000).
      paymentTotalValue: 21000000,
      paymentChartOption: {
        tooltip: { trigger: 'item', confine: true, valueFormatter: (v: number) => `₹${v}L` },
        legend: { show: false },
        series: [
          {
            type: 'pie',
            radius: ['62%', '85%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            emphasis: { scale: true, scaleSize: 6, label: { show: false } },
            data: [
              { value: 142, name: 'Received', itemStyle: { color: '#22c55e' } },
              { value: 52, name: 'Pending', itemStyle: { color: '#38bdf8' } },
              { value: 16, name: 'Overdue', itemStyle: { color: '#f59e0b' } },
            ],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'center',
          style: {
            text: '{label|Total Value}\n{value|₹2.1Cr}',
            textAlign: 'center',
            rich: {
              label: { fontSize: 10, fill: '#9ca3af', lineHeight: 16 },
              value: { fontSize: 16, fontWeight: 'bold', fill: '#1f2937', lineHeight: 20 },
            },
          },
        },
      },
      paymentLegend: [
        { label: 'Received', value: '85%', color: 'bar-green' },
        { label: 'Pending', value: '9%', color: 'bar-blue' },
        { label: 'Overdue', value: '6%', color: 'bar-amber' },
      ],

      tables: [
        {
          title: 'Events Requiring Attention',
          columns: ['Event', 'Issue', 'Department'],
          chipColumn: 1,
          rows: [
            ['Annual Tech Summit', 'Payment overdue', 'Finance'],
            ['Product Launch', 'Equipment not returned', 'Operations'],
            ['HR Meet 2025', 'Editing deadline missed', 'HR'],
            ['Wellness Event', 'Team member not assigned', 'Marketing'],
            ['Sales Kickoff', 'Event closure blocked', 'Sales'],
          ],
        },
      ],

      // ---- MD Alerts (notification-style feed) ----
      alerts: [
        {
          severity: 'critical',
          color: 'kpi-red',
          icon: 'pi-lock',
          title: 'Event closure blocked',
          text: '"Annual Tech Summit" cannot be closed — 2 pending tasks',
          time: '3h ago',
        },
        {
          severity: 'warning',
          color: 'kpi-amber',
          icon: 'pi-wallet',
          title: 'Payment overdue',
          text: '₹1,20,000 pending for "Bharat Conclave"',
          time: '5h ago',
        },
        {
          severity: 'info',
          color: 'kpi-violet',
          icon: 'pi-box',
          title: 'Equipment not returned',
          text: 'Audio system not returned for "Product Launch"',
          time: '8h ago',
        },
        {
          severity: 'critical',
          color: 'kpi-blue',
          icon: 'pi-pencil',
          title: 'Editing deadline missed',
          text: 'Changes not made for "HR Meet 2025"',
          time: '10h ago',
        },
        {
          severity: 'warning',
          color: 'kpi-green',
          icon: 'pi-users',
          title: 'Required team member has not accepted allocation',
          text: 'Coordinator not assigned for "Wellness Event"',
          time: '12h ago',
        },
      ],
    },

    'hr department': {
      title: 'HR Dashboard',
      subtitle: 'Employee availability, team allocation & acceptance',
      icon: 'pi-users',
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 48, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 9, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 2, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 6, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 5, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 34, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 3, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 1, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'active' },
        { label: 'Equipment', state: 'pending' },
        { label: 'Onsite', state: 'pending' },
        { label: 'Editing', state: 'pending' },
        { label: 'Payment', state: 'pending' },
        { label: 'Closure', state: 'pending' },
      ],
      // HR gets its own bento-grid widget layout (two donut-chart cards +
      // two table cards, no alerts panel) instead of the generic
      // pipeline/mini-stat/table/alert widgets every other department
      // uses below — mirrors how MD got its own mdLayout bento grid.
      hrLayout: true,
      kpis: [
        { label: 'Total Employees', value: 248, icon: 'pi-users', color: 'kpi-violet', trend: '+5%' },
        { label: 'Available Employees', value: 162, icon: 'pi-user-plus', color: 'kpi-green', trend: '+8%' },
        { label: 'Allocated Employees', value: 86, icon: 'pi-briefcase', color: 'kpi-blue', trend: '+6%' },
        { label: 'Employees on Events', value: 54, icon: 'pi-map-marker', color: 'kpi-orange', trend: '+12%' },
        { label: 'Pending Team Acceptance', value: 18, icon: 'pi-clock', color: 'kpi-amber', trend: '-22%' },
        { label: 'Accepted Allocations', value: 64, icon: 'pi-check-circle', color: 'kpi-green', trend: '+9%' },
        { label: 'Rejected Allocations', value: 6, icon: 'pi-times-circle', color: 'kpi-red', trend: '-40%' },
        { label: 'Unassigned Events', value: 7, icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '-30%' },
      ],
      pipeline: null,
      miniStats: [],

      // ---- Team Allocation Status (donut + legend) ----
      teamAllocationTotal: 42,
      teamAllocationLegend: [
        { label: 'Fully Allocated', value: 24, percent: '57%', color: 'bar-green' },
        { label: 'Partially Allocated', value: 11, percent: '26%', color: 'bar-amber' },
        { label: 'Not Allocated', value: 7, percent: '17%', color: 'bar-red' },
      ],
      teamAllocationChartOption: {
        tooltip: { trigger: 'item', confine: true },
        legend: { show: false },
        series: [
          {
            type: 'pie',
            radius: ['62%', '85%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            emphasis: { scale: true, scaleSize: 6, label: { show: false } },
            data: [
              { value: 24, name: 'Fully Allocated', itemStyle: { color: '#22c55e' } },
              { value: 11, name: 'Partially Allocated', itemStyle: { color: '#f59e0b' } },
              { value: 7, name: 'Not Allocated', itemStyle: { color: '#ef4444' } },
            ],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'center',
          style: {
            text: '{label|Total Events}\n{value|42}',
            textAlign: 'center',
            rich: {
              label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
              value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
            },
          },
        },
      },

      // ---- Pending Acceptance (table) ----
      pendingAcceptance: [
        { employee: 'Ankit Sharma', event: 'Tech Summit 2025', role: 'Event Manager' },
        { employee: 'Priya Singh', event: 'Product Launch', role: 'Coordinator' },
        { employee: 'Rahul Kumar', event: 'HR Meet 2025', role: 'Support Staff' },
        { employee: 'Sneha Das', event: 'Marketing Event', role: 'Team Member' },
        { employee: 'Vikram S', event: 'Sales Kickoff', role: 'Coordinator' },
      ],

      // ---- Employee Utilization (donut + legend + progress bar) ----
      employeeUtilizationTotal: 86,
      utilizationRate: 72,
      employeeUtilizationLegend: [
        { label: 'Current Assignments', value: 52, percent: '61%', color: 'bar-violet' },
        { label: 'Upcoming Assignments', value: 18, percent: '21%', color: 'bar-blue' },
        { label: 'Available', value: 16, percent: '18%', color: 'bar-green' },
      ],
      employeeUtilizationChartOption: {
        tooltip: { trigger: 'item', confine: true },
        legend: { show: false },
        series: [
          {
            type: 'pie',
            radius: ['62%', '85%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            emphasis: { scale: true, scaleSize: 6, label: { show: false } },
            data: [
              { value: 52, name: 'Current Assignments', itemStyle: { color: '#7c3aed' } },
              { value: 18, name: 'Upcoming Assignments', itemStyle: { color: '#38bdf8' } },
              { value: 16, name: 'Available', itemStyle: { color: '#22c55e' } },
            ],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'center',
          style: {
            text: '{label|Total Allocated}\n{value|86}',
            textAlign: 'center',
            rich: {
              label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
              value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
            },
          },
        },
      },

      // ---- Employee Utilization roster (per-employee detail table,
      // shown below the donut/progress bar) ----
      employeeRoster: [
        { name: 'Ankit Sharma', department: 'Sales/Admin Department', role: 'Coordinator', current: 2, upcoming: 1, available: false },
        { name: 'Priya Singh', department: 'Store Department', role: 'Team Member', current: 0, upcoming: 1, available: true },
        { name: 'Rahul Kumar', department: 'Accounts Department', role: 'Admin', current: 1, upcoming: 0, available: false },
      ],

      // ---- Resource Conflict (table) ----
      resourceConflicts: [
        { employee: 'Amit Verma', event1: 'Product Launch', event2: 'Tech Summit 2025', conflict: 'Time Overlap' },
        { employee: 'Neha Kapoor', event1: 'HR Meet 2025', event2: 'Marketing Event', conflict: 'Time Overlap' },
        { employee: 'Rohit Mehta', event1: 'Sales Kickoff', event2: 'Client Workshop', conflict: 'Date Overlap' },
        { employee: 'Pooja Sharma', event1: 'Product Launch', event2: 'Annual Meet', conflict: 'Time Overlap' },
        { employee: 'Sandeep Yadav', event1: 'Marketing Event', event2: 'Tech Summit 2025', conflict: 'Date Overlap' },
      ],

      tables: [],
      alerts: [],
    },

    'accounts department': {
      title: 'Accounts Dashboard',
      subtitle: 'Revenue, payment milestones, pending & overdue payments',
      icon: 'pi-wallet',
      // Live-wired to api/dashboard/getAccountsDashboard — see
      // dispatchActiveDashboardFetch()/fetchAccountsDashboardData().
      apiKey: 'accounts',
      // Accounts gets its own bespoke financial-command-center layout
      // (collection overview bar, payment aging columns, milestone
      // table, payment blockage list, attention panel) instead of the
      // generic pipeline/mini-stat/table widgets every other
      // not-yet-bespoke department uses — mirrors how MD/HR got their
      // own layouts.
      accountsLayout: true,
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 62, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 11, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 1, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 7, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 9, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 47, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 6, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 2, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'done' },
        { label: 'Equipment', state: 'done' },
        { label: 'Onsite', state: 'done' },
        { label: 'Editing', state: 'done' },
        { label: 'Payment', state: 'active' },
        { label: 'Closure', state: 'pending' },
      ],
      kpis: [
        { label: 'Total Event Value', value: '₹48,20,000', icon: 'pi-wallet', color: 'kpi-violet', trend: '+11%' },
        { label: 'Total Amount Received', value: '₹31,50,000', icon: 'pi-money-bill', color: 'kpi-green', trend: '+4%' },
        { label: 'Amount Pending', value: '₹16,70,000', icon: 'pi-clock', color: 'kpi-amber', trend: '+18%' },
        { label: 'Overdue Amount', value: '₹4,20,000', icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '+7%' },
        { label: 'Payments Due Today', value: 3, icon: 'pi-calendar', color: 'kpi-blue', trend: '+2%' },
        { label: 'Payments Due This Week', value: 8, icon: 'pi-calendar-plus', color: 'kpi-blue', trend: '+14%' },
        { label: 'Completed Payments', value: 26, icon: 'pi-check-circle', color: 'kpi-green', trend: '+10%' },
        { label: 'Events With Payment Pending', value: 12, icon: 'pi-file', color: 'kpi-orange', trend: '+6%' },
      ],
      pipeline: null,

      // ---- Payment Collection Overview (stacked bar + summary) ----
      collectionOverview: {
        totalValue: 4820000,
        totalValueFormatted: '₹48.20 L',
        received: 3150000,
        receivedFormatted: '₹31.50 L',
        pendingRaw: 1670000,
        pendingFormatted: '₹16.70 L',
        overdue: 420000,
        overdueFormatted: '₹4.20 L',
        receivedPct: 65,
        pendingPct: 26,
        overduePct: 9,
        collectionRate: 65.35,
        collectionRateFormatted: '65.35%',
      },

      // ---- Payment Aging (4-column bar visualization) ----
      paymentAging: [
        { label: '0–7 Days', count: 5, amount: 180000, amountFormatted: '₹1.80 L', barPct: 60, color: 'green', highlight: false },
        { label: '8–15 Days', count: 4, amount: 140000, amountFormatted: '₹1.40 L', barPct: 47, color: 'blue', highlight: false },
        { label: '16–30 Days', count: 2, amount: 80000, amountFormatted: '₹80,000', barPct: 27, color: 'amber', highlight: false },
        { label: '30+ Days', count: 1, amount: 300000, amountFormatted: '₹3.00 L', barPct: 100, color: 'red', highlight: true },
      ],

      // ---- Payment Milestone Tracking (full-width table) ----
      paymentMilestones: [
        { event: 'Patel Wedding', milestone: 'Advance (30%)', amount: '₹1,20,000', dueDate: '12 Sep 2026', status: 'Received', daysOverdue: null },
        { event: 'Joshi Reception', milestone: '2nd Installment', amount: '₹85,000', dueDate: '15 Sep 2026', status: 'Pending', daysOverdue: null },
        { event: 'TCS Corporate Meet', milestone: 'Final Payment', amount: '₹2,10,000', dueDate: '20 Sep 2026', status: 'Pending', daysOverdue: null },
        { event: 'Deshmukh Sangeet', milestone: 'Advance', amount: '₹60,000', dueDate: '05 Sep 2026', status: 'Overdue', daysOverdue: 5 },
      ],

      // ---- Events With Payment Blockage ----
      paymentBlockage: [
        { event: 'Deshmukh Sangeet', overdueAmount: '₹60,000', daysOverdue: 5, risk: 'Low' },
        { event: 'Kulkarni Anniversary', overdueAmount: '₹2,40,000', daysOverdue: 22, risk: 'High' },
      ],

      // ---- Legacy fields for the shared genericWidgets template ----
      // (unused now that Accounts has its own layout above — kept
      // harmless in case of fallback). ----
      miniStats: [
        {
          title: 'Payment Aging',
          items: [
            { label: '0–7 days', value: 5, color: 'bar-green' },
            { label: '8–15 days', value: 4, color: 'bar-blue' },
            { label: '16–30 days', value: 2, color: 'bar-amber' },
            { label: '30+ days', value: 1, color: 'bar-red' },
          ],
        },
      ],
      tables: [
        {
          title: 'Payment Milestone Tracking',
          columns: ['Event', 'Milestone', 'Amount', 'Due Date', 'Status'],
          chipColumn: 4,
          rows: [
            ['Patel Wedding', 'Advance (30%)', '₹1,20,000', '12 Sep 2026', 'Received'],
            ['Joshi Reception', '2nd Installment', '₹85,000', '15 Sep 2026', 'Pending'],
            ['TCS Corporate Meet', 'Final Payment', '₹2,10,000', '20 Sep 2026', 'Pending'],
            ['Deshmukh Sangeet', 'Advance', '₹60,000', '05 Sep 2026', 'Overdue'],
          ],
        },
      ],
      alerts: [
        { severity: 'critical', text: 'Payment overdue for "Deshmukh Sangeet"' },
        { severity: 'warning', text: 'Payment due today for "Joshi Reception"' },
        { severity: 'warning', text: '8 payments due this week' },
        { severity: 'critical', text: 'Event completed but final payment pending — "Kulkarni Anniversary"' },
        { severity: 'info', text: 'Payment milestone missing for "Rao Birthday"' },
      ],
    },

    'sales/admin department': {
      title: 'Sales / Admin Dashboard',
      subtitle: 'Event creation, planning, scheduling & readiness',
      icon: 'pi-briefcase',
      // Live-wired to api/dashboard/getSalesDashboard — see
      // dispatchActiveDashboardFetch()/fetchSalesDashboardData().
      apiKey: 'sales',
      // Sales/Admin gets its own bento-grid widget layout (event pipeline
      // strip, readiness donut, upcoming events table, per-event readiness
      // list, events-requiring-action cards, 7-day schedule strip) instead
      // of the generic pipeline-stepper/mini-stat/table widgets every
      // other unmapped department still falls back to below.
      salesLayout: true,
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 39, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 8, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 2, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 5, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 6, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 27, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 2, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 2, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'active' },
        { label: 'Team', state: 'pending' },
        { label: 'Equipment', state: 'pending' },
        { label: 'Onsite', state: 'pending' },
        { label: 'Editing', state: 'pending' },
        { label: 'Payment', state: 'pending' },
        { label: 'Closure', state: 'pending' },
      ],
      kpis: [
        { label: 'Total Events', value: 128, icon: 'pi-calendar', color: 'kpi-violet', trend: '+4%' },
        { label: 'New Events', value: 14, icon: 'pi-plus-circle', color: 'kpi-blue', trend: '+13%' },
        { label: 'Upcoming Events', value: 22, icon: 'pi-clock', color: 'kpi-blue', trend: '+9%' },
        { label: 'Ongoing Events', value: 9, icon: 'pi-spinner', color: 'kpi-amber', trend: '+17%' },
        { label: 'Completed Events', value: 78, icon: 'pi-check-circle', color: 'kpi-green', trend: '+8%' },
        { label: 'Cancelled Events', value: 5, icon: 'pi-times-circle', color: 'kpi-red', trend: '+5%' },
        { label: 'Events Requiring Action', value: 6, icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '+21%' },
        { label: 'Events This Month', value: 17, icon: 'pi-calendar-plus', color: 'kpi-orange', trend: '+3%' },
      ],
      pipeline: {
        title: 'Event Pipeline',
        stages: [
          { label: 'New', state: 'done' },
          { label: 'Confirmed', state: 'done' },
          { label: 'Planning', state: 'done' },
          { label: 'Upcoming', state: 'active' },
          { label: 'Onsite', state: 'pending' },
          { label: 'Editing', state: 'pending' },
          { label: 'Completed', state: 'pending' },
        ],
      },
      miniStats: [],
      tables: [
        {
          title: 'Upcoming Events',
          columns: ['Event', 'Client', 'Date', 'Location', 'Stage', 'Status'],
          chipColumn: 5,
          rows: [
            ['Patel Wedding', 'Pradeep Joshi', '12 Sep 2026', 'Pune', 'Onsite', 'On Track'],
            ['Joshi Reception', 'Meera Joshi', '18 Sep 2026', 'Mumbai', 'Editing', 'Action Required'],
            ['TCS Corporate Meet', 'TCS Ltd.', '24 Sep 2026', 'Pune', 'Planning', 'On Track'],
            ['Deshmukh Sangeet', 'Anil Deshmukh', '29 Sep 2026', 'Nashik', 'Confirmed', 'On Track'],
          ],
        },
        {
          title: 'Event Readiness — "Joshi Reception"',
          columns: ['Stage', 'Status'],
          chipColumn: 1,
          rows: [
            ['Checklist', 'Complete'],
            ['Team', 'Complete'],
            ['Equipment', '2 Pending'],
            ['Onsite', 'Upcoming'],
            ['Editing', 'Not Started'],
            ['Payment', 'Complete'],
            ['Overall', 'Action Required'],
          ],
        },
      ],
      alerts: [
        { severity: 'warning', text: '"Joshi Reception" is in Editing stage but payment is still pending' },
        { severity: 'warning', text: '2 pieces of equipment not yet confirmed for "Patel Wedding"' },
        { severity: 'info', text: '6 events require action this week' },
      ],

      // ================================================================
      // Fields below back the new salesLayout bento grid. salesUpcoming
      // is kept live via applySalesDashboardData() (same upcoming_events
      // widget that already feeds the legacy dept.tables[0] above); the
      // pipeline/readiness/action/schedule widgets have no equivalent
      // breakdown in getSalesDashboard yet, so — same as dept.pipeline
      // above — they stay as defaults until a live endpoint exists.
      // ================================================================
      // Every stage shade comes from the same purple ramp (sales-icon-1 /
      // sales-fill-1 lightest -> sales-icon-7 / sales-fill-7 darkest),
      // one shade per stage in pipeline order — a single-hue theme
      // instead of the red/amber/green/blue mix other dashboards use.
      salesPipelineStages: [
        { label: 'New', count: 8, pct: 6, icon: 'pi-plus', color: 'sales-icon-1', barColor: 'sales-fill-1' },
        { label: 'Confirmed', count: 15, pct: 12, icon: 'pi-check', color: 'sales-icon-2', barColor: 'sales-fill-2' },
        { label: 'Planning', count: 21, pct: 16, icon: 'pi-shield', color: 'sales-icon-3', barColor: 'sales-fill-3' },
        { label: 'Upcoming', count: 32, pct: 25, icon: 'pi-clock', color: 'sales-icon-4', barColor: 'sales-fill-4' },
        { label: 'Onsite', count: 12, pct: 9, icon: 'pi-map-marker', color: 'sales-icon-5', barColor: 'sales-fill-5' },
        { label: 'Editing', count: 9, pct: 7, icon: 'pi-pencil', color: 'sales-icon-6', barColor: 'sales-fill-6' },
        { label: 'Completed', count: 61, pct: 48, icon: 'pi-check-circle', color: 'sales-icon-7', barColor: 'sales-fill-7' },
      ],

      salesUpcoming: [
        { event: 'Rahul Wedding', client: 'ABC Events', date: '12 Sep 2026', location: 'Pune', stage: 'Upcoming', status: 'Ready' },
        { event: 'Corporate Conference', client: 'XYZ Pvt Ltd', date: '14 Sep 2026', location: 'Mumbai', stage: 'Planning', status: 'Action Required' },
        { event: 'Birthday Celebration', client: 'John Events', date: '16 Sep 2026', location: 'Delhi', stage: 'Confirmed', status: 'Team Pending' },
        { event: 'Product Launch', client: 'Tech Solutions', date: '18 Sep 2026', location: 'Bangalore', stage: 'Confirmed', status: 'Ready' },
        { event: 'Annual Meet', client: 'Global Corp', date: '20 Sep 2026', location: 'Hyderabad', stage: 'Planning', status: 'Action Required' },
      ],

      // Ready/Needs Attention/Not Ready read by shade (light = good,
      // dark = concerning) instead of green/amber/red — same purple
      // ramp as the pipeline above (sales-fill-3 / -5 / -7).
      salesOverallReadinessPct: 68,
      salesOverallReadinessLegend: [
        { label: 'Ready', value: 68, color: 'sales-fill-3' },
        { label: 'Needs Attention', value: 22, color: 'sales-fill-5' },
        { label: 'Not Ready', value: 10, color: 'sales-fill-7' },
      ],
      salesOverallReadinessChartOption: {
        tooltip: { trigger: 'item', confine: true },
        legend: { show: false },
        series: [
          {
            type: 'pie',
            radius: ['62%', '85%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            emphasis: { scale: true, scaleSize: 6, label: { show: false } },
            data: [
              { value: 68, name: 'Ready', itemStyle: { color: '#c4b5fd' } },
              { value: 22, name: 'Needs Attention', itemStyle: { color: '#8b5cf6' } },
              { value: 10, name: 'Not Ready', itemStyle: { color: '#5b21b6' } },
            ],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'center',
          style: {
            text: '{value|68%}\n{label|Ready}',
            textAlign: 'center',
            rich: {
              label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
              value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
            },
          },
        },
      },

      salesEventReadiness: [
        { event: 'Rahul Wedding', pct: 80, overall: 'Action Required' },
        { event: 'Corporate Conference', pct: 60, overall: 'Needs Attention' },
        { event: 'Birthday Celebration', pct: 90, overall: 'Ready' },
        { event: 'Product Launch', pct: 70, overall: 'Needs Attention' },
        { event: 'Annual Meet', pct: 40, overall: 'Not Ready' },
      ],

      salesEventsRequiringAction: [
        { event: 'Rahul Wedding', severity: 'Critical', issues: ['Equipment 2 pending', 'Onsite staff unconfirmed'] },
        { event: 'Corporate Conference', severity: 'High', issues: ['Team assignment pending', 'Equipment not confirmed'] },
        { event: 'Birthday Celebration', severity: 'Medium', issues: ['Staffing pending', 'Onsite production'] },
        { event: 'Product Launch', severity: 'Medium', issues: ['Equipment pending', 'Team confirmation'] },
      ],
    },

    'store department': {
      title: 'Store Dashboard',
      subtitle: 'Equipment inventory, allocation & return status',
      icon: 'pi-box',
      // Live-wired to api/dashboard/getStoreDashboard — see
      // dispatchActiveDashboardFetch()/fetchStoreDashboardData().
      apiKey: 'store',
      // Store gets its own asset/inventory-control bento layout (an
      // availability donut, the live upcoming-requirements table reused
      // from below, a return-tracking mini-stat grid, a conflicts queue
      // and a compact attention strip) instead of the generic
      // mini-stat/table widgets every unmapped department still falls
      // back to.
      storeLayout: true,
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 44, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 10, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 3, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 8, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 5, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 30, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 3, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 1, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'done' },
        { label: 'Equipment', state: 'active' },
        { label: 'Onsite', state: 'pending' },
        { label: 'Editing', state: 'pending' },
        { label: 'Payment', state: 'pending' },
        { label: 'Closure', state: 'pending' },
      ],
      kpis: [
        { label: 'Total Equipment', value: 340, icon: 'pi-box', color: 'kpi-violet', trend: '+5%' },
        { label: 'Available', value: 210, icon: 'pi-check-circle', color: 'kpi-green', trend: '+16%' },
        { label: 'Allocated', value: 96, icon: 'pi-briefcase', color: 'kpi-blue', trend: '+7%' },
        { label: 'In Transit / Issued', value: 24, icon: 'pi-send', color: 'kpi-orange', trend: '+10%' },
        { label: 'Due for Return', value: 12, icon: 'pi-clock', color: 'kpi-amber', trend: '+12%' },
        { label: 'Overdue Returns', value: 5, icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '+6%' },
        { label: 'Damaged', value: 4, icon: 'pi-times-circle', color: 'kpi-red', trend: '+9%' },
        { label: 'Missing', value: 2, icon: 'pi-question-circle', color: 'kpi-red', trend: '+4%' },
      ],
      pipeline: null,
      miniStats: [
        {
          title: 'Equipment Availability',
          items: [
            { label: 'Available', value: 210, color: 'bar-green' },
            { label: 'Allocated', value: 96, color: 'bar-blue' },
            { label: 'Maintenance / Damaged', value: 4, color: 'bar-amber' },
            { label: 'Missing', value: 2, color: 'bar-red' },
          ],
        },
      ],
      tables: [
        {
          title: 'Upcoming Equipment Requirements',
          columns: ['Event', 'Date', 'Equipment', 'Qty', 'Readiness'],
          chipColumn: 4,
          rows: [
            ['Patel Wedding', '12 Sep 2026', 'LED Wall Panel Set', '2', 'Ready'],
            ['Joshi Reception', '18 Sep 2026', 'Wireless Mic Set', '4', 'Pending'],
            ['TCS Corporate Meet', '24 Sep 2026', 'Stage Lighting Rig', '1', 'Ready'],
          ],
        },
        {
          title: 'Equipment Return Tracking',
          columns: ['Equipment', 'Event', 'Due Date', 'Status'],
          chipColumn: 3,
          rows: [
            ['Gimbal Stabilizer', 'Deshmukh Sangeet', '05 Sep 2026', 'Overdue'],
            ['Drone Kit', 'Rao Birthday', '08 Sep 2026', 'Due Today'],
            ['DSLR Body x2', 'Kulkarni Anniversary', '10 Sep 2026', 'Returned'],
          ],
        },
      ],
      alerts: [
        { severity: 'critical', text: '"Gimbal Stabilizer" not returned since 05 Sep' },
        { severity: 'warning', text: '3 items due for return today' },
        { severity: 'warning', text: 'Equipment conflict: "Wireless Mic Set" booked for two overlapping events' },
        { severity: 'critical', text: '2 items reported damaged this week' },
      ],

      // ================================================================
      // Fields below back the new storeLayout bento grid. storeRequirements
      // and storeReturnStats are kept live via applyStoreDashboardData()
      // (the same equipment_availability / upcoming_equipment_requirements
      // / equipment_return_tracking widgets that already feed the legacy
      // dept.tables/miniStats above); storeConflicts has no equivalent
      // field in getStoreDashboard yet, so it stays a default until a
      // live endpoint exists — same pattern as dept.pipeline elsewhere.
      // ================================================================
      storeAvailability: { total: 340, available: 210, allocated: 96, inTransit: 24, maintenanceDamaged: 4, missing: 2 },
      storeAvailabilityLegend: [
        { label: 'Available', value: 210, color: 'bar-green' },
        { label: 'Allocated', value: 96, color: 'bar-blue' },
        { label: 'In Transit', value: 24, color: 'bar-violet' },
        { label: 'Maintenance / Damaged', value: 4, color: 'bar-amber' },
        { label: 'Missing', value: 2, color: 'bar-red' },
      ],
      storeAvailabilityChartOption: {
        tooltip: { trigger: 'item', confine: true },
        legend: { show: false },
        series: [
          {
            type: 'pie',
            radius: ['62%', '85%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            emphasis: { scale: true, scaleSize: 6, label: { show: false } },
            data: [
              { value: 210, name: 'Available', itemStyle: { color: '#22c55e' } },
              { value: 96, name: 'Allocated', itemStyle: { color: '#38bdf8' } },
              { value: 24, name: 'In Transit', itemStyle: { color: '#7c3aed' } },
              { value: 4, name: 'Maintenance / Damaged', itemStyle: { color: '#f59e0b' } },
              { value: 2, name: 'Missing', itemStyle: { color: '#ef4444' } },
            ],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'center',
          style: {
            text: '{label|Total Equipment}\n{value|340}',
            textAlign: 'center',
            rich: {
              label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
              value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
            },
          },
        },
      },

      storeRequirements: [
        { event: 'Patel Wedding', date: '12 Sep 2026', equipment: 'LED Wall Panel Set', qty: 2, readiness: 'Ready' },
        { event: 'Joshi Reception', date: '18 Sep 2026', equipment: 'Wireless Mic Set', qty: 4, readiness: 'Pending' },
        { event: 'TCS Corporate Meet', date: '24 Sep 2026', equipment: 'Stage Lighting Rig', qty: 1, readiness: 'Ready' },
      ],

      storeReturnStats: { dueToday: 1, overdue: 1, returned: 1, pendingReturn: 2 },

      storeConflicts: [
        { equipment: 'Camera A', text: '2 events require the same equipment', severity: 'warning' },
        { equipment: 'LED Screen', text: '1 event conflict', severity: 'warning' },
        { equipment: 'Microphone', text: 'Unavailable', severity: 'critical' },
      ],

      storeAttention: [
        { icon: 'pi-exclamation-circle', severity: 'critical', title: '1 item overdue for return', subtitle: '"Gimbal Stabilizer" — not returned since 05 Sep' },
        { icon: 'pi-clock', severity: 'warning', title: '1 item due for return today', subtitle: '"Drone Kit" — "Rao Birthday"' },
        { icon: 'pi-times-circle', severity: 'critical', title: '4 items reported damaged', subtitle: 'Needs inspection before reallocation' },
        { icon: 'pi-question-circle', severity: 'critical', title: '2 items missing', subtitle: 'Last known allocation not confirmed' },
      ],
    },

    'video data department': {
      title: 'Video Data Dashboard',
      // This org's "Video Data" department is, functionally, the video
      // editing team — there is no separate "Video Editing" department
      // in real use, so this entry gets the same production/review
      // command-center bento layout as 'video editing department' below
      // (videoEditingLayout), live-wired to the same
      // api/dashboard/getEditingDashboard call's res.video half. See
      // fetchEditingDashboardData()/applyVideoEditingDashboardData().
      // The old raw-data-receipt pipeline this department previously
      // showed (videoDataLayout, with its own Processing Pipeline/
      // Event-wise Data Status/handover queues) is no longer used here.
      subtitle: 'Production, review, corrections & delivery',
      icon: 'pi-video',
      videoEditingLayout: true,
      apiKey: 'editing',
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 36, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 7, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 2, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 6, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 4, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 24, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 3, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 1, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'done' },
        { label: 'Equipment', state: 'done' },
        { label: 'Onsite', state: 'done' },
        { label: 'Editing', state: 'active' },
        { label: 'Payment', state: 'pending' },
        { label: 'Closure', state: 'pending' },
      ],
      // Fields below match 'video editing department's defaults exactly
      // (same live shape), so a load failure falls back to on-theme
      // placeholder content instead of the old raw-data-pipeline copy.
      kpis: [
        { label: 'Videos Pending', value: 18, icon: 'pi-video', color: 'kpi-violet', trend: '+16%' },
        { label: 'Editing In Progress', value: 10, icon: 'pi-spinner', color: 'kpi-blue', trend: '+9%' },
        { label: 'Review Pending', value: 7, icon: 'pi-eye', color: 'kpi-amber', trend: '+12%' },
        { label: 'Corrections Pending', value: 5, icon: 'pi-refresh', color: 'kpi-amber', trend: '+6%' },
        { label: 'Completed', value: 46, icon: 'pi-check-circle', color: 'kpi-green', trend: '+10%' },
        { label: 'Delivered', value: 41, icon: 'pi-send', color: 'kpi-green', trend: '+8%' },
        { label: 'Overdue', value: 4, icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '+4%' },
        { label: 'Due Today', value: 3, icon: 'pi-calendar', color: 'kpi-orange', trend: '+6%' },
      ],
      pipeline: {
        title: 'Production Pipeline',
        stages: [
          { label: 'Data Received', state: 'done' },
          { label: 'Editing', state: 'active' },
          { label: 'Internal Review', state: 'pending' },
          { label: 'Client / Team Review', state: 'pending' },
          { label: 'Corrections', state: 'pending' },
          { label: 'Final Video', state: 'pending' },
          { label: 'Delivered', state: 'pending' },
        ],
      },
      miniStats: [],
      tables: [
        {
          title: 'Editor Workload',
          columns: ['Editor', 'Assigned', 'In Progress', 'Completed', 'Pending', 'Rejected'],
          avatarColumn: 0,
          rows: [
            ['Karan Mehta', '22', '4', '15', '2', '1'],
            ['Priya Nair', '22', '3', '14', '3', '2'],
            ['Owais Shaikh', '24', '3', '17', '2', '2'],
          ],
        },
      ],
      alerts: [
        { severity: 'critical', text: 'Editing overdue for "Patel Wedding" highlight reel' },
        { severity: 'warning', text: '7 videos pending internal/client review' },
        { severity: 'warning', text: '5 videos have pending corrections' },
        { severity: 'warning', text: 'Delivery deadline approaching for "TCS Corporate Meet"' },
      ],

      // ================================================================
      // Fields below back the videoEditingLayout bento grid's Bottleneck
      // Analysis chart — the same 4 stage counts already shown in
      // dept.kpis above, just reshaped for a horizontal bar. Kept in
      // sync with 'video editing department's own defaults above.
      // ================================================================
      videoEditingBottleneckChartOption: {
        tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
        grid: { left: 6, right: 28, top: 10, bottom: 10, containLabel: true },
        xAxis: {
          type: 'value',
          splitLine: { lineStyle: { color: '#f1f5f9' } },
          axisLabel: { color: '#9ca3af', fontSize: 10 },
        },
        yAxis: {
          type: 'category',
          data: ['Corrections Pending', 'Review Pending', 'Editing In Progress', 'Videos Pending'],
          axisLine: { lineStyle: { color: '#e5e7eb' } },
          axisTick: { show: false },
          axisLabel: { color: '#6b7280', fontSize: 11 },
        },
        series: [
          {
            type: 'bar',
            barMaxWidth: 18,
            data: [5, 7, 10, 18],
            itemStyle: { color: '#7c3aed', borderRadius: [0, 4, 4, 0] },
            label: { show: true, position: 'right', color: '#4b5563', fontSize: 11, fontWeight: 700 },
          },
        ],
      },
      // Demo-data default for the "no data" placeholder check — matches
      // the 4 categories in videoEditingBottleneckChartOption above.
      videoEditingBottleneckCount: 4,
    },

    'photo editing department': {
      title: 'Photo Editing Dashboard',
      subtitle: 'Editing workload, deadlines, QC & delivery',
      icon: 'pi-images',
      // Photo Editing gets its own creative-production bento layout (the
      // Workflow pipeline as the hero widget, the Priority Queue mini-
      // stats, Editor Workload bars, the Event Production Status table
      // and a QC Pending queue) instead of the generic mini-stat/table
      // widgets every unmapped department still falls back to.
      photoEditingLayout: true,
      // Live-wired to api/dashboard/getEditingDashboard (shared with
      // Video Editing — the same call returns both res.photo and
      // res.video) — see dispatchActiveDashboardFetch()/
      // fetchEditingDashboardData()/applyPhotoEditingDashboardData().
      // The Workflow pipeline hero has no equivalent field in that
      // response, so it stays demo-default.
      apiKey: 'editing',
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 41, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 6, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 3, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 9, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 7, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 25, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 4, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 1, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'done' },
        { label: 'Equipment', state: 'done' },
        { label: 'Onsite', state: 'done' },
        { label: 'Editing', state: 'active' },
        { label: 'Payment', state: 'pending' },
        { label: 'Closure', state: 'pending' },
      ],
      kpis: [
        { label: 'Total Jobs', value: 64, icon: 'pi-images', color: 'kpi-violet', trend: '+10%' },
        { label: 'New Jobs', value: 8, icon: 'pi-plus-circle', color: 'kpi-blue', trend: '+5%' },
        { label: 'Pending Editing', value: 15, icon: 'pi-clock', color: 'kpi-amber', trend: '+9%' },
        { label: 'In Progress', value: 12, icon: 'pi-spinner', color: 'kpi-blue', trend: '+2%' },
        { label: 'QC Pending', value: 6, icon: 'pi-search', color: 'kpi-amber', trend: '+14%' },
        { label: 'Completed', value: 39, icon: 'pi-check-circle', color: 'kpi-green', trend: '+8%' },
        { label: 'Overdue', value: 3, icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '+11%' },
        { label: 'Due Today', value: 4, icon: 'pi-calendar', color: 'kpi-orange', trend: '+7%' },
      ],
      pipeline: {
        title: 'Workflow',
        stages: [
          { label: 'Photos Received', state: 'done' },
          { label: 'Editing', state: 'active' },
          { label: 'QC', state: 'pending' },
          { label: 'Completed', state: 'pending' },
          { label: 'Delivery', state: 'pending' },
        ],
      },
      miniStats: [
        {
          title: 'Priority Queue',
          items: [
            { label: 'Overdue', value: 3, color: 'bar-red' },
            { label: 'Due Today', value: 4, color: 'bar-amber' },
            { label: 'Due Tomorrow', value: 5, color: 'bar-blue' },
            { label: 'Upcoming', value: 18, color: 'bar-green' },
          ],
        },
      ],
      tables: [
        {
          title: 'Editor Workload',
          columns: ['Editor', 'Assigned', 'In Progress', 'Completed', 'Pending'],
          avatarColumn: 0,
          rows: [
            ['Rahul Verma', '18', '5', '11', '2'],
            ['Sneha Kulkarni', '16', '4', '10', '2'],
            ['Amit Rane', '14', '3', '9', '2'],
          ],
        },
      ],
      alerts: [
        { severity: 'critical', text: 'Editing overdue for "Deshmukh Sangeet" album' },
        { severity: 'warning', text: '6 jobs awaiting QC' },
        { severity: 'warning', text: 'Delivery deadline approaching for "Joshi Reception"' },
        { severity: 'critical', text: '"Kulkarni Anniversary" job is unassigned' },
      ],

      // ================================================================
      // Fields below back the new photoEditingLayout bento grid — the
      // one queue widget that doesn't already have an equivalent list
      // above. Same {icon, severity, title, subtitle} shape as Store's
      // storeAttention/storeConflicts so it renders through the shared
      // .ops-queue-* markup unchanged.
      // ================================================================
      photoEditingQcPending: [
        { icon: 'pi-search', severity: 'warning', title: '"Deshmukh Sangeet" album — awaiting QC', subtitle: 'Assigned to Rahul Verma' },
        { icon: 'pi-search', severity: 'warning', title: '"Joshi Reception" album — awaiting QC', subtitle: 'Assigned to Sneha Kulkarni' },
      ],
    },

    'video editing department': {
      title: 'Video Editing Dashboard',
      subtitle: 'Production, review, corrections & delivery',
      icon: 'pi-video',
      // Video Editing gets its own production/review command-center
      // bento layout (the Production Pipeline as the hero widget, a
      // Deadline Tracking mini-stat row, the Editor Workload table, a
      // Review & Corrections Queue, and a Bottleneck Analysis chart)
      // instead of the generic mini-stat/table widgets every unmapped
      // department still falls back to.
      videoEditingLayout: true,
      // Live-wired to api/dashboard/getEditingDashboard (shared with
      // Photo Editing — the same call returns both res.photo and
      // res.video) — see dispatchActiveDashboardFetch()/
      // fetchEditingDashboardData()/applyVideoEditingDashboardData().
      apiKey: 'editing',
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 38, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 5, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 2, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 10, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 6, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 21, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 5, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 1, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'done' },
        { label: 'Equipment', state: 'done' },
        { label: 'Onsite', state: 'done' },
        { label: 'Editing', state: 'active' },
        { label: 'Payment', state: 'pending' },
        { label: 'Closure', state: 'pending' },
      ],
      kpis: [
        { label: 'Videos Pending', value: 18, icon: 'pi-video', color: 'kpi-violet', trend: '+16%' },
        { label: 'Editing In Progress', value: 10, icon: 'pi-spinner', color: 'kpi-blue', trend: '+9%' },
        { label: 'Review Pending', value: 7, icon: 'pi-eye', color: 'kpi-amber', trend: '+12%' },
        { label: 'Corrections Pending', value: 5, icon: 'pi-refresh', color: 'kpi-amber', trend: '+6%' },
        { label: 'Completed', value: 46, icon: 'pi-check-circle', color: 'kpi-green', trend: '+10%' },
        { label: 'Delivered', value: 41, icon: 'pi-send', color: 'kpi-green', trend: '+8%' },
        { label: 'Overdue', value: 4, icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '+4%' },
        { label: 'Due Today', value: 3, icon: 'pi-calendar', color: 'kpi-orange', trend: '+6%' },
      ],
      pipeline: {
        title: 'Production Pipeline',
        stages: [
          { label: 'Data Received', state: 'done' },
          { label: 'Editing', state: 'active' },
          { label: 'Internal Review', state: 'pending' },
          { label: 'Client / Team Review', state: 'pending' },
          { label: 'Corrections', state: 'pending' },
          { label: 'Final Video', state: 'pending' },
          { label: 'Delivered', state: 'pending' },
        ],
      },
      miniStats: [],
      tables: [
        {
          title: 'Editor Workload & Review Queue',
          columns: ['Editor', 'In Progress', 'Review', 'Corrections', 'Completed'],
          avatarColumn: 0,
          rows: [
            ['Karan Mehta', '4', '2', '1', '15'],
            ['Priya Nair', '3', '3', '2', '14'],
            ['Owais Shaikh', '3', '2', '2', '17'],
          ],
        },
      ],
      alerts: [
        { severity: 'critical', text: 'Editing overdue for "Patel Wedding" highlight reel' },
        { severity: 'warning', text: '7 videos pending internal/client review' },
        { severity: 'warning', text: '5 videos have pending corrections' },
        { severity: 'warning', text: 'Delivery deadline approaching for "TCS Corporate Meet"' },
      ],

      // ================================================================
      // Fields below back the new videoEditingLayout bento grid's
      // Bottleneck Analysis chart — the same 4 stage counts already
      // shown in dept.kpis above (Videos Pending/Editing In Progress/
      // Review Pending/Corrections Pending), just reshaped for a
      // horizontal bar instead of invented from scratch.
      // ================================================================
      videoEditingBottleneckChartOption: {
        tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
        grid: { left: 6, right: 28, top: 10, bottom: 10, containLabel: true },
        xAxis: {
          type: 'value',
          splitLine: { lineStyle: { color: '#f1f5f9' } },
          axisLabel: { color: '#9ca3af', fontSize: 10 },
        },
        yAxis: {
          type: 'category',
          data: ['Corrections Pending', 'Review Pending', 'Editing In Progress', 'Videos Pending'],
          axisLine: { lineStyle: { color: '#e5e7eb' } },
          axisTick: { show: false },
          axisLabel: { color: '#6b7280', fontSize: 11 },
        },
        series: [
          {
            type: 'bar',
            barMaxWidth: 18,
            data: [5, 7, 10, 18],
            itemStyle: { color: '#7c3aed', borderRadius: [0, 4, 4, 0] },
            label: { show: true, position: 'right', color: '#4b5563', fontSize: 11, fontWeight: 700 },
          },
        ],
      },
      // Demo-data default for the "no data" placeholder check — matches
      // the 4 categories in videoEditingBottleneckChartOption above.
      videoEditingBottleneckCount: 4,
    },

    'social media department': {
      title: 'Social Media Dashboard',
      subtitle: 'Enquiries, lead sources & conversion tracking',
      icon: 'pi-share-alt',
      // Live-wired to api/dashboard/getSocialMediaDashboard — see
      // dispatchActiveDashboardFetch()/fetchSocialMediaDashboardData().
      apiKey: 'socialMedia',
      // Social Media gets its own enquiry/lead-source analytics bento
      // layout (an Enquiry Source Trend chart, a Source Performance
      // table, an Enquiry Source Breakdown donut and an Upcoming Events
      // table) instead of the generic mini-stat/table widgets every
      // unmapped department still falls back to. Every field below is
      // kept live by applySocialMediaDashboardData().
      socialMediaLayout: true,
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 33, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 6, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 2, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 5, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 4, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 22, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 2, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 0, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'done' },
        { label: 'Equipment', state: 'done' },
        { label: 'Onsite', state: 'done' },
        { label: 'Editing', state: 'done' },
        { label: 'Payment', state: 'done' },
        { label: 'Closure', state: 'active' },
      ],
      kpis: [
        { label: 'Upcoming Events', value: 22, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Total Enquiries', value: 48, icon: 'pi-inbox', color: 'kpi-blue' },
        { label: 'Confirmed Enquiries', value: 31, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Conversion %', value: '65%', icon: 'pi-percentage', color: 'kpi-amber' },
        { label: 'Instagram Enquiries', value: 19, icon: 'pi-instagram', color: 'kpi-violet' },
        { label: 'Website Enquiries', value: 14, icon: 'pi-globe', color: 'kpi-blue' },
        { label: 'Reference Enquiries', value: 9, icon: 'pi-users', color: 'kpi-orange' },
        { label: 'Events from Instagram', value: 12, icon: 'pi-bolt', color: 'kpi-green' },
      ],

      // ================================================================
      // Fields below back the socialMediaLayout bento grid's four
      // widgets, kept live by applySocialMediaDashboardData() below.
      // ================================================================
      socialMediaTrendChartOption: {
        tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
        legend: { data: ['Instagram', 'Website', 'Reference'], top: 0, right: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 11, color: '#6b7280' } },
        grid: { left: 6, right: 6, top: 34, bottom: 10, containLabel: true },
        xAxis: { type: 'category', data: ['Apr', 'May', 'Jun', 'Jul', 'Aug'], axisLine: { lineStyle: { color: '#e5e7eb' } }, axisTick: { show: false }, axisLabel: { color: '#6b7280', fontSize: 10 } },
        yAxis: { type: 'value', splitLine: { lineStyle: { color: '#f1f5f9' } }, axisLabel: { color: '#9ca3af', fontSize: 10 } },
        series: [
          { name: 'Instagram', type: 'bar', stack: 'total', barMaxWidth: 28, data: [4, 6, 5, 7, 6], itemStyle: { color: '#7c3aed' } },
          { name: 'Website', type: 'bar', stack: 'total', barMaxWidth: 28, data: [3, 4, 3, 5, 4], itemStyle: { color: '#38bdf8' } },
          { name: 'Reference', type: 'bar', stack: 'total', barMaxWidth: 28, data: [2, 2, 3, 2, 3], itemStyle: { color: '#22c55e', borderRadius: [4, 4, 0, 0] } },
        ],
      },
      socialMediaTrendCount: 15,
      socialMediaSourcePerformance: [
        { source: 'Instagram', enquiries: 19, confirmed: 13, conversion: '68%' },
        { source: 'Website', enquiries: 14, confirmed: 9, conversion: '64%' },
        { source: 'Reference', enquiries: 9, confirmed: 6, conversion: '67%' },
        { source: 'Walk-in', enquiries: 6, confirmed: 3, conversion: '50%' },
      ],
      socialMediaSourceBreakdownTotal: 48,
      socialMediaSourceBreakdownLegend: [
        { label: 'Instagram', value: 19, color: 'bar-violet' },
        { label: 'Website', value: 14, color: 'bar-blue' },
        { label: 'Reference', value: 9, color: 'bar-green' },
        { label: 'Walk-in', value: 6, color: 'bar-amber' },
      ],
      socialMediaSourceBreakdownChartOption: {
        tooltip: { trigger: 'item', confine: true },
        legend: { show: false },
        series: [
          {
            type: 'pie',
            radius: ['62%', '85%'],
            avoidLabelOverlap: true,
            itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            emphasis: { scale: true, scaleSize: 6, label: { show: false } },
            data: [
              { value: 19, name: 'Instagram', itemStyle: { color: '#7c3aed' } },
              { value: 14, name: 'Website', itemStyle: { color: '#38bdf8' } },
              { value: 9, name: 'Reference', itemStyle: { color: '#22c55e' } },
              { value: 6, name: 'Walk-in', itemStyle: { color: '#f59e0b' } },
            ],
          },
        ],
        graphic: {
          type: 'text',
          left: 'center',
          top: 'center',
          style: {
            text: '{label|Total Events}\n{value|48}',
            textAlign: 'center',
            rich: {
              label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
              value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
            },
          },
        },
      },
      socialMediaUpcomingEvents: [
        { event: 'Patel Wedding', date: '20 Sep 2026', source: 'Instagram' },
        { event: 'Joshi Reception', date: '22 Sep 2026', source: 'Website' },
        { event: 'TCS Corporate Meet', date: '25 Sep 2026', source: 'Reference' },
      ],
    },

    'office assistant department': {
      title: 'Office Assistant Dashboard',
      subtitle: 'Daily coordination, follow-ups & administrative tasks',
      icon: 'pi-clipboard',
      // Office Assistant gets its own daily-coordination bento layout
      // (Today's Schedule as a timeline hero, Pending Actions by
      // Department as workload bars, a Follow-up Dashboard, an Upcoming
      // Event Coordination table and an Overdue Administrative Tasks
      // queue) instead of the generic mini-stat/table widgets every
      // unmapped department still falls back to. Live-wired to
      // POST api/dashboard/getOfficeAssistantDashboard — see
      // dispatchActiveDashboardFetch()/fetchOfficeAssistantDashboardData().
      // The fields below are the initial/demo defaults shown for an
      // instant before the live response replaces them (and as a
      // fallback if the request errors).
      officeAssistantLayout: true,
      apiKey: 'officeAssistant',
      // ---- Common EMS dashboard structure (shared across all depts) ----
      commonKpis: [
        { label: 'Total Events', value: 29, icon: 'pi-calendar', color: 'kpi-violet' },
        { label: 'Upcoming Events', value: 4, icon: 'pi-clock', color: 'kpi-blue' },
        { label: "Today's Events", value: 3, icon: 'pi-calendar-plus', color: 'kpi-orange' },
        { label: 'In Progress', value: 4, icon: 'pi-spinner', color: 'kpi-blue' },
        { label: 'Pending', value: 6, icon: 'pi-hourglass', color: 'kpi-amber' },
        { label: 'Completed', value: 19, icon: 'pi-check-circle', color: 'kpi-green' },
        { label: 'Overdue', value: 2, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
        { label: 'Cancelled', value: 0, icon: 'pi-times-circle', color: 'kpi-gray' },
      ],
      lifecycleStages: [
        { label: 'Event', state: 'done' },
        { label: 'Checklist', state: 'done' },
        { label: 'Team', state: 'active' },
        { label: 'Equipment', state: 'pending' },
        { label: 'Onsite', state: 'pending' },
        { label: 'Editing', state: 'pending' },
        { label: 'Payment', state: 'pending' },
        { label: 'Closure', state: 'pending' },
      ],
      kpis: [
        { label: "Today's Events", value: 3, icon: 'pi-calendar', color: 'kpi-violet', trend: '+5%' },
        { label: 'Upcoming Events', value: 22, icon: 'pi-calendar-plus', color: 'kpi-blue', trend: '+6%' },
        { label: 'Pending Tasks', value: 11, icon: 'pi-list', color: 'kpi-amber', trend: '+9%' },
        { label: 'Tasks Due Today', value: 5, icon: 'pi-clock', color: 'kpi-orange', trend: '+3%' },
        { label: 'Overdue Tasks', value: 2, icon: 'pi-exclamation-triangle', color: 'kpi-red', trend: '+22%' },
        { label: 'Follow-ups', value: 7, icon: 'pi-reply', color: 'kpi-blue', trend: '+11%' },
        { label: 'Completed Tasks', value: 34, icon: 'pi-check-circle', color: 'kpi-green', trend: '+4%' },
      ],
      pipeline: null,
      miniStats: [],
      tables: [
        {
          title: "Today's Schedule",
          columns: ['Time', 'Event', 'Task'],
          rows: [
            ['9:30 AM', 'Patel Wedding', 'Confirm venue setup with vendor'],
            ['1:00 PM', 'TCS Corporate Meet', 'Share updated guest list'],
            ['4:30 PM', 'Joshi Reception', 'Follow up on catering advance'],
          ],
        },
        {
          title: 'Pending Actions by Department',
          columns: ['Department', 'Pending Actions'],
          rows: [
            ['HR', '3'],
            ['Accounts', '4'],
            ['Store', '2'],
            ['Editing', '2'],
          ],
        },
      ],
      alerts: [
        { severity: 'critical', text: '2 administrative tasks are overdue' },
        { severity: 'warning', text: '5 tasks are due today' },
        { severity: 'info', text: '7 follow-ups pending across departments' },
      ],

      // ================================================================
      // Fields below back the officeAssistantLayout bento grid's three
      // widgets that don't already have an equivalent field above — kept
      // live by applyOfficeAssistantDashboardData() (see the comment on
      // officeAssistantLayout). Demo default: officeAssistantFollowUp
      // reuses the exact same 4 counts already shown in dept.kpis
      // (Follow-ups/Tasks Due Today/Overdue Tasks/Completed Tasks), just
      // reshaped for the mini-stat grid instead of invented from scratch.
      // ================================================================
      officeAssistantFollowUp: [
        { icon: 'pi-exclamation-circle', severity: 'critical', title: 'Patel Wedding — enquiry follow-up', subtitle: '08 Sep 2026, 11:00 AM · Confirm final guest count', overdue: true },
        { icon: 'pi-clock', severity: 'info', title: 'TCS Corporate Meet — enquiry follow-up', subtitle: '12 Sep 2026, 3:30 PM · Share revised quotation', overdue: false },
      ],
      officeAssistantEventCoordination: {
        columns: ['Event', 'Date', 'Coordination Status'],
        chipColumn: 2,
        rows: [
          ['TCS Corporate Meet', '24 Sep 2026', 'On Track'],
          ['Joshi Reception', '18 Sep 2026', 'Action Required'],
          ['Rao Birthday', '10 Sep 2026', 'Pending'],
        ],
      },
      officeAssistantOverdueTasks: [
        { icon: 'pi-exclamation-triangle', severity: 'critical', title: 'Vendor payment confirmation overdue — "Patel Wedding"', subtitle: 'Due 2 days ago' },
        { icon: 'pi-exclamation-triangle', severity: 'critical', title: 'Guest list finalization overdue — "TCS Corporate Meet"', subtitle: 'Due 1 day ago' },
      ],
    },
  };

  // Reads the signed-in user's department_name straight out of localStorage
  // (exactly what's saved at login — same field the sidebar uses) and looks
  // it up directly against `departmentDashboards`, keyed by the exact
  // department names stored in the department-management table (matched
  // case/whitespace-insensitively). "Managing Director" and any department
  // not present below fall back to the existing admin dashboard — untouched.
  detectDepartmentDashboard() {
    if (!this.isBrowser) return;

    let departmentName = '';
    let roleName = '';

    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      departmentName = (user?.department_name || '').trim().toLowerCase();
      roleName = (user?.rolename || '').trim().toLowerCase();
    } catch {
      departmentName = '';
      roleName = '';
    }

    // 'Office Assistant' is accepted with or without the "Department" suffix,
    // in case it's stored either way.
    if (departmentName === 'office assistant') {
      departmentName = 'office assistant department';
    }

    // Admin-role users always land on the existing Admin Dashboard
    // (showAdminDashboard below), regardless of their department_name —
    // e.g. an Admin user whose department_name happens to be "Accounts
    // Department" must not be routed into the Accounts Department bento
    // layout. This only changes dashboard *selection*; the Admin
    // Dashboard's markup/styling/APIs are completely untouched (see the
    // "ADMIN / MANAGING DIRECTOR DASHBOARD" block at the top of
    // dashboard.component.html).
    this.activeDepartmentDashboard =
      roleName === 'admin' ? null : this.departmentDashboards[departmentName] || null;

    if (this.activeDepartmentDashboard) {
      // Department + Client dropdown data is reused master data (Department
      // Management / Clients APIs) — load it once so the filter toolbar's
      // dropdowns are populated regardless of which department is active.
      this.loadDepartmentOptions();
      this.loadClientOptions();
    }

    // Managing Director dashboard is wired to a live API (the rest still
    // use static placeholder data until their endpoints are ready).
    if (this.activeDepartmentDashboard?.mdLayout) {
      this.fetchMDDashboardData();
    } else {
      this.dispatchActiveDashboardFetch();
    }
  }

  // ================================================================
  // Managing Director dashboard — live data.
  // POST api/dashboard/getMDDashboard, then map the response onto the
  // exact same `activeDepartmentDashboard` fields the MD bento-grid
  // template already reads (kpis, commonKpis, eventStatus*, department
  // Performance chart, payment*, and the "Events Requiring Attention"
  // table). MD Alerts and the Event Lifecycle stepper aren't covered by
  // this endpoint yet, so they stay on their static placeholder data.
  // ================================================================
  fetchMDDashboardData() {
    if (!this.isBrowser) return;

    this.mdDashboardLoading = true;
    this.mdDashboardError = null;

    const payload = this.buildMDDashboardPayload();

    this.commonService.postData('api/dashboard/getMDDashboard', payload).subscribe({
      next: (res: any) => {
        this.mdDashboardLoading = false;

        if (res?.status && res?.kpis && res?.widgets) {
          this.applyMDDashboardData(res);
        } else {
          this.mdDashboardError = res?.message || 'Failed to load Managing Director dashboard.';
        }
      },
      error: (err: any) => {
        this.mdDashboardLoading = false;
        this.mdDashboardError =
          err?.error?.message || 'Failed to load Managing Director dashboard. Showing placeholder data.';

        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: this.mdDashboardError ?? undefined,
        });

        console.error(err);
      },
    });
  }

  // Builds the exact same request body shape the getMDDashboard API already
  // expects (date_from, date_to, upcoming_days, event_status, department_id,
  // customer_id, city) — only the values now come from the selected filters
  // instead of being hardcoded to null. `upcoming_days` is left as null: the
  // app has no UI control for it (per spec, none was added) and no existing
  // logic elsewhere sets it, so its previous behavior is left unchanged.
  //
  // NOTE on `event_status`: the filter UI keeps the app's existing display
  // labels (Upcoming/Ongoing/Completed/Overdue/Cancelled). The dashboard API
  // was specified with an uppercase enum example ("ONGOING"), so that's the
  // casing sent here — adjust EVENT_STATUS_API_MAP below if the backend
  // expects different values.
  //
  // NOTE on `eventDate`: kept as a real single-date picker per spec, but the
  // existing getMDDashboard payload has no field for it, so — since the API
  // structure must not change beyond these 7 fields — it isn't sent yet.
  private buildMDDashboardPayload() {
    const f = this.mdFilters;

    let dateFrom: string | null = null;
    let dateTo: string | null = null;
    if (f.dateRange && f.dateRange[0] && f.dateRange[1]) {
      // NOTE: intentionally NOT using the existing formatDate() helper here —
      // it does `date.toISOString()`, which converts to UTC first and shifts
      // the date back a day in timezones ahead of UTC (e.g. picking 1 Aug
      // local was being sent as "2026-07-31"). formatDateLocal() below reads
      // the calendar's local year/month/day directly, matching what the user
      // actually clicked. formatDate() itself is left untouched since it's
      // also used by the unrelated existing admin-dashboard date range.
      dateFrom = this.formatDateLocal(f.dateRange[0]);
      dateTo = this.formatDateLocal(f.dateRange[1]);
    }

    return {
      date_from: dateFrom,
      date_to: dateTo,
      upcoming_days: null,
      event_status: f.eventStatus ? this.EVENT_STATUS_API_MAP[f.eventStatus] || f.eventStatus.toUpperCase() : null,
      department_id: f.departmentId ?? null,
      customer_id: f.customerId ?? null,
      city: f.city ?? null,
    };
  }

  private readonly EVENT_STATUS_API_MAP: { [label: string]: string } = {
    Upcoming: 'UPCOMING',
    Ongoing: 'ONGOING',
    Completed: 'COMPLETED',
    Overdue: 'OVERDUE',
    Cancelled: 'CANCELLED',
  };

  // Formats a Date using its LOCAL year/month/day (no UTC conversion), so
  // the day the user actually clicked on the calendar is what gets sent.
  private formatDateLocal(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private applyMDDashboardData(res: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = res.kpis || {};
    const w = res.widgets || {};
    const statusOverview = w.event_status_overview || {};
    const deptPerf: any[] = Array.isArray(w.department_performance) ? w.department_performance : [];
    const payment = w.payment_overview || {};
    const attention: any[] = Array.isArray(w.events_requiring_attention) ? w.events_requiring_attention : [];

    // ---- KPI cards ----
    dept.kpis = [
      { label: 'Total Events Registered', value: k.total_events_registered ?? 0, icon: 'pi-calendar', color: 'kpi-violet' },
      { label: 'Upcoming Events', value: k.upcoming_events ?? 0, icon: 'pi-clock', color: 'kpi-blue' },
      { label: 'Ongoing Events', value: k.ongoing_events ?? 0, icon: 'pi-spinner', color: 'kpi-blue' },
      { label: 'Completed Events', value: k.completed_events ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Delivery Delayed Events', value: k.delivery_delayed_events ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-amber' },
      { label: 'Cancelled Events', value: k.cancelled_events ?? 0, icon: 'pi-times-circle', color: 'kpi-red' },
      { label: 'Payment Pending', value: this.formatINR(k.payment_pending_amount), icon: 'pi-wallet', color: 'kpi-amber' },
      { label: 'Events Requiring Urgent Attention', value: k.events_requiring_urgent_attention ?? 0, icon: 'pi-flag', color: 'kpi-red' },
    ];

    // ---- Common KPI snapshot ---- ("Pending" isn't returned directly by
    // this endpoint, so it's derived from the totals it does return.)
    const pendingCount = Math.max(
      (k.total_events_registered ?? 0) -
        (k.upcoming_events ?? 0) -
        (k.ongoing_events ?? 0) -
        (k.completed_events ?? 0) -
        (k.cancelled_events ?? 0),
      0,
    );
    dept.commonKpis = [
      { label: 'Total Events', value: k.total_events_registered ?? 0, icon: 'pi-calendar', color: 'kpi-violet' },
      { label: 'Upcoming Events', value: k.upcoming_events ?? 0, icon: 'pi-clock', color: 'kpi-blue' },
      { label: "Today's Events", value: k.todays_events ?? 0, icon: 'pi-calendar-plus', color: 'kpi-orange' },
      { label: 'In Progress', value: k.ongoing_events ?? 0, icon: 'pi-spinner', color: 'kpi-blue' },
      { label: 'Pending', value: pendingCount, icon: 'pi-hourglass', color: 'kpi-amber' },
      { label: 'Completed', value: k.completed_events ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Overdue', value: k.delivery_delayed_events ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
      { label: 'Cancelled', value: k.cancelled_events ?? 0, icon: 'pi-times-circle', color: 'kpi-gray' },
    ];

    // ---- Event Status Overview (donut + legend) ----
    dept.eventStatusTotal = statusOverview.total_events ?? 0;
    dept.eventStatusLegend = [
      { label: 'Total', value: statusOverview.total_events ?? 0, color: 'bar-violet' },
      { label: 'Upcoming', value: statusOverview.upcoming_events ?? 0, color: 'bar-blue' },
      { label: 'Ongoing', value: statusOverview.ongoing_events ?? 0, color: 'bar-violet' },
      { label: 'Completed', value: statusOverview.completed_events ?? 0, color: 'bar-green' },
      { label: 'Delayed', value: statusOverview.delayed_events ?? 0, color: 'bar-amber' },
      { label: 'Cancelled', value: statusOverview.cancelled_events ?? 0, color: 'bar-red' },
    ];
    dept.eventStatusChartOption = {
      tooltip: { trigger: 'item', confine: true },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['62%', '85%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 6, label: { show: false } },
          data: [
            { value: statusOverview.upcoming_events ?? 0, name: 'Upcoming', itemStyle: { color: '#38bdf8' } },
            { value: statusOverview.ongoing_events ?? 0, name: 'Ongoing', itemStyle: { color: '#7c3aed' } },
            { value: statusOverview.completed_events ?? 0, name: 'Completed', itemStyle: { color: '#22c55e' } },
            { value: statusOverview.delayed_events ?? 0, name: 'Delayed', itemStyle: { color: '#f59e0b' } },
            { value: statusOverview.cancelled_events ?? 0, name: 'Cancelled', itemStyle: { color: '#ef4444' } },
          ],
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `{label|Total Events}\n{value|${statusOverview.total_events ?? 0}}`,
          textAlign: 'center',
          rich: {
            label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
            value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
          },
        },
      },
    };

    // ---- Department Performance (stacked bar) — categories come     ----
    // ---- straight from the API response, not a fixed department list ----
    dept.departmentPerformanceChartOption = {
      tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
      legend: {
        data: ['Pending', 'In Progress', 'Completed'],
        top: 0,
        right: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: '#6b7280' },
      },
      grid: { left: 6, right: 6, top: 34, bottom: 10, containLabel: true },
      xAxis: {
        type: 'category',
        data: deptPerf.map((d) => d.department_name || '—'),
        axisLine: { lineStyle: { color: '#e5e7eb' } },
        axisTick: { show: false },
        axisLabel: { color: '#6b7280', fontSize: 10, interval: 0, rotate: 30 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#9ca3af', fontSize: 10 },
      },
      series: [
        {
          name: 'Pending',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 22,
          data: deptPerf.map((d) => d.pending ?? 0),
          itemStyle: { color: '#f59e0b' },
        },
        {
          name: 'In Progress',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 22,
          data: deptPerf.map((d) => d.in_progress ?? 0),
          itemStyle: { color: '#38bdf8' },
        },
        {
          name: 'Completed',
          type: 'bar',
          stack: 'total',
          barMaxWidth: 22,
          data: deptPerf.map((d) => d.completed ?? 0),
          itemStyle: { color: '#22c55e', borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
    // Lets the template show a "no data" placeholder instead of an empty
    // set of axes/bars when the API returns no per-department rows.
    dept.departmentPerformanceCount = deptPerf.length;

    // ---- Payment Overview (stat list + donut) ----
    const totalValue = payment.total_event_value ?? 0;
    const received = payment.received_amount ?? 0;
    const pending = payment.pending_amount ?? 0;
    const overdue = payment.overdue_amount ?? 0;
    const pct = (n: number) => (totalValue > 0 ? Math.round((n / totalValue) * 100) : 0);
    // Lets the template show a "no data" placeholder instead of an empty
    // donut ring when there's no payment data at all for the period.
    dept.paymentTotalValue = totalValue;

    dept.paymentSummary = [
      { label: 'Total Event Value', value: this.formatINR(totalValue) },
      { label: 'Received Amount', value: this.formatINR(received), color: 'text-green' },
      { label: 'Pending Amount', value: this.formatINR(pending), color: 'text-amber' },
      { label: 'Overdue Amount', value: this.formatINR(overdue), color: 'text-red' },
    ];
    dept.paymentChartOption = {
      tooltip: { trigger: 'item', confine: true },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['62%', '85%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 6, label: { show: false } },
          data: [
            { value: received, name: 'Received', itemStyle: { color: '#22c55e' } },
            { value: pending, name: 'Pending', itemStyle: { color: '#38bdf8' } },
            { value: overdue, name: 'Overdue', itemStyle: { color: '#f59e0b' } },
          ],
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `{label|Total Value}\n{value|${this.formatCompactINR(totalValue)}}`,
          textAlign: 'center',
          rich: {
            label: { fontSize: 10, fill: '#9ca3af', lineHeight: 16 },
            value: { fontSize: 16, fontWeight: 'bold', fill: '#1f2937', lineHeight: 20 },
          },
        },
      },
    };
    dept.paymentLegend = [
      { label: 'Received', value: pct(received) + '%', color: 'bar-green' },
      { label: 'Pending', value: pct(pending) + '%', color: 'bar-blue' },
      { label: 'Overdue', value: pct(overdue) + '%', color: 'bar-amber' },
    ];

    // ---- Events Requiring Attention ----
    dept.tables = [
      {
        title: 'Events Requiring Attention',
        columns: ['Event', 'Issue', 'Department'],
        chipColumn: 1,
        rows: attention.map((e) => [
          e.event_name || '—',
          e.issue || '—',
          e.responsible_department || 'Unassigned',
        ]),
      },
    ];
  }

  // ================================================================
  // Shared request-payload helpers for the newly-wired department
  // dashboards below. They all read from the same `mdFilters` state the
  // one shared Common Filters toolbar already writes to (Date Range,
  // Event Status, Department, Client, Location) — there's only ever one
  // toolbar visible at a time, for whichever department is active, so
  // reusing `mdFilters` avoids duplicating near-identical filter state
  // per department. MD's own buildMDDashboardPayload() is untouched;
  // these are new, separate helpers.
  // ================================================================

  // HR / Accounts / Store take a single `as_of_date` + `window_days`
  // instead of a date range — there's no separate UI control for
  // either, so `as_of_date` is the selected range's end date (or today,
  // if no range is set) and `window_days` is the range's span in days;
  // `defaultWindowDays` is used only when no range is selected, matching
  // each endpoint's own Postman example default (30 for HR/Accounts, 14
  // for Store).
  private buildAsOfDateWindow(defaultWindowDays: number): { as_of_date: string; window_days: number } {
    const f = this.mdFilters;
    if (f.dateRange && f.dateRange[0] && f.dateRange[1]) {
      const spanDays = Math.max(
        Math.round((f.dateRange[1].getTime() - f.dateRange[0].getTime()) / 86400000),
        1,
      );
      return { as_of_date: this.formatDateLocal(f.dateRange[1]), window_days: spanDays };
    }
    return { as_of_date: this.formatDateLocal(new Date()), window_days: defaultWindowDays };
  }

  // Sales / Social Media take date_from/date_to directly, same shape as
  // MD's own payload.
  private buildDateFromTo(): { date_from: string | null; date_to: string | null } {
    const f = this.mdFilters;
    if (f.dateRange && f.dateRange[0] && f.dateRange[1]) {
      return { date_from: this.formatDateLocal(f.dateRange[0]), date_to: this.formatDateLocal(f.dateRange[1]) };
    }
    return { date_from: null, date_to: null };
  }

  private mappedEventStatus(): string | null {
    const f = this.mdFilters;
    return f.eventStatus ? this.EVENT_STATUS_API_MAP[f.eventStatus] || f.eventStatus.toUpperCase() : null;
  }

  // ================================================================
  // HR Dashboard — POST api/dashboard/getHRDashboard. Response fields
  // below (kpis.total_employees, widgets.team_allocation_status, etc.)
  // are inferred from the endpoint's own request-body vocabulary
  // (snake_case, same convention as department_id/customer_id/
  // as_of_date/window_days) and the docx KPI/widget names, since the
  // Postman collection has no saved example response to confirm exact
  // field names against — see the integration report for the fields to
  // double check in the Network tab. Populates the exact same hrLayout
  // fields the bespoke HR template already reads (teamAllocation*,
  // pendingAcceptance, employeeUtilization*, utilizationRate,
  // resourceConflicts), replacing the static demo data those were built
  // with earlier.
  // ================================================================
  fetchHRDashboardData() {
    if (!this.isBrowser) return;
    this.hrDashboardLoading = true;
    this.hrDashboardError = null;

    const { as_of_date, window_days } = this.buildAsOfDateWindow(30);
    const payload = {
      as_of_date,
      window_days,
      department_id: this.mdFilters.departmentId ?? null,
      event_status: this.mappedEventStatus(),
      city: this.mdFilters.city ?? null,
      event_id: null,
    };

    this.commonService.postData('api/dashboard/getHRDashboard', payload).subscribe({
      next: (res: any) => {
        this.hrDashboardLoading = false;
        if (res?.status && res?.kpis && res?.widgets) {
          this.applyHRDashboardData(res);
        } else {
          this.hrDashboardError = res?.message || 'Failed to load HR dashboard.';
        }
      },
      error: (err: any) => {
        this.hrDashboardLoading = false;
        this.hrDashboardError = err?.error?.message || 'Failed to load HR dashboard. Showing placeholder data.';
        this.messageService.add({ severity: 'error', summary: 'Error', detail: this.hrDashboardError ?? undefined });
        console.error(err);
      },
    });
  }

  private applyHRDashboardData(res: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = res.kpis || {};
    const w = res.widgets || {};
    const alloc = w.team_allocation_status || {};
    const pending: any[] = Array.isArray(w.pending_acceptance) ? w.pending_acceptance : [];
    // employee_utilization is a per-employee roster (user_id, employee_name,
    // department_name, role_name, current_assignments, upcoming_assignments,
    // is_available) — not a pre-aggregated summary object. The donut/legend/
    // progress-bar totals below are derived from it; the roster itself is
    // also kept as-is for the new Employee Utilization roster table.
    const utilRoster: any[] = Array.isArray(w.employee_utilization) ? w.employee_utilization : [];
    const conflicts: any[] = Array.isArray(w.resource_conflict) ? w.resource_conflict : [];

    // ---- KPI cards (no `trend` — like MD, the endpoint has no
    // period-over-period comparison field, so the growth pill under
    // each card simply doesn't render, same as it doesn't for MD). ----
    dept.kpis = [
      { label: 'Total Employees', value: k.total_employees ?? 0, icon: 'pi-users', color: 'kpi-violet' },
      { label: 'Available Employees', value: k.available_employees ?? 0, icon: 'pi-user-plus', color: 'kpi-green' },
      { label: 'Allocated Employees', value: k.allocated_employees ?? 0, icon: 'pi-briefcase', color: 'kpi-blue' },
      { label: 'Employees on Events', value: k.employees_on_events ?? 0, icon: 'pi-map-marker', color: 'kpi-orange' },
      { label: 'Pending Team Acceptance', value: k.pending_team_acceptance ?? 0, icon: 'pi-clock', color: 'kpi-amber' },
      { label: 'Accepted Allocations', value: k.accepted_allocations ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Rejected Allocations', value: k.rejected_allocations ?? 0, icon: 'pi-times-circle', color: 'kpi-red' },
      { label: 'Unassigned Events', value: k.unassigned_events ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
    ];

    // ---- Team Allocation Status (donut + legend) ----
    const fully = alloc.fully_allocated ?? 0;
    const partial = alloc.partially_allocated ?? 0;
    const notAlloc = alloc.not_allocated ?? 0;
    const allocTotal = alloc.total_events ?? fully + partial + notAlloc;
    const allocPct = (n: number) => (allocTotal > 0 ? Math.round((n / allocTotal) * 100) : 0);

    dept.teamAllocationTotal = allocTotal;
    dept.teamAllocationLegend = [
      { label: 'Fully Allocated', value: fully, percent: allocPct(fully) + '%', color: 'bar-green' },
      { label: 'Partially Allocated', value: partial, percent: allocPct(partial) + '%', color: 'bar-amber' },
      { label: 'Not Allocated', value: notAlloc, percent: allocPct(notAlloc) + '%', color: 'bar-red' },
    ];
    dept.teamAllocationChartOption = {
      tooltip: { trigger: 'item', confine: true },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['62%', '85%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 6, label: { show: false } },
          data: [
            { value: fully, name: 'Fully Allocated', itemStyle: { color: '#22c55e' } },
            { value: partial, name: 'Partially Allocated', itemStyle: { color: '#f59e0b' } },
            { value: notAlloc, name: 'Not Allocated', itemStyle: { color: '#ef4444' } },
          ],
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `{label|Total Events}\n{value|${allocTotal}}`,
          textAlign: 'center',
          rich: {
            label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
            value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
          },
        },
      },
    };

    // ---- Pending Acceptance (table) ----
    dept.pendingAcceptance = pending.map((p) => ({
      employee: p.employee_name || '—',
      event: p.event_name || '—',
      role: p.role || '—',
    }));

    // ---- Employee Utilization (donut + legend + progress bar) ----
    // Aggregated from the roster: current/upcoming are the sums of each
    // employee's own assignment counts, "available" is how many employees
    // have is_available === true, and the total is the roster's headcount
    // (matches kpis.total_employees when the roster covers everyone).
    const current = utilRoster.reduce((sum, e) => sum + (Number(e.current_assignments) || 0), 0);
    const upcoming = utilRoster.reduce((sum, e) => sum + (Number(e.upcoming_assignments) || 0), 0);
    const available = utilRoster.filter((e) => e.is_available).length;
    const utilTotal = utilRoster.length || k.total_employees || 0;
    const utilPct = (n: number) => (utilTotal > 0 ? Math.round((n / utilTotal) * 100) : 0);

    dept.employeeUtilizationTotal = utilTotal;
    dept.utilizationRate = utilPct(current + upcoming);
    dept.employeeUtilizationLegend = [
      { label: 'Current Assignments', value: current, percent: utilPct(current) + '%', color: 'bar-violet' },
      { label: 'Upcoming Assignments', value: upcoming, percent: utilPct(upcoming) + '%', color: 'bar-blue' },
      { label: 'Available', value: available, percent: utilPct(available) + '%', color: 'bar-green' },
    ];
    dept.employeeUtilizationChartOption = {
      tooltip: { trigger: 'item', confine: true },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['62%', '85%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 6, label: { show: false } },
          data: [
            { value: current, name: 'Current Assignments', itemStyle: { color: '#7c3aed' } },
            { value: upcoming, name: 'Upcoming Assignments', itemStyle: { color: '#38bdf8' } },
            { value: available, name: 'Available', itemStyle: { color: '#22c55e' } },
          ],
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `{label|Total Employees}\n{value|${utilTotal}}`,
          textAlign: 'center',
          rich: {
            label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
            value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
          },
        },
      },
    };

    // ---- Employee Utilization roster (per-employee detail table) ----
    dept.employeeRoster = utilRoster.map((e) => ({
      name: e.employee_name || '—',
      department: e.department_name || '—',
      role: e.role_name || '—',
      current: e.current_assignments ?? 0,
      upcoming: e.upcoming_assignments ?? 0,
      available: !!e.is_available,
    }));

    // ---- Resource Conflict (table) ----
    dept.resourceConflicts = conflicts.map((c) => ({
      employee: c.employee_name || '—',
      event1: c.event_1 || c.event1 || '—',
      event2: c.event_2 || c.event2 || '—',
      conflict: c.conflict_type || c.conflict || '—',
    }));
  }

  // ================================================================
  // Accounts Dashboard — POST api/dashboard/getAccountsDashboard.
  // Same field-naming caveat as HR above: inferred snake_case, no saved
  // Postman example to confirm against. Populates dept.kpis (the shared
  // KPI-card template) and dept.miniStats/dept.tables (the shared
  // genericWidgets template's "Payment Aging" bar and "Payment Milestone
  // Tracking" table) — no HTML/CSS changes needed since those templates
  // already render whatever's in these arrays.
  // ================================================================
  fetchAccountsDashboardData() {
    if (!this.isBrowser) return;
    this.accountsDashboardLoading = true;
    this.accountsDashboardError = null;

    const { as_of_date, window_days } = this.buildAsOfDateWindow(30);
    const payload = {
      as_of_date,
      window_days,
      department_id: this.mdFilters.departmentId ?? null,
      event_status: this.mappedEventStatus(),
      city: this.mdFilters.city ?? null,
      event_id: null,
    };

    this.commonService.postData('api/dashboard/getAccountsDashboard', payload).subscribe({
      next: (res: any) => {
        this.accountsDashboardLoading = false;
        if (res?.status && res?.kpis && res?.widgets) {
          this.applyAccountsDashboardData(res);
        } else {
          this.accountsDashboardError = res?.message || 'Failed to load Accounts dashboard.';
        }
      },
      error: (err: any) => {
        this.accountsDashboardLoading = false;
        this.accountsDashboardError =
          err?.error?.message || 'Failed to load Accounts dashboard. Showing placeholder data.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: this.accountsDashboardError ?? undefined,
        });
        console.error(err);
      },
    });
  }

  private applyAccountsDashboardData(res: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = res.kpis || {};
    const w = res.widgets || {};
    const summary = w.payment_summary || {};
    const aging = w.payment_aging || {};
    const milestones: any[] = Array.isArray(w.payment_milestone_tracking) ? w.payment_milestone_tracking : [];
    const blockage: any[] = Array.isArray(w.events_with_payment_blockage) ? w.events_with_payment_blockage : [];
    // Response includes its own as_of_date (matches what the request
    // payload sent) — used as "today" for the Days Overdue calc below so
    // it always agrees with the backend's own clock, not the browser's.
    const asOf = res.filters?.as_of_date ? new Date(res.filters.as_of_date) : new Date();

    dept.kpis = [
      { label: 'Total Event Value', value: this.formatINR(k.total_event_value), icon: 'pi-wallet', color: 'kpi-violet' },
      { label: 'Total Amount Received', value: this.formatINR(k.total_amount_received), icon: 'pi-money-bill', color: 'kpi-green' },
      { label: 'Amount Pending', value: this.formatINR(k.amount_pending), icon: 'pi-clock', color: 'kpi-amber' },
      { label: 'Overdue Amount', value: this.formatINR(k.overdue_amount), icon: 'pi-exclamation-triangle', color: 'kpi-red' },
      { label: 'Payments Due Today', value: k.payments_due_today ?? 0, icon: 'pi-calendar', color: 'kpi-blue' },
      { label: 'Payments Due This Week', value: k.payments_due_this_week ?? 0, icon: 'pi-calendar-plus', color: 'kpi-blue' },
      { label: 'Completed Payments', value: k.completed_payments ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Events With Payment Pending', value: k.events_with_payment_pending ?? 0, icon: 'pi-file', color: 'kpi-orange' },
    ];

    // ================================================================
    // Payment Collection Overview — stacked bar + compact summary.
    // The bar's three segments are non-overlapping (unlike the raw KPI
    // values, where "pending" already includes "overdue"): Received +
    // (Pending minus Overdue) + Overdue sum to ~100% of the total, so
    // the bar can actually communicate "most of the outstanding amount
    // is overdue" instead of overflowing past 100%. The compact summary
    // list on the side still shows the raw KPI figures as-is.
    // ================================================================
    const totalValue = summary.total_event_value ?? k.total_event_value ?? 0;
    const received = summary.received_amount ?? k.total_amount_received ?? 0;
    const pendingRaw = summary.pending_amount ?? k.amount_pending ?? 0;
    const overdue = summary.overdue_amount ?? k.overdue_amount ?? 0;
    const pendingNotOverdue = Math.max(pendingRaw - overdue, 0);
    const sharePct = (n: number) => (totalValue > 0 ? Math.min(100, Math.max(0, (n / totalValue) * 100)) : 0);
    const collectionRate = totalValue > 0 ? (received / totalValue) * 100 : 0;

    dept.collectionOverview = {
      totalValue,
      totalValueFormatted: this.formatINRSmart(totalValue),
      received,
      receivedFormatted: this.formatINRSmart(received),
      pendingRaw,
      pendingFormatted: this.formatINRSmart(pendingRaw),
      overdue,
      overdueFormatted: this.formatINRSmart(overdue),
      receivedPct: sharePct(received),
      pendingPct: sharePct(pendingNotOverdue),
      overduePct: sharePct(overdue),
      collectionRate,
      collectionRateFormatted: collectionRate.toFixed(2) + '%',
    };

    // ---- Payment Aging (4-column bar visualization) ----
    const agingBuckets = [
      { key: '0_7_days', label: '0–7 Days', color: 'green' },
      { key: '8_15_days', label: '8–15 Days', color: 'blue' },
      { key: '16_30_days', label: '16–30 Days', color: 'amber' },
      { key: '30_plus_days', label: '30+ Days', color: 'red' },
    ];
    const agingAmounts = agingBuckets.map((b) => Number(aging[b.key]?.amount) || 0);
    const maxAgingAmount = Math.max(...agingAmounts, 0);
    dept.paymentAging = agingBuckets.map((b, i) => ({
      label: b.label,
      count: aging[b.key]?.count ?? 0,
      amount: agingAmounts[i],
      amountFormatted: this.formatINRSmart(agingAmounts[i]),
      barPct: maxAgingAmount > 0 && agingAmounts[i] > 0 ? Math.max((agingAmounts[i] / maxAgingAmount) * 100, 6) : 0,
      color: b.color,
      // 30+ days is the highest-risk bucket — visually called out per
      // the dashboard spec, but only when it actually has money in it.
      highlight: b.key === '30_plus_days' && agingAmounts[i] > 0,
    }));

    // ---- Payment Milestone Tracking (full-width table) ----
    // milestone_payment_status is used verbatim from the API (not
    // recomputed into "Due Today"/"Due Soon" — the response doesn't
    // return those and inventing them isn't part of the real data).
    // Days Overdue is a derived display-only column: due_date vs the
    // response's own as_of_date, only meaningful once a milestone is
    // actually Overdue.
    dept.paymentMilestones = milestones.map((m) => {
      const amount = parseFloat(m.milestone_amount) || 0;
      const dueDate = m.due_date ? new Date(m.due_date) : null;
      const status = m.milestone_payment_status || 'Pending';
      const isOverdue = status.toLowerCase() === 'overdue';
      const daysOverdue =
        isOverdue && dueDate ? Math.max(0, Math.round((asOf.getTime() - dueDate.getTime()) / 86400000)) : null;
      return {
        event: m.event_name || '—',
        milestone: m.milestone_name || '—',
        amount: this.formatINRSmart(amount),
        dueDate: dueDate ? this.formatDisplayDate(dueDate) : '—',
        status,
        daysOverdue,
      };
    });

    // ---- Events With Payment Blockage ----
    // Risk is derived from max_days_overdue, per the dashboard spec's
    // own thresholds (0–7 Low, 8–15 Medium, 16–30 High, 30+ Critical).
    dept.paymentBlockage = blockage.map((b) => {
      const days = Number(b.max_days_overdue) || 0;
      const risk = days > 30 ? 'Critical' : days > 15 ? 'High' : days > 7 ? 'Medium' : 'Low';
      return {
        event: b.event_name || '—',
        overdueAmount: this.formatINRSmart(parseFloat(b.overdue_amount) || 0),
        daysOverdue: days,
        risk,
      };
    });

    // ---- Legacy fields for the shared genericWidgets template ----
    // (unused now that Accounts has its own layout above — kept
    // correct/harmless in case of fallback). ----
    dept.miniStats = [
      {
        title: 'Payment Aging',
        items: dept.paymentAging.map((a: any) => ({ label: a.label, value: a.count, color: 'bar-' + a.color })),
      },
    ];
    dept.tables = [
      {
        title: 'Payment Milestone Tracking',
        columns: ['Event', 'Milestone', 'Amount', 'Due Date', 'Status'],
        chipColumn: 4,
        rows: milestones.map((m) => [
          m.event_name || '—',
          m.milestone_name || '—',
          this.formatINRSmart(parseFloat(m.milestone_amount) || 0),
          m.due_date ? this.formatDisplayDate(new Date(m.due_date)) : '—',
          m.milestone_payment_status || '—',
        ]),
      },
    ];
  }

  // ================================================================
  // Sales/Admin Dashboard — POST api/dashboard/getSalesDashboard.
  // Populates dept.kpis and dept.tables[0] ("Upcoming Events", the
  // shared genericWidgets table). The Event Pipeline widget and the
  // "Event Readiness" example table are left on their existing static
  // data — the response has no per-stage/per-readiness-item fields to
  // confidently map them to (see the integration report).
  // ================================================================
  fetchSalesDashboardData() {
    if (!this.isBrowser) return;
    this.salesDashboardLoading = true;
    this.salesDashboardError = null;

    const { date_from, date_to } = this.buildDateFromTo();
    const payload = {
      date_from,
      date_to,
      new_days: 7,
      upcoming_days: 14,
      event_status: this.mappedEventStatus(),
      customer_id: this.mdFilters.customerId ?? null,
      city: this.mdFilters.city ?? null,
      source: null,
      assigned_to: null,
      priority: null,
    };

    this.commonService.postData('api/dashboard/getSalesDashboard', payload).subscribe({
      next: (res: any) => {
        this.salesDashboardLoading = false;
        if (res?.status && res?.kpis && res?.widgets) {
          this.applySalesDashboardData(res);
        } else {
          this.salesDashboardError = res?.message || 'Failed to load Sales/Admin dashboard.';
        }
      },
      error: (err: any) => {
        this.salesDashboardLoading = false;
        this.salesDashboardError =
          err?.error?.message || 'Failed to load Sales/Admin dashboard. Showing placeholder data.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: this.salesDashboardError ?? undefined,
        });
        console.error(err);
      },
    });
  }

  private applySalesDashboardData(res: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = res.kpis || {};
    const w = res.widgets || {};
    const upcoming: any[] = Array.isArray(w.upcoming_events) ? w.upcoming_events : [];

    dept.kpis = [
      { label: 'Total Events', value: k.total_events ?? 0, icon: 'pi-calendar', color: 'kpi-violet' },
      { label: 'New Events', value: k.new_events ?? 0, icon: 'pi-plus-circle', color: 'kpi-blue' },
      { label: 'Upcoming Events', value: k.upcoming_events ?? 0, icon: 'pi-clock', color: 'kpi-blue' },
      { label: 'Ongoing Events', value: k.ongoing_events ?? 0, icon: 'pi-spinner', color: 'kpi-amber' },
      { label: 'Completed Events', value: k.completed_events ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Cancelled Events', value: k.cancelled_events ?? 0, icon: 'pi-times-circle', color: 'kpi-red' },
      { label: 'Events Requiring Action', value: k.events_requiring_action ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
      { label: 'Events This Month', value: k.events_this_month ?? 0, icon: 'pi-calendar-plus', color: 'kpi-orange' },
    ];

    // dept.pipeline intentionally left as-is — see class comment above.
    dept.tables = [
      {
        title: 'Upcoming Events',
        columns: ['Event', 'Client', 'Date', 'Location', 'Stage', 'Status'],
        chipColumn: 5,
        rows: upcoming.map((e) => [
          e.event_name || '—',
          e.customer_name || '—',
          e.event_date || '—',
          e.city || '—',
          e.stage || '—',
          e.status || '—',
        ]),
      },
      ...(Array.isArray(dept.tables) && dept.tables.length > 1 ? [dept.tables[1]] : []),
    ];

    // ---- salesLayout: Upcoming Events (same upcoming_events widget as
    // the legacy table above, kept as named fields for the bento card). ----
    dept.salesUpcoming = upcoming.map((e) => ({
      event: e.event_name || '—',
      client: e.customer_name || '—',
      date: e.event_date || '—',
      location: e.city || '—',
      stage: e.stage || '—',
      status: e.status || '—',
    }));
    // salesPipelineStages / salesOverallReadiness* / salesEventReadiness /
    // salesEventsRequiringAction intentionally left as defaults — no live
    // breakdown for these in getSalesDashboard yet.
  }

  // ================================================================
  // Store Dashboard — POST api/dashboard/getStoreDashboard. Populates
  // dept.kpis, dept.miniStats[0] ("Equipment Availability") and both
  // dept.tables entries ("Upcoming Equipment Requirements" and
  // "Equipment Return Tracking") — the shared genericWidgets template
  // already renders however many tables/miniStats are in these arrays.
  // ================================================================
  fetchStoreDashboardData() {
    if (!this.isBrowser) return;
    this.storeDashboardLoading = true;
    this.storeDashboardError = null;

    const { as_of_date, window_days } = this.buildAsOfDateWindow(14);
    const payload = {
      as_of_date,
      window_days,
      category: null,
      ownership_type: null,
      equipment_id: null,
    };

    this.commonService.postData('api/dashboard/getStoreDashboard', payload).subscribe({
      next: (res: any) => {
        this.storeDashboardLoading = false;
        if (res?.status && res?.kpis && res?.widgets) {
          this.applyStoreDashboardData(res);
        } else {
          this.storeDashboardError = res?.message || 'Failed to load Store dashboard.';
        }
      },
      error: (err: any) => {
        this.storeDashboardLoading = false;
        this.storeDashboardError = err?.error?.message || 'Failed to load Store dashboard. Showing placeholder data.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: this.storeDashboardError ?? undefined,
        });
        console.error(err);
      },
    });
  }

  private applyStoreDashboardData(res: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = res.kpis || {};
    const w = res.widgets || {};
    const availability = w.equipment_availability || {};
    const requirements: any[] = Array.isArray(w.upcoming_equipment_requirements)
      ? w.upcoming_equipment_requirements
      : [];
    // equipment_return_tracking is an already-aggregated object
    // ({due_today, overdue, returned, pending_return}), not a list of
    // individual items — the earlier Array.isArray() check always
    // failed against it, silently discarding every filtered value and
    // freezing the Return Tracking widget at all-zeros.
    const returnTracking = w.equipment_return_tracking && typeof w.equipment_return_tracking === 'object' ? w.equipment_return_tracking : {};
    // equipment_conflicts is a real live field (confirmed by the API
    // response always including the key, even when empty) — no longer
    // left as static demo data. Field names are best-effort since no
    // populated example has been seen yet; adjust once one is.
    const conflicts: any[] = Array.isArray(w.equipment_conflicts) ? w.equipment_conflicts : [];

    dept.kpis = [
      { label: 'Total Equipment', value: k.total_equipment ?? 0, icon: 'pi-box', color: 'kpi-violet' },
      { label: 'Available', value: k.available ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Allocated', value: k.allocated ?? 0, icon: 'pi-briefcase', color: 'kpi-blue' },
      { label: 'In Transit / Issued', value: k.in_transit_issued ?? 0, icon: 'pi-send', color: 'kpi-orange' },
      { label: 'Due for Return', value: k.due_for_return ?? 0, icon: 'pi-clock', color: 'kpi-amber' },
      { label: 'Overdue Returns', value: k.overdue_returns ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
      { label: 'Damaged', value: k.damaged ?? 0, icon: 'pi-times-circle', color: 'kpi-red' },
      { label: 'Missing', value: k.missing ?? 0, icon: 'pi-question-circle', color: 'kpi-red' },
    ];

    // equipment_availability returns maintenance and damaged as two
    // separate counts (not a single maintenance_damaged field) — the
    // "Maintenance / Damaged" bucket below is their sum, not a lookup
    // of a field that doesn't exist in the response.
    const maintenanceDamaged = (availability.maintenance ?? 0) + (availability.damaged ?? 0);

    dept.miniStats = [
      {
        title: 'Equipment Availability',
        items: [
          { label: 'Available', value: availability.available ?? 0, color: 'bar-green' },
          { label: 'Allocated', value: availability.allocated ?? 0, color: 'bar-blue' },
          { label: 'Maintenance / Damaged', value: maintenanceDamaged, color: 'bar-amber' },
          { label: 'Missing', value: availability.missing ?? 0, color: 'bar-red' },
        ],
      },
    ];

    dept.tables = [
      {
        title: 'Upcoming Equipment Requirements',
        columns: ['Event', 'Date', 'Equipment', 'Qty', 'Readiness'],
        chipColumn: 4,
        rows: requirements.map((r) => [
          r.event_name || '—',
          r.event_date || '—',
          r.equipment_name || '—',
          String(r.quantity ?? '—'),
          r.readiness || '—',
        ]),
      },
      {
        // getStoreDashboard only returns aggregate return counts
        // (returnTracking below), not per-item records, so this legacy
        // generic table (unused by the storeLayout bento view — see
        // dept.storeReturnStats instead) has no rows to show.
        title: 'Equipment Return Tracking',
        columns: ['Equipment', 'Event', 'Due Date', 'Status'],
        chipColumn: 3,
        rows: [],
      },
    ];

    // ---- storeLayout: Equipment Availability donut ----
    const total = k.total_equipment ?? 0;
    const avail = availability.available ?? 0;
    const alloc = availability.allocated ?? 0;
    const transit = k.in_transit_issued ?? 0;
    const maint = maintenanceDamaged;
    const missing = availability.missing ?? 0;
    dept.storeAvailability = { total, available: avail, allocated: alloc, inTransit: transit, maintenanceDamaged: maint, missing };
    dept.storeAvailabilityLegend = [
      { label: 'Available', value: avail, color: 'bar-green' },
      { label: 'Allocated', value: alloc, color: 'bar-blue' },
      { label: 'In Transit', value: transit, color: 'bar-violet' },
      { label: 'Maintenance / Damaged', value: maint, color: 'bar-amber' },
      { label: 'Missing', value: missing, color: 'bar-red' },
    ];
    dept.storeAvailabilityChartOption = {
      tooltip: { trigger: 'item', confine: true },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['62%', '85%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 6, label: { show: false } },
          data: [
            { value: avail, name: 'Available', itemStyle: { color: '#22c55e' } },
            { value: alloc, name: 'Allocated', itemStyle: { color: '#38bdf8' } },
            { value: transit, name: 'In Transit', itemStyle: { color: '#7c3aed' } },
            { value: maint, name: 'Maintenance / Damaged', itemStyle: { color: '#f59e0b' } },
            { value: missing, name: 'Missing', itemStyle: { color: '#ef4444' } },
          ],
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `{label|Total Equipment}\n{value|${total}}`,
          textAlign: 'center',
          rich: {
            label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
            value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
          },
        },
      },
    };

    // ---- storeLayout: Upcoming Equipment Requirements (named fields) ----
    dept.storeRequirements = requirements.map((r) => ({
      event: r.event_name || '—',
      date: r.event_date || '—',
      equipment: r.equipment_name || '—',
      qty: r.quantity ?? '—',
      readiness: r.readiness || '—',
    }));

    // ---- storeLayout: Equipment Return Tracking mini-stats — mapped
    // directly from the aggregate returnTracking object above (it
    // already comes pre-counted from the API, so no client-side tally
    // is needed here). ----
    const returnStats = {
      dueToday: returnTracking.due_today ?? 0,
      overdue: returnTracking.overdue ?? 0,
      returned: returnTracking.returned ?? 0,
      pendingReturn: returnTracking.pending_return ?? 0,
    };
    dept.storeReturnStats = returnStats;

    // ---- storeLayout: Store Attention, computed from the same live
    // KPI values the cards above already show (overdue returns, due
    // today, damaged, missing) — no new API field. ----
    const attention: any[] = [];
    if ((k.overdue_returns ?? 0) > 0) {
      attention.push({
        icon: 'pi-exclamation-circle',
        severity: 'critical',
        title: `${k.overdue_returns} item${k.overdue_returns === 1 ? '' : 's'} overdue for return`,
        subtitle: null,
      });
    }
    if (returnStats.dueToday > 0) {
      attention.push({
        icon: 'pi-clock',
        severity: 'warning',
        title: `${returnStats.dueToday} item${returnStats.dueToday === 1 ? '' : 's'} due for return today`,
        subtitle: null,
      });
    }
    if ((k.damaged ?? 0) > 0) {
      attention.push({
        icon: 'pi-times-circle',
        severity: 'critical',
        title: `${k.damaged} item${k.damaged === 1 ? '' : 's'} reported damaged`,
        subtitle: 'Needs inspection before reallocation',
      });
    }
    if ((k.missing ?? 0) > 0) {
      attention.push({
        icon: 'pi-question-circle',
        severity: 'critical',
        title: `${k.missing} item${k.missing === 1 ? '' : 's'} missing`,
        subtitle: 'Last known allocation not confirmed',
      });
    }
    dept.storeAttention = attention;

    // ---- storeLayout: Equipment Conflicts — mapped from the live
    // equipment_conflicts array (present in the response even when
    // empty). Field names are best-effort, following this same API's
    // naming convention elsewhere (equipment_name/event_name/status);
    // adjust once a populated example is available. ----
    dept.storeConflicts = conflicts.map((c) => ({
      equipment: c.equipment_name || c.equipment || '—',
      text: c.text || c.description || c.message || 'Conflict detected',
      severity: c.severity || 'warning',
    }));
  }

  // ================================================================
  // Social Media Dashboard — POST api/dashboard/getSocialMediaDashboard.
  // Populates dept.kpis and dept.tables[0] ("Event-wise Social Media
  // Status", the shared genericWidgets table).
  // ================================================================
  fetchSocialMediaDashboardData() {
    if (!this.isBrowser) return;
    this.socialMediaDashboardLoading = true;
    this.socialMediaDashboardError = null;

    const { date_from, date_to } = this.buildDateFromTo();
    const payload = {
      date_from,
      date_to,
      upcoming_days: 30,
      source: null,
    };

    this.commonService.postData('api/dashboard/getSocialMediaDashboard', payload).subscribe({
      next: (res: any) => {
        this.socialMediaDashboardLoading = false;
        if (res?.status && res?.kpis && res?.widgets) {
          this.applySocialMediaDashboardData(res);
        } else {
          this.socialMediaDashboardError = res?.message || 'Failed to load Social Media dashboard.';
        }
      },
      error: (err: any) => {
        this.socialMediaDashboardLoading = false;
        this.socialMediaDashboardError =
          err?.error?.message || 'Failed to load Social Media dashboard. Showing placeholder data.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: this.socialMediaDashboardError ?? undefined,
        });
        console.error(err);
      },
    });
  }

  private applySocialMediaDashboardData(res: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = res.kpis || {};
    const w = res.widgets || {};

    dept.kpis = [
      { label: 'Upcoming Events', value: k.upcoming_events ?? 0, icon: 'pi-calendar', color: 'kpi-violet' },
      { label: 'Total Enquiries', value: k.total_enquiries ?? 0, icon: 'pi-inbox', color: 'kpi-blue' },
      { label: 'Confirmed Enquiries', value: k.confirmed_enquiries ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Conversion %', value: (k.conversion_percentage ?? 0) + '%', icon: 'pi-percentage', color: 'kpi-amber' },
      { label: 'Instagram Enquiries', value: k.instagram_enquiries ?? 0, icon: 'pi-instagram', color: 'kpi-violet' },
      { label: 'Website Enquiries', value: k.website_enquiries ?? 0, icon: 'pi-globe', color: 'kpi-blue' },
      { label: 'Reference Enquiries', value: k.reference_enquiries ?? 0, icon: 'pi-users', color: 'kpi-orange' },
      { label: 'Events from Instagram', value: k.events_from_instagram ?? 0, icon: 'pi-bolt', color: 'kpi-green' },
    ];

    // ---- Enquiry Source Trend (stacked bar, hero widget) — the only ----
    // ---- widget with real populated values in the sample response.  ----
    // Rows with a null `source` are zero-data placeholder months and are
    // dropped; month/source order is preserved from the API response.
    const trendRaw: any[] = Array.isArray(w.enquiry_source_trend) ? w.enquiry_source_trend : [];
    const trend = trendRaw.filter((t) => t && t.source);
    const trendMonths = Array.from(new Set(trend.map((t) => t.month)));
    const trendSources = Array.from(new Set(trend.map((t) => t.source)));
    const trendLookup: Record<string, Record<string, number>> = {};
    trend.forEach((t) => {
      if (!trendLookup[t.month]) trendLookup[t.month] = {};
      trendLookup[t.month][t.source] = (trendLookup[t.month][t.source] ?? 0) + (t.total ?? 0);
    });
    const trendColors = ['#7c3aed', '#38bdf8', '#22c55e', '#f59e0b', '#ef4444', '#f97316'];
    dept.socialMediaTrendChartOption = {
      tooltip: { trigger: 'axis', confine: true, axisPointer: { type: 'shadow' } },
      legend: {
        data: trendSources,
        top: 0,
        right: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { fontSize: 11, color: '#6b7280' },
      },
      grid: { left: 6, right: 6, top: 34, bottom: 10, containLabel: true },
      xAxis: {
        type: 'category',
        data: trendMonths,
        axisLine: { lineStyle: { color: '#e5e7eb' } },
        axisTick: { show: false },
        axisLabel: { color: '#6b7280', fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#9ca3af', fontSize: 10 },
      },
      series: trendSources.map((s, i) => ({
        name: s,
        type: 'bar',
        stack: 'total',
        barMaxWidth: 28,
        data: trendMonths.map((m) => trendLookup[m]?.[s] ?? 0),
        itemStyle: {
          color: trendColors[i % trendColors.length],
          borderRadius: i === trendSources.length - 1 ? [4, 4, 0, 0] : 0,
        },
      })),
    };
    dept.socialMediaTrendCount = trend.length;

    // ---- Source Performance table — field names are best-effort,     ----
    // ---- following this API's snake_case convention elsewhere; the   ----
    // ---- array is empty in the sample response, so adjust once a     ----
    // ---- populated example is available.                             ----
    const perf: any[] = Array.isArray(w.source_performance) ? w.source_performance : [];
    dept.socialMediaSourcePerformance = perf.map((s) => ({
      source: s.source || s.name || s.platform || '—',
      enquiries: s.total_enquiries ?? s.enquiries ?? s.total ?? 0,
      confirmed: s.confirmed_enquiries ?? s.confirmed ?? 0,
      conversion: (s.conversion_percentage ?? s.conversion ?? 0) + '%',
    }));

    // ---- Enquiry Source Breakdown donut — same best-effort field-name ----
    // ---- caveat as Source Performance above (empty array in sample).  ----
    const breakdownRaw: any[] = Array.isArray(w.event_source_breakdown) ? w.event_source_breakdown : [];
    const breakdownColors = ['#7c3aed', '#38bdf8', '#22c55e', '#f59e0b', '#ef4444', '#f97316'];
    const breakdownColorClasses = ['bar-violet', 'bar-blue', 'bar-green', 'bar-amber', 'bar-red', 'bar-orange'];
    const breakdown = breakdownRaw.map((b) => ({
      label: b.source || b.name || b.event_source || '—',
      value: b.count ?? b.total ?? b.events ?? 0,
    }));
    const breakdownTotal = breakdown.reduce((sum, b) => sum + (b.value || 0), 0);
    dept.socialMediaSourceBreakdownTotal = breakdownTotal;
    dept.socialMediaSourceBreakdownLegend = breakdown.map((b, i) => ({
      label: b.label,
      value: b.value,
      color: breakdownColorClasses[i % breakdownColorClasses.length],
    }));
    dept.socialMediaSourceBreakdownChartOption = {
      tooltip: { trigger: 'item', confine: true },
      legend: { show: false },
      series: [
        {
          type: 'pie',
          radius: ['62%', '85%'],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { scale: true, scaleSize: 6, label: { show: false } },
          data: breakdown.map((b, i) => ({
            value: b.value,
            name: b.label,
            itemStyle: { color: breakdownColors[i % breakdownColors.length] },
          })),
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `{label|Total Events}\n{value|${breakdownTotal}}`,
          textAlign: 'center',
          rich: {
            label: { fontSize: 11, fill: '#9ca3af', lineHeight: 18 },
            value: { fontSize: 23, fontWeight: 'bold', fill: '#1f2937', lineHeight: 26 },
          },
        },
      },
    };

    // ---- Upcoming Events table — same best-effort field-name caveat  ----
    // ---- as above (empty array in the sample response).              ----
    const upcoming: any[] = Array.isArray(w.upcoming_events) ? w.upcoming_events : [];
    dept.socialMediaUpcomingEvents = upcoming.map((e) => ({
      event: e.event_name || e.name || '—',
      date: this.formatDisplayDate(e.event_date || e.date),
      source: e.source || e.enquiry_source || '—',
    }));
  }

  // ================================================================
  // Office Assistant Dashboard — POST api/dashboard/getOfficeAssistantDashboard.
  // Populates dept.kpis and the five officeAssistantLayout widgets
  // (Today's Schedule / Pending Actions by Department / Follow-up
  // Dashboard / Upcoming Event Coordination / Overdue Administrative
  // Tasks). All five widget arrays are empty in the sample response, so
  // every field mapping below is best-effort/defensive (to be confirmed
  // once a populated example is available) — an empty array simply
  // falls through to that widget's existing "No ... available" empty
  // state, and zero is rendered as a valid KPI value, never "N/A".
  // ================================================================
  fetchOfficeAssistantDashboardData() {
    if (!this.isBrowser) return;
    this.officeAssistantDashboardLoading = true;
    this.officeAssistantDashboardError = null;

    const { as_of_date, window_days } = this.buildAsOfDateWindow(7);
    const payload = {
      as_of_date,
      window_days,
      department_id: this.mdFilters.departmentId ?? null,
      city: this.mdFilters.city ?? null,
      completed_days: 7,
    };

    this.commonService.postData('api/dashboard/getOfficeAssistantDashboard', payload).subscribe({
      next: (res: any) => {
        this.officeAssistantDashboardLoading = false;
        if (res?.status && res?.kpis && res?.widgets) {
          this.applyOfficeAssistantDashboardData(res);
        } else {
          this.officeAssistantDashboardError = res?.message || 'Failed to load Office Assistant dashboard.';
        }
      },
      error: (err: any) => {
        this.officeAssistantDashboardLoading = false;
        this.officeAssistantDashboardError =
          err?.error?.message || 'Failed to load Office Assistant dashboard. Showing placeholder data.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: this.officeAssistantDashboardError ?? undefined,
        });
        console.error(err);
      },
    });
  }

  private applyOfficeAssistantDashboardData(res: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = res.kpis || {};
    const w = res.widgets || {};

    dept.kpis = [
      { label: "Today's Events", value: k.todays_events ?? 0, icon: 'pi-calendar', color: 'kpi-violet' },
      { label: 'Upcoming Events', value: k.upcoming_events ?? 0, icon: 'pi-calendar-plus', color: 'kpi-blue' },
      { label: 'Pending Tasks', value: k.pending_tasks ?? 0, icon: 'pi-list', color: 'kpi-amber' },
      { label: 'Tasks Due Today', value: k.tasks_due_today ?? 0, icon: 'pi-clock', color: 'kpi-orange' },
      { label: 'Overdue Tasks', value: k.overdue_tasks ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
      { label: 'Follow-ups', value: k.followups ?? 0, icon: 'pi-reply', color: 'kpi-blue' },
      { label: 'Completed Tasks', value: k.completed_tasks ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
    ];

    // ---- Today's Schedule (timeline hero) — dept.tables[0]. Field names ----
    // ---- are best-effort (time/event_name/task); empty array falls      ----
    // ---- through to the existing #noScheduleTimeline empty state.       ----
    const schedule: any[] = Array.isArray(w.todays_schedule) ? w.todays_schedule : [];
    dept.tables[0] = {
      title: "Today's Schedule",
      columns: ['Time', 'Event', 'Task'],
      rows: schedule.map((s) => [
        s.time || s.scheduled_time || (s.event_time ? this.formatDisplayDate(s.event_time) : '—'),
        s.event_name || s.event || '—',
        s.task || s.task_name || s.description || '—',
      ]),
    };

    // ---- Pending Actions by Department (workload bars) — dept.tables[1], ----
    // ---- rendered via officeAssistantWorkloadPct() against the row's max. ----
    const pending: any[] = Array.isArray(w.pending_actions_by_department) ? w.pending_actions_by_department : [];
    dept.tables[1] = {
      title: 'Pending Actions by Department',
      columns: ['Department', 'Pending Actions'],
      rows: pending.map((p) => [
        p.department_name || p.department || '—',
        p.pending_actions ?? p.pending_count ?? p.count ?? 0,
      ]),
    };

    // ---- Follow-up Dashboard — confirmed real shape (a list of individual
    // ---- follow-ups, not aggregate counts): {enquiry_id, customer_name,
    // ---- followup_datetime, notes, is_overdue}. Rendered as a compact
    // ---- queue list (same icon/title/subtitle pattern as Overdue
    // ---- Administrative Tasks below) with a red "Overdue" badge on
    // ---- entries flagged is_overdue; empty array falls through to the
    // ---- existing #noFollowUpData empty state.
    const followupRaw: any[] = Array.isArray(w.followup_dashboard) ? w.followup_dashboard : [];
    dept.officeAssistantFollowUp = followupRaw.map((f) => ({
      icon: f.is_overdue ? 'pi-exclamation-circle' : 'pi-clock',
      severity: f.is_overdue ? 'critical' : 'info',
      title: f.customer_name || (f.enquiry_id ? `Enquiry #${f.enquiry_id}` : 'Customer follow-up'),
      subtitle: [this.formatDisplayDateTime(f.followup_datetime), f.notes].filter(Boolean).join(' · ') || null,
      overdue: !!f.is_overdue,
    }));

    // ---- Upcoming Event Coordination table — field names best-effort   ----
    // ---- (event_name/event_date/coordination_status); empty array      ----
    // ---- falls through to the existing #noEventCoordination empty state. ----
    const coordination: any[] = Array.isArray(w.upcoming_event_coordination) ? w.upcoming_event_coordination : [];
    dept.officeAssistantEventCoordination = {
      columns: ['Event', 'Date', 'Coordination Status'],
      chipColumn: 2,
      rows: coordination.map((c) => [
        c.event_name || c.event || '—',
        this.formatDisplayDate(c.event_date || c.date),
        c.coordination_status || c.status || '—',
      ]),
    };

    // ---- Overdue Administrative Tasks queue — confirmed real shape:
    // ---- {event_id, checklist_name, department_name, last_date,
    // ---- days_overdue}. department_name is frequently null in real data
    // ---- (falls back to "Event #<id>"); empty array falls through to the
    // ---- existing #noOverdueTasks empty state.
    const overdue: any[] = Array.isArray(w.overdue_administrative_tasks) ? w.overdue_administrative_tasks : [];
    dept.officeAssistantOverdueTasks = overdue.map((t) => {
      const subtitleParts: string[] = [];
      if (t.department_name) subtitleParts.push(t.department_name);
      else if (t.event_id) subtitleParts.push(`Event #${t.event_id}`);
      if (t.days_overdue != null) subtitleParts.push(`${t.days_overdue} day${t.days_overdue === 1 ? '' : 's'} overdue`);
      else if (t.last_date) subtitleParts.push(`Since ${this.formatDisplayDate(t.last_date)}`);
      return {
        icon: 'pi-exclamation-triangle',
        severity: 'critical',
        title: t.checklist_name || t.task_name || t.title || t.description || 'Overdue task',
        subtitle: subtitleParts.join(' · ') || null,
      };
    });
  }

  // ================================================================
  // Photo Editing + Video Editing — POST api/dashboard/getEditingDashboard.
  // One call serves both departments (the response carries res.photo and
  // res.video side by side); only the currently active department's half
  // is applied, since photoEditingLayout and videoEditingLayout are
  // never both true at once.
  // ================================================================
  fetchEditingDashboardData() {
    if (!this.isBrowser) return;
    this.editingDashboardLoading = true;
    this.editingDashboardError = null;

    const { as_of_date } = this.buildAsOfDateWindow(7);
    const payload = {
      as_of_date,
      new_days: 7,
      editor_id: null,
      event_id: null,
    };

    this.commonService.postData('api/dashboard/getEditingDashboard', payload).subscribe({
      next: (res: any) => {
        this.editingDashboardLoading = false;
        const dept = this.activeDepartmentDashboard;
        if (res?.status && res?.photo && res?.video && dept) {
          if (dept.photoEditingLayout) this.applyPhotoEditingDashboardData(res.photo);
          else if (dept.videoEditingLayout) this.applyVideoEditingDashboardData(res.video);
        } else {
          this.editingDashboardError = res?.message || 'Failed to load Editing dashboard.';
        }
      },
      error: (err: any) => {
        this.editingDashboardLoading = false;
        this.editingDashboardError = err?.error?.message || 'Failed to load Editing dashboard. Showing placeholder data.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: this.editingDashboardError ?? undefined,
        });
        console.error(err);
      },
    });
  }

  private applyPhotoEditingDashboardData(photo: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = photo.kpis || {};
    const w = photo.widgets || {};
    const priority = w.priority_queue || {};
    const workload: any[] = Array.isArray(w.editor_workload) ? w.editor_workload : [];
    const production: any[] = Array.isArray(w.event_production_status) ? w.event_production_status : [];
    const qcPending: any[] = Array.isArray(w.qc_pending) ? w.qc_pending : [];
    const deadlines: any[] = Array.isArray(w.delivery_deadline_tracking) ? w.delivery_deadline_tracking : [];

    dept.kpis = [
      { label: 'Total Jobs', value: k.total_jobs ?? 0, icon: 'pi-images', color: 'kpi-violet' },
      { label: 'New Jobs', value: k.new_jobs ?? 0, icon: 'pi-plus-circle', color: 'kpi-blue' },
      { label: 'Pending Editing', value: k.pending_editing ?? 0, icon: 'pi-clock', color: 'kpi-amber' },
      { label: 'In Progress', value: k.in_progress ?? 0, icon: 'pi-spinner', color: 'kpi-blue' },
      { label: 'QC Pending', value: k.qc_pending ?? 0, icon: 'pi-search', color: 'kpi-amber' },
      { label: 'Completed', value: k.completed ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Overdue', value: k.overdue ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
      { label: 'Due Today', value: k.due_today ?? 0, icon: 'pi-calendar', color: 'kpi-orange' },
    ];

    dept.miniStats = [
      {
        title: 'Priority Queue',
        items: [
          { label: 'Overdue', value: priority.overdue ?? 0, color: 'bar-red' },
          { label: 'Due Today', value: priority.due_today ?? 0, color: 'bar-amber' },
          { label: 'Due Tomorrow', value: priority.due_tomorrow ?? 0, color: 'bar-blue' },
          { label: 'Upcoming', value: priority.upcoming ?? 0, color: 'bar-green' },
        ],
      },
    ];

    // Editor Workload — row shape is [Editor, Assigned, In Progress,
    // Completed, Pending, Rejected]; photoEditingWorkloadPct() reads
    // indices 1 (Assigned) and 3 (Completed), unchanged by adding
    // Rejected at the end.
    dept.tables = [
      {
        title: 'Editor Workload',
        columns: ['Editor', 'Assigned', 'In Progress', 'Completed', 'Pending', 'Rejected'],
        avatarColumn: 0,
        rows: workload.map((e) => [
          e.editor_name || '—',
          e.assigned_total ?? 0,
          e.in_progress ?? 0,
          e.completed ?? 0,
          e.pending ?? 0,
          e.rejected ?? 0,
        ]),
      },
    ];

    // Event Production Status — new live table (event_production_status
    // has no prior demo-data equivalent).
    dept.photoEditingEventProduction = production.map((p) => ({
      event: p.event_name || '—',
      deliverable: p.deliverable_name || '—',
      status: p.deliverable_status || '—',
      bucket: p.status_bucket || '',
      dueDate: this.formatDisplayDate(p.due_date),
    }));

    // QC Pending — replaces the static demo queue with the live list.
    const nowMs = Date.now();
    dept.photoEditingQcPending = qcPending.map((q) => {
      const overdue = !!q.due_date && new Date(q.due_date).getTime() < nowMs;
      return {
        icon: 'pi-search',
        severity: overdue ? 'critical' : 'warning',
        title: `"${q.event_name || 'Untitled event'}" — ${q.deliverable_name || 'deliverable'} awaiting QC`,
        subtitle: q.due_date ? `Due ${this.formatDisplayDate(q.due_date)}` : null,
      };
    });

    // Delivery Deadline Tracking — new live queue, sorted soonest-due
    // first: overdue items read critical, items due today read warning,
    // everything else reads as a plain upcoming deadline.
    const todayStr = new Date().toDateString();
    dept.photoEditingDeliveryDeadlines = deadlines
      .slice()
      .sort((a, b) => {
        const at = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const bt = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return at - bt;
      })
      .map((d) => {
        const dueMs = d.due_date ? new Date(d.due_date).getTime() : null;
        const overdueDeadline = dueMs !== null && dueMs < nowMs;
        const dueTodayDeadline = dueMs !== null && new Date(dueMs).toDateString() === todayStr;
        const severity = overdueDeadline ? 'critical' : dueTodayDeadline ? 'warning' : 'info';
        return {
          icon: overdueDeadline ? 'pi-exclamation-triangle' : 'pi-calendar',
          severity,
          title: `"${d.event_name || 'Untitled event'}" — ${d.deliverable_name || 'deliverable'}`,
          subtitle: d.due_date
            ? `Due ${this.formatDisplayDate(d.due_date)} · ${d.deliverable_status || '—'}`
            : d.deliverable_status || null,
        };
      });
  }

  private applyVideoEditingDashboardData(video: any) {
    const dept = this.activeDepartmentDashboard;
    if (!dept) return;

    const k = video.kpis || {};
    const w = video.widgets || {};
    const workload: any[] = Array.isArray(w.editor_workload) ? w.editor_workload : [];
    const pipeline = w.production_pipeline || {};
    const reviewQueue = w.review_and_corrections_queue || {};
    const inReview: any[] = Array.isArray(reviewQueue.in_review) ? reviewQueue.in_review : [];
    const rejectedTasks: any[] = Array.isArray(reviewQueue.rejected_tasks) ? reviewQueue.rejected_tasks : [];
    const bottleneck: any[] = Array.isArray(w.bottleneck_analysis) ? w.bottleneck_analysis : [];
    const deadline = w.deadline_tracking || {};

    dept.kpis = [
      { label: 'Videos Pending', value: k.videos_pending ?? 0, icon: 'pi-video', color: 'kpi-violet' },
      { label: 'Editing In Progress', value: k.editing_in_progress ?? 0, icon: 'pi-spinner', color: 'kpi-blue' },
      { label: 'Review Pending', value: k.review_pending ?? 0, icon: 'pi-eye', color: 'kpi-amber' },
      { label: 'Corrections Pending', value: k.corrections_pending ?? 0, icon: 'pi-refresh', color: 'kpi-amber' },
      { label: 'Completed', value: k.completed ?? 0, icon: 'pi-check-circle', color: 'kpi-green' },
      { label: 'Delivered', value: k.delivered ?? 0, icon: 'pi-send', color: 'kpi-green' },
      { label: 'Overdue', value: k.overdue ?? 0, icon: 'pi-exclamation-triangle', color: 'kpi-red' },
      { label: 'Due Today', value: k.due_today ?? 0, icon: 'pi-calendar', color: 'kpi-orange' },
    ];

    // Production Pipeline — real per-stage counts, replacing the static
    // demo stages. 'Completed'/'Delivered' are terminal (done, green);
    // the rest read as active (violet) once they hold items, or idle
    // (gray) when empty — opsPipelineIconClass()/opsPipelineIcon() below
    // already know how to render all three states.
    const stageDefs = [
      { key: 'pending', label: 'Pending' },
      { key: 'editing', label: 'Editing' },
      { key: 'review', label: 'Review' },
      { key: 'corrections', label: 'Corrections' },
      { key: 'completed', label: 'Completed' },
      { key: 'delivered', label: 'Delivered' },
    ];
    dept.pipeline = {
      title: 'Production Pipeline',
      stages: stageDefs.map((s) => {
        const count = pipeline[s.key] ?? 0;
        const isTerminal = s.key === 'completed' || s.key === 'delivered';
        return { label: s.label, count, state: isTerminal ? 'done' : count > 0 ? 'active' : 'pending' };
      }),
    };

    dept.tables = [
      {
        title: 'Editor Workload',
        columns: ['Editor', 'Assigned', 'In Progress', 'Completed', 'Pending', 'Rejected'],
        avatarColumn: 0,
        rows: workload.map((e) => [
          e.editor_name || '—',
          e.assigned_total ?? 0,
          e.in_progress ?? 0,
          e.completed ?? 0,
          e.pending ?? 0,
          e.rejected ?? 0,
        ]),
      },
    ];

    // Review & Corrections Queue — in_review and rejected_tasks share
    // the same {event_name, deliverable_name, deliverable_status,
    // status_bucket, due_date} item shape, so they're combined into one
    // queue and tagged by type.
    dept.videoEditingReviewQueue = [
      ...inReview.map((item) => ({ ...item, queueType: 'In Review' })),
      ...rejectedTasks.map((item) => ({ ...item, queueType: 'Rejected' })),
    ].map((item) => ({
      type: item.queueType,
      event: item.event_name || '—',
      deliverable: item.deliverable_name || '—',
      status: item.deliverable_status || '—',
      bucket: item.status_bucket || (item.queueType === 'Rejected' ? 'rejected' : ''),
      dueDate: this.formatDisplayDate(item.due_date),
    }));

    // Bottleneck Analysis — real stage backlog counts, sorted biggest
    // bottleneck first, replacing the static demo chart.
    const bottleneckLabels: Record<string, string> = {
      pending: 'Pending',
      editing: 'Editing',
      review: 'Review',
      qc_review_pending: 'QC / Review Pending',
      corrections: 'Corrections',
      completed: 'Completed',
      delivered: 'Delivered',
    };
    const sortedBottleneck = bottleneck.slice().sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
    const categories = sortedBottleneck.map((b) => bottleneckLabels[b.status_bucket] || b.status_bucket || 'Unknown');
    const totals = sortedBottleneck.map((b) => b.total ?? 0);
    const avgAges = sortedBottleneck.map((b) => Number(b.avg_age_days) || 0);
    dept.videoEditingBottleneckChartOption = {
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: { type: 'shadow' },
        formatter: (params: any) => {
          const p = Array.isArray(params) ? params[0] : params;
          const age = avgAges[p.dataIndex] ?? 0;
          return `${p.name}<br/>${p.value} item${p.value === 1 ? '' : 's'} · avg age ${age.toFixed(1)}d`;
        },
      },
      grid: { left: 6, right: 28, top: 10, bottom: 10, containLabel: true },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9' } },
        axisLabel: { color: '#9ca3af', fontSize: 10 },
      },
      yAxis: {
        type: 'category',
        data: categories,
        axisLine: { lineStyle: { color: '#e5e7eb' } },
        axisTick: { show: false },
        axisLabel: { color: '#6b7280', fontSize: 11 },
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 18,
          data: totals,
          itemStyle: { color: '#7c3aed', borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: '#4b5563', fontSize: 11, fontWeight: 700 },
        },
      ],
    };
    dept.videoEditingBottleneckCount = categories.length;

    // Deadline Tracking mini-stats — new live widget, same shape as
    // Photo Editing's Priority Queue.
    dept.videoEditingDeadlineTracking = [
      { label: 'Overdue', value: deadline.overdue ?? 0, color: 'bar-red' },
      { label: 'Due Today', value: deadline.due_today ?? 0, color: 'bar-amber' },
      { label: 'Due Tomorrow', value: deadline.due_tomorrow ?? 0, color: 'bar-blue' },
      { label: 'Upcoming', value: deadline.upcoming ?? 0, color: 'bar-green' },
    ];
  }

  // Indian-format currency, e.g. 1300000 -> "₹13,00,000".
  formatINR(value: number | null | undefined): string {
    const n = Number(value) || 0;
    return '₹' + n.toLocaleString('en-IN');
  }

  // Compact Indian-format currency for chart center labels,
  // e.g. 21000000 -> "₹2.1Cr", 520000 -> "₹5.2L".
  formatCompactINR(value: number | null | undefined): string {
    const n = Number(value) || 0;
    if (n >= 1_00_00_000) return '₹' + (n / 1_00_00_000).toFixed(1) + 'Cr';
    if (n >= 1_00_000) return '₹' + (n / 1_00_000).toFixed(1) + 'L';
    return '₹' + n.toLocaleString('en-IN');
  }

  // Accounts dashboard currency formatter — 2-decimal Lakh/Crore for
  // anything ≥ ₹1L (e.g. 1760343 -> "₹17.60 L"), whole-rupee Indian
  // grouping for anything smaller unless it has a genuine fractional
  // part (e.g. 6000 -> "₹6,000", but the API's raw milestone_amount
  // string "49.2000000000000000000000" -> "₹49.20"). Separate from
  // formatCompactINR (used by MD, 1-decimal, no space before L/Cr) so
  // that MD's existing formatting is untouched.
  formatINRSmart(value: number | string | null | undefined): string {
    const n = Number(value) || 0;
    const abs = Math.abs(n);
    if (abs >= 1_00_00_000) return '₹' + (n / 1_00_00_000).toFixed(2) + ' Cr';
    if (abs >= 1_00_000) return '₹' + (n / 1_00_000).toFixed(2) + ' L';
    if (Number.isInteger(n)) return '₹' + n.toLocaleString('en-IN');
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // "01 Sep 2026" style display date for the Accounts dashboard's
  // milestone table (formatDateLocal elsewhere in this file formats
  // yyyy-mm-dd for API payloads, not for display).
  formatDisplayDate(date: Date | string | null | undefined): string {
    if (!date) return '—';
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '—';
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
    return `${day} ${month} ${d.getUTCFullYear()}`;
  }

  // Same "01 Sep 2026" date formatting as formatDisplayDate() above, plus
  // a "HH:MM AM/PM" time suffix — used by Office Assistant's Follow-up
  // Dashboard, whose followup_datetime field carries real time-of-day
  // information (unlike the date-only fields formatDisplayDate() usually
  // formats). Reads UTC components, same convention as formatDisplayDate().
  formatDisplayDateTime(date: Date | string | null | undefined): string {
    if (!date) return '—';
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '—';
    const datePart = this.formatDisplayDate(d);
    let hours = d.getUTCHours();
    const minutes = String(d.getUTCMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${datePart}, ${hours}:${minutes} ${ampm}`;
  }

  // Status pill color for the Accounts Payment Milestone Tracking table.
  milestoneStatusChipClass(status: string): string {
    const v = (status || '').toLowerCase();
    if (v === 'overdue') return 'chip-red';
    if (v === 'received' || v === 'paid') return 'chip-green';
    if (v === 'due today') return 'chip-blue';
    if (v === 'due soon') return 'chip-amber';
    return 'chip-amber'; // Pending and any unrecognized status
  }

  // Risk pill color for the Accounts "Events With Payment Blockage" list.
  blockageRiskChipClass(risk: string): string {
    const v = (risk || '').toLowerCase();
    if (v === 'critical') return 'chip-red';
    if (v === 'high') return 'chip-orange';
    if (v === 'medium') return 'chip-amber';
    return 'chip-green'; // Low
  }

  // ----------------------------------------------------------------
  // Sales/Admin chip colors — the whole layout uses a single purple
  // ramp instead of the red/amber/green/blue semantic palette every
  // other department's tables use (deptChipClass(), blockageRiskChipClass(),
  // etc., all left untouched below for those dashboards). Severity here
  // is read by shade: sales-badge-soft is calmest, sales-badge-solid is
  // most urgent.
  // ----------------------------------------------------------------

  // Stage pill color for the Sales/Admin Upcoming Events table — every
  // stage (New/Confirmed/Planning/Upcoming/Onsite/Editing) reads as the
  // same neutral purple tint, deliberately distinct from the
  // Status column next to it (salesStatusChipClass()).
  salesStageChipClass(_stage: string): string {
    return 'sales-badge-medium';
  }

  // Status pill color for the Sales/Admin Upcoming Events table — a
  // Sales-only equivalent of the shared deptChipClass(), kept separate
  // so it can use the purple-only ramp without touching that shared
  // method's red/amber/green behavior for every other department.
  salesStatusChipClass(status: string): string {
    const v = (status || '').toLowerCase();
    if (v.includes('action required')) return 'sales-badge-solid';
    if (v.includes('ready')) return 'sales-badge-soft';
    return 'sales-badge-medium'; // Team Pending and any unrecognized status
  }

  // Severity pill color for the Sales/Admin "Events Requiring Action" cards.
  salesSeverityChipClass(severity: string): string {
    const v = (severity || '').toLowerCase();
    if (v === 'critical') return 'sales-badge-solid';
    if (v === 'high') return 'sales-badge-strong';
    return 'sales-badge-medium'; // Medium and any unrecognized severity
  }

  // "Overall" readiness badge color for the Sales/Admin Event Readiness list.
  salesReadinessBadgeClass(overall: string): string {
    const v = (overall || '').toLowerCase();
    if (v === 'not ready') return 'sales-badge-solid';
    if (v === 'action required') return 'sales-badge-strong';
    if (v === 'needs attention') return 'sales-badge-medium';
    if (v === 'ready') return 'sales-badge-soft';
    return 'sales-badge-medium';
  }

  // Fill color for a per-event readiness bar, thresholded off the
  // completion percentage itself (independent of the "Overall" badge,
  // which flags a separate blocking/operational concern). Lighter purple
  // reads as healthier, darker purple as more concerning.
  salesReadinessBarColor(pct: number): string {
    const n = Number(pct) || 0;
    if (n >= 80) return 'sales-fill-3';
    if (n >= 50) return 'sales-fill-5';
    return 'sales-fill-7';
  }

  // Initials for the little avatar circle on people-columns in department
  // tables (e.g. "Ankita Sharma" -> "AS").
  initials(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    const first = parts[0][0] || '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] || '' : '';
    return (first + last).toUpperCase();
  }

  // Sum of a mini-stats segmented bar's item values (e.g. Accounts'
  // "Payment Aging" buckets, Store's "Equipment Availability" buckets) —
  // used to show a "no data" placeholder instead of a zero-width bar
  // when every bucket in a widget comes back empty.
  miniStatsTotal(ms: any): number {
    return (ms?.items || []).reduce((sum: number, item: any) => sum + (Number(item.value) || 0), 0);
  }

  // Sum of the Sales/Admin Event Pipeline's stage counts — used the same
  // way as miniStatsTotal() above, to show a "no data" placeholder
  // instead of a zero-width pipeline when every stage is genuinely empty.
  salesPipelineTotal(stages: any): number {
    return (stages || []).reduce((sum: number, s: any) => sum + (Number(s.count) || 0), 0);
  }

  // Colors the Resource Conflict badge on the HR dashboard (Time Overlap /
  // Date Overlap) with soft warning tones — isolated to HR's own table
  // markup so it doesn't affect deptChipClass()'s behavior for any other
  // department's tables.
  conflictChipClass(conflict: string): string {
    return conflict === 'Time Overlap' ? 'chip-red' : 'chip-amber';
  }

  // Colors a status-like table cell (Pending / Overdue / Completed, etc.)
  deptChipClass(value: string): string {
    const v = (value || '').toString().toLowerCase();

    if (
      v.includes('overdue') ||
      v.includes('missing') ||
      v.includes('damaged') ||
      v.includes('rejected') ||
      v.includes('blocked') ||
      v.includes('not created') ||
      v.includes('action required')
    ) {
      return 'chip-red';
    }

    if (
      v.includes('complete') ||
      v.includes('paid') ||
      v.includes('ready') ||
      v.includes('published') ||
      v.includes('delivered') ||
      v.includes('returned') ||
      v.includes('accepted') ||
      v.includes('approved') ||
      v.includes('handed over') ||
      v.includes('on track')
    ) {
      return 'chip-green';
    }

    if (
      v.includes('pending') ||
      v.includes('due') ||
      v.includes('progress') ||
      v.includes('upcoming') ||
      v.includes('scheduled') ||
      v.includes('review')
    ) {
      return 'chip-amber';
    }

    return 'chip-gray';
  }

  // ----------------------------------------------------------------
  // Shared helpers for the "ops" bento layouts (Store, Video Data,
  // Photo Editing, Video Editing, Social Media, Office Assistant) —
  // reused across all six instead of each department writing its own.
  // ----------------------------------------------------------------

  // Icon badge color for an .ops-queue-row, by severity.
  opsSeverityIconClass(severity: string): string {
    const v = (severity || '').toLowerCase();
    if (v === 'critical') return 'kpi-red';
    if (v === 'warning') return 'kpi-amber';
    return 'kpi-blue'; // info and any unrecognized severity
  }

  // Readiness pill color for Store's Upcoming Equipment Requirements
  // table — extends deptChipClass()'s green/amber/red reading with the
  // two readiness-specific values (Partial, Unavailable) it doesn't
  // otherwise recognize, without changing deptChipClass() itself.
  storeReadinessChipClass(readiness: string): string {
    const v = (readiness || '').toLowerCase();
    if (v === 'unavailable') return 'chip-red';
    if (v === 'partial') return 'chip-amber';
    return this.deptChipClass(readiness); // Ready -> green, Pending -> amber
  }

  // Icon + color for an .ops-pipeline-stage badge, by state — the same
  // three states (done/active/pending) the generic .pipeline-step class
  // already reads elsewhere, just rendered as an icon badge instead of a
  // plain text chip. Shared by Video Data's Processing Pipeline, Photo
  // Editing's Workflow, Video Editing's Production Pipeline and Social
  // Media's Content Workflow.
  opsPipelineIconClass(state: string): string {
    const v = (state || '').toLowerCase();
    if (v === 'done') return 'kpi-green';
    if (v === 'active') return 'kpi-violet';
    return 'kpi-gray'; // pending
  }

  opsPipelineIcon(state: string): string {
    const v = (state || '').toLowerCase();
    if (v === 'done') return 'pi-check';
    if (v === 'active') return 'pi-sync';
    return 'pi-clock'; // pending
  }

  // Status pill color for Video Data's Event-wise Data Status table —
  // extends deptChipClass()'s green/amber/red reading with the two
  // status values (Processing, Received) it reads as neutral/in-flight
  // rather than red/amber, without changing deptChipClass() itself.
  videoDataStatusChipClass(status: string): string {
    const v = (status || '').toLowerCase();
    if (v === 'delayed') return 'chip-red';
    if (v === 'processing' || v === 'received') return 'chip-blue';
    return this.deptChipClass(status); // Ready -> green, Pending -> amber
  }

  // % bar width for an .ops-workload-bar-fill row on Office Assistant's
  // Pending Actions by Department — row is [Department, PendingActions]
  // (dept.tables[1]'s plain row-array shape); scaled against the busiest
  // department in the same table rather than a hardcoded max.
  officeAssistantWorkloadPct(row: any[], rows: any[][]): number {
    const value = parseFloat(row?.[1]) || 0;
    const max = (rows || []).reduce((m, r) => Math.max(m, parseFloat(r?.[1]) || 0), 0);
    if (!max) return 0;
    return Math.round((value / max) * 100);
  }

  // % complete for an .ops-workload-bar-fill row on Photo Editing's and
  // Video Editing's Editor Workload (both come from the same
  // getEditingDashboard editor_workload field, so they share this row
  // shape) — row is [Editor, Assigned, In Progress, Completed, Pending,
  // Rejected] (dept.tables[0]'s plain row-array shape), so this reads
  // Completed / Assigned directly rather than inventing a new field.
  photoEditingWorkloadPct(row: any[]): number {
    const assigned = parseFloat(row?.[1]) || 0;
    const completed = parseFloat(row?.[3]) || 0;
    if (!assigned) return 0;
    return Math.min(100, Math.round((completed / assigned) * 100));
  }

  // Status pill color for Photo Editing's Event Production Status table
  // and Video Editing's Review & Corrections Queue — both come from the
  // same getEditingDashboard status_bucket vocabulary.
  editingStatusBucketChipClass(bucket: string): string {
    const v = (bucket || '').toLowerCase();
    if (v === 'overdue' || v === 'rejected') return 'chip-red';
    if (v === 'qc_review_pending' || v === 'review' || v === 'in_review') return 'chip-blue';
    if (v === 'completed' || v === 'delivered') return 'chip-green';
    return 'chip-amber'; // pending and any unrecognized bucket
  }
}
