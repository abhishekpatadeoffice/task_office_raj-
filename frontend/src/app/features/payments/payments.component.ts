import { Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import { Component, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';

import { DatePickerModule } from 'primeng/datepicker';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { NgxEchartsModule } from 'ngx-echarts';
import { isPlatformBrowser } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { RadioButtonModule } from 'primeng/radiobutton';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { CommonTableComponent } from '../../shared/components/common-table/common-table.component';
import { CommonService } from '../../shared/services/common.service';
import { Location } from '@angular/common';

@Component({
    selector: 'app-payments',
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
    TableModule,
    ToastModule,
    CommonTableComponent,
    ReactiveFormsModule
],
    providers: [MessageService],
    templateUrl: './payments.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './payments.component.css'
})
export class PaymentsComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';

  chartOption: any; // Your ECharts config here

  eventsDetails = [
    {
      event_id: '10194F',
      client_name: 'Pradeep Joshi',
      event_name: 'Patel Wedding',
      category: 'Social',
      date: '07/03/26',
      location: 'Pune',
      venue: 'Harshad hall, FC road, Pune.',
      payment: '₹45,000',
      status: 'Overall',
    },
    {
      event_id: '10194F',
      client_name: 'Pradeep Joshi',
      event_name: 'Joshi’s Wedding',
      category: 'Social',
      date: '07/03/26',
      location: 'Pune',
      venue: 'Harshad hall, FC road, Pune.',
      payment: '₹67,000',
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
      payment: '₹12,000',
      status: 'Completed',
    },
  ];
  activeTab = 0;

  showNewEventModal: boolean = false;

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

  urrentMonth = new Date().getMonth();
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

  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';

  showFilter = false;
  loadingTable: boolean = false;
  selectedDate: Date[] | null = null;
  searchText: string = '';
  allPayments: any[] = [];

  paymentsColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'event_name', header: 'Event Name' },
    { field: 'client_name', header: 'Client Name' },
    { field: 'category', header: 'Category' },
    { field: 'city', header: 'City' },
    { field: 'venue', header: 'Venue' },

    { field: 'event_budget', header: 'Total Budget' },
    { field: 'total_paid', header: 'Paid Amount' },
    { field: 'pending_amount', header: 'Pending Amount' },

    { field: 'tentative_date', header: 'Event Date', type: 'date' }
  ];

  paymentsStatusClasses: any = {
    paid: 'status completed',
    partial: 'status pending',
    not_paid: 'status pending',

    pending: 'status pending',
    completed: 'status completed',
  };
  kpis: any;

  eventList: any[] = [];

  currentPage = 1;
  pageSize = 10;
  totalRecords = 0;

  constructor(
    // @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private apiService: CommonService,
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
      this.getAllPayments();
    }
  }

  clearDateRange() {
    this.selectedDate = null;
    this.currentPage = 1;
    this.getAllPayments();
  }

  ngOnInit() {
    this.selectedDate = null; // ✅ no default range → all events
    this.currentPage = 1;
    this.getAllPayments();
  }

  onSearch() {
    this.currentPage = 1;
    this.getAllPayments();
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;

    this.getAllPayments();
  }

  // getAllPayments() {
  //   this.loadingTable = true;

  //   let startDate: string | null = null;
  //   let endDate: string | null = null;

  //   if (this.selectedDate && this.selectedDate.length === 2) {
  //     startDate = this.formatDate(this.selectedDate[0]);
  //     endDate = this.formatDate(this.selectedDate[1]);
  //   }

  //   const payload = {
  //     stage_name: 'Payment',
  //     start_date: startDate,
  //     end_date: endDate,
  //     filter_type: '',
  //   };

  //   this.apiService.postData('api/payment/getEventsWithPendingPayments', payload).subscribe({
  //     next: (res: any) => {
  //       if (res.status) {
  //         this.allPayments = (res.data || []).map((item: any, index: number) => ({
  //           id: item.id,
  //           sr: index + 1,
  //           event_name: item.event_name || 'N/A',
  //           client_name: item.client_name,
  //           category: item.category,
  //           city: item.city,
  //           venue: item.venue,

  //           event_budget: Number(item.event_budget),
  //           total_paid: Number(item.total_paid),
  //           pending_amount: Number(item.pending_amount),

  //           payment_status: item.payment_status,
  //           stage_status: item.stage_status,

  //           tentative_date: item.tentative_date ? new Date(item.tentative_date) : null,
  //         }));

  //         this.kpis = res.kpis;
  //       }

  //       this.loadingTable = false;
  //     },
  //     error: (err) => {
  //       console.error(err);
  //       this.loadingTable = false;
  //     },
  //   });
  // }

   getAllPayments() {

    this.loadingTable = true;

    const payload = {
      ...this.dateRangePayload(),
      category: '',
      customer_id: null,
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
      stage_name: 'Payment',
    };

    this.apiService
      .postData('api/event/getEventsByStageWithKPIs', payload)
      .subscribe({
        next: (res: any) => {
          // Map response items with serial number calculation
          this.allPayments = (res.data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
            client_name: item.client_name || item.customer_name || 'N/A',
            event_status: item.event_status?.toLowerCase(),
          }));

          this.eventList = this.allPayments;

          // Map Team Allocation KPIs
          this.kpis = res.kpis;

          // Pagination Total
          this.totalRecords =
            res.pagination?.totalRecords || res.pagination?.total || 0;

          this.loadingTable = false;
        },
        error: (err) => {
          console.error('Error fetching team allocation list:', err);
          this.loadingTable = false;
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

  setCurrentWeek() {
    const today = new Date();

    const day = today.getDay(); // 0 = Sunday

    const diffToMonday = today.getDate() - day + (day === 0 ? -6 : 1);

    const startOfWeek = new Date(today.setDate(diffToMonday));

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    this.selectedDate = [startOfWeek, endOfWeek];
  }

  setCurrentMonth() {
    const today = new Date();

    // ✅ First day of current month
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // ✅ Last day of current month
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    this.selectedDate = [startOfMonth, endOfMonth];
  }

  refreshData() {
    this.selectedDate = null; // ✅ no default range → all events
    this.currentPage = 1;
    this.getAllPayments();
  }

  toggleFilter() {
    this.showFilter = !this.showFilter;
  }

  submitForm() {}

  openCalendar(cal: any) {
    cal.toggle();
  }
  completedTabs: boolean[] = [false, false, false, false];

  nextTab() {
    this.completedTabs[this.activeTab] = true;
    this.activeTab++;

    if (this.activeTab > 3) {
      this.activeTab = 3;
    }
  }

  activeTabs = 'overall';

  openNewEventForm() {
    this.showNewEventModal = true;
  }

  goToViewAll() {
    this.router.navigate(['events/calendar-view']);
  }

  goToEventDetails(event: any) {
    const eventId = event.event_id;
    this.router.navigate(['payments/event-details', eventId]);
  }

  goBack() {
    this.location.back();
  }
}
