import { type Signal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { SelectedMonthService } from '../../../core/month/selected-month.service';
import { NotificationService } from '../../../core/notification/notification.service';
import { internals, renderComponent } from '../../../../testing/components';
import { notificationsMock } from '../../../../testing/mocks';
import { SummaryDispatchService } from '../../summary-dispatch/data-access/summary-dispatch.service';
import type { SummaryStatement } from '../data-access/summary.models';
import { SummaryService } from '../data-access/summary.service';
import { SummaryStatementPageComponent } from './summary-statement-page.component';

interface Internals {
    readonly statement: Signal<SummaryStatement | null>;
    readonly isAdmin: Signal<boolean>;
    readonly dispatchDisabled: Signal<boolean>;
    readonly expandableIds: Signal<string[]>;
    readonly allOpen: Signal<boolean>;
    toggleAll(): void;
}

const STATEMENT = {
    month: '2026-11',
    columns: [{ id: 'p-ana', name: 'Ana', initial: 'A', inactive: false }],
    sections: [
        {
            id: 'shared',
            title: 'Compartilhado',
            hint: 'Gastos sem pessoa e a reserva, divididos igualmente',
            perPerson: false,
            rows: [
                {
                    id: 'shared-fixed',
                    label: 'Gastos fixos',
                    note: null,
                    total: '100.00',
                    cells: [],
                    style: 'item',
                    children: [
                        {
                            id: 'e1',
                            label: 'Luz',
                            note: null,
                            total: '100.00',
                            cells: [],
                            style: 'detail',
                            children: [],
                        },
                    ],
                },
            ],
        },
        {
            id: 'result',
            title: 'Resultado',
            hint: 'Entrada menos os gastos de cada um',
            perPerson: true,
            rows: [
                {
                    id: 'income-share',
                    label: 'Entrada',
                    note: 'a parte de cada um',
                    total: '50.00',
                    cells: ['50.00'],
                    style: 'item',
                    children: [],
                },
                {
                    id: 'spent',
                    label: '(−) Gastos',
                    note: 'compartilhado + individual',
                    total: '100.00',
                    cells: ['100.00'],
                    style: 'item',
                    children: [],
                },
                {
                    id: 'net',
                    label: '(=) Líquido',
                    note: 'o que sobra para cada um',
                    total: '-50.00',
                    cells: ['-50.00'],
                    style: 'highlight',
                    children: [],
                },
            ],
        },
    ],
    breakdown: [],
    reserve: { month: null, accumulated: '0.00' },
    hasPeople: true,
    incomeMissing: false,
    pending: { amount: '0.00', count: 0 },
} as SummaryStatement;

describe('SummaryStatementPageComponent (resumo do mês em tabela)', () => {
    const summary = { findStatement: vi.fn() };
    const dispatches = { preview: vi.fn(), dispatch: vi.fn(), email: vi.fn() };

    function render(role: 'ADMIN' | 'USER', enabled = true) {
        sessionStorage.clear();
        summary.findStatement.mockReset().mockReturnValue(of(STATEMENT));
        dispatches.preview.mockReset().mockReturnValue(
            of({
                month: '2026-11',
                enabled,
                recipients: [],
                lastDispatch: {
                    id: 'd-1',
                    month: '2026-11',
                    channel: 'EMAIL',
                    status: 'DONE',
                    startedAt: '2026-11-08T12:30:00.000Z',
                    finishedAt: '2026-11-08T12:30:05.000Z',
                    counts: { sent: 1, skipped: 1, failed: 0 },
                    items: [{}, {}],
                },
            }),
        );

        const fixture = renderComponent(SummaryStatementPageComponent, {}, [
            provideRouter([]),
            { provide: SummaryService, useValue: summary },
            { provide: SummaryDispatchService, useValue: dispatches },
            { provide: AuthService, useValue: { user: signal({ email: 'a@a.com', role }) } },
            { provide: NotificationService, useValue: notificationsMock() },
        ]);
        TestBed.inject(SelectedMonthService).set('2026-11');
        TestBed.tick();
        fixture.detectChanges();

        return {
            fixture,
            page: internals<Internals>(fixture),
            text: () => fixture.nativeElement.textContent as string,
        };
    }

    afterEach(() => sessionStorage.clear());

    it('mostra a tabela pronta do back, sem fazer contas', () => {
        const { page, text } = render('USER');

        expect(summary.findStatement).toHaveBeenCalledWith('2026-11');
        expect(page.statement()).toBe(STATEMENT);
        expect(text()).toContain('Gastos fixos');
        expect(text()).toContain('Compartilhado');
        expect(text()).toContain('(=) Líquido');
    });

    it('entrada e compartilhado só com o total; individual e resultado com uma coluna por pessoa', () => {
        const { fixture } = render('USER');
        const tables = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('table'));
        const headers = (table: HTMLTableElement): string[] =>
            Array.from(table.querySelectorAll('thead th')).map((cell) => cell.textContent?.trim() ?? '');

        expect(tables).toHaveLength(2);
        expect(headers(tables[0])).toEqual(['Item', 'Total']);
        expect(headers(tables[0]).join(' ')).not.toContain('Ana');
        expect(tables[0].textContent).toContain('Gastos fixos');
        expect(headers(tables[1])).toEqual(['Item', 'Total', 'A Ana']);
        expect(tables[1].textContent).toContain('(−) Gastos');
        expect(tables[1].querySelector('.text-negative')?.textContent).toContain('-R$');
    });

    it('a seta de uma linha abre os detalhes dela', () => {
        const { fixture } = render('USER');
        const element = fixture.nativeElement as HTMLElement;
        const button = element.querySelector(
            'button[aria-label="Abrir detalhes de Gastos fixos"]',
        ) as HTMLButtonElement;

        expect(element.textContent).not.toContain('Luz');
        button.click();
        fixture.detectChanges();

        expect(element.textContent).toContain('Luz');
        expect(button.getAttribute('aria-expanded')).toBe('true');
    });

    it('abre e fecha todos os detalhes', () => {
        const { page } = render('USER');

        expect(page.expandableIds()).toEqual(['shared-fixed']);
        page.toggleAll();
        expect(page.allOpen()).toBe(true);
        page.toggleAll();
        expect(page.allOpen()).toBe(false);
    });

    it('usuário comum: sem botão de envio e sem buscar a prévia', () => {
        const { page, text } = render('USER');

        expect(page.isAdmin()).toBe(false);
        expect(dispatches.preview).not.toHaveBeenCalled();
        expect(text()).not.toContain('Último envio');
    });

    it('ADMIN: mostra o último envio do mês abaixo do cabeçalho', () => {
        const { page, text } = render('ADMIN');

        expect(page.isAdmin()).toBe(true);
        expect(dispatches.preview).toHaveBeenCalledWith('2026-11');
        expect(text()).toMatch(/Último envio: 08\/11 \d{2}:30 · 1 de\s+2 entregues/);
        expect(page.dispatchDisabled()).toBe(false);
    });

    it('ADMIN com o envio desligado: botão desabilitado', () => {
        const { page, fixture } = render('ADMIN', false);
        const button = (fixture.nativeElement as HTMLElement).querySelector(
            'button[aria-label="Enviar por e-mail (envio de e-mail desligado)"]',
        ) as HTMLButtonElement;

        expect(page.dispatchDisabled()).toBe(true);
        expect(button.disabled).toBe(true);
    });
});
