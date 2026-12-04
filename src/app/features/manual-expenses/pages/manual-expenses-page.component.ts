import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    type OnInit,
    signal,
    untracked,
} from '@angular/core';
import { Button } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { Tooltip } from 'primeng/tooltip';

import { SelectedMonthService } from '../../../core/month/selected-month.service';
import { ConfirmService } from '../../../core/notification/confirm.service';
import { NotificationService } from '../../../core/notification/notification.service';
import { remoteData } from '../../../shared/data/remote-data';
import { splitLabel } from '../../../shared/expense-split/expense-split';
import { amountToCents, sumAmounts } from '../../../shared/money/money';
import { BrlPipe } from '../../../shared/money/brl.pipe';
import { MonthPipe } from '../../../shared/month/month.pipe';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';
import { ExpenseBulkEditDialogComponent } from '../components/expense-bulk-edit-dialog.component';
import { ExpenseFormDialogComponent } from '../components/expense-form-dialog.component';
import { ManualExpensesSummaryComponent } from '../components/manual-expenses-summary.component';
import { ExpenseLookupsService } from '../data-access/expense-lookups.service';
import type { ManualExpense, ManualExpensesSummary } from '../data-access/manual-expense.models';
import { ManualExpenseService } from '../data-access/manual-expense.service';

/** Despesa pronta para a tabela: já com os nomes de categoria e pessoa. */
interface ExpenseRow extends ManualExpense {
    /** Nome da pessoa ou "Compartilhada". */
    readonly personName: string;
    /** Marcada como paga (`paidAt` preenchido). */
    readonly paid: boolean;
}

/** Despesas do mês selecionado no topo, com seleção múltipla para editar ou excluir em lote. */
@Component({
    selector: 'app-manual-expenses-page',
    imports: [
        Button,
        TableModule,
        Tag,
        Tooltip,
        BrlPipe,
        MonthPipe,
        PageHeaderComponent,
        ExpenseFormDialogComponent,
        ExpenseBulkEditDialogComponent,
        ManualExpensesSummaryComponent,
    ],
    providers: [ExpenseLookupsService],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './manual-expenses-page.component.html',
})
export class ManualExpensesPageComponent implements OnInit {
    private readonly expenseService = inject(ManualExpenseService);
    private readonly notifications = inject(NotificationService);
    private readonly confirm = inject(ConfirmService);
    private readonly lookups = inject(ExpenseLookupsService);

    protected readonly month = inject(SelectedMonthService).month;
    protected readonly expenses = remoteData({
        params: () => this.month(),
        load: (month) => this.expenseService.findByMonth(month),
        initialValue: [] as ManualExpense[],
    });

    /** Total, pago e a pagar, prontos do back. */
    protected readonly summary = remoteData({
        params: () => this.month(),
        load: (month) => this.expenseService.summarize(month),
        initialValue: null as ManualExpensesSummary | null,
    });

    protected readonly rows = computed<ExpenseRow[]>(() => {
        const people = this.lookups.personById();

        return this.expenses.value().map((expense) => ({
            ...expense,
            personName: splitLabel(expense, (id) => people.get(id)?.name),
            paid: expense.paidAt !== null,
        }));
    });
    protected readonly total = computed(() => sumAmounts(this.expenses.value().map((expense) => expense.amount)));

    protected readonly selected = signal<ExpenseRow[]>([]);
    protected readonly selectedTotal = computed(() => sumAmounts(this.selected().map((expense) => expense.amount)));
    /** Na seleção há despesas a pagar (mostra "Marcar como pagas") e/ou pagas (mostra "Desmarcar pagas"). */
    protected readonly selectedHasUnpaid = computed(() => this.selected().some((expense) => !expense.paid));
    protected readonly selectedHasPaid = computed(() => this.selected().some((expense) => expense.paid));

    protected readonly formVisible = signal(false);
    protected readonly editing = signal<ManualExpense | null>(null);
    protected readonly bulkVisible = signal(false);

    public constructor() {
        // Trocou de mês: a seleção do mês anterior não vale mais.
        effect(() => {
            this.month();
            untracked(() => this.selected.set([]));
        });
    }

    public ngOnInit(): void {
        // Despesa não tem categoria: aqui só as pessoas.
        this.lookups.load({ categories: false });
    }

    /** Despesa negativa (acerto entre pessoas) aparece na cor de valores negativos, além do sinal. */
    protected isNegative(amount: string): boolean {
        return amountToCents(amount) < 0;
    }

    protected openCreate(): void {
        this.editing.set(null);
        this.formVisible.set(true);
    }

    protected openEdit(expense: ManualExpense): void {
        this.editing.set(expense);
        this.formVisible.set(true);
    }

    protected openBulkEdit(): void {
        this.bulkVisible.set(true);
    }

    protected afterSave(): void {
        this.selected.set([]);
        this.expenses.reload();
        this.summary.reload();
    }

    /** Botão ✓ da linha: alterna entre paga e a pagar. */
    protected togglePaid(expense: ExpenseRow): void {
        const paid = !expense.paid;

        this.setPaid(
            [expense.id],
            paid,
            paid ? `"${expense.title}" marcada como paga.` : `"${expense.title}" voltou para a pagar.`,
        );
    }

    protected markSelectedPaid(paid: boolean): void {
        const ids = this.selected().map((expense) => expense.id);
        const single = ids.length === 1;
        const message = paid
            ? single
                ? '1 despesa marcada como paga.'
                : `${ids.length} despesas marcadas como pagas.`
            : single
              ? '1 despesa voltou para a pagar.'
              : `${ids.length} despesas voltaram para a pagar.`;

        this.setPaid(ids, paid, message);
    }

    protected async remove(expense: ManualExpense): Promise<void> {
        const confirmed = await this.confirm.danger({
            header: 'Excluir despesa',
            message: `Excluir "${expense.title}"? Essa ação não pode ser desfeita.`,
            acceptLabel: 'Excluir',
        });

        if (confirmed) {
            this.deleteMany([expense.id], 'Despesa excluída.');
        }
    }

    protected async removeSelected(): Promise<void> {
        const ids = this.selected().map((expense) => expense.id);
        const confirmed = await this.confirm.danger({
            header: 'Excluir despesas',
            message: `Excluir ${ids.length} ${ids.length === 1 ? 'despesa selecionada' : 'despesas selecionadas'}? Essa ação não pode ser desfeita.`,
            acceptLabel: 'Excluir',
        });

        if (confirmed) {
            this.deleteMany(ids, ids.length === 1 ? '1 despesa excluída.' : `${ids.length} despesas excluídas.`);
        }
    }

    private setPaid(ids: string[], paid: boolean, successMessage: string): void {
        this.expenseService.setPaid(ids, paid).subscribe({
            next: () => {
                this.notifications.success(successMessage);
                this.afterSave();
            },
            error: (error: unknown) => this.notifications.error(error),
        });
    }

    private deleteMany(ids: string[], successMessage: string): void {
        this.expenseService.deleteMany(ids).subscribe({
            next: () => {
                this.notifications.success(successMessage);
                this.afterSave();
            },
            error: (error: unknown) => {
                this.notifications.error(error);
                this.afterSave();
            },
        });
    }
}
