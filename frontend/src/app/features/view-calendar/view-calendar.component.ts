import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { FormsModule } from '@angular/forms';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { CommonService } from '../../shared/services/common.service';
import { MessageService } from 'primeng/api';

@Component({
    selector: 'app-view-calendar',
    imports: [
        CommonModule,
        SelectModule,
        ButtonModule,
        TooltipModule,
        DialogModule,
        DatePickerModule,
        InputTextModule,
        TextareaModule,
        FormsModule,
        RadioButtonModule,
    ],
    providers: [MessageService],
    templateUrl: './view-calendar.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './view-calendar.component.css'
})
export class ViewCalendarComponent {
  selectedTab = 'All';

  selectedDate: Date | null = null;
  activeTabs = 'upcoming';
  tabs = ['All', 'Events', 'Enquiries'];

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

  showFilter = false;
  showNewEventModal: boolean = false;

  currentDate = new Date();
  currentMonth!: number;
  currentYear!: number;

  calendarDays: (number | null)[] = [];

  weekDays = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

  events: any[] = [
    {
      date: '2026-03-04',
      title: 'Patel Wedding Shoot',
      time: '10:00 AM - 4:00 PM',
      location: 'Harshad hall, FC road, Pune.',
    },
    {
      date: '2026-03-10',
      title: 'Corporate Event',
      time: '11:00 AM - 2:00 PM',
      location: 'Hinjewadi Phase 2',
    },
  ];

  selectedEvents: any[] = [];
  eventId: string = '';
  selectedDay: number | null = null;
  selectedFullDate: Date | null = null;

  constructor(
    // @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private location: Location,
    private route: ActivatedRoute,
    private commonService: CommonService,
    private messageService: MessageService,
  ) {
    // this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit() {
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    this.currentMonth = this.currentDate.getMonth();
    this.currentYear = this.currentDate.getFullYear();
    this.getEventList();
    this.generateCalendar();
  }

  eventsMap: any = {}; // 👈 store full response

  onTabChange(tab: string) {
    this.selectedTab = tab;
    this.getEventList(); // ✅ call API on tab change
  }

 getEventList() {
  const payload = {
    month: this.pad(this.currentMonth + 1),
    year: this.currentYear.toString(),
    type: this.mapTabToType(this.selectedTab),
  };

  this.commonService.postData('api/event/getMonthlySchedule', payload).subscribe({
    next: (res: any) => {
      const rawData = res?.data || {};

      // Map raw API fields to the properties expected by the HTML template
      Object.keys(rawData).forEach((dateKey) => {
        if (rawData[dateKey]?.items?.length) {
          rawData[dateKey].items = rawData[dateKey].items.map((item: any) => ({
            ...item,
            // Fallback mappings
            name: item.name || item.occasion || item.category || 'N/A',
            client_name: item.client_name || item.customer_name || 'N/A',
            // `status` from the API is the true/false "not deleted" flag; the real status is
            // enquiry_status (enquiries) or event_status (events).
            status: item.enquiry_status || item.event_status || 'New',
            time: item.time || (item.start_time && item.end_time ? `${item.start_time} - ${item.end_time}` : 'N/A'),
            team_count: item.team_count ?? 0,
            dress_code: item.dress_code || 'N/A',
          }));
        }
      });

      this.eventsMap = rawData;

      const allDates = Object.keys(this.eventsMap);
      if (allDates.length) {
        const firstDate = allDates[0];
        const day = Number(firstDate.split('-')[2]);
        this.openDayDialog(day);
      }
    },
    error: (err) => console.error(err),
  });
}

  mapTabToType(tab: string): string {
    switch (tab) {
      case 'Events':
        return 'event';
      case 'Enquiries':
        return 'enquiry';
      default:
        return 'all';
    }
  }

 // Helper method to check if a day is today
isToday(day: number | null): boolean {
  if (!day) return false;
  const today = new Date();
  return (
    day === today.getDate() &&
    this.currentMonth === today.getMonth() &&
    this.currentYear === today.getFullYear()
  );
}

getDayClass(day: number | null): string {
  if (!day) return '';

  const classes: string[] = [];

  // Check if today
  if (this.isToday(day)) {
    classes.push('today-day');
  }

  // Check if selected
  if (this.selectedDay === day) {
    classes.push('selected-day');
  }

  const dateKey = this.getDateKey(day);
  const data = this.eventsMap[dateKey];

  if (!data) return classes.join(' ');

  const items = data.items || [];
  const hasEvent = items.some((i: any) => i.type === 'event');
  const hasEnquiry = items.some((i: any) => i.type === 'enquiry');

  if (hasEvent && hasEnquiry) {
    classes.push('both-day');
  } else if (hasEvent) {
    classes.push('event-day'); // 🔵 Event → Blue
  } else if (hasEnquiry) {
    classes.push('enquiry-day'); // 🟠 Enquiry → Orange
  } else if (data?.capacity?.capacity_color) {
    classes.push(data.capacity.capacity_color);
  }

  return classes.join(' ');
}

