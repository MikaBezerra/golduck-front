import { FormControl } from '@angular/forms';

import {
    MONEY_ERROR_MESSAGES,
    MONEY_MAX,
    moneyValidators,
    SIGNED_MONEY_ERROR_MESSAGES,
    signedMoneyValidators,
} from './money-input';

describe('validação do campo de valor', () => {
    const control = (value: number | null): FormControl<number | null> => new FormControl(value, moneyValidators);

    it('exige um valor maior que zero e dentro do limite', () => {
        expect(control(null).errors).toHaveProperty('required');
        expect(control(0).errors).toHaveProperty('min');
        expect(control(MONEY_MAX + 1).errors).toHaveProperty('max');
        expect(control(0.01).valid).toBe(true);
        expect(control(MONEY_MAX).valid).toBe(true);
    });

    it('tem mensagem em português para cada erro', () => {
        for (const key of ['required', 'min', 'max']) {
            expect(MONEY_ERROR_MESSAGES[key]).toBeTruthy();
        }
    });
});

describe('validação do campo de valor com sinal (despesas: negativo é um acerto entre pessoas)', () => {
    const control = (value: number | null): FormControl<number | null> => new FormControl(value, signedMoneyValidators);

    it('aceita negativo e positivo; recusa vazio, zero e fora dos limites', () => {
        expect(control(-150.5).valid).toBe(true);
        expect(control(0.01).valid).toBe(true);
        expect(control(-MONEY_MAX).valid).toBe(true);
        expect(control(null).errors).toHaveProperty('required');
        expect(control(0).errors).toEqual({ zero: true });
        expect(control(-MONEY_MAX - 1).errors).toHaveProperty('min');
        expect(control(MONEY_MAX + 1).errors).toHaveProperty('max');
    });

    it('tem mensagem em português para cada erro', () => {
        for (const key of ['required', 'zero', 'min', 'max']) {
            expect(SIGNED_MONEY_ERROR_MESSAGES[key]).toBeTruthy();
        }
    });
});
