import type { AppliedExpenseDraft } from './ai-draft';

/**
 * Carries one AI draft from the ledger page to the record form it opens. In memory only, scoped to
 * a ledger and cleared once read, so it is never a business cache and never survives a restart.
 */
let pending: { ledgerId: string; draft: AppliedExpenseDraft } | null = null;

export function handOffDraft(ledgerId: string, draft: AppliedExpenseDraft) {
  pending = { ledgerId, draft };
}

export function takeDraft(ledgerId: string): AppliedExpenseDraft | null {
  if (pending?.ledgerId !== ledgerId) return null;
  const { draft } = pending;
  pending = null;
  return draft;
}
