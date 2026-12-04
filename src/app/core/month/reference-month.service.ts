import { inject, Injectable } from '@angular/core';
import { catchError, map, type Observable, of, timeout } from 'rxjs';

import type { ApiSchemas } from '../api/api-types';
import { ApiService } from '../api/api.service';
import { LoggerService } from '../logging/logger.service';
import { SelectedMonthService } from './selected-month.service';

/** Quanto esperar pelo ciclo atual antes de abrir a tela com o mês do calendário. */
export const REFERENCE_MONTH_TIMEOUT_MS = 5000;

type ReferenceMonthResponse = ApiSchemas['CreditCardReferenceMonthResponse'];

/**
 * Busca o **ciclo atual** no back (`GET /credit-cards/bills/reference-month`): o mês das faturas que
 * acabaram de fechar enquanto alguma não foi paga; depois, o das faturas abertas. Entrega o resultado
 * ao `SelectedMonthService`. Nunca falha: sem resposta, vale o mês do calendário.
 */
@Injectable({ providedIn: 'root' })
export class ReferenceMonthService {
    private readonly api = inject(ApiService);
    private readonly selectedMonth = inject(SelectedMonthService);
    private readonly logger = inject(LoggerService);

    /** Ao entrar no app (resolver do layout): a tela abre no ciclo atual, se o usuário não escolheu outro mês. */
    public load(): Observable<void> {
        return this.fetch().pipe(
            map((month) => {
                if (month !== null) {
                    this.selectedMonth.setReference(month, { follow: true });
                }
            }),
        );
    }

    /**
     * Depois de algo que pode mudar o ciclo (marcar uma fatura como paga). A tela fica no mês em que está:
     * se o ciclo andou, o botão "Ciclo atual" aparece.
     */
    public refresh(): void {
        this.fetch().subscribe((month) => {
            if (month !== null) {
                this.selectedMonth.setReference(month, { follow: false });
            }
        });
    }

    private fetch(): Observable<string | null> {
        return this.api.get<ReferenceMonthResponse>('credit-cards/bills/reference-month').pipe(
            timeout(REFERENCE_MONTH_TIMEOUT_MS),
            map(({ month }) => month),
            catchError((error: unknown) => {
                this.logger.warn('Não foi possível buscar o ciclo atual; vale o mês do calendário', undefined, error);

                return of(null);
            }),
        );
    }
}
