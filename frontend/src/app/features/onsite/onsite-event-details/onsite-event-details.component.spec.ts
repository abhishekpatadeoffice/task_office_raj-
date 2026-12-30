import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OnsiteEventDetailsComponent } from './onsite-event-details.component';

describe('OnsiteEventDetailsComponent', () => {
  let component: OnsiteEventDetailsComponent;
  let fixture: ComponentFixture<OnsiteEventDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OnsiteEventDetailsComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(OnsiteEventDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
