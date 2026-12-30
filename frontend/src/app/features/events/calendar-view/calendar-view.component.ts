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
import { CommonService } from '../../../shared/services/common.service';
import { MessageService } from 'primeng/api';

@Component({
    selector: 'app-calendar-view',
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
    templateUrl: './calendar-view.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './calendar-view.component.css'
})
export class CalendarViewComponent {
  selectedTab = 'Month';

  selectedDate: Date | null = null;
  activeTabs = 'upcoming';
  tabs = ['Week', 'Month', 'Year'];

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

  getEventList() {
    const payload = {
      month: this.pad(this.currentMonth + 1),
      year: this.currentYear.toString(),
    };

    this.commonService.postData('api/event/getMonthlyEventSchedule', payload).subscribe({
      next: (res: any) => {
        this.eventsMap = res?.data || {};

        // ✅ IMPORTANT: call AFTER data comes
        const datesWithEvents = Object.keys(this.eventsMap).filter(
          (date) => this.eventsMap[date]?.length > 0,
        );

        if (datesWithEvents.length) {
          const firstDate = datesWithEvents[0]; // e.g. "2026-03-23"
          const day = Number(firstDate.split('-')[2]);
          this.selectDate(day);
        }
      },
      error: (err) => {
        console.error(err);
      },
    });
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

  hasEvent(day: number | null): boolean {
    if (!day) return false;

    const date = this.formatDateKey(day);
    return this.eventsMap[date]?.length > 0;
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
    const eventId = event.id;

    this.router.navigate(['events/calendar-view/event-details', eventId]);
  }
}
