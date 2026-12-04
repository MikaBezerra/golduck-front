import { type AbstractControl, type ValidationErrors, type ValidatorFn, Validators } from '@angular/forms';

/**
 * Limites do campo de valor em reais (`p-inputnumber`).
 * O back aceita valores bem maiores, mas acima de ~90 trilhões o `number` do
 * JavaScript perde precisão nos centavos; 100 bilhões é folga suficiente.
 */
export const MONEY_MIN = 0.01;
export const MONEY_MAX = 99_999_999_999.99;

export const moneyValidators = [Validators.required, Validators.min(MONEY_MIN), Validators.max(MONEY_MAX)];

export const MONEY_ERROR_MESSAGES: Readonly<Record<string, string>> = {
    required: 'Informe o valor',
    min: 'O valor precisa ser maior que zero',
    max: 'Valor alto demais',
};

/** Recusa zero (vazio fica para o `required`). */
export const nonZeroValidator: ValidatorFn = (control: AbstractControl<number | null>): ValidationErrors | null =>
    control.value === 0 ? { zero: true } : null;

/**
 * Valor com sinal: as despesas fora do cartão aceitam negativo, que é um acerto entre pessoas
 * (quem deve lança o valor, quem recebe lança o mesmo valor negativo). Zero não.
 */
export const signedMoneyValidators = [
    Validators.required,
    nonZeroValidator,
    Validators.min(-MONEY_MAX),
    Validators.max(MONEY_MAX),
];

export const SIGNED_MONEY_ERROR_MESSAGES: Readonly<Record<string, string>> = {
    required: 'Informe o valor',
    zero: 'O valor não pode ser zero',
    min: 'Valor baixo demais',
    max: 'Valor alto demais',
};
