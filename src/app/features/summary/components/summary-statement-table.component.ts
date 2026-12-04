import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { amountToCents } from '../../../shared/money/money';
import { BrlPipe } from '../../../shared/money/brl.pipe';
import type {
    SummaryStatementColumn,
    SummaryStatementRow,
    SummaryStatementSection,
} from '../data-access/summary.models';

/**
 * Uma tabela do resumo do mês, pronta do back. Sem `columns`, só a coluna Total (Entrada e Compartilhado,
 * divididos igualmente); com `columns`, uma coluna por pessoa (Individual e Resultado).
 * As linhas com seta abrem os detalhes; quem guarda o que está aberto é a página, para
 * "Abrir detalhes" valer nas duas tabelas.
 */
@Component({
    selector: 'app-summary-statement-table',
    imports: [BrlPipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './summary-statement-table.component.html',
})
export class SummaryStatementTableComponent {
    public readonly sections = input.required<readonly SummaryStatementSection[]>();
    /** Pessoas, uma coluna cada; vazio = só a coluna Total. */
    public readonly columns = input<readonly SummaryStatementColumn[]>([]);
    /** Descrição da tabela para leitores de tela. */
    public readonly caption = input.required<string>();
    /** Ids das linhas com os detalhes abertos. */
    public readonly openIds = input<ReadonlySet<string>>(new Set());
    public readonly busy = input(false);
    /** Clicou na seta de uma linha (id da linha). */
    public readonly toggled = output<string>();

    /**
     * Primeira coluna. Com colunas por pessoa, fica parada ao deslizar a tabela para o lado no celular
     * (fundo sólido para cobrir os valores que passam por baixo).
     */
    protected readonly firstColumnClass = computed(() =>
        this.columns().length > 0
            ? 'sticky left-0 z-10 min-w-36 bg-surface-900 px-3 sm:static sm:min-w-56 sm:bg-transparent sm:px-5'
            : 'px-3 sm:px-5',
    );

    protected isOpen(id: string): boolean {
        return this.openIds().has(id);
    }

    protected isNegative(amount: string | null): boolean {
        return amount !== null && amountToCents(amount) < 0;
    }

    /** Texto da célula sem valor: "—" (não se aplica) ou vazio nos detalhes. */
    protected blank(row: SummaryStatementRow): string {
        return row.style === 'detail' ? '' : '—';
    }

    protected rowClass(row: SummaryStatementRow): string {
        switch (row.style) {
            case 'subtotal':
                return 'border-t border-line font-semibold';
            case 'highlight':
                return 'border-t border-cantaloupe/40 bg-cantaloupe/[0.07] font-display text-base font-bold sm:text-lg';
            case 'detail':
                return 'text-sm text-muted-color';
            default:
                return '';
        }
    }
}
