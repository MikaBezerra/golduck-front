import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';

import { ReferenceMonthService } from './reference-month.service';

/**
 * Antes de abrir o layout, busca o ciclo atual (o mês padrão das telas). Como um `canActivate` que
 * nunca barra: a tela já abre no mês certo, sem carregar o mês do calendário e trocar em seguida.
 */
export const referenceMonthResolver: ResolveFn<void> = () => inject(ReferenceMonthService).load();
