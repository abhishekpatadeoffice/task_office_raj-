import { Component, ChangeDetectionStrategy } from '@angular/core';

import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { FormsModule } from '@angular/forms';
import { Location } from '@angular/common';
import { CommonService } from '../../../shared/services/common.service';
import { CommonTableComponent } from '../../../shared/components/common-table/common-table.component';
import { Router } from '@angular/router';

@Component({
    selector: 'app-view-all',
    imports: [
    SelectModule,
    ButtonModule,
    TooltipModule,
    DialogModule,
    DatePickerModule,
    InputTextModule,
    TextareaModule,
    FormsModule,
    CommonTableComponent
],
    templateUrl: './view-all.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './view-all.component.css'
})
export class ViewAllComponent {
  selectedTab = 'Month';
  tabs = ['Week', 'Month', 'Year'];

  events = [
    {
      id: '10194F',
      client: 'Pradeep Joshi',
      event: 'Patel Wedding',
      category: 'Social',
      date: '04/03/26',
      location: 'Pune',
      venue: 'Harshad hall, FC road, Pune.',
      payment: 'Completed',
      status: 'In process',
    },
    {
      id: '2498',
      client: 'Niraj Chavan',
      event: "Joshi's Wedding",
      category: 'Social',
      date: '07/03/26',
      location: 'Mumbai',
      venue: 'Tushar hotel, Chembur east, Mumbai.',
      payment: 'InCompleted',
      status: 'In process',
    },
    {
      id: '34689',
      client: 'Sayali Yadav',
      event: 'Maternity Shoot',
      category: 'Social',
      date: '10/03/26',
      location: 'Pune',
      venue: 'Friendship garden , PD road, Pune.',
      payment: 'Completed',
      status: 'In process',
    },
    {
      id: '101978F',
      client: 'Ritik Mishra',
      event: 'ART Launch party',
      category: 'Corporate',
      date: '28/03/26',
      location: 'Pune',
      venue: 'Magguratta, building no.89,Pune.',
      payment: 'Completed',
      status: 'In process',
    },
  ];

  showEditModal = false;

  categories = [
    { label: 'Corporate', value: 'Corporate' },
    { label: 'Lens Poetry', value: 'Lens Poetry' },
    { label: 'Weddings', value: 'Weddings' },
    { label: 'BTS', value: 'BTS' },
    { label: 'Interior Exterior', value: 'Interior Exterior' },
    { label: 'Others', value: 'Others' },
  ];

  statuses = [
    { label: 'Pending', value: 'pending' },
    { label: 'Completed', value: 'completed' },
  ];
  loadingTable: boolean = false;
  eventList!: { id: string; client: string; event: string; category: string; date: string; location: string; venue: string; payment: string; status: string; }[];
  eventColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'event_name', header: 'Event Name' },
    { field: 'client_name', header: 'Client Name' },
    { field: 'category', header: 'Category' },
    { field: 'first_event_date', header: 'Date', type: 'date' },
    { field: 'event_budget', header: 'Budget', type: 'currency' },
    { field: 'stage_status', header: 'Status', type: 'status' },
  ];

  eventStatusClasses = {
    upcoming: 'status upcoming',
    'in progress': 'status pending',
    confirmed: 'status accepted',
    completed: 'status completed',
    cancelled: 'status rejected',
  };
  searchText: string = '';
  selectedRange: string = '';
  selectedDate: Date[] | null = null;

  currentPage = 1;
  pageSize = 10;
  totalRecords = 0;

  onSearch() {
    this.currentPage = 1;
    this.getEventList();
  }

  constructor(
    private location: Location,
    private commonService: CommonService,
    private router: Router,
  ) {}

  ngOnInit() {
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
    if (
      Array.isArray(this.selectedDate) &&
      this.selectedDate.length === 2 &&
      this.selectedDate[0] &&
      this.selectedDate[1]
    ) {
      this.getEventList();
    }
  }

  getEventList() {
    // ❌ STOP if date not complete
    if (
      !Array.isArray(this.selectedDate) ||
      this.selectedDate.length !== 2 ||
      !this.selectedDate[0] ||
      !this.selectedDate[1]
    ) {
      return;
    }

    this.loadingTable = true;

    const startDate = this.formatDate(this.selectedDate[0]);
    const endDate = this.formatDate(this.selectedDate[1]);

    const payload = {
      start_date: startDate,
      end_date: endDate,
      category: '',
      event_status: 'Upcoming',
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
          this.events = (res.data || []).map((item: any, index: number) => ({
            ...item,
            sr: (this.currentPage - 1) * this.pageSize + index + 1,
            client_name: item.client_name || 'N/A',
            event_status: item.event_status?.toLowerCase(),
            stage_status: item.stage_status?.toLowerCase(),
          }));

          this.eventList = this.events;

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

  formatDate(date: Date) {
    return new Date(date).toISOString().split('T')[0];
  }

  goToEventDetails(event: any) {
    const eventId = event.event_id;
    this.router.navigate(['events/calendar-view/event-details', eventId]);
    console.log(event);
  }

  refreshData() {
    this.setCurrentWeek();
    this.getEventList();
  }

  openCalendar(cal: any) {
    cal.toggle();
  }

  goBack() {
    this.location.back();
  }
}
