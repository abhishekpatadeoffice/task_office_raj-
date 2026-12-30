import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { FormBuilder, FormGroup, FormsModule } from '@angular/forms';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { CommonService } from '../../../shared/services/common.service';
import { CommonTableComponent } from '../../../shared/components/common-table/common-table.component';
import { ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { environment } from '../../../../environments/environment';

@Component({
    selector: 'app-even-details',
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
        CommonTableComponent,
        ReactiveFormsModule,
        TableModule,
        ToastModule,
    ],
    templateUrl: './even-details.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './even-details.component.css'
})
export class EvenDetailsComponent {
  activeTab = 'Overall View';

  tabs = [
    'Overall View',
    'Event Details',
    'Client Personal Details',
    'Deliverables',
  ];

  eventData: any = {};
  client: any = {};
  teamMembers: any[] = [];
  family: any[] = [];
  timelineSteps: string[] = [];
  completedStep: number = 0;

  showNewEventModal: boolean = false;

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
  loadingTable: boolean = false;
  eventId: any;
  eventDetails: any = {};
  equipmentList: string[] = []; // already good
  checklist: any[] = [];
  // ADD THESE VARIABLES
  deliverables: any[] = [];
  deliverableTimeline: any = {};
  searchText: any = '';

  deliverableColumns = [
    { field: 'sr', header: 'Sr. No.' },
    { field: 'deliverable_name', header: 'Deliverable Name' },
    { field: 'deliverable_type', header: 'Deliverable Type' },
    { field: 'category', header: 'Category' },
    { field: 'duration', header: 'Duration' },
    { field: 'last_event_date', header: 'Last Event Date', type: 'date' },
    {
      field: 'sent_to_client_date',
      header: 'Sent To Client Date',
      type: 'date',
    },
    {
      field: 'client_approval_date',
      header: 'Client Approval Date',
      type: 'date',
    },
    { field: 'timeline_status', header: 'Timeline Status', type: 'status' },
  ];

  deliverableStatusClasses = {
    upcoming: 'status upcoming',
    not_started: 'status pending',
    completed: 'status completed',
  };
  deliverableTableData!: {
    sr: number;
    deliverable_name: any;
    deliverable_type: any;
    category: any;
    duration: any;
    last_event_date: any;
    deadline_date: any;
    days_left: any;
    timeline_status: any;
  }[];
  showUpdateModal: boolean = false;
  editForm!: FormGroup;
  isUpdating = false;
  schedules: any;
  primarySchedule: any;
  eventSchedules: any[] = [];
  selectedDate: any = null;
  selectedSchedule: any = null;

  // Full API data
  fullSchedules: any[] = [];
  dateOptions!: { label: string; value: any }[];

  constructor(
    private location: Location,
    private apiService: CommonService,
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private router: Router,
  ) {}

  // ✅ Only Admin (role) and Managing Director (department) get full
  // access — Customer Details and Budget are hidden from every other
  // department that has been given access to Event Details.
  isFullAccess: boolean = false;

  get visibleTabs() {
    return this.isFullAccess
      ? this.tabs
      : this.tabs.filter((t) => t !== 'Client Personal Details');
  }

