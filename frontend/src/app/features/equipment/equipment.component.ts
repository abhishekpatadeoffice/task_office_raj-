import { Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import { Component, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';

import { DatePickerModule } from 'primeng/datepicker';
import { FormBuilder, FormsModule } from '@angular/forms';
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
    selector: 'app-equipment',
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
    templateUrl: './equipment.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './equipment.component.css'
})
export class EquipmentComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date[] | null = null;
  loadingTable: boolean = false;
  searchText: string = '';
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
    upcoming: 'status upcoming',
    'in progress': 'status pending',
    'pending': 'status pending',
    confirmed: 'status accepted',
    completed: 'status completed',
    cancelled: 'status rejected',
  };
  kpis = {
    total_events: 0,
    upcoming_events: 0,
    releasing_today: 0,
    assigned_inventory: 0,
  };

  eventList: any[] = [];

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

  ngOnInit() {
    this.setCurrentWeek();
    this.getEventList();
  }

  showFilter = false;

  toggleFilter() {
    this.showFilter = !this.showFilter;
  }

  activeTab = 0;

  openCalendar(cal: any) {
    cal.toggle();
  }

  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  days: number[] = [];
  blanks: number[] = [];

  tentativeDate: Date | undefined;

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
    this.getEventList();
  }

  onSearch() {
    this.currentPage = 1;
    this.getEventList();
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;

    this.getEventList();
  }

  getEventList() {
    if (
      !Array.isArray(this.selectedDate) ||
      this.selectedDate.length !== 2 ||
      !this.selectedDate[0] ||
      !this.selectedDate[1]
    ) {
      return;
    }

    this.loadingTable = true;

    const payload = {
      category: '',
      customer_id: null,
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
      stage_name: 'equipment',
    };

    this.commonService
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

          // Map Equipment Allocation KPIs
          this.kpis = {
            total_events: Number(res.kpis?.total_events) || 0,
            upcoming_events: Number(res.kpis?.upcoming_events) || 0,
            releasing_today: Number(res.kpis?.releasing_today) || 0,
            assigned_inventory: Number(res.kpis?.assigned_inventory) || 0,
          };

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

  goToViewEquipments() {
    this.router.navigateByUrl('equipment/assign-equipment/all-equipments');
  }

  goToEquipmentDetails(event: any) {
    const eventId = event.event_id;

    this.router.navigate(['equipment/assign-equipment', eventId]);
  }

  goBack() {
    this.location.back();
  }
}
