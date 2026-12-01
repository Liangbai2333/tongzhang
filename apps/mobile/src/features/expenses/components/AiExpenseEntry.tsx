import { useState } from 'react';
import { router } from 'expo-router';
import { useReceipt } from '@/features/images/use-receipt';
import type { ExpenseFormDraftValues } from '../ai-draft';
import { handOffDraft } from '../draft-handoff';
import { today, type Ledger } from '../presentation';
import { AiDraftSheet } from './AiDraftSheet';

/**
 * The ledger page's primary way to record: describe the expense (or attach a receipt), and the
 * record form opens already filled in for the user to review and save.
 */
export function AiExpenseEntry({
  ledger,
  visible,
  onClose,
  onRefreshLedger,
}: {
  ledger: Ledger;
  visible: boolean;
  onClose: () => void;
  onRefreshLedger?: () => void;
}) {
  const receipt = useReceipt(ledger.id);
  // Remounting the sheet per session clears the previous description and error.
  const [session, setSession] = useState(0);
  const defaults: ExpenseFormDraftValues = {
    title: '',
    amount: '',
    category: 'DINING',
    date: today(),
    payer: ledger.myMemberId,
    note: '',
    split: { mode: 'EQUAL', memberIds: ledger.members.map((m) => m.id), values: {} },
    existingReceiptId: null,
  };
  const finish = () => {
    onClose();
    receipt.remove();
    setSession((n) => n + 1);
  };
  const openForm = () =>
    router.push({
      pathname: '/ledgers/[ledgerId]/expenses/create',
      params: { ledgerId: ledger.id },
    });
  return (
    <AiDraftSheet
      key={session}
      visible={visible}
      ledger={ledger}
      referenceDate={defaults.date}
      currentValues={defaults}
      hasSelectedReceipt={receipt.value !== null}
      uploadReceipt={receipt.upload}
      onPickReceipt={(camera) => {
        void receipt.select(camera);
      }}
      onApplyDraft={(applied) => {
        handOffDraft(ledger.id, applied);
        finish();
        openForm();
      }}
      onManual={() => {
        finish();
        openForm();
      }}
      onRefreshLedger={onRefreshLedger}
      onClose={finish}
    />
  );
}
