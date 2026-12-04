import type { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { expectApiCall, respondData, respondError, setupHttpTesting } from '../../../testing/http-testing';
import { REFERENCE_MONTH_TIMEOUT_MS, ReferenceMonthService } from './reference-month.service';
import { SelectedMonthService } from './selected-month.service';

const REFERENCE_PATH = 'credit-cards/bills/reference-month';

describe('ReferenceMonthService (ciclo atual, GET /api/credit-cards/bills/reference-month)', () => {
    let http: HttpTestingController;
    let service: ReferenceMonthService;
    let month: SelectedMonthService;

    beforeEach(() => {
        sessionStorage.clear();
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
        http = setupHttpTesting();
        service = TestBed.inject(ReferenceMonthService);
        month = TestBed.inject(SelectedMonthService);
    });

    afterEach(() => {
        http.verify();
        vi.useRealTimers();
        sessionStorage.clear();
    });

    it('ao entrar, a tela abre no ciclo atual (faturas de dezembro ainda sem pagar)', async () => {
        const done = firstValueFrom(service.load());
        respondData(expectApiCall(http, 'GET', REFERENCE_PATH), { month: '2026-12' });
        await done;

        expect(month.month()).toBe('2026-12');
        expect(month.referenceMonth()).toBe('2026-12');
    });

    it('refresh atualiza o ciclo atual sem tirar a tela do mês em que está', () => {
        month.set('2026-12');

        service.refresh();
        respondData(expectApiCall(http, 'GET', REFERENCE_PATH), { month: '2027-01' });

        expect(month.month()).toBe('2026-12');
        expect(month.referenceMonth()).toBe('2027-01');
        expect(month.isReferenceMonth()).toBe(false);
    });

    it('se a busca falhar, fica no mês do calendário (e não quebra a entrada no app)', async () => {
        const done = firstValueFrom(service.load());
        respondError(expectApiCall(http, 'GET', REFERENCE_PATH), 500, { code: 'INTERNAL_ERROR', message: 'Erro' });
        await done;

        expect(month.month()).toBe('2026-11');
        expect(month.referenceMonth()).toBe('2026-11');
    });

    it('se a busca demorar demais, desiste e fica no mês do calendário', async () => {
        const done = firstValueFrom(service.load());
        const request = expectApiCall(http, 'GET', REFERENCE_PATH);

        vi.advanceTimersByTime(REFERENCE_MONTH_TIMEOUT_MS);
        await done;

        expect(request.cancelled).toBe(true);
        expect(month.month()).toBe('2026-11');
    });
});
