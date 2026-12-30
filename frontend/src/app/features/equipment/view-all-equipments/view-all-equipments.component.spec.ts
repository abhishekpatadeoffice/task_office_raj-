import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ViewAllEquipmentsComponent } from './view-all-equipments.component';

describe('ViewAllEquipmentsComponent', () => {
  let component: ViewAllEquipmentsComponent;
  let fixture: ComponentFixture<ViewAllEquipmentsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ViewAllEquipmentsComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(ViewAllEquipmentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
