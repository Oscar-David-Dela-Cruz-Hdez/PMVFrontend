import { Component, HostListener, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { DatePipe, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { AuthService } from './auth.service';
import { RepairsService } from './repairs.service';
import { environment } from '../environments/environment';
import {
  AUTH_LABELS,
  AuthorizationStatus,
  BudgetChange,
  REPAIR_STATUSES,
  Repair,
  RepairStatus,
  STATUS_LABELS,
} from './repair.model';

type DetailTab = 'history' | 'edit' | 'add';

interface RepairFormModel {
  folio: string;
  clientAlias: string;
  deviceType: string;
  reportedIssue: string;
  status: RepairStatus;
  diagnosis: string;
  initialBudget: number | null;
  estimatedDate: string;
}

interface EditFormModel {
  status: RepairStatus;
  diagnosis: string;
  initialBudget: number | null;
  estimatedDate: string;
}

interface BudgetFormModel {
  reason: string;
  amount: number | null;
  authorizationStatus: AuthorizationStatus;
  authorizationNote: string;
}

/** Panel del reparador: lista, formulario de alta y detalle de reparaciones. */
@Component({
  imports: [FormsModule, DatePipe],
  selector: 'app-panel',
  styleUrl: './app.css',
  templateUrl: './panel.component.html',
})
export class PanelComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(RepairsService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly repairStatuses = REPAIR_STATUSES;
  protected readonly statusLabel = (s: RepairStatus) => STATUS_LABELS[s];
  protected readonly authLabel = (s: AuthorizationStatus) => AUTH_LABELS[s];

  // Lista
  protected readonly repairs = signal<Repair[]>([]);
  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly selectedStatus = signal<'Todos' | RepairStatus>('Todos');
  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  protected readonly statusOptions: Array<{ value: 'Todos' | RepairStatus; label: string }> = [
    { value: 'Todos', label: 'Todos' },
    ...REPAIR_STATUSES.map((s) => ({ value: s as RepairStatus, label: STATUS_LABELS[s] })),
  ];

  protected readonly activeCount = computed(
    () => this.repairs().filter((r) => r.status !== 'delivered' && r.status !== 'cancelled').length,
  );
  protected readonly waitingAuthCount = computed(
    () => this.repairs().filter((r) => r.status === 'waiting_authorization').length,
  );
  protected readonly readyCount = computed(
    () => this.repairs().filter((r) => r.status === 'ready_for_pickup').length,
  );

  // Formulario nueva reparación
  protected readonly showForm = signal(false);
  protected readonly formSaving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected form: RepairFormModel = this.emptyForm();

  // Modal de éxito al registrar (muestra el enlace público para copiar)
  protected readonly createdRepair = signal<Repair | null>(null);
  protected readonly copiedLink = signal(false);
  protected readonly copiedDetail = signal(false);
  protected readonly copyFallback = signal(false);
  private copyTimer: ReturnType<typeof setTimeout> | undefined;

  // Detalle
  protected readonly detailFolio = signal<string | null>(null);
  protected readonly detail = signal<Repair | null>(null);
  protected readonly detailLoading = signal(false);
  protected readonly detailError = signal<string | null>(null);
  protected readonly detailTab = signal<DetailTab>('history');
  protected readonly editSaving = signal(false);
  protected readonly editError = signal<string | null>(null);
  protected readonly editSuccess = signal<string | null>(null);
  protected editForm: EditFormModel = this.emptyEditForm();
  protected readonly budgetSaving = signal(false);
  protected readonly budgetError = signal<string | null>(null);
  protected readonly budgetSuccess = signal<string | null>(null);
  protected budgetForm: BudgetFormModel = this.emptyBudgetForm();

  ngOnInit(): void {
    // En SSR no se llama a la API; solo en el navegador.
    if (this.isBrowser) void this.loadRepairs();
  }

  // ------------------------------------------------------------------ lista

  async loadRepairs(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      const filters: { status?: RepairStatus; q?: string } = {};
      if (this.selectedStatus() !== 'Todos') filters.status = this.selectedStatus() as RepairStatus;
      const q = this.search().trim();
      if (q) filters.q = q;
      this.repairs.set(await firstValueFrom(this.api.getRepairs(filters)));
    } catch (error) {
      this.loadError.set(this.toMessage(error, 'No se pudieron cargar las reparaciones.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected onSearch(value: string): void {
    this.search.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadRepairs(), 350);
  }

  protected setStatus(status: 'Todos' | RepairStatus): void {
    this.selectedStatus.set(status);
    void this.loadRepairs();
  }

  // ------------------------------------------------------- exportación CSV

  /** Descarga las reparaciones visibles (ya filtradas por búsqueda/estado) en CSV. */
  protected exportCsv(): void {
    if (!this.isBrowser) return;
    const escape = (value: string): string => `"${value.replace(/"/g, '""')}"`;
    const header = [
      'Folio',
      'Equipo',
      'Marca_y_modelo',
      'Falla_reportada',
      'Diagnostico',
      'Estado',
      'Presupuesto',
      'Autorizacion_de_presupuesto',
      'Fecha_de_registro',
      'Ultima_actualizacion',
    ];
    const rows = this.repairs().map((r) => {
      const changes = r.budgetChanges ?? [];
      const lastChange = changes.length ? changes[changes.length - 1] : null;
      return [
        r.folio,
        r.deviceType,
        r.deviceType,
        r.reportedIssue,
        r.diagnosis ?? '',
        STATUS_LABELS[r.status],
        r.initialBudget !== null && r.initialBudget !== undefined ? String(r.initialBudget) : '',
        lastChange ? AUTH_LABELS[lastChange.authorizationStatus] : '',
        r.createdAt,
        r.updatedAt,
      ];
    });
    const csv = '﻿' + [header, ...rows].map((cols) => cols.map(escape).join(',')).join('\r\n');
    const code = this.auth.user()?.workshopCode ?? 'taller';
    const fecha = new Date().toISOString().slice(0, 10);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reparaciones_${code}_${fecha}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  // ------------------------------------------------------------- formulario

  protected openForm(): void {
    this.form = this.emptyForm();
    this.formError.set(null);
    this.showForm.set(true);
  }

  protected closeForm(): void {
    this.showForm.set(false);
  }

  protected closeSuccess(): void {
    this.createdRepair.set(null);
    this.copiedLink.set(false);
    this.copyFallback.set(false);
  }

  protected openDetailFromSuccess(): void {
    const created = this.createdRepair();
    this.closeSuccess();
    if (created) void this.openDetail(created.folio);
  }

  /** Copia el enlace público; si el portapapeles falla, se muestra el campo de solo lectura. */
  protected async copyPublicLink(url: string, target: 'success' | 'detail'): Promise<void> {
    if (!this.isBrowser || !url) return;
    try {
      if (!navigator.clipboard) throw new Error('portapapeles no disponible');
      await navigator.clipboard.writeText(url);
      this.copyFallback.set(false);
      (target === 'detail' ? this.copiedDetail : this.copiedLink).set(true);
      if (this.copyTimer) clearTimeout(this.copyTimer);
      this.copyTimer = setTimeout(() => {
        this.copiedLink.set(false);
        this.copiedDetail.set(false);
      }, 2500);
    } catch {
      this.copyFallback.set(true);
      this.copiedLink.set(false);
      this.copiedDetail.set(false);
    }
  }

  async saveRepair(): Promise<void> {
    this.formError.set(null);
    const f = this.form;
    if (!f.folio.trim() || !f.deviceType.trim() || !f.reportedIssue.trim() || !f.status) {
      this.formError.set('Completa los campos obligatorios: folio, equipo, falla reportada y estado.');
      return;
    }
    this.formSaving.set(true);
    try {
      const payload = {
        folio: f.folio.trim(),
        deviceType: f.deviceType.trim(),
        reportedIssue: f.reportedIssue.trim(),
        status: f.status,
        ...(f.clientAlias.trim() ? { clientAlias: f.clientAlias.trim() } : {}),
        ...(f.diagnosis.trim() ? { diagnosis: f.diagnosis.trim() } : {}),
        ...(f.initialBudget !== null && f.initialBudget !== undefined ? { initialBudget: Number(f.initialBudget) } : {}),
        ...(f.estimatedDate ? { estimatedDate: f.estimatedDate } : {}),
      };
      const created = await firstValueFrom(this.api.createRepair(payload));
      this.createdRepair.set(created);
      this.copiedLink.set(false);
      this.copyFallback.set(false);
      this.showForm.set(false);
      await this.loadRepairs();
    } catch (error) {
      this.formError.set(this.toMessage(error, 'No se pudo crear la reparación.'));
    } finally {
      this.formSaving.set(false);
    }
  }

  // ---------------------------------------------------------------- detalle

  protected setDetailTab(tab: DetailTab): void {
    this.detailTab.set(tab);
  }

  async openDetail(folio: string): Promise<void> {
    this.detailFolio.set(folio);
    this.detail.set(null);
    this.detailError.set(null);
    this.detailTab.set('history');
    this.detailLoading.set(true);
    try {
      const repair = await firstValueFrom(this.api.getRepair(folio));
      this.detail.set(repair);
      this.editForm = {
        status: repair.status,
        diagnosis: repair.diagnosis ?? '',
        initialBudget: repair.initialBudget ?? null,
        estimatedDate: repair.estimatedDate ? repair.estimatedDate.slice(0, 10) : '',
      };
    } catch (error) {
      this.detailError.set(this.toMessage(error, 'No se pudo cargar el detalle.'));
    } finally {
      this.detailLoading.set(false);
    }
  }

  protected closeDetail(): void {
    this.detailFolio.set(null);
    this.detail.set(null);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.createdRepair()) this.closeSuccess();
    else if (this.showForm()) this.closeForm();
    else if (this.detailFolio()) this.closeDetail();
  }

  async saveDetail(): Promise<void> {
    const folio = this.detailFolio();
    if (!folio) return;
    this.editError.set(null);
    this.editSuccess.set(null);
    const f = this.editForm;
    if (!f.status) {
      this.editError.set('Selecciona un estado válido.');
      return;
    }
    this.editSaving.set(true);
    try {
      const payload = {
        status: f.status,
        diagnosis: f.diagnosis.trim() ? f.diagnosis.trim() : null,
        initialBudget: f.initialBudget !== null && f.initialBudget !== undefined ? Number(f.initialBudget) : null,
        estimatedDate: f.estimatedDate ? f.estimatedDate : null,
      };
      const updated = await firstValueFrom(this.api.updateRepair(folio, payload));
      this.detail.set(updated);
      this.editSuccess.set('Cambios guardados correctamente.');
      this.detailTab.set('history');
      await this.loadRepairs();
    } catch (error) {
      this.editError.set(this.toMessage(error, 'No se pudieron guardar los cambios.'));
    } finally {
      this.editSaving.set(false);
    }
  }

  async saveBudgetChange(): Promise<void> {
    const folio = this.detailFolio();
    if (!folio) return;
    this.budgetError.set(null);
    this.budgetSuccess.set(null);
    const f = this.budgetForm;
    if (!f.reason.trim()) {
      this.budgetError.set('Describe la razón de la falla adicional.');
      return;
    }
    if (f.amount === null || f.amount === undefined || Number.isNaN(Number(f.amount)) || Number(f.amount) < 0) {
      this.budgetError.set('Ingresa un monto válido (mayor o igual a 0).');
      return;
    }
    this.budgetSaving.set(true);
    try {
      const payload = {
        reason: f.reason.trim(),
        amount: Number(f.amount),
        authorizationStatus: f.authorizationStatus,
        ...(f.authorizationNote.trim() ? { authorizationNote: f.authorizationNote.trim() } : {}),
      };
      const updated = await firstValueFrom(this.api.addBudgetChange(folio, payload));
      this.detail.set(updated);
      this.budgetForm = this.emptyBudgetForm();
      this.budgetSuccess.set('Falla adicional registrada correctamente.');
      this.detailTab.set('history');
      await this.loadRepairs();
    } catch (error) {
      this.budgetError.set(this.toMessage(error, 'No se pudo registrar la falla adicional.'));
    } finally {
      this.budgetSaving.set(false);
    }
  }

  // ---------------------------------------------------------------- helpers

  protected budgetLabel(repair: Repair): string {
    if (repair.initialBudget === null || repair.initialBudget === undefined) return 'Pendiente';
    return this.formatMoney(repair.initialBudget);
  }

  protected pendingExtra(repair: Repair): number {
    return (repair.budgetChanges ?? [])
      .filter((c: BudgetChange) => c.authorizationStatus === 'pending')
      .reduce((sum: number, c: BudgetChange) => sum + c.amount, 0);
  }

  protected formatMoney(value: number | null | undefined): string {
    if (value === null || value === undefined) return 'Pendiente';
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(value);
  }

  protected publicUrl(repair: Repair): string {
    if (repair.publicUrl) return repair.publicUrl;
    return repair.publicToken ? `${environment.frontendUrl}/seguimiento/${repair.publicToken}` : '';
  }

  protected statusClass(status: RepairStatus): string {
    if (status === 'waiting_authorization') return 'status waiting';
    if (status === 'ready_for_pickup') return 'status ready';
    return 'status';
  }

  private emptyForm(): RepairFormModel {
    return {
      folio: '',
      clientAlias: '',
      deviceType: '',
      reportedIssue: '',
      status: 'received',
      diagnosis: '',
      initialBudget: null,
      estimatedDate: '',
    };
  }

  private emptyEditForm(): EditFormModel {
    return { status: 'received', diagnosis: '', initialBudget: null, estimatedDate: '' };
  }

  private emptyBudgetForm(): BudgetFormModel {
    return { reason: '', amount: null, authorizationStatus: 'pending', authorizationNote: '' };
  }

  private toMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { error?: string; details?: Record<string, string> } | null;
      if (body?.details) {
        return `${body.error ?? 'Datos inválidos.'} ${Object.values(body.details).join(' ')}`;
      }
      if (body?.error) return body.error;
      if (error.status === 0) return 'Error de red: no se pudo contactar al backend. Verifica que esté corriendo.';
      if (error.status === 401) return 'Sesión expirada o inválida. Vuelve a iniciar sesión.';
      if (error.status === 403) return 'Acceso denegado para tu taller o rol.';
      return `Error del servidor (${error.status}).`;
    }
    return fallback;
  }
}
