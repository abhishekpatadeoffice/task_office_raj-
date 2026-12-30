import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EventPageBase } from '../core/event-page.base';
import { MyEventsApiService, apiErrorMessage } from '../core/my-events-api.service';
import { AssignedEvent, EventAttendance } from '../core/my-events.models';
import { formatDate, formatTime, isTruthyFlag } from '../core/my-events.format';
import { EventSummaryCardComponent } from '../shared/event-summary-card.component';
import { EventPageStatesComponent } from '../shared/event-page-states.component';

interface HubTile {
  key: string;
  title: string;
  subtitle: string;
  icon: string;
  route: string;
  state: 'done' | 'todo' | 'neutral';
}

/**
 * Onsite Operation hub (UAT 4.7): event header + action tiles.
 * A5 getEventAttendance decides Check In / Check Out state; Check Out appears
 * only after check-in, Upload Photo only when `is_group_photo` is true.
 */
@Component({
    selector: 'app-onsite-hub',
    imports: [CommonModule, RouterModule, EventSummaryCardComponent, EventPageStatesComponent],
    templateUrl: './onsite-hub.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['../shared/my-events.shared.css', './onsite-hub.component.css']
})
export class OnsiteHubComponent extends EventPageBase implements OnInit {
  private api = inject(MyEventsApiService);

  attendance: EventAttendance | null = null;
  attendanceLoading = true;
  attendanceError = '';

  ngOnInit(): void {
    this.initEvent();
  }

  protected onEventLoaded(): void {
    this.loadAttendance();
  }

  loadAttendance(): void {
    this.attendanceLoading = true;
    this.attendanceError = '';
    this.api
      .getEventAttendance(this.assignmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (a) => {
          this.attendance = a;
          this.attendanceLoading = false;
        },
        error: (err) => {
          this.attendanceError = apiErrorMessage(err, 'Could not load your attendance status.');
          this.attendanceLoading = false;
        },
      });
  }

  trackTile(_: number, t: HubTile): string {
    return t.key;
  }

  get checkedIn(): boolean {
    return !!this.attendance?.check_in;
  }

  get checkedOut(): boolean {
    return !!this.attendance?.check_out;
  }

  get progressText(): string {
    if (this.attendanceLoading) return 'Checking attendance…';
    if (this.checkedOut) return 'Checked in and checked out';
    if (this.checkedIn) return 'Checked in — check out when the event is over';
    return 'Not checked in yet';
  }

  get tiles(): HubTile[] {
    const e = this.event as AssignedEvent;
    const base = `/my-events/event/${this.assignmentId}`;
    const ci = this.attendance?.check_in;
    const co = this.attendance?.check_out;
    const tiles: HubTile[] = [
      {
        key: 'check-in',
        title: 'Check In',
        subtitle: ci
          ? `Checked in at ${formatTime(ci.attendance_time)} on ${formatDate(ci.attendance_date)}`
          : 'Confirm your location and take a check-in selfie',
        icon: 'pi-sign-in',
        route: `${base}/check-in`,
        state: ci ? 'done' : 'todo',
      },
    ];
    if (ci) {
      tiles.push({
        key: 'check-out',
        title: 'Check Out',
        subtitle: co
          ? `Checked out at ${formatTime(co.attendance_time)} on ${formatDate(co.attendance_date)}`
          : 'Give feedback, then check out',
        icon: 'pi-sign-out',
        route: `${base}/check-out`,
        state: co ? 'done' : 'todo',
      });
    }
    if (isTruthyFlag(e.is_group_photo)) {
      tiles.push({
        key: 'photos',
        title: 'Upload Photo',
        subtitle: 'Upload event / group photos',
        icon: 'pi-images',
        route: `${base}/photos`,
        state: 'neutral',
      });
    }
    tiles.push(
      {
        key: 'equipment',
        title: 'Equipments',
        subtitle: 'Punch equipment out and back in',
        icon: 'pi-box',
        route: `${base}/equipment`,
        state: 'neutral',
      },
      {
        key: 'chip',
        title: 'Chip Data Transfer',
        subtitle: 'Record memory-card data hand-over',
        icon: 'pi-database',
        route: `${base}/chip-transfers`,
        state: 'neutral',
      },
      {
        key: 'deliverables',
        title: 'Onsite Deliverables',
        subtitle: 'Mark deliverables as completed',
        icon: 'pi-check-square',
        route: `${base}/deliverables`,
        state: 'neutral',
      },
    );
    return tiles;
  }
}
