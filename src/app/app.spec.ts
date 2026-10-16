import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the side menu with the four entries and the basket', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.marque')?.textContent).toContain('Jardins de Cocagne');
    expect(compiled.querySelectorAll('mat-nav-list:not(.bas) a').length).toBe(5);
    expect(compiled.querySelector('.bas a[href="/panier"]')?.textContent).toContain('Panier');
  });
});
