import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { AssignedEvent } from './my-events.models';
import { MyEventsApiService } from './my-events-api.service';

/**
 * Remembers the event card the user opened, keyed by
 * `event_team_assignment_id`.
 *
 * The mobile app passes the whole event object from the Home card to the
 * onsite screens. There is no "get one assigned event" endpoint, so on the
 * web the selected event is kept in sessionStorage (survives a page refresh)
 * and, if it is missing (e.g. a bookmarked URL), it is looked up again from
 * A2 `getUserAssignedEvents/all`.
 */
@Injectable({ providedIn: 'root' })
export class CrewEventStore {
  private static readonly PREFIX = 'crew_event_';

  constructor(private api: MyEventsApiService) {}

  remember(event: AssignedEvent): void {
    try {
      sessionStorage.setItem(
        CrewEventStore.PREFIX + event.event_team_assignment_id,
        JSON.stringify(event),
      );
    } catch {
      /* storage full or unavailable — the A2 lookup below still works */
    }
  }

  /** Emits the event, or null when the user has no assignment with this id. */
  load(assignmentId: string): Observable<AssignedEvent | null> {
    const cached = this.read(assignmentId);
    if (cached) return of(cached);
    return this.api.getAssignedEvents('all').pipe(
      map((events) => events.find((e) => String(e.event_team_assignment_id) === String(assignmentId)) || null),
      tap((e) => e && this.remember(e)),
    );
  }

  /** Re-fetches the event from A2 (used after check-in / check-out changes its status). */
  refresh(assignmentId: string): Observable<AssignedEvent | null> {
    this.forget(assignmentId);
    return this.load(assignmentId);
  }

  forget(assignmentId: string): void {
    try {
      sessionStorage.removeItem(CrewEventStore.PREFIX + assignmentId);
    } catch {
      /* ignore */
    }
  }

  private read(assignmentId: string): AssignedEvent | null {
    try {
      const raw = sessionStorage.getItem(CrewEventStore.PREFIX + assignmentId);
      return raw ? (JSON.parse(raw) as AssignedEvent) : null;
    } catch {
      return null;
    }
  }
}
