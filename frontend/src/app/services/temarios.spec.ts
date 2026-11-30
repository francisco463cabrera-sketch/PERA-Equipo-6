import { TestBed } from '@angular/core/testing';
import { Temarios } from './temarios';

describe('Temarios', () => {
  let service: Temarios;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(Temarios);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
