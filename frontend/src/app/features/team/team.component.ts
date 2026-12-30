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
    selector: 'app-team',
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
    templateUrl: './team.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './team.component.css'
})
export class TeamComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date[] | null = null;

  eventColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'event_name', header: 'Event Name' },
    { field: 'client_name', header: 'Client Name' },
    { field: 'category', header: 'Category' },
    { field: 'tentative_date', header: 'Date', type: 'date' },
    // { field: 'venue', header: 'Venue' },
    // { field: 'event_budget', header: 'Budget', type: 'currency' },
    // { field: 'stage_name', header: 'Stage Name' },
    { field: 'stage_status', header: 'Status', type: 'status' },
    // { field: 'total_team', header: 'Total Team' },
    // { field: 'accepted_team', header: 'Accepted Team' },
    // { field: 'pending_team', header: 'Pending Team' },
  ];

  eventStatusClasses = {
    upcoming: 'status upcoming',
    'in progress': 'status pending',
    'pending': 'status pending',
    confirmed: 'status accepted',
    completed: 'status completed',
    cancelled: 'status rejected',
  };
  loadingTable: boolean = false;
  allEvents: any;
  kpis = {
    total_events: 0,
    fully_assigned_events: 0,
    partially_assigned_events: 0,
    not_assigned_events: 0,
  };
  eventList: any[] = [];
  clients = [];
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

  categories = [
    { label: 'Corporate', value: 'Corporate' },
    { label: 'Lens Poetry', value: 'Lens Poetry' },
    { label: 'Weddings', value: 'Weddings' },
    { label: 'BTS', value: 'BTS' },
    { label: 'Interior Exterior', value: 'Interior Exterior' },
    { label: 'Others', value: 'Others' },
  ];
  tentativeDate: Date | undefined;

  searchText: string = '';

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

  onSearch() {
    this.currentPage = 1;
    this.getEventList();
  }

  onPageChange(event: any) {
    this.currentPage = event.page;
    this.pageSize = event.rows;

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
      stage_name: 'Team',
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

          // Map Team Allocation KPIs
          this.kpis = {
            total_events: res.kpis?.total_events || 0,
            fully_assigned_events: res.kpis?.fully_assigned_events || 0,
            partially_assigned_events: res.kpis?.partially_assigned_events || 0,
            not_assigned_events: res.kpis?.not_assigned_events || 0,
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

  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';
  activeTab = 0;

  showNewEventModal: boolean = false;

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

  activeTabs = 'upcoming';
  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  days: number[] = [];
  blanks: number[] = [];

  familyList: any[] = [];

  dob: Date | null = null;

  viewTeams() {
    this.router.navigate(['team/all-teams']);
  }

  assignTeam(event: any) {
    const eventId = event.event_id;
    this.router.navigate(['team/assign-members', eventId]);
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
}
