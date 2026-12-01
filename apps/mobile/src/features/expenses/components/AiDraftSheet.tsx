import { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { MAX_AI_DRAFT_TEXT_LENGTH, parseExpenseDraftBodySchema } from '@tongzhang/contracts';
import { Button } from '@/components/Button';
import { Touch } from '@/components/Touch';
import { InlineError } from '@/components/Feedback';
import { Sheet } from '@/components/Sheet';
import { ui } from '@/components/Screen';
import { Icon } from '@/components/Icon';
import { ShimmerText, ThinkingOrb } from '@/components/AiEffects';
import { colors, iconSize, radius, typeScale } from '@/theme/tokens';
import {
  aiDraftErrorFeedback,
  applyExpenseDraftToForm,
  type AiDraftErrorFeedback,
  type AiDraftStatus,
  type AppliedExpenseDraft,
  type ExpenseFormDraftValues,
} from '../ai-draft';
import { expensesApi } from '../api';
import type { Ledger } from '../presentation';

/** Warm orb on the soft-yellow status row, in the app's own accent. */
const ORB_COLOR = '#E57300';
/** Shimmer base: a muted warm brown, so the deep-orange sweep reads clearly against it. */
const THINKING_BASE = '#A88A63';

type AiDraftSheetProps = {
  visible: boolean;
  ledger: Ledger;
  referenceDate: string;
  currentValues: ExpenseFormDraftValues;
  hasSelectedReceipt: boolean;
  uploadReceipt: () => Promise<string | null | undefined>;
  onApplyDraft: (applied: AppliedExpenseDraft) => void;
  onRefreshLedger?: () => void;
  /** Offered when no receipt is attached yet: pick one from the camera or album. */
  onPickReceipt?: (camera: boolean) => void;
  /** Where "手动填写" leads once AI is unavailable; defaults to just closing. */
  onManual?: () => void;
  onClose: () => void;
};

/**
 * AI draft sheet (A31). It only produces a draft for the editable record form; it never persists
 * or calls A13 createExpense, so the user always reviews and saves by hand.
 */
export function AiDraftSheet({
  visible,
  ledger,
  referenceDate,
  currentValues,
  hasSelectedReceipt,
  uploadReceipt,
  onApplyDraft,
  onRefreshLedger,
  onPickReceipt,
  onManual,
  onClose,
}: AiDraftSheetProps) {
  const [text, setText] = useState('');
  const [includeReceipt, setIncludeReceipt] = useState(true);
  const [status, setStatus] = useState<AiDraftStatus>('idle');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [feedback, setFeedback] = useState<AiDraftErrorFeedback | null>(null);
  const locked = useRef(false);
  const mounted = useRef(true);
  const busy = status === 'parsing';
  const hasReceipt = hasSelectedReceipt || currentValues.existingReceiptId !== null;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => busy);
    return () => subscription.remove();
  }, [visible, busy]);

  async function parse() {
    if (locked.current || busy) return;
    setValidationError(null);
    setFeedback(null);

    const trimmed = text.trim();
    const shouldUseReceipt = includeReceipt && hasReceipt;
    if (!trimmed && !shouldUseReceipt) {
      setValidationError('请描述这笔消费，或附上一张收据。');
      return;
    }

    locked.current = true;
    setStatus('parsing');
    try {
      let receiptImageId: string | undefined;
      if (shouldUseReceipt) {
        if (hasSelectedReceipt) {
          const uploaded = await uploadReceipt();
          if (!mounted.current) return;
          if (uploaded === undefined) {
            setStatus('error');
            setValidationError('收据图片上传未完成，已保留当前输入，请检查后重试或改用文字解析。');
            return;
          }
          if (uploaded) receiptImageId = uploaded;
        } else if (currentValues.existingReceiptId) {
          receiptImageId = currentValues.existingReceiptId;
        }
      }

      const parsedBody = parseExpenseDraftBodySchema.safeParse({
        ...(trimmed ? { text: trimmed } : {}),
        ...(receiptImageId ? { receiptImageId } : {}),
        referenceDate,
      });
      if (!parsedBody.success) {
        setStatus('error');
        setValidationError('请提供 1～500 字的记账文本或有效收据图片。');
        return;
      }

      const response = await expensesApi.parseExpenseDraft({
        params: { ledgerId: ledger.id },
        query: {},
        body: parsedBody.data,
      });
      if (!mounted.current) return;

      const applied = applyExpenseDraftToForm(response.data, ledger, currentValues);
      setStatus(applied.warnings.length > 0 ? 'degraded' : 'prefilled');
      onApplyDraft(applied);
    } catch (cause) {
      if (!mounted.current) return;
      const mapped = aiDraftErrorFeedback(cause);
      setFeedback(mapped);
      setStatus(mapped.kind === 'unavailable' ? 'degraded' : 'error');
    } finally {
      locked.current = false;
    }
  }

  return (
    <Sheet
      visible={visible}
      title="AI 记一笔"
      variant="members"
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <Text style={ui.caption}>AI 只帮你填表，核对后由你保存。</Text>
      <View style={[s.composer, (focused || busy) && s.composerActive]}>
        <TextInput
          accessibilityLabel="消费描述"
          placeholder="描述这笔消费：买了什么、多少钱、谁付的"
          placeholderTextColor={colors.muted}
          value={text}
          maxLength={MAX_AI_DRAFT_TEXT_LENGTH}
          multiline
          editable={!busy}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChangeText={(value) => {
            setText(value);
            setValidationError(null);
            if (feedback?.kind === 'validation') setFeedback(null);
          }}
          style={s.input}
        />
        <View style={s.toolbar}>
          {hasReceipt ? (
            <View style={s.receiptChip}>
              <Icon name="image" size={iconSize.inline} color={colors.success} />
              <Text style={s.receiptChipText}>已附收据</Text>
            </View>
          ) : (
            onPickReceipt && (
              <>
                <Touch
                  accessibilityLabel="拍收据"
                  hitSlop={6}
                  disabled={busy}
                  style={s.tool}
                  onPress={() => onPickReceipt(true)}
                >
                  <Icon name="camera" size={iconSize.control} />
                </Touch>
                <Touch
                  accessibilityLabel="从相册选择"
                  hitSlop={6}
                  disabled={busy}
                  style={s.tool}
                  onPress={() => onPickReceipt(false)}
                >
                  <Icon name="image" size={iconSize.control} />
                </Touch>
              </>
            )
          )}
          <View style={ui.grow} />
          <Text style={ui.caption}>
            {text.length}/{MAX_AI_DRAFT_TEXT_LENGTH}
          </Text>
        </View>
      </View>
      {hasReceipt && (
        <View style={s.receiptToggle}>
          <Text style={[ui.body, ui.grow]}>附带收据一起识别</Text>
          <Switch
            accessibilityLabel="附带收据图片解析"
            value={includeReceipt}
            disabled={busy}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
            onValueChange={setIncludeReceipt}
          />
        </View>
      )}
      <InlineError message={validationError} />
      <InlineError message={feedback?.message ?? null} />
      {feedback?.kind === 'frozen' && onRefreshLedger && (
        <Button
          compact
          title={feedback.actionLabel ?? '刷新账本状态'}
          variant="secondary"
          disabled={busy}
          onPress={() => {
            onRefreshLedger();
            onClose();
          }}
        />
      )}
      {busy ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="AI 正在识别"
          style={s.thinking}
        >
          <ThinkingOrb size={30} color={ORB_COLOR} />
          <ShimmerText style={s.thinkingText} color={THINKING_BASE}>
            AI 正在识别…
          </ShimmerText>
        </View>
      ) : (
        feedback?.kind !== 'unavailable' &&
        feedback?.kind !== 'frozen' && (
          <Button
            compact
            title={
              feedback?.manualRetryAllowed ? (feedback.actionLabel ?? '手动重试解析') : '识别并填写'
            }
            icon={<Icon name="sparkle" size={iconSize.control} />}
            onPress={() => {
              void parse();
            }}
          />
        )
      )}
      {feedback?.kind === 'unavailable' && (
        <Button compact title="手动填写" variant="quiet" onPress={onManual ?? onClose} />
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  composer: {
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 6,
  },
  composerActive: { borderColor: colors.primary, backgroundColor: colors.surface },
  thinking: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    // Mirrors the compact button it replaces (height, radius, centred icon + label), so the
    // sheet does not jump and the swap reads as the same control changing state.
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  thinkingText: { ...typeScale.body, fontWeight: '600', color: colors.text },
  input: {
    ...typeScale.body,
    minHeight: 68,
    color: colors.text,
    textAlignVertical: 'top',
    padding: 0,
  },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tool: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  receiptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
    backgroundColor: colors.mint,
  },
  receiptChipText: { ...typeScale.caption, fontWeight: '600', color: colors.success },
  receiptToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
});
