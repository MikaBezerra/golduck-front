import { TestBed } from '@angular/core/testing';

import { SelectedMonthService } from './selected-month.service';

const STORAGE_KEY = 'golduck.selectedMonth';

describe('SelectedMonthService', () => {
    beforeEach(() => {
        sessionStorage.clear();
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
    });

    afterEach(() => {
        vi.useRealTimers();
        sessionStorage.clear();
    });

    function create(): SelectedMonthService {
        return TestBed.inject(SelectedMonthService);
    }

    it('antes do ciclo atual chegar, fica no mês do calendário', () => {
        const month = create();

        expect(month.month()).toBe('2026-11');
        expect(month.referenceMonth()).toBe('2026-11');
        expect(month.year()).toBe(2026);
        expect(month.isReferenceMonth()).toBe(true);
    });

    it('com follow, a tela vai para o ciclo atual sem guardar na aba', () => {
        const month = create();

        month.setReference('2026-12', { follow: true });

        expect(month.month()).toBe('2026-12');
        expect(month.isReferenceMonth()).toBe(true);
        expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    it('não passa por cima do mês que o usuário já escolheu nesta aba', () => {
        sessionStorage.setItem(STORAGE_KEY, '2026-03');
        const month = create();

        month.setReference('2027-01', { follow: true });

        expect(month.month()).toBe('2026-03');
        expect(month.referenceMonth()).toBe('2027-01');
        expect(month.isReferenceMonth()).toBe(false);
    });

    it('sem follow, só muda o ciclo atual (a tela fica no mês em que está)', () => {
        const month = create();
        month.setReference('2026-12', { follow: true });

        month.setReference('2027-01', { follow: false });

        expect(month.month()).toBe('2026-12');
        expect(month.referenceMonth()).toBe('2027-01');
    });

    it('"Ciclo atual" volta para o mês das faturas em aberto', () => {
        const month = create();
        month.setReference('2026-12', { follow: true });
        month.set('2025-01');

        month.goToReferenceMonth();

        expect(month.month()).toBe('2026-12');
        expect(sessionStorage.getItem(STORAGE_KEY)).toBe('2026-12');
    });

    it('ignora ciclo atual em formato inválido', () => {
        const month = create();

        month.setReference('dezembro', { follow: true });

        expect(month.referenceMonth()).toBe('2026-11');
        expect(month.month()).toBe('2026-11');
    });

    it('avança e volta virando o ano', () => {
        const month = create();

        month.next();
        month.next();
        expect(month.month()).toBe('2027-01');
        expect(month.year()).toBe(2027);
        expect(month.isReferenceMonth()).toBe(false);

        month.previous();
        month.previous();
        month.previous();
        expect(month.month()).toBe('2026-10');
    });

    it('ignora meses em formato inválido', () => {
        const month = create();

        month.set('2026-13');
        month.set('novembro');

        expect(month.month()).toBe('2026-11');
    });

    it('lembra o mês escolhido depois de recarregar a página', () => {
        create().set('2026-03');
        expect(sessionStorage.getItem(STORAGE_KEY)).toBe('2026-03');

        TestBed.resetTestingModule();

        expect(create().month()).toBe('2026-03');
    });

    it('descarta um valor guardado inválido', () => {
        sessionStorage.setItem(STORAGE_KEY, 'lixo');

        expect(create().month()).toBe('2026-11');
    });
});
