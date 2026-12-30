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
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  Validators,
} from '@angular/forms';
import { RadioButtonModule } from 'primeng/radiobutton';
import { Router } from '@angular/router';
import { Location } from '@angular/common';
import { CommonService } from '../../../shared/services/common.service';
import { ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TabsModule } from 'primeng/tabs';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../../environments/environment';

@Component({
    selector: 'app-checklist-details',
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
        ReactiveFormsModule,
        TableModule,
        ToastModule,
        TabsModule,
    ],
    providers: [MessageService],
    templateUrl: './checklist-details.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './checklist-details.component.css'
})
export class ChecklistDetailsComponent {
  activeTab = 0;

  tabs = ['Overall View', 'Event Details', 'Client Personal Details'];

  eventData = {
    title: 'Joshi Wedding Shoot',
    date: '28 Feb, 2026',
    time: '10:00 AM - 6:00 PM',
    location: 'Harshad hall, FC road, Pune',
    status: '',
  };

  client = {
    id: '10Af343',
    name: 'Pradeep Joshi',
    phone: '9787566557',
    email: 'Pradeep56@gmail.com',

    totalEvents: 2,
    category: 'Wedding Shoot',

    pending: '₹45,000',
    totalAmount: '₹4,85,000',

    anniversary: '12/09/1989',
    age: '40 Yrs',
    designation: 'IT Engineer',
    relation: 'Uncle',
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

  teamMembers: {
    id: string;
    name: string;
    role: string;
    status: string;
    profile_image: string | null;
  }[] = [];

  timelineSteps = [];

  itineraryImages = true; // example condition

  completedStep = 2; // example: first 3 steps completed

  showChecklistModal: boolean = false;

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

  showCheckListDialogue: boolean = false;
  eventForm!: FormGroup;
  attachmentsFile!: File | null;
  subAttachmentsFile!: File | null;
  selectedDate: Date[] | null = null;
  eventId: string = '';
  checklistData: any;
  checklists: any[] = [];
  isEditMode = false;
  editingChecklistId: any;
  eventHeader: any;
  eventDetails: any;
  equipmentText: string = '';
  isChecklistSubmitting = false;
  // Add these properties to ChecklistDetailsComponent class
  removedItemIds: number[] = [];
  removedAttachmentIds: number[] = [];

  constructor(
    private location: Location,
    private router: Router,
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private commonService: CommonService,
    private messageService: MessageService,
  ) {}

  ngOnInit() {
    this.eventForm = this.fb.group({
      event_details_id: ['', Validators.required], // ✅ Event ID — required (auto-filled from the route)
      name: ['', Validators.required], // Added required validator
      description: [''],
      is_predefined: [false],
      items: this.fb.array([]),
    });

    this.setCurrentWeek();
    this.addChecklistItem();
    this.eventId = this.route.snapshot.paramMap.get('eventId') || '';
    this.eventForm.patchValue({ event_details_id: this.eventId });
    this.getChecklistByEvent();
    this.getEventDetails();
  }

  openNewChecklistForm() {
    this.showCheckListDialogue = true;
    this.eventForm.reset();
    this.eventForm.patchValue({
      event_details_id: this.eventId, // reset() clears it — restore it
      is_predefined: false, // default to false if not selected
    });
    this.isEditMode = false;
  }

  getEventDetails() {
    this.commonService
      .getData('api/checklist/getEventFullDetails', this.eventId)
      .subscribe({
        next: (res: any) => {
          if (!res?.status || !res?.data) return;

          const eventData = res.data.event || {};
          const schedules = res.data.schedules || [];
          const checklists = res.data.checklists || [];

          // 1. Header Banner Mapping
          const primarySchedule = schedules[0] || {};
          this.eventHeader = {
            event_name: eventData.event_name || 'Event',
            date: primarySchedule.tentative_date
              ? new Date(primarySchedule.tentative_date).toLocaleDateString(
                  'en-GB',
                )
              : 'N/A',
            time: primarySchedule.start_time
              ? `${primarySchedule.start_time} - ${primarySchedule.end_time}`
              : 'N/A',
            venue: primarySchedule.venue
              ? `${primarySchedule.venue}${primarySchedule.city ? ', ' + primarySchedule.city : ''}`
              : 'N/A',
          };

          // 2. Schedule Details Mapping
          this.eventDetails = {
            event_name: eventData.event_name || 'Event',
            schedules: schedules.map((sch: any) => ({
              tentative_date: sch.tentative_date
                ? new Date(sch.tentative_date).toLocaleDateString('en-GB')
                : 'N/A',
              start_time: sch.start_time || 'N/A',
              end_time: sch.end_time || 'N/A',
              shift: sch.shift || 'N/A',
              venue: sch.venue || 'N/A',
            })),
            tentative_date: primarySchedule.tentative_date
              ? new Date(primarySchedule.tentative_date).toLocaleDateString(
                  'en-GB',
                )
              : 'N/A',
            start_time: primarySchedule.start_time || 'N/A',
            end_time: primarySchedule.end_time || 'N/A',
            shift: primarySchedule.shift || 'N/A',
            venue: primarySchedule.venue || 'N/A',
            equipment: eventData.equipment || '',
          };

          // 3. Equipment Formatting
          if (this.eventDetails.equipment) {
            const unique = [
              ...new Set(
                this.eventDetails.equipment
                  .split(',')
                  .map((e: string) => e.trim().toLowerCase()),
              ),
            ];
            this.equipmentText = unique
              .map((e: any) => e.charAt(0).toUpperCase() + e.slice(1))
              .join(', ');
          } else {
            this.equipmentText = '';
          }

          // 4. Update Timeline Steps ONLY (DO NOT overwrite this.checklistData)
          if (checklists.length > 0) {
            this.timelineSteps = checklists.map(
              (c: any) => c.checklist_name || 'Step',
            );
            this.completedStep = checklists.filter(
              (c: any) => c.checklist_status === 'Completed',
            ).length;
          }

          // 5. Assigned Members Mapping
          this.teamMembers = (eventData.family_details || []).map((f: any) => ({
            name: f.name,
            status: f.blood_relation || 'Family Member',
          }));
        },
        error: (err) => {
          console.error('Error loading event details:', err);
        },
      });
  }

  getChecklistByEvent() {
    this.commonService
      .postDataWithParam('api/checklist/getChecklistByEvent', this.eventId, {})
      .subscribe({
        next: (res: any) => {
          this.checklistData = (res.data || []).map((c: any) => ({
            ...c,
            checklist_id: c.checklist_id,
            name: c.checklist_name,
            is_completed: c.checklist_status === 'Completed',
            open: false,
            attachments: (c.attachments || []).map((att: any) => ({
              ...att,
              formatted_url: this.getFileUrl(att.file_url),
            })),
            items: (c.items || []).map((item: any) => ({
              ...item,
              id: item.checklist_item_id,
              name: item.item_name,
              description: item.description,
              is_completed: item.item_status === 'Completed',
              attachments: (item.attachments || []).map((att: any) => ({
                ...att,
                formatted_url: this.getFileUrl(att.file_url),
              })),
            })),
          }));
        },
        error: (err) => console.error('Error fetching checklists:', err),
      });
  }

  toggleAccordion(checklist: any) {
    checklist.open = !checklist.open;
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

  get items(): FormArray {
    return this.eventForm.get('items') as FormArray;
  }

  addChecklistItem() {
    const item = this.fb.group({
      name: [''],
      description: [''],
      attachments: this.fb.array([
        this.fb.group({
          file: [null],
        }),
      ]),
    });

    this.items.push(item);
  }

  attachmentsPreview: string | null = null;
  subAttachmentsPreview: string | null = null;

  onAttachmentSelect(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    this.attachmentsFile = file;

    if (file.type.startsWith('image/')) {
      this.attachmentsPreview = URL.createObjectURL(file);
    } else {
      this.attachmentsPreview = null;
    }
  }

  onSubAttachmentSelect(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    this.subAttachmentsFile = file;

    if (file.type.startsWith('image/')) {
      this.subAttachmentsPreview = URL.createObjectURL(file);
    } else {
      this.subAttachmentsPreview = null;
    }
  }

  goBack() {
    this.location.back();
  }

  statusOptions = [
    { label: 'Checked', value: true },
    { label: 'Not Checked', value: false },
  ];

  subChecklist = [{ name: '', description: '' }];

  addSubChecklist() {
    this.subChecklist.push({
      name: '',
      description: '',
    });
  }
  previewUrls: string[] = [];
  selectedFiles: File[] = [];

  onFileSelected(event: any) {
    const files: FileList = event.target.files;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      this.selectedFiles.push(file);

      const reader = new FileReader();
      reader.onload = (e: any) => {
        this.previewUrls.push(e.target.result);
      };

      reader.readAsDataURL(file);
    }
  }

  removeImage(index: number) {
    this.previewUrls.splice(index, 1);
    this.selectedFiles.splice(index, 1);
  }

  getAttachments(i: number): FormArray {
    return this.items.at(i).get('attachments') as FormArray;
  }
  addAttachment(i: number) {
    const attachment = this.fb.group({
      file: [null],
    });

    this.getAttachments(i).push(attachment);
  }

  removeAttachment(itemIndex: number, attachIndex: number) {
    this.getAttachments(itemIndex).removeAt(attachIndex);
  }

  onItemAttachmentSelect(event: any, itemIndex: number, attachIndex: number) {
    const file = event.target.files[0];
    if (!file) return;

    this.getAttachments(itemIndex).at(attachIndex).patchValue({
      file: file,
    });
  }
  createChecklist() {
    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      return;
    }

    this.isChecklistSubmitting = true;
    const formValue = this.eventForm.value;

    const formData = new FormData();

    formData.append('event_id', this.eventId);
    formData.append('checklist_name', formValue.name);
    formData.append('description', formValue.description);
    formData.append('is_predefined', formValue.is_predefined ?? false);

    // ITEMS JSON
    const itemsPayload = formValue.items
      .filter((item: any) => item.name)
      .map((item: any) => ({
        item_name: item.name,
        description: item.description,
      }));

    formData.append('items', JSON.stringify(itemsPayload));

    // MAIN ATTACHMENT
    if (this.attachmentsFile) {
      formData.append('attachments', this.attachmentsFile);
    }

    // SUB ATTACHMENTS
    formValue.items.forEach((item: any) => {
      item.attachments.forEach((att: any) => {
        if (att.file) {
          formData.append('sub_attachments', att.file);
        }
      });
    });

    this.commonService
      .postData('api/checklist/createChecklist', formData)
      .subscribe({
        next: (res: any) => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Checklist created successfully',
          });

          console.log(res);
          this.isChecklistSubmitting = false;

          // optional reset form
          this.eventForm.reset();
          this.items.clear();
          this.showCheckListDialogue = false;
          this.addChecklistItem();
          this.getChecklistByEvent();
          this.getEventDetails();
        },

        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to create checklist',
          });

          console.error(err);
          this.isChecklistSubmitting = false;
        },
      });
  }

  // Helper method to resolve complete file URLs dynamically
  getFileUrl(rawUrl: string): string {
    if (!rawUrl) return '';

    try {
      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        const urlObj = new URL(rawUrl);
        return `${environment._url}${urlObj.pathname}`;
      }
      const path = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
      return `${environment._url}${path}`;
    } catch {
      return rawUrl;
    }
  }

  // Updated openFile method to open environment-formatted URLs
  openFile(url: string) {
    if (!url) {
      console.warn('Invalid file URL');
      return;
    }

    const fullUrl = this.getFileUrl(url);
    window.open(fullUrl, '_blank');
  }

  editChecklist(checklistId: any) {
    this.removedItemIds = [];
    this.removedAttachmentIds = [];

    this.commonService
      .getData(`api/checklist/getChecklistByID/${checklistId}`)
      .subscribe({
        next: (res: any) => {
          const data = res.data;
          if (!data) return;

          this.showCheckListDialogue = true;
          this.activeTab = 0;
          this.isEditMode = true;

          this.editingChecklistId = data.checklist_id;

          // Patch Main Form
          this.eventForm.patchValue({
            event_details_id: this.eventId,
            name: data.checklist_name || '',
            description:
              data.description && data.description !== 'null'
                ? data.description
                : '',
            is_predefined: data.is_predefined,
          });

          // Main Attachment Preview
          if (data.attachments?.length) {
            const rawUrl = data.attachments[0].file_url;
            this.attachmentsPreview = this.getFileUrl(rawUrl);

            this.eventForm.addControl(
              'main_attachment_id',
              this.fb.control(data.attachments[0].checklist_attachment_id),
            );
          } else {
            this.attachmentsPreview = null;
          }

          // Clear existing items
          this.items.clear();

          // Populate Items
          if (data.items?.length) {
            data.items.forEach((item: any) => {
              const attachmentData = item.attachments?.length
                ? item.attachments[0]
                : null;
              const formattedItemUrl = attachmentData?.file_url
                ? this.getFileUrl(attachmentData.file_url)
                : null;

              const itemGroup = this.fb.group({
                id: [item.checklist_item_id],
                name: [item.item_name || ''],
                description: [
                  item.description && item.description !== 'null'
                    ? item.description
                    : '',
                ],
                attachments: this.fb.array([
                  this.fb.group({
                    id: [attachmentData?.checklist_attachment_id || null],
                    file: [null],
                    preview: [formattedItemUrl],
                  }),
                ]),
              });

              this.items.push(itemGroup);
            });
          } else {
            this.addChecklistItem();
          }
        },
        error: (err) => console.error('Error getting checklist by ID:', err),
      });
  }

  removeChecklistItem(index: number) {
    const itemGroup = this.items.at(index);
    const itemId = itemGroup.get('id')?.value;

    if (itemId) {
      this.removedItemIds.push(itemId);
    }

    this.items.removeAt(index);
  }

  removeMainAttachment(event: any) {
    event.stopPropagation();

    // If there's an existing attachment ID from API preview
    if (this.attachmentsPreview && this.eventForm.value.main_attachment_id) {
      this.removedAttachmentIds.push(this.eventForm.value.main_attachment_id);
    }

    this.attachmentsFile = null;
    this.attachmentsPreview = null;
  }

  removeItemAttachment(index: number, event: any) {
    event.stopPropagation();

    const attachments = this.getAttachments(index);
    const existingAttachId = attachments.at(0).get('id')?.value;

    if (existingAttachId) {
      this.removedAttachmentIds.push(existingAttachId);
    }

    attachments.at(0).patchValue({
      id: null,
      file: null,
      preview: null,
    });
  }

  updateChecklist() {
    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      return;
    }

    this.isChecklistSubmitting = true;
    const formValue = this.eventForm.value;

    const formData = new FormData();

    // 1. Text Fields
    formData.append('checklist_name', formValue.name || '');
    formData.append('description', formValue.description || '');
    formData.append('is_predefined', formValue.is_predefined ?? false);
    formData.append('checklist_status', 'In Progress');
    formData.append('status', 'true');

    // 2. Removed Items & Attachment IDs Arrays
    formData.append('removed_item_ids', JSON.stringify(this.removedItemIds));
    formData.append(
      'removed_attachment_ids',
      JSON.stringify(this.removedAttachmentIds),
    );

    // 3. Items Payload (mapped item_name & checklist_item_id)
    const itemsPayload = formValue.items.map((item: any) => {
      const payloadItem: any = {
        item_name: item.name,
        description: item.description || '',
      };
      if (item.id) {
        payloadItem.checklist_item_id = item.id;
      }
      return payloadItem;
    });

    formData.append('items', JSON.stringify(itemsPayload));

    // 4. Main Attachment File
    if (this.attachmentsFile) {
      formData.append('attachments', this.attachmentsFile);
    }

    // 5. Item Attachments Indexed Keys (item_attachments[0], item_attachments[1], etc.)
    formValue.items.forEach((item: any, index: number) => {
      if (item.attachments?.length) {
        const att = item.attachments[0];
        if (att && att.file) {
          formData.append(`item_attachments[${index}]`, att.file);
        }
      }
    });

    // 6. Endpoint call with checklist_id in URL
    const endpoint = `api/checklist/updateChecklist/${this.editingChecklistId}`;

    this.commonService.updateData(endpoint, formData).subscribe({
      next: (res: any) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Checklist updated successfully',
        });

        this.showCheckListDialogue = false;
        this.isChecklistSubmitting = false;

        // Reset state and refresh
        this.removedItemIds = [];
        this.removedAttachmentIds = [];
        this.getChecklistByEvent();
      },
      error: (err) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update checklist',
        });

        console.error('Update Error:', err);
        this.isChecklistSubmitting = false;
      },
    });
  }

  areAllItemsChecked(checklist: any): boolean {
    return checklist.items?.every((item: any) => item.is_completed);
  }

  onItemToggle(checklist: any, item: any) {
    const newCompleted = !item.is_completed;
    const statusString = newCompleted ? 'Completed' : 'Pending';

    const payload = {
      checklist_id: checklist.checklist_id,
      checklist_item_id: item.id,
      item_status: statusString,
    };

    this.commonService
      .postData('api/checklist/checklistAction', payload)
      .subscribe({
        next: () => {
          item.is_completed = newCompleted;
          item.item_status = statusString;
          checklist.is_completed = this.areAllItemsChecked(checklist);

          this.getChecklistByEvent();
          this.getEventDetails();

          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail: `Item "${item.name}" marked as ${newCompleted ? 'completed' : 'pending'}`,
          });
        },
        error: (err) => {
          console.error('Error updating checklist item:', err);

          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to update checklist item',
          });
        },
      });
  }

  onChecklistToggle(checklist: any) {
    const newCompleted = !checklist.is_completed;
    // Send "Completed" or "Pending" based on new toggle state
    const statusString = newCompleted ? 'Completed' : 'Pending';

    const payload = {
      checklist_id: checklist.checklist_id,
      // item_status: statusString,
    };

    this.commonService
      .postData('api/checklist/checklistAction', payload)
      .subscribe({
        next: () => {
          checklist.is_completed = newCompleted;

          // Sync local UI item states
          if (checklist.items) {
            checklist.items.forEach((item: any) => {
              item.is_completed = newCompleted;
              item.item_status = statusString;
            });
          }

          this.getChecklistByEvent();
          this.getEventDetails();

          this.messageService.add({
            severity: 'success',
            summary: 'Checklist Updated',
            detail: `"${checklist.name}" marked as ${newCompleted ? 'completed' : 'pending'}`,
          });
        },
        error: (err) => {
          console.error('Error updating checklist status:', err);

          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to update checklist',
          });
        },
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

  goToEquipmentPage() {
    this.router.navigateByUrl('equipment');
  }
}
