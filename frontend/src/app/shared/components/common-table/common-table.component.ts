import {
  Component,
  Input,
  Output,
  EventEmitter,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

@Component({
    selector: 'app-common-table',
    imports: [CommonModule, TableModule, ButtonModule, TooltipModule],
    templateUrl: './common-table.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./common-table.component.css']
})
export class CommonTableComponent {
  @Input() data: any[] = [];
  @Input() columns: any[] = [];
  @Input() loading: boolean = false;

  @Output() edit = new EventEmitter<any>();
  @Output() checklist = new EventEmitter<any>();
  @Output() view = new EventEmitter<any>();
  @Output() assign = new EventEmitter<any>();
  @Output() eqip = new EventEmitter<any>();

  @Input() showEdit: boolean = false;
  @Input() showChecklist: boolean = false;
  @Input() showView: boolean = false;
  @Input() showAssign: boolean = false;
  @Input() showEquip: boolean = false;
  @Input() showComplete: boolean = false;

  @Input() statusField: string = '';
  @Input() statusClasses: any = {};
  @Input() searchText: string = '';
  @ViewChild('dt') table: any;
  @Input() rows: number = 5;

  @Output() pageChange = new EventEmitter<any>();
  @Input() totalRecords: number = 1;
  @Input() lazy: boolean = true;
  @Input() first: number = 0;
  @Input() showGroupPhoto: boolean = false;

  @Output() groupPhoto = new EventEmitter<any>();

  // Toggle expanded state for equipment list cell
  toggleEquipmentExpand(row: any) {
    row.isExpanded = !row.isExpanded;
  }

  onGroupPhoto(row: any) {
    this.groupPhoto.emit(row);
  }

  ngOnChanges() {
    if (this.table && this.searchText !== undefined && !this.lazy) {
      this.table.filterGlobal(this.searchText, 'contains');
    }
  }

  onPageChange(event: any) {
    const pageNumber = Math.floor(event.first / event.rows) + 1;
    this.pageChange.emit({
      page: pageNumber,
      rows: event.rows,
    });
  }

  getFields() {
    return this.columns.map((col: any) => col.field);
  }

  onEdit(row: any) {
    this.edit.emit(row);
  }

  onChecklist(row: any) {
    this.checklist.emit(row);
  }

  onView(row: any) {
    this.view.emit(row);
  }

  onAssign(row: any) {
    this.assign.emit(row);
  }

  onEquip(row: any) {
    this.eqip.emit(row);
  }

  @Output() complete = new EventEmitter<any>();

  onComplete(row: any) {
    this.complete.emit(row);
  }

  // Optional delete icon in the Action column. Off by default, so existing
  // tables are unchanged.
  @Input() showDelete: boolean = false;
  @Output() delete = new EventEmitter<any>();

  onDelete(row: any) {
    this.delete.emit(row);
  }

  @Input() showDownloadQr: boolean = false;
  @Output() downloadQr = new EventEmitter<any>();

  onDownloadQr(row: any) {
    this.downloadQr.emit(row);
  }

  formatStatus(value: string): string {
    if (!value) return '-';
    return value.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
}
