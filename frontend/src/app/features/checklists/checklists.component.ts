import { Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import { Component, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';

import { DatePickerModule } from 'primeng/datepicker';
import { FormArray, FormBuilder, FormGroup, FormsModule } from '@angular/forms';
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
import { Location } from '@angular/common';

@Component({
    selector: 'app-checklists',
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
    templateUrl: './checklists.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './checklists.component.css'
})
export class ChecklistsComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date[] | null = null;

  chartOption: any; // Your ECharts config here

  eventForm!: FormGroup;
  attachmentsFile!: File | null;
  subAttachmentsFile!: File | null;

  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';
  activeTab = 0;
  checklists: any;
  loadingTable: boolean = false;
  searchText: string = '';
  allEvents: any[] = []; // API se aayi original list
  eventColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'event_name', header: 'Event Name' },
    { field: 'customer_name', header: 'Customer Name' },
    { field: 'category', header: 'Category' },
    { field: 'tentative_date', header: 'Date', type: 'date' },
    // { field: 'event_budget', header: 'Budget', type: 'currency' },
    { field: 'stage_status', header: 'Status', type: 'status' },
  ];

  eventStatusClasses = {
    upcoming: 'status upcoming',
    'in progress': 'status pending',
    'pending': 'status pending',
    confirmed: 'status accepted',
    completed: 'status completed',
    cancelled: 'status rejected',
  };
  kpis = {
    total_events: 0,
    active_events: 0,
    completed_events: 0,
    incomplete_events: 0,
    not_started_events: 0,
  };
  isEditMode: boolean = false;
  selectedEventId: number = 0;
  showNewEventModal: boolean = false;

  // Server-side paging: the API returns one page at a time (default 10 rows),
  // so the page number, page size and search text must be sent with every call.
  currentPage = 1;
  pageSize = 10;
  totalRecords = 0;
  private searchTimer: any;

  onSearch() {
    // Search runs on the server across all events (not just the current page).
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.currentPage = 1;
      this.getEventList();
    }, 400);
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;
    this.getEventList();
  }

  constructor(
    // @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private fb: FormBuilder,
    private CommonService: CommonService,
    private messageService: MessageService,
    private location: Location,
  ) {
    // this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit() {
    this.eventForm = this.fb.group({
      event_details_id: [''],
      name: [''],
      description: [''],
      is_predefined: [false],
      items: this.fb.array([]),
    });

    this.setCurrentWeek();
    this.getEventList();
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

  onDateRangeSelect() {
    if (this.selectedDate && this.selectedDate.length === 2) {
      this.getEventList();
    }
  }

  refreshData() {
    this.setCurrentWeek();
    this.currentPage = 1;
    this.getEventList();
  }

  getEventList() {
    this.loadingTable = true;

    // let startDate: string | null = null;
    // let endDate: string | null = null;

    // if (this.selectedDate && this.selectedDate.length === 2) {
    //   startDate = this.formatDate(this.selectedDate[0]);
    //   endDate = this.formatDate(this.selectedDate[1]);
    // }

    const payload = {
      stage_name: 'Checklist',
      search: (this.searchText || '').trim(),
      page: this.currentPage,
      limit: this.pageSize,
    };

    this.CommonService.postData('api/event/getEventsByStageWithKPIs', payload).subscribe({
      next: (res: any) => {
        this.allEvents = (res.data || []).map((item: any, index: number) => ({
          ...item,
          sr: (this.currentPage - 1) * this.pageSize + index + 1,
          stage_status: item.stage_status?.toLowerCase(),
        })); // original data
        this.totalRecords = Number(res.pagination?.total) || 0;
        // this.filterEvents(); // apply tab filter

        this.kpis = {
          total_events: Number(res.kpis?.total_events) || 0,
          active_events: Number(res.kpis?.active_events) || 0,
          completed_events: Number(res.kpis?.completed_events) || 0,
          incomplete_events: Number(res.kpis?.incomplete_events) || 0,
          not_started_events: Number(res.kpis?.not_started_events) || 0,
        };

        this.loadingTable = false;
      },
      error: (err) => {
        console.error(err);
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

  getChecklists() {
    this.loadingTable = true;

    this.CommonService.getData('api/users/getUserList').subscribe({
      next: (res: any) => {
        console.log(res);
        this.checklists = res.data || [];
        this.loadingTable = false;
      },
      error: () => {
        this.loadingTable = false;
      },
    });
  }

  goToChecklistDetails(event: any) {
    const eventId = event.event_id;

    this.router.navigate(['/checklists/checklist-details', eventId]);
  }

  goBack() {
    this.location.back();
  }
}
