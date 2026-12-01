

import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { credencialesInterceptor } from './services/sesion';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(withInterceptors([credencialesInterceptor])),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes)
  ]
};
