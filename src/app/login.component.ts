import { Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from './auth.service';

/** Pantalla de acceso al panel del reparador. */
@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <main class="auth-page">
      <section class="auth-card" aria-label="Acceso al panel del reparador">
        <h1>ReparaYa</h1>
        <p class="auth-sub">Acceso al panel del reparador</p>

        @if (error()) { <p class="banner error" role="alert">{{ error() }}</p> }

        <form (ngSubmit)="submit()" class="auth-form">
          <label>Código de taller
            <input type="text" name="workshopCode" [(ngModel)]="workshopCode" autocomplete="username" required>
          </label>
          <label>Contraseña
            <input type="password" name="password" [(ngModel)]="password" autocomplete="current-password" required>
          </label>
          <button class="primary-button auth-submit" type="submit" [disabled]="loading()">
            {{ loading() ? 'Iniciando sesión…' : 'Iniciar sesión' }}
          </button>
        </form>
      </section>
    </main>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected workshopCode = '';
  protected password = '';
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    if (this.isBrowser && this.auth.isAuthenticated()) void this.router.navigate(['/']);
  }

  async submit(): Promise<void> {
    this.error.set(null);
    const workshopCode = this.workshopCode.trim();
    if (!workshopCode) {
      this.error.set('Ingresa el código de taller.');
      return;
    }
    if (!this.password) {
      this.error.set('Ingresa la contraseña.');
      return;
    }
    this.loading.set(true);
    try {
      await this.auth.login({ workshopCode, password: this.password });
      await this.router.navigate(['/']);
    } catch (error) {
      this.error.set(this.toMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private toMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 0) {
      return 'No se pudo contactar al servidor. Inténtalo de nuevo.';
    }
    return 'No fue posible iniciar sesión. Verifica tus datos e inténtalo de nuevo.';
  }
}