  setAccessFlags() {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      const roleName = (user?.rolename || '').trim().toLowerCase();
      const departmentName = (user?.department_name || '').trim().toLowerCase();
      this.isFullAccess = roleName === 'admin' || departmentName === 'managing director';
    } catch {
      this.isFullAccess = false;
    }
  }

  ngOnInit() {
    this.setAccessFlags();
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    this.editForm = this.fb.group({
      sent_to_client_date: [''],
      client_approval_date: [''],
    });
    this.getEventScheduleWithSkillsets();
    this.getEventFullDetails();
  }

  getEventScheduleWithSkillsets() {
    this.apiService
      .getData('api/team/getEventScheduleWithSkillsets', this.eventId)
      .subscribe({
        next: (res: any) => {
          // Fix #1: Check res.status instead of res.success
          if (res?.status && Array.isArray(res?.data)) {
            this.eventSchedules = res.data || [];

            // Map dropdown options using event_schedule_id
            this.dateOptions = this.eventSchedules.map((item: any) => ({
              label: `${this.formatDate(item.tentative_date)} (${item.shift})`,
              value: item.event_schedule_id, // Fix #2: Correct ID key from JSON
            }));

            // Auto-select first option
            if (this.eventSchedules.length > 0) {
              const first = this.eventSchedules[0];

              this.selectedSchedule = first;
              this.selectedDate = first.event_schedule_id; // Fix #3: Correct ID key

              // Trigger change handler to populate dependent views
              this.onDateChange(first.event_schedule_id);
            }
          }
        },
        error: (err) => {
          console.error('Error fetching event schedules:', err);
        },
      });
  }

  formatDate(date: string): string {
    const d = new Date(date);

    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  getTimelineColor(color: string): string {
    const map: any = {
      green: '#22c55e',
      orange: '#f59e0b',
      red: '#ef4444',
      blue: '#3b82f6',
      default: '#9ca3af',
    };
    return map[color] || '#9ca3af';
  }

  // Property to track expansion state
isSkillsExpanded: boolean = false;

// Method to toggle the state
toggleSkills() {
  this.isSkillsExpanded = !this.isSkillsExpanded;
}

  // 1. Add these properties inside EvenDetailsComponent
  uploadedFiles: any[] = [];
  baseUrl: string = environment._url; // Replace with your file base URL / S3 endpoint

  // 2. Map uploaded_files in getEventFullDetails()
  getEventFullDetails() {
    this.loadingTable = true;

    this.apiService
      .getData('api/event/getEventFullDetails', this.eventId)
      .subscribe({
        next: (res: any) => {
          const data = res?.data || {};

          // Extract uploaded files
          this.uploadedFiles = data.uploaded_files || [];

          // ... existing mappings for schedules, deliverables, client, family, etc.
          const schedules = data.schedules || [];
          const deliverables = data.deliverables || [];
          const familyDetails = data.family_details || [];
          const timeline = data.timeline || [];

          this.deliverables = deliverables;
          this.deliverableTimeline = data.deliverable_timeline || {
            photo: [],
            video: [],
          };

          // Map full schedules to include skillsets and counts
          this.fullSchedules = schedules.map((schedule: any) => ({
            ...schedule,
            // Ensure skillsets is always an array
            skillsets: schedule.skillsets || schedule.skills || [],
          }));

          this.deliverableTableData = deliverables.map(
            (d: any, index: number) => ({
              id: d.event_deliverable_id,
              sr: index + 1,
              deliverable_name: d.deliverable_name || 'Untitled',
              deliverable_type: d.deliverable_type,
              category: d.deliverable_category || 'N/A',
              duration: `${d.duration} ${d.duration_unit}`,
              last_event_date: d.last_event_date,
              deadline_date: d.deadline_date,
              days_left: d.days_left ?? 'N/A',
              timeline_status: d.timeline_status,
              sent_to_client_date: d.sent_to_client_date,
              client_approval_date: d.client_approval_date,
            }),
          );

          const firstSchedule = schedules[0];
          this.eventData = {
            title: data.event_name || 'Untitled Event',
            date: firstSchedule?.tentative_date || null,
            time: firstSchedule
              ? `${firstSchedule.start_time} - ${firstSchedule.end_time}`
              : 'N/A',
            location: firstSchedule ? firstSchedule.venue : 'N/A',
            status: data.event_status || 'In Progress',
          };

          // ✅ Event-specific details only — schedule fields (date, time,
          // shift, venue) are already shown in the Schedule Details card
          // below, so they are intentionally left out here.
          this.eventDetails = {
            name: data.event_name || 'Untitled Event',
            category: data.category || 'N/A',
            event_type: data.event_type || 'N/A',
            budget: data.event_budget || null,
            status: data.event_status || 'N/A',
            occasion: data.occasion || 'N/A',
            source: data.source || 'N/A',
            source_email: data.source_email || 'N/A',
            source_mobileno: data.source_mobileno || 'N/A',
          };

          this.family = familyDetails.map((f: any) => ({
            name: f.name,
            relation: f.blood_relation,
            dob: f.dob ? new Date(f.dob) : null,
            status: 'Active',
          }));

          this.client = {
            id: data.customer_id || '-',
            name: `${data.title || ''} ${data.customer_name || '-'}`.trim(),
            phone: data.phone_number || '-',
            email: data.email || '-',
            totalEvents: 1,
            category: data.category || '-',
            pending: 0,
            totalAmount: data.event_budget || 0,
          };

          this.fullSchedules = schedules;
          this.checklist = timeline;

          if (this.selectedDate) {
            this.onDateChange(this.selectedDate);
          }

          this.loadingTable = false;
        },
        error: (err) => {
          console.error('Error fetching event details:', err);
          this.loadingTable = false;
        },
      });
  }

  // 3. Helper methods for viewing and downloading files
  getFileUrl(filePath: string): string {
    // Fixes missing slash after port or domain automatically
    const rawUrl = `${this.baseUrl}/${filePath}`;
    return rawUrl.replace(/([^:]\/)\/+/g, '$1');
  }

  viewFile(file: any) {
    const url = this.getFileUrl(file.file_path);
    window.open(url, '_blank');
  }

  downloadFile(file: any) {
    const url = this.getFileUrl(file.file_path);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.file_name;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  getFileIcon(fileName: string): string {
    if (!fileName) return 'pi pi-file';
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'pdf':
        return 'pi pi-file-pdf text-red-500';
      case 'jpg':
      case 'jpeg':
      case 'png':
        return 'pi pi-image text-blue-500';
      case 'doc':
      case 'docx':
        return 'pi pi-file-word text-blue-700';
      default:
        return 'pi pi-file text-purple-500';
    }
  }

  onDateChange(scheduleId: any) {
    // Use event_schedule_id instead of id
    const selected = this.fullSchedules.find(
      (s: any) => s.event_schedule_id == scheduleId,
    );

    if (selected) {
      // ✅ Only update the selected schedule (drives the Schedule Details
      // card). `eventDetails` holds event-level fields only (name, category,
      // event_type, budget, status, occasion, source, source_email,
      // source_mobileno) and must not be overwritten here.
      this.selectedSchedule = selected;
    }
  }

  selectedDeliverableId: string = '';

  openEditDialogue(deliverable: any) {
    debugger;
    this.selectedDeliverableId = deliverable.id;
    this.showUpdateModal = true;

    this.editForm.patchValue({
      sent_to_client_date: deliverable.sent_to_client_date
        ? new Date(deliverable.sent_to_client_date)
        : null,
      client_approval_date: deliverable.client_approval_date
        ? new Date(deliverable.client_approval_date)
        : null,
    });
  }

  updateDeliverable() {
    if (this.editForm.invalid) return;
    this.isUpdating = true;

    const formValue = this.editForm.value;

    const payload = {
      sent_to_client_date: formValue.sent_to_client_date
        ? this.formatDateTime(formValue.sent_to_client_date)
        : null,
      client_approval_date: formValue.client_approval_date
        ? this.formatDateTime(formValue.client_approval_date)
        : null,
    };

    this.apiService
      .updateData(
        `api/event/updateEventDeliverableDatesForAdmin/${this.selectedDeliverableId}`,
        payload,
      )
      .subscribe({
        next: (res: any) => {
          this.showUpdateModal = false;

          // 🔄 Refresh data
          this.getEventFullDetails();
          this.isUpdating = false;
        },
        error: (err) => {
          console.error(err);
          this.isUpdating = false;
        },
      });
  }

  formatDateTime(date: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
      date.getHours(),
    )}:${pad(date.getMinutes())}:00`;
  }

  goBack() {
    this.location.back();
  }

  openNewEventForm() {
    this.showNewEventModal = true;
  }

  showAllMembers = false;

  getInitials(name: string): string {
    if (!name) return '';

    const parts = name.trim().split(' ');

    if (parts.length === 1) {
      return parts[0].charAt(0).toUpperCase();
    }

    return (
      parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
    ).toUpperCase();
  }

  getAvatarColor(name: string): string {
    const colors = [
      'linear-gradient(135deg, #6D28D9, #A78BFA)',
      'linear-gradient(135deg, #7C3AED, #C4B5FD)',
      'linear-gradient(135deg, #5B21B6, #8B5CF6)',
      'linear-gradient(135deg, #4C1D95, #7C3AED)',
      'linear-gradient(135deg, #9333EA, #E9D5FF)',
    ];

    let hash = 0;
    for (let i = 0; i < (name || '').length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }

    const index = Math.abs(hash) % colors.length;
    return colors[index];
  }

  get visibleMembers() {
    const members = this.teamMembers || []; // ✅ safety

    return this.showAllMembers ? members : members.slice(0, 4);
  }

  get remainingCount() {
    const length = this.teamMembers?.length || 0; // ✅ safety
    return length > 4 ? length - 4 : 0;
  }

  toggleMembers() {
    this.showAllMembers = !this.showAllMembers;
  }

  goToEquipments() {
    this.router.navigate(['equipment/assign-equipment', this.eventId]);
  }

  goToMembers() {
    this.router.navigate(['team/assign-members', this.eventId]);
  }
}
