import { Router } from '@angular/router';
import { MessageService, SelectItem } from 'primeng/api';
import { Component, AfterViewInit, Inject, PLATFORM_ID, ChangeDetectionStrategy } from '@angular/core';
import { GalleriaModule } from 'primeng/galleria';
import { CommonModule } from '@angular/common';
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
import { CommonService } from '../../shared/services/common.service';
import { Location } from '@angular/common';

@Component({
    selector: 'app-inventory',
    imports: [
        CommonModule,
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
        ToastModule,
        TableModule,
    ],
    providers: [MessageService],
    templateUrl: './inventory.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './inventory.component.css'
})
export class InventoryComponent {
  isBrowser = false;
  rangeOptions: SelectItem[] = [
    { label: 'Last 8 months', value: '8m' },
    { label: 'Last 6 months', value: '6m' },
    { label: 'Last 12 months', value: '12m' },
  ];

  selectedRange: string = '';
  selectedDate: Date[] | null = null;
  tabs = ['Week', 'Month', 'Year'];
  selectedTab = 'Month';

  showFilter = false;
  showLocationFilter = false;

  showAddEquipmentModal = false;

  purchaseDate: Date | undefined;
  purchaseTime: Date | undefined;
  isCreatingEquipment: boolean = false;

  subCategories = [
    { label: 'Camera', value: 'camera' },
    { label: 'Lens', value: 'lens' },
    { label: 'Lighting', value: 'lighting' },
    { label: 'Audio', value: 'audio' },
  ];

  chartOption: any; // Your ECharts config here
  equipmentForm!: FormGroup;
  ownershipTypes = [
    { label: 'In House', value: 'in_house' },
    { label: 'Rental', value: 'rental' },
  ];
  loadingTable: boolean = false;
  dashboardData: any = {};
  summary: any = {};
  categoryWise: any[] = [];
  categoryChartOption: any = {};
  categoryChartColors = [
    '#7c3aed',
    '#22c55e',
    '#f59e0b',
    '#0ea5e9',
    '#ef4444',
    '#ec4899',
    '#14b8a6',
    '#8b5cf6',
  ];
  todaysUsage: any[] = [];
  searchText: string = '';
  currentPage: number = 1;
  pageSize: number = 5;
  selectedCategory: string = '';
  selectedOwnership: string = '';

  inventory = [
    {
      event_name: 'Wedding Shoot',
      team: 'Marketing Team',
      count: '8',
      out_time: '08:30 AM',
      expected_return: '06:00 PM',
    },
    {
      event_name: 'Wedding Shoot',
      team: 'Marketing Team',
      count: '8',
      out_time: '08:30 AM',
      expected_return: '06:00 PM',
    },
    {
      event_name: 'Wedding Shoot',
      team: 'Marketing Team',
      count: '8',
      out_time: '08:30 AM',
      expected_return: '06:00 PM',
    },
  ];
  activeTab = 0;

  showNewClientModal: boolean = false;

  budgets = [
    { label: '50k - 1L', value: '50k-1l' },
    { label: '1L - 3L', value: '1l-3l' },
    { label: '3L+', value: '3l+' },
  ];

  deliverables = [
    { label: 'Photography', value: 'photo' },
    { label: 'Video', value: 'video' },
    { label: 'Album', value: 'album' },
  ];

  priorities = [
    { label: 'High', value: 'high' },
    { label: 'Medium', value: 'medium' },
    { label: 'Low', value: 'low' },
  ];

  sources = [
    { label: 'Instagram', value: 'insta' },
    { label: 'Website', value: 'web' },
    { label: 'Reference', value: 'ref' },
  ];

  assignTo = [
    { label: 'Rahul', value: 'rahul' },
    { label: 'Amit', value: 'amit' },
  ];

  followUpDate: Date | undefined;

  contactModes = [
    { label: 'Phone', value: 'phone' },
    { label: 'WhatsApp', value: 'whatsapp' },
    { label: 'Email', value: 'email' },
  ];

  eventRows = [
    {
      date: null,
      shift: '',
      location: '',
    },
  ];

  occasions = [
    { label: 'Wedding', value: 'Wedding' },
    { label: 'Birthday', value: 'Birthday' },
    { label: 'Corporate', value: 'Corporate' },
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

  currentMonth = new Date().getMonth();
  currentYear = new Date().getFullYear();

  days: number[] = [];
  blanks: number[] = [];

  constructor(
    // @Inject(PLATFORM_ID) private platformId: Object,
    private router: Router,
    private fb: FormBuilder,
    private apiService: CommonService,
    private messageService: MessageService,
    private location: Location,
  ) {
    // this.isBrowser = isPlatformBrowser(this.platformId);
  }

  ngOnInit() {
    this.equipmentForm = this.fb.group({
      name: ['', Validators.required],
      category: [''],
      brand: [''],
      model: [''],
      serial_no: [''],
      ownership_type: ['in_house', Validators.required],
      vendor_name: [''],
      vendor_contact: [''],
      per_day_price: [0],
      total_quantity: [1],
      description: [''],
    });

    // ✅ vendor_name is required only when Ownership Type is "rental"
    this.equipmentForm.get('ownership_type')?.valueChanges.subscribe((value) => {
      const vendorNameControl = this.equipmentForm.get('vendor_name');
      if (value === 'rental') {
        vendorNameControl?.setValidators(Validators.required);
      } else {
        vendorNameControl?.clearValidators();
      }
      vendorNameControl?.updateValueAndValidity();
    });

    this.setCurrentWeek();
    this.getEquipmentDashboard();
    this.getEquipmentInventory();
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
      this.getEquipmentDashboard();
    }
  }

