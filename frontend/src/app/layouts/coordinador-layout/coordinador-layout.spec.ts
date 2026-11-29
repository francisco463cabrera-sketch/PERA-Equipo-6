import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CoordinadorLayout } from './coordinador-layout';

describe('CoordinadorLayout', () => {
  let component: CoordinadorLayout;
  let fixture: ComponentFixture<CoordinadorLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoordinadorLayout],
    }).compileComponents();

    fixture = TestBed.createComponent(CoordinadorLayout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
