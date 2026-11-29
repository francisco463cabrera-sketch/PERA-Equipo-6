import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Temarios } from './temarios';

describe('Temarios', () => {
  let component: Temarios;
  let fixture: ComponentFixture<Temarios>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Temarios],
    }).compileComponents();

    fixture = TestBed.createComponent(Temarios);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
