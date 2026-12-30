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
import { CommonService } from '../../../shared/services/common.service';
import { ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { CommonTableComponent } from '../../../shared/components/common-table/common-table.component';
import { Location } from '@angular/common';

@Component({
    selector: 'app-all-teams',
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
    templateUrl: './all-teams.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './all-teams.component.css'
})
export class AllTeamsComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';

  chartOption: any; // Your ECharts config here

  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';

  showFilter = false;
  allTeams: any;

  currentPage = 1;
  pageSize = 10;
  totalRecords = 0;

  toggleFilter() {
    this.showFilter = !this.showFilter;
  }

  teamDetails = [
    {
      profile: 'https://randomuser.me/api/portraits/men/1.jpg',
      member_name: 'Ajinkya Manukar',
      specialization: 'Photographer',
      mob_no: '9167804688',
      email_id: 'Ajinkya78@gmail.com',
      experience: '6 Years',
      total_comp_events: '56',
      status: 'Available',
    },
    {
      profile: 'https://randomuser.me/api/portraits/men/1.jpg',
      member_name: 'Ashitosh Desai',
      specialization: 'Video Editor',
      mob_no: '9167804688',
      email_id: 'ashi765@gmail.com',
      experience: '2 Years',
      total_comp_events: '13',
      status: 'On Event',
    },
    {
      profile: 'https://randomuser.me/api/portraits/men/3.jpg',
      member_name: 'Pranav Jadhav',
      specialization: 'Supervisor',
      mob_no: '9167804688',
      email_id: 'pranavj@gmail.com',
      experience: '12 Years',
      total_comp_events: '145',
      status: 'On Leave',
    },
  ];
  activeTab = 0;

  showNewEventModal: boolean = false;

  openCalendar(cal: any) {
    cal.toggle();
  }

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

  statusOptions = [
    { label: 'All Status', value: '' },
    { label: 'In House', value: 'inhouse' },
    { label: 'Rental', value: 'rental' },
  ];

  specializationOptions = [
    { label: 'All Specializations', value: '' },
    { label: 'Photographer', value: 'photographer' },
    { label: 'Videographer', value: 'videographer' },
    { label: 'Editor', value: 'editor' },
  ];

  teamColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'profile_image', header: 'Profile' },
    { field: 'name', header: 'Name' },
    { field: 'email', header: 'Email' },
    { field: 'phone_number', header: 'Phone' },
    { field: 'employment_type', header: 'Employment Type' },
    { field: 'experience', header: 'Experience' },
    { field: 'total_accepted_events', header: 'Completed Events' },
    { field: 'availability_status', header: 'Status' },
  ];
  eventStatusClasses = {
    'on event': 'status pending',
    'available': 'status completed',
  };

  selectedDate: Date[] | null = null;
  loadingTable: boolean = false;
  searchText: string = '';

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
    this.loadingTable = true;

    // let startDate: string | null = null;
    // let endDate: string | null = null;

    // if (this.selectedDate && this.selectedDate.length === 2) {
    //   startDate = this.formatDate(this.selectedDate[0]);
    //   endDate = this.formatDate(this.selectedDate[1]);
    // }

    // const payload = {
    //   start_date: startDate,
    //   end_date: endDate,
    // };

    this.commonService.getData('api/team/getAllTeamMembers').subscribe({
      next: (res: any) => {
        this.allTeams = res.data.map((member: any) => ({
          ...member,
          name: `${member.first_name} ${member.last_name}`,
          profile: member.first_name?.charAt(0),
        }));

        this.totalRecords = res.totalRecords || res.total || res.data.length;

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

  viewTeams() {
    this.router.navigate(['team/assign-members']);
  }

  assignTeam() {
    this.router.navigate(['team/assign-members']);
  }

  openAddMembersForm() {}

  goBack() {
    this.location.back();
  }
}
