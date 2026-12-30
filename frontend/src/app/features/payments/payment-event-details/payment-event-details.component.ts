import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  Validators,
} from '@angular/forms';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { TableModule } from 'primeng/table';
import { PaginatorModule } from 'primeng/paginator';
import { CommonService } from '../../../shared/services/common.service';
import { MessageService } from 'primeng/api';
import { ReactiveFormsModule } from '@angular/forms';
import { ToastModule } from 'primeng/toast';

interface EventData {
  event_id:any;
  title: string;
  date: Date | null;
  time: string;
  location: string;
  status: string;
}

@Component({
    selector: 'app-payment-event-details',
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
        TableModule,
        PaginatorModule,
        ReactiveFormsModule,
        ToastModule,
    ],
    providers: [MessageService],
    templateUrl: './payment-event-details.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './payment-event-details.component.css'
})
export class PaymentEventDetailsComponent {
  activeTab = 'Overall View';

  tabs = ['Overall View', 'Event Details', 'Client Personal Details'];

  eventData: EventData = {
    event_id:'',
    title: '',
    date: null,
    time: '',
    location: '',
    status: '',
  };

  client: any = {
    id: '',
    name: '',
    phone: '',
    email: '',
    totalEvents: 0,
    category: '',
    pending: 0,
    totalAmount: 0,
  };

  family = [
    {
      name: 'Yuga Jadhav',
      relation: 'Daughter',
      dob: '14/09/2001',
      status: 'Unmarried',
    },

    {
      name: 'Parth Jadhav',
      relation: 'Son',
      dob: '09/04/2004',
      status: 'Unmarried',
    },

    {
      name: 'Kirti Jadhav',
      relation: 'Wife',
      dob: '03/01/1976',
      status: 'Married',
    },

    {
      name: 'Pradeep Jadhav',
      relation: 'Father',
      dob: '18/09/1956',
      status: '---',
    },
  ];

  teamMembers = [
    {
      name: 'Ajinkya Manurkar',
      role: 'Videographer',
      image: 'https://i.pravatar.cc/40?img=1',
    },

    {
      name: 'Ashitosh Desai',
      role: 'Photographer',
      image: 'https://i.pravatar.cc/40?img=2',
    },

    {
      name: 'Viresh Hiremath',
      role: 'Safety Officer',
      image: 'https://i.pravatar.cc/40?img=3',
    },
  ];

  timelineSteps = [
    'Checklist',
    'Team Allocation',
    'Equipment Allocation',
    'Onsite Operation',
    'Editing',
    'Payment',
    'Delivered',
  ];

  completedStep = 3; // example: first 3 steps completed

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

  paymentOverview = {
    received: 0,
    pending: 0,
    total: 0,
  };

  payments = [];

  tentativeDate: Date | undefined;
  eventId: any;

  upcomingPayment = {
    dueDate: '',
    pendingAmount: 0,
    name: '',
    phone: '',
    email: '',
    location: '',
  };
  equipmentList: any;

  showPaymentModal = false;
  loadingPayment = false;

  paymentTypes = [
    { label: 'Advance', value: 'Advance' },
    { label: 'Partial', value: 'Partial' },
    { label: 'Final', value: 'Final' },
    { label: 'Refund', value: 'Refund' },
  ];

  paymentModes = [
    { label: 'Cash', value: 'Cash' },
    { label: 'UPI', value: 'UPI' },
    { label: 'Bank Transfer', value: 'Bank Transfer' },
    { label: 'Cheque', value: 'Cheque' },
    { label: 'Credit Card', value: 'Credit Card' },
    { label: 'Debit Card', value: 'Debit Card' },
  ];
  paymentForm!: FormGroup;
  milestones: any;

  constructor(
    private location: Location,
    private route: ActivatedRoute,
    private apiService: CommonService,
    private router: Router,
    private fb: FormBuilder,
    private messageService: MessageService,
  ) {}

  ngOnInit() {
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    this.getAllPayments();
    this.getEventPaymentDetails();
    this.paymentForm = this.fb.group({
      amount: ['', Validators.required],
      payment_type: [null, Validators.required],
      payment_mode: [null, Validators.required],
      remarks: [''],
    });
  }

  addPayment() {
    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      return;
    }

