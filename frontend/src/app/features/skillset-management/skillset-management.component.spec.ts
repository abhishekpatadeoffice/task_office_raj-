import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SkillsetManagementComponent } from './skillset-management.component';

describe('SkillsetManagementComponent', () => {
  let component: SkillsetManagementComponent;
  let fixture: ComponentFixture<SkillsetManagementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SkillsetManagementComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(SkillsetManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
