import { atom } from "jotai";

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Account {
  id: string;
  accountNumber: string;
  balance: number;
  type: string;
}

export interface SagaProgress {
  sagaId: string;
  step: string;
  status: string;
  message: string;
}

export const userState = atom<User | null>(null);
export const accountState = atom<Account | null>(null);
export const tokenState = atom<string | null>(null);
export const activeSagaState = atom<SagaProgress | null>(null);
