import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Incorporaciones } from './incorporaciones';

describe('Incorporaciones', () => {
  let component: Incorporaciones;
  let fixture: ComponentFixture<Incorporaciones>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Incorporaciones],
    }).compileComponents();

    fixture = TestBed.createComponent(Incorporaciones);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