    // ✅ Event ID is required — it comes from the loaded event details, not a form field
    if (!this.eventData?.event_id) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Event ID is missing',
      });
      return;
    }

    const payload = {
      event_id: this.eventData.event_id, // or your event_details_id variable
      amount: this.paymentForm.value.amount,
      payment_type: this.paymentForm.value.payment_type,
      payment_mode: this.paymentForm.value.payment_mode,
      remarks: this.paymentForm.value.remarks,
    };

    this.loadingPayment = true;

    this.apiService.postData('api/master/payment/addEventPayment', payload).subscribe({
      next: (res: any) => {
        this.loadingPayment = false;

        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: res.message || 'Payment added successfully',
        });

        this.showPaymentModal = false;

        this.paymentForm.reset();

        // Refresh payment history
        this.getAllPayments();
      },

      error: (err) => {
        this.loadingPayment = false;

        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Unable to add payment',
        });
      },
    });
  }

  getAllPayments() {
    this.apiService
      .getData('api/master/payment/getEventPaymentSummary', this.eventId)
      .subscribe({
        next: (res: any) => {
          if (res?.status && res?.data) {
            const data = res.data;

            // Overview & Client Amounts
            this.paymentOverview = {
              received: Number(data.total_paid || 0),
              pending: Number(data.pending_amount || 0),
              total: Number(data.numeric_budget || data.event_budget || 0),
            };
            this.client.pending = Number(data.pending_amount || 0);

            // History Mapping
            this.payments = (data.payments || []).map((p: any) => ({
              id: p.id || p.payment_id,
              date: p.paid_at || p.created_at ? new Date(p.paid_at || p.created_at) : null,
              amount: p.amount,
              paymentType: p.payment_type,
              paymentMode: p.payment_mode,
              transactionId: p.transaction_id,
              remarks: p.remarks,
              status: p.transaction_id || p.status === 'success' ? 'Completed' : 'Pending',
            }));

            // Milestones
            this.milestones = data.milestones || [];
          }
        },
        error: (err) => console.error(err),
      });
  }

  getEventPaymentDetails() {
    this.apiService
      .getData('api/event/getEventFullDetails', this.eventId)
      .subscribe({
        next: (res: any) => {
          const data = res?.data || {};
          const schedule = data.schedules?.[0] || {};

          // Event Data
          this.eventData = {
            event_id: data.event_id,
            title: data.event_name || data.category || 'Event',
            date: schedule.tentative_date ? new Date(schedule.tentative_date) : null,
            time: schedule.start_time ? `${schedule.start_time} - ${schedule.end_time || ''}` : '',
            location: schedule.venue ? `${schedule.venue}, ${schedule.city}` : '',
            status: data.event_status || 'Pending',
          };

          // Client Details
          this.client = {
            id: data.customer_id || '',
            name: data.customer_name || '',
            phone: data.phone_number || '',
            email: data.email || '',
            totalEvents: 1,
            category: data.category || '',
            pending: Number(data.event_budget || 0),
            totalAmount: Number(data.event_budget || 0),
          };

          // Family Details
          this.family = (data.family_details || []).map((f: any) => ({
            name: f.name,
            relation: f.blood_relation,
            dob: f.dob ? new Date(f.dob).toLocaleDateString() : 'N/A',
            status: 'N/A',
          }));

          // Equipment / Skillsets
          const extractedSkills: string[] = [];
          (data.schedules || []).forEach((sched: any) => {
            (sched.skillsets || []).forEach((sk: any) => {
              if (sk.skillset_name) extractedSkills.push(sk.skillset_name);
            });
          });
          this.equipmentList = extractedSkills;

          // Timeline
          const timeline = data.timeline || [];
          this.timelineSteps = timeline.map((t: any) => t.stage_name);
          const stageIndex = timeline.findIndex(
            (t: any) => t.stage_name === data.current_stage
          );
          this.completedStep = stageIndex === -1 ? 0 : stageIndex + 1;

          // Upcoming Payment Fallback
          this.upcomingPayment = {
            dueDate: schedule.tentative_date
              ? new Date(schedule.tentative_date).toLocaleDateString()
              : '',
            pendingAmount: Number(data.event_budget || 0),
            name: data.customer_name || '',
            phone: data.phone_number || '',
            email: data.email || '',
            location: schedule.venue || '',
          };
        },
        error: (err) => console.error(err),
      });
  }

  maxVisibleMembers = 4;
  showAllMembers = false;

  get visibleMembers() {
    if (this.showAllMembers) return this.teamMembers || [];
    return (this.teamMembers || []).slice(0, this.maxVisibleMembers);
  }

  get remainingCount() {
    return (this.teamMembers?.length || 0) - this.maxVisibleMembers;
  }

  getAvatarColor(name?: string): string {
    const colors = [
      'linear-gradient(135deg, #6D28D9, #A78BFA)',
      'linear-gradient(135deg, #7C3AED, #C4B5FD)',
      'linear-gradient(135deg, #5B21B6, #8B5CF6)',
      'linear-gradient(135deg, #4C1D95, #7C3AED)',
      'linear-gradient(135deg, #9333EA, #E9D5FF)',
    ];

    const safeName = name || '';
    let hash = 0;

    for (let i = 0; i < safeName.length; i++) {
      hash = safeName.charCodeAt(i) + ((hash << 5) - hash);
    }

    return colors[Math.abs(hash) % colors.length];
  }

  getInitials(name?: string): string {
    if (!name) return '?';

    const parts = name.trim().split(' ');
    const first = parts[0]?.charAt(0) || '';
    const last = parts.length > 1 ? parts[parts.length - 1]?.charAt(0) : '';

    return (first + last).toUpperCase();
  }

  toggleMembers() {
    this.showAllMembers = !this.showAllMembers;
  }

  goBack() {
    this.location.back();
  }

  openNewEventForm() {
    this.showNewEventModal = true;
  }

  goToMembers() {
    this.router.navigate(['team/assign-members', this.eventId]);
  }

  goToEquipments() {
    this.router.navigate(['equipment/assign-equipment', this.eventId]);
  }
}
