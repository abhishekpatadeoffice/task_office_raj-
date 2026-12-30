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
    selector: 'app-editing',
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
    templateUrl: './editing.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './editing.component.css'
})
export class EditingComponent {
  isBrowser = false;
  selectedRange: string = '';
  selectedDate: Date | null = null;
  activeTab = 0;
  loadingTable: boolean = false;
  kpis: any = {};
  allEvents: any[] = [];
  eventColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'event_name', header: 'Event Name' },
    { field: 'client_name', header: 'Client Name' },
    { field: 'category', header: 'Category' },
    { field: 'tentative_date', header: 'Date', type: 'date' },
    { field: 'stage_status', header: 'Status', type: 'status' },
  ];
  eventStatusClasses = {
    active: 'status active',
    pending: 'status pending',
    completed: 'status completed',
    'in-progress': 'status in-progress',
    not_started: 'status not-started',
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
    this.getEditingEvents();
  }

  onSearch() {
    this.currentPage = 1;
    this.getEditingEvents();
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;

    this.getEditingEvents();
  }

  // getEditingEvents() {
  //   this.loadingTable = true;

  //   const payload = {
  //     stage_name: 'Editing',
  //   };

  //   this.apiService.postData('api/postProduction/getEditingStagePendingData', payload).subscribe({
  //     next: (res: any) => {
  //       if (res.status) {
  //         // ✅ KPIs
  //         this.kpis = res.kpis || {};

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
  //           status: item.status?.toLowerCase().replace('_', '-'),
  //           stage_status: item.stage_status?.toLowerCase().replace('_', '-'),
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

   getEditingEvents() {
    this.loadingTable = true;

    const payload = {
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
      stage_name: 'Editing',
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

  goToViewPage(event: any) {
    const eventId = event.event_id;
    this.router.navigate(['editing/assign-employees', eventId]);
  }

  goBack() {
    this.location.back();
  }
}