  formatStatus(status: any): string {
    if (!status || typeof status !== 'string') return 'N/A';

    return status
      .replace(/-/g, ' ') // in-progress → in progress
      .replace(/\b\w/g, (c) => c.toUpperCase()); // capitalize
  }

  getDateKey(day: number): string {
    const month = this.pad(this.currentMonth + 1);
    const d = this.pad(day);
    return `${this.currentYear}-${month}-${d}`;
  }

  selectedDayData: any = null;

  openDayDialog(day: number) {
    this.selectedDay = day; // ✅ selected store

    const dateKey = this.getDateKey(day);
    this.selectedDayData = this.eventsMap[dateKey] || null;
    this.selectedFullDate = new Date(this.currentYear, this.currentMonth, day);
  }

  goBack() {
    this.location.back();
  }

  get monthName() {
    return new Date(this.currentYear, this.currentMonth)
      .toLocaleString('default', { month: 'long' })
      .toUpperCase();
  }

  generateCalendar() {
    this.calendarDays = [];

    const firstDay = new Date(this.currentYear, this.currentMonth, 1);
    const lastDay = new Date(this.currentYear, this.currentMonth + 1, 0);

    let startDay = firstDay.getDay();
    startDay = startDay === 0 ? 6 : startDay - 1;

    for (let i = 0; i < startDay; i++) {
      this.calendarDays.push(null);
    }

    for (let i = 1; i <= lastDay.getDate(); i++) {
      this.calendarDays.push(i);
    }
  }

  prevMonth() {
    this.currentMonth--;

    if (this.currentMonth < 0) {
      this.currentMonth = 11;
      this.currentYear--;
    }

    this.generateCalendar();
    this.getEventList(); // ✅ ADD THIS
  }

  nextMonth() {
    this.currentMonth++;

    if (this.currentMonth > 11) {
      this.currentMonth = 0;
      this.currentYear++;
    }

    this.generateCalendar();
    this.getEventList(); // ✅ ADD THIS
  }

  hasData(day: number) {
    const key = this.getDateKey(day);
    return this.eventsMap[key]?.items?.length > 0;
  }

  selectDate(day: number | null) {
    if (!day) return;

    const date = this.formatDateKey(day);
    const events = this.eventsMap[date] || [];

    this.selectedEvents = events.map((e: any) => ({
      id: e.event_id,
      title: e.event_name || e.client_name,
      time: e.event_time,
      location: e.venue,
    }));
  }

  formatDateKey(day: number): string {
    const month = this.pad(this.currentMonth + 1);
    const d = this.pad(day);

    return `${this.currentYear}-${month}-${d}`;
  }

  pad(num: number) {
    return num < 10 ? '0' + num : num;
  }

  toggleFilter() {
    this.showFilter = !this.showFilter;
  }

  openNewEventForm() {
    this.showNewEventModal = true;
  }

  days: number[] = [];
  blanks: number[] = [];

  addresses = [{ address: '', type: '' }];

  family = {
    name: '',
    dob: null,
    relation: '',
  };

  familyList: any[] = [];

  addAddress() {
    this.addresses.push({
      address: '',
      type: '',
    });
  }

  dob: Date | null = null;

  addFamily() {
    this.familyList.push({ ...this.family });

    this.family = {
      name: '',
      dob: null,
      relation: '',
    };
  }

  deleteFamily(i: number) {
    this.familyList.splice(i, 1);
  }

  goToEventDetails(event: any) {
    const eventId = event.event_id;

    this.router.navigate(['events/calendar-view/event-details', eventId]);
  }

  showDayDialog: boolean = false;
  markSoldOut() {
    console.log('Marked sold out for:', this.selectedDate);

    // Example: call API
    // this.commonService.postData('api/soldout', { date: this.selectedDate }).subscribe()

    this.showDayDialog = false;
  }
}
