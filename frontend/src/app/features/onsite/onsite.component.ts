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
    selector: 'app-onsite',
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
    templateUrl: './onsite.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './onsite.component.css'
})
export class OnsiteComponent {
  isBrowser = false;
  selectedRange: string = '';
  selectedDate: Date | null = null;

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
  loadingTable: boolean = false;
  kpis: any = {};
  allEvents: any[] = [];
  eventColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'event_name', header: 'Event Name' },
    { field: 'customer_name', header: 'Customer Name' },
    { field: 'category', header: 'Category' },
    { field: 'tentative_date', header: 'Date', type: 'date' },
    { field: 'event_budget', header: 'Budget', type: 'currency' },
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
  searchText: string = '';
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

  ngOnInit() {
    this.getUserAssignedEvents();
  }

  onSearch() {
    this.currentPage = 1;
    this.getUserAssignedEvents();
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;

    this.getUserAssignedEvents();
  }

  // getUserAssignedEvents() {
  //   this.loadingTable = true;

  //   const payload = {
  //     stage_name: 'Onsite Operations',
  //   };

  //   this.apiService.getData('api/onsiteRoutes/getOnsiteOperationStageData', payload).subscribe({
  //     next: (res: any) => {
  //       if (res.status) {
  //         // ✅ KPIs
  //         this.kpis = res.kpis?.[0] || {
  //           total_events: 0,
  //           total_upcoming: 0,
  //           total_completed: 0,
  //           total_checked_in: 0,
  //         };

  //         // ✅ Table Data
  //         this.allEvents = (res.data || []).map((item: any, index: number) => ({
  //           ...item,

  //           // serial number
  //           sr: index + 1,

  //           // fallback event name
  //           event_name: item.event_name || 'N/A',

  //           // format date
  //           tentative_date: item.tentative_date
  //             ? new Date(item.tentative_date).toLocaleDateString()
  //             : '-',

  //           // normalize status (for badge classes)
  //           status: item.status?.toLowerCase(),
  //           stage_status: item.stage_status?.toLowerCase(),
  //         }));
  //       }

  //       this.loadingTable = false;
  //     },
  //     error: (err) => {
  //       console.error(err);
  //       this.loadingTable = false;
  //     },
  //   });
  // }

  getUserAssignedEvents() {
    this.loadingTable = true;

    const payload = {
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
      stage_name: 'onsite',
    };

    this.apiService
      .postData('api/event/getEventsByStageWithKPIs', payload)
      .subscribe({
        next: (res: any) => {
          // Map response items with serial number calculation
          this.allEvents = (res.data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
            client_name: item.client_name || item.customer_name || 'N/A',
            event_status: item.event_status?.toLowerCase(),
            stage_status: item.stage_status?.toLowerCase(),
          }));

          this.eventList = this.allEvents;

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

  goToViewPage(event: any) {
    const eventId = event.event_id;

    this.router.navigate(['onsite/view-onsite-events', eventId]);
  }

  goBack() {
    this.location.back();
  }
}