  refreshData() {
    this.setCurrentWeek();
    this.getEquipmentDashboard();
  }

  getEquipmentDashboard() {
    this.loadingTable = true;

    let startDate: string | null = null;
    let endDate: string | null = null;

    if (this.selectedDate && this.selectedDate.length === 2) {
      startDate = this.formatDate(this.selectedDate[0]);
      endDate = this.formatDate(this.selectedDate[1]);
    }

    const payload = {
      start_date: startDate,
      end_date: endDate,
    };

    this.apiService.getData('api/inventory/getEquipmentDashboard', payload).subscribe({
      next: (res: any) => {
        if (res.status) {
          this.dashboardData = res.data;

          this.summary = res.data.summary || {};
          this.categoryWise = res.data.category_wise || [];
          this.todaysUsage = res.data.usage || [];

          this.buildCategoryChartOption();
        }

        this.loadingTable = false;
      },
      error: (err) => {
        console.error(err);
        this.loadingTable = false;
      },
    });
  }

  // ✅ Builds a donut chart showing category name + available count only
  // (no in-use / repair breakdown, per UX requirement)
  buildCategoryChartOption() {
    const data = (this.categoryWise || []).map((item: any, index: number) => ({
      name: item.category,
      value: Number(item.available) || 0,
      itemStyle: {
        color: this.categoryChartColors[index % this.categoryChartColors.length],
      },
    }));

    const total = data.reduce((sum: number, d: any) => sum + d.value, 0);

    this.categoryChartOption = {
      tooltip: {
        trigger: 'item',
        confine: true,
        formatter: '{b}: {c} available ({d}%)',
      },
      legend: {
        show: false,
      },
      series: [
        {
          type: 'pie',
          radius: ['58%', '80%'],
          avoidLabelOverlap: true,
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            show: false,
          },
          // ✅ No on-chart hover label — long category names get clipped by
          // the fixed-size chart container. The tooltip (unconstrained,
          // rendered outside the chart canvas) plus the legend list already
          // show the full name + count, so the hover label is disabled here.
          emphasis: {
            scale: true,
            scaleSize: 6,
            label: {
              show: false,
            },
          },
          data,
        },
      ],
      graphic: {
        type: 'text',
        left: 'center',
        top: 'center',
        style: {
          text: `${total}\nAvailable`,
          fontSize: 16,
          fontWeight: 'bold',
          textAlign: 'center',
          fill: '#333',
        },
      },
    };
  }

  formatDate(date: any) {
    if (!date) return null;

    const d = new Date(date);
    const year = d.getFullYear();
    const month = ('0' + (d.getMonth() + 1)).slice(-2);
    const day = ('0' + d.getDate()).slice(-2);

    return `${year}-${month}-${day}`;
  }

  getEquipmentInventory() {
    this.loadingTable = true;

    const payload = {
      search: this.searchText || '',
      page: this.currentPage,
      limit: this.pageSize,
      category: this.selectedCategory || '',
      ownership_type: this.selectedOwnership || '',
    };

    this.apiService.postData('api/inventory/getEquipmentInventory', payload).subscribe({
      next: (res: any) => {
        if (res.status) {
        }

        this.loadingTable = false;
      },
      error: (err) => {
        console.error(err);
        this.loadingTable = false;
      },
    });
  }

  createEquipment() {
    if (this.equipmentForm.invalid) {
      this.equipmentForm.markAllAsTouched();
      return;
    }

    this.isCreatingEquipment = true;

    const payload = this.equipmentForm.value;

    this.apiService.postData('api/inventory/createEquipment', payload).subscribe({
      next: (res: any) => {
        this.isCreatingEquipment = false;

        if (res.status) {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Equipment added successfully',
          });

          this.showAddEquipmentModal = false;
          this.equipmentForm.reset();
        }
      },

      error: (err) => {
        this.isCreatingEquipment = false;

        let errorMessage = 'Equipment addition failed';

        if (err?.error?.errors?.length) {
          errorMessage = err.error.errors.join(', ').replace(/"/g, '');
        } else if (err?.error?.message) {
          errorMessage = err.error.message;
        }

        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errorMessage,
        });

        console.error('API Error:', err);
      },
    });
  }
  toggleFilter() {
    if (this.showLocationFilter) {
      this.showLocationFilter = false;
    }
    this.showFilter = !this.showFilter;
  }

  toggleLocationFilter() {
    if (this.showFilter) {
      this.showFilter = false;
    }
    this.showLocationFilter = !this.showLocationFilter;
  }
  addEventRow() {
    this.eventRows.push({
      date: null,
      shift: '',
      location: '',
    });
  }

  submitForm() {}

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

  openNewClientForm() {
    this.showAddEquipmentModal = true;
  }

  goToAllInventories() {
    this.router.navigateByUrl('inventory/view-inventories');
  }

  goBack() {
    this.location.back();
  }
}
