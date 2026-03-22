// Command queue names
export const DEBIT_COMMAND = 'DEBIT_COMMAND';
export const CREDIT_COMMAND = 'CREDIT_COMMAND';
export const REFUND_COMMAND = 'REFUND_COMMAND';

// Result queue names
export const DEBIT_RESULT = 'DEBIT_RESULT';
export const CREDIT_RESULT = 'CREDIT_RESULT';
export const REFUND_RESULT = 'REFUND_RESULT';

// Event types within result messages
export const DEBIT_SUCCESS = 'DEBIT_SUCCESS';
export const DEBIT_FAILED = 'DEBIT_FAILED';
export const CREDIT_SUCCESS = 'CREDIT_SUCCESS';
export const CREDIT_FAILED = 'CREDIT_FAILED';
export const REFUND_SUCCESS = 'REFUND_SUCCESS';
export const REFUND_FAILED = 'REFUND_FAILED';

export interface DebitCommand {
  sagaId: string;
  accountId: string;
  amount: number;
}

export interface CreditCommand {
  sagaId: string;
  accountId: string;
  amount: number;
}

export interface RefundCommand {
  sagaId: string;
  accountId: string;
  amount: number;
}

export interface CommandResult {
  sagaId: string;
  type: string;
  success: boolean;
  error?: string;
}
