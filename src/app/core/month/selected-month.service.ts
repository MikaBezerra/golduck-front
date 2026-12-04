import { computed, Injectable, signal } from '@angular/core';

import { addMonths, currentMonthKey, isMonthKey, parseMonthKey } from '../../shared/month/month';
import { storageKey } from '../storage/storage-key';

const STORAGE_KEY = storageKey('selectedMonth');

/**
 * Mês que o usuário está olhando (seletor no topo da tela).
 * Despesas e demais telas mensais leem daqui, então trocar o mês no topo
 * atualiza todas elas. Fica guardado na aba do navegador para sobreviver a um F5.
 *
 * O mês padrão é o **ciclo atual** (o mês das faturas em aberto), que o `ReferenceMonthService` busca
 * no back e entrega em `setReference`. Até ele chegar (ou se a busca falhar), vale o mês do calendário.
 */
@Injectable({ providedIn: 'root' })
export class SelectedMonthService {
    /** O usuário já escolheu um mês nesta aba: o ciclo atual não passa por cima da escolha. */
    private chosen = readStoredMonth() !== null;
    private readonly selected = signal(readStoredMonth() ?? currentMonthKey());
    private readonly reference = signal(currentMonthKey());

    /** Mês selecionado no formato da API (`"2026-11"`). */
    public readonly month = this.selected.asReadonly();
    /** Ciclo atual (`"2026-12"`): o mês para onde o botão "Ciclo atual" volta. */
    public readonly referenceMonth = this.reference.asReadonly();
    public readonly year = computed(() => parseMonthKey(this.selected()).year);
    public readonly isReferenceMonth = computed(() => this.selected() === this.reference());

    public set(month: string): void {
        if (!isMonthKey(month)) {
            return;
        }

        this.chosen = true;
        this.selected.set(month);
        storeMonth(month);
    }

    public next(): void {
        this.set(addMonths(this.selected(), 1));
    }

    public previous(): void {
        this.set(addMonths(this.selected(), -1));
    }

    public goToReferenceMonth(): void {
        this.set(this.reference());
    }

    /**
     * Novo ciclo atual. Com `follow`, a tela vai junto, a menos que o usuário já tenha escolhido um mês
     * nesta aba; sem guardar na aba, para um F5 buscar o ciclo de novo (ele pode ter mudado).
     */
    public setReference(month: string, options: { readonly follow: boolean }): void {
        if (!isMonthKey(month)) {
            return;
        }

        this.reference.set(month);

        if (options.follow && !this.chosen) {
            this.selected.set(month);
        }
    }
}

function readStoredMonth(): string | null {
    try {
        const stored = sessionStorage.getItem(STORAGE_KEY);

        return stored && isMonthKey(stored) ? stored : null;
    } catch {
        return null;
    }
}

function storeMonth(month: string): void {
    try {
        sessionStorage.setItem(STORAGE_KEY, month);
    } catch {
        // Sem acesso ao storage (aba anônima restrita, por exemplo): só não lembra o mês.
    }
}
