import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { DatePipe, DecimalPipe, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { RepairsService } from './repairs.service';
import { AUTH_LABELS, PublicRepair, STATUS_LABELS } from './repair.model';

/**
 * Ruta pública /seguimiento/:publicToken — solo lectura, sin sesión.
 * Muestra únicamente lo permitido para el dueño del equipo: folio, equipo/modelo,
 * falla, diagnóstico, estado con etiqueta, presupuesto (si existe), última
 * actualización y línea de tiempo de estados. Sin alias, token, IDs internos,
 * notas internas ni datos del reparador.
 */
@Component({
  selector: 'app-public-tracking',
  imports: [DatePipe, DecimalPipe],
  template: `
    <main class="public-page">
      <header class="public-head">
        <span class="brand"><span class="brand-mark">R</span><span>Repara<span>Ya</span></span></span>
        <span class="workshop-label">Seguimiento público de reparación</span>
      </header>

      <section class="public-card" aria-label="Seguimiento de la reparación">
        @if (loading()) { <p class="empty public-state">Cargando seguimiento…</p> }

        @if (error()) {
          <div class="public-state">
            <p class="banner error" role="alert">{{ error() }}</p>
            <button class="secondary-button" type="button" (click)="load()">Reintentar</button>
          </div>
        }

        @if (repair(); as r) {
          <p class="eyebrow">ReparaYa</p>
          <h1>Seguimiento de reparación</h1>
          <p class="folio-line">Folio: <strong>{{ r.folio }}</strong></p>
          <span [class]="'status ' + statusClass(r.status)">{{ r.statusLabel || statusLabel(r.status) }}</span>

          <dl class="public-grid">
            <div><dt>Equipo</dt><dd>{{ r.deviceModel || r.deviceType }}</dd></div>
            <div><dt>Falla reportada</dt><dd>{{ r.reportedIssue }}</dd></div>
            <div><dt>Diagnóstico</dt><dd>{{ r.diagnosis || 'Pendiente de diagnóstico' }}</dd></div>
            @if (r.estimatedAmount !== null && r.estimatedAmount !== undefined) {
              <div><dt>Presupuesto</dt><dd>\${{ r.estimatedAmount | number:'1.0-0' }}</dd></div>
            }
            @if (r.budgetAuthorizationStatus) {
              <div><dt>Autorización del presupuesto</dt><dd>{{ authLabel(r.budgetAuthorizationStatus) }}</dd></div>
            }
            <div><dt>Última actualización</dt><dd>{{ r.updatedAt | date:'dd/MM/yyyy HH:mm' }}</dd></div>
          </dl>

          <h2>Historial de estados</h2>
          @if (r.timeline.length) {
            <ol class="timeline-v2">
              @for (entry of r.timeline; track $index) {
                <li [class.current]="entry.status === r.status">
                  <span [class]="'status ' + statusClass(entry.status)">{{ entry.label || statusLabel(entry.status) }}</span>
                  @if (entry.status === r.status) { <em class="current-badge">Actual</em> }
                  <small class="t-date">{{ entry.createdAt | date:'dd/MM/yyyy HH:mm' }}</small>
                </li>
              }
            </ol>
          } @else { <p class="empty">Sin movimientos todavía.</p> }
        }
      </section>
      <footer class="public-footer">ReparaYa · Enlace público de solo lectura</footer>
    </main>
  `,
})
export class PublicTrackingComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(RepairsService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly repair = signal<PublicRepair | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly statusLabel = (s: PublicRepair['status']) => STATUS_LABELS[s];
  protected readonly authLabel = (s: NonNullable<PublicRepair['budgetAuthorizationStatus']>) => AUTH_LABELS[s];
  protected statusClass(status: PublicRepair['status']): string {
    if (status === 'waiting_authorization') return 'waiting';
    if (status === 'ready_for_pickup') return 'ready';
    return '';
  }

  ngOnInit(): void {
    if (this.isBrowser) this.load();
  }

  async load(): Promise<void> {
    const token = this.route.snapshot.paramMap.get('publicToken') ?? '';
    this.loading.set(true);
    this.error.set(null);
    try {
      this.repair.set(await firstValueFrom(this.api.getPublicRepair(token)));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.error.set('No encontramos una reparación asociada a este enlace. Verifica que el enlace esté completo o solicita uno nuevo al reparador.');
      } else if (error instanceof HttpErrorResponse && error.status === 0) {
        this.error.set('No se pudo consultar el seguimiento. Revisa tu conexión e inténtalo de nuevo.');
      } else {
        this.error.set('No se pudo cargar el seguimiento. Inténtalo de nuevo.');
      }
      this.repair.set(null);
    } finally {
      this.loading.set(false);
    }
  }
}
