export const balancesKeys = {
  root: (userId: string) => ['user', userId, 'balances'] as const,
  ledger: (userId: string, ledgerId: string) => ['user', userId, 'balances', ledgerId] as const,
  statistics: (userId: string, ledgerId: string) =>
    ['user', userId, 'statistics', ledgerId] as const,
  mySummary: (userId: string, from?: string, to?: string) =>
    ['user', userId, 'my-summary', from ?? '', to ?? ''] as const,
};
