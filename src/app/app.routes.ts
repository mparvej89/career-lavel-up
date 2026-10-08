import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage),
    pathMatch: 'full'
  },
  {
    path: 'create',
    loadComponent: () => import('./pages/create/create.page').then((m) => m.CreatePage),
  },
  {
    path: 'card/:cardId',
    loadComponent: () => import('./pages/card/card.page').then((m) => m.CardPage),
  },
  {
    path: 'view/:cardId',
    loadComponent: () => import('./pages/view-card/view-card.page').then((m) => m.ViewCardPage),
  },
  {
    path: '**',
    redirectTo: ''
  }
];
