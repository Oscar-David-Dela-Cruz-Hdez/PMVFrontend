import { Routes } from '@angular/router';

import { PanelComponent } from './panel.component';

import { authGuard } from './auth.guard';

import { LoginComponent } from './login.component';

import { PublicTrackingComponent } from './public-tracking.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: '', component: PanelComponent, canActivate: [authGuard] },
  { path: 'seguimiento/:publicToken', component: PublicTrackingComponent }, // pública, sin sesión
  { path: '**', redirectTo: '' },
];
