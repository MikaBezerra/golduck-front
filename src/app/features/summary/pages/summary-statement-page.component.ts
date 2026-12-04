import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Skeleton } from 'primeng/skeleton';
import { Tooltip } from 'primeng/tooltip';
import { of } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { SelectedMonthService } from '../../../core/month/selected-month.service';
import { remoteData } from '../../../shared/data/remote-data';
import { formatMonth } from '../../../shared/month/month';
import { mediaQuery } from '../../../shared/ui/media-query';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';
import { SummaryDispatchDialogComponent } from '../../summary-dispatch/components/summary-dispatch-dialog.component';
import { PendingExpensesNoticeComponent } from '../components/pending-expenses-notice.component';
import { SummaryStatementTableComponent } from '../components/summary-statement-table.component';
import type { SummaryDispatchPreview } from '../../summary-dispatch/data-access/summary-dispatch.models';
import { SummaryDispatchService } from '../../summary-dispatch/data-access/summary-dispatch.service';
import type { SummaryStatement } from '../data-access/summary.models';
import { SummaryService } from '../data-access/summary.service';

/**
 * Resumo do mês em duas tabelas, prontas do back (`GET /summary/statement`): a tela só formata e mostra.
 *
 * - Entrada e Compartilhado: só o total (a divisão é igual entre as pessoas ativas, então uma coluna
 *   por pessoa só repetiria o mesmo valor).
 * - Individual e Resultado: uma coluna por pessoa. O Resultado lê de cima para baixo:
 *   Entrada − Gastos = Líquido.
 *
 * As linhas com seta abrem os detalhes (cada despesa, cada cartão). O mês é o do seletor do topo.
 *
 * Para ADMIN, "Enviar por e-mail" manda a cada pessoa o resumo dela (diálogo de envio) e,
 * abaixo do cabeçalho, aparece o último envio do mês.
 */
@Component({
    selector: 'app-summary-statement-page',
    imports: [
        DatePipe,
        RouterLink,
        Button,
        Skeleton,
        Tooltip,
        PageHeaderComponent,
        SummaryDispatchDialogComponent,
        PendingExpensesNoticeComponent,
        SummaryStatementTableComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './summary-statement-page.component.html',
})
export class SummaryStatementPageComponent {
    private readonly summary = inject(SummaryService);
    private readonly dispatches = inject(SummaryDispatchService);
    private readonly auth = inject(AuthService);

    protected readonly month = inject(SelectedMonthService).month;
    protected readonly source = remoteData({
        params: () => this.month(),
        load: (month) => this.summary.findStatement(month),
        initialValue: null as SummaryStatement | null,
    });

    /** Tabela do mês selecionado (null enquanto um mês novo carrega). */
    protected readonly statement = computed(() => {
        const statement = this.source.value();

        return statement?.month === this.month() ? statement : null;
    });
    /** O envio por e-mail é só para ADMIN (as rotas do back também). */
    protected readonly isAdmin = computed(() => this.auth.user()?.role === 'ADMIN');
    /** Prévia do envio do mês: se está ligado e o último envio (só busca para ADMIN). */
    protected readonly dispatchInfo = remoteData({
        params: () => (this.isAdmin() ? this.month() : null),
        load: (month) => (month === null ? of(null) : this.dispatches.preview(month)),
        initialValue: null as SummaryDispatchPreview | null,
    });
    protected readonly lastDispatch = computed(() => {
        const info = this.dispatchInfo.value();

        return info?.month === this.month() ? info.lastDispatch : null;
    });
    protected readonly dispatchDisabled = computed(() => this.dispatchInfo.value()?.enabled === false);
    protected readonly dispatchOpen = signal(false);
    /** No celular o botão de envio mostra só o ícone. */
    protected readonly wide = mediaQuery('(min-width: 640px)');

    protected readonly failed = computed(() => !this.source.loading() && this.statement() === null);
    protected readonly subtitle = computed(() => formatMonth(this.month()));

    /** Entrada e Compartilhado: só o total. */
    protected readonly totalSections = computed(
        () => this.statement()?.sections.filter((section) => !section.perPerson) ?? [],
    );
    /** Individual e Resultado: uma coluna por pessoa. */
    protected readonly personSections = computed(
        () => this.statement()?.sections.filter((section) => section.perPerson) ?? [],
    );

    /** Linhas com detalhes abertos (ids), nas duas tabelas. */
    protected readonly open = signal<ReadonlySet<string>>(new Set());
    protected readonly expandableIds = computed(
        () =>
            this.statement()
                ?.sections.flatMap((section) => section.rows)
                .filter((row) => row.children.length > 0)
                .map((row) => row.id) ?? [],
    );
    protected readonly allOpen = computed(
        () => this.expandableIds().length > 0 && this.expandableIds().every((id) => this.open().has(id)),
    );

    protected toggle(id: string): void {
        this.open.update((current) => {
            const next = new Set(current);

            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }

            return next;
        });
    }

    protected toggleAll(): void {
        this.open.set(this.allOpen() ? new Set() : new Set(this.expandableIds()));
    }
}
