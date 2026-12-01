import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Touch } from '@/components/Touch';
import { Icon } from '@/components/Icon';
import { colors, iconSize, typeScale } from '@/theme/tokens';

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * A month grid for picking an inclusive date range: the first tap sets the start, the second the
 * end (an earlier second tap starts over from that day).
 */
export function RangeCalendar({
  from,
  to,
  onChange,
}: {
  from?: string;
  to?: string;
  onChange: (range: { from?: string; to?: string }) => void;
}) {
  const initial = from ? new Date(`${from}T00:00:00`) : new Date();
  const [month, setMonth] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));
  const year = month.getFullYear();
  const m = month.getMonth();
  const start = (month.getDay() + 6) % 7;
  const days = new Date(year, m + 1, 0).getDate();
  const today = isoDate(new Date());
  function pick(date: string) {
    if (!from || to || date < from) onChange({ from: date, to: undefined });
    else onChange({ from, to: date });
  }
  return (
    <View style={s.box}>
      <View style={s.header}>
        <Touch
          accessibilityLabel="上个月"
          hitSlop={6}
          style={s.nav}
          onPress={() => setMonth(new Date(year, m - 1, 1))}
        >
          <Icon name="chevronLeft" size={iconSize.inline} />
        </Touch>
        <Text style={s.month}>
          {year}年{m + 1}月
        </Text>
        <Touch
          accessibilityLabel="下个月"
          hitSlop={6}
          style={s.nav}
          onPress={() => setMonth(new Date(year, m + 1, 1))}
        >
          <Icon name="chevronRight" size={iconSize.inline} />
        </Touch>
      </View>
      <View style={s.grid}>
        {['一', '二', '三', '四', '五', '六', '日'].map((day) => (
          <View key={day} style={s.cell}>
            <Text style={s.weekday}>{day}</Text>
          </View>
        ))}
        {Array.from({ length: start + days }, (_, i) => {
          const day = i - start + 1;
          if (day < 1) return <View key={i} style={s.cell} />;
          const date = `${year}-${pad(m + 1)}-${pad(day)}`;
          const edge = date === from || date === to;
          const inside = Boolean(from && to && date > from && date < to);
          return (
            <View key={i} style={[s.cell, inside && s.inside]}>
              <Touch
                accessibilityRole="radio"
                accessibilityLabel={date}
                accessibilityState={{ selected: edge || inside }}
                style={[s.day, edge && s.edge]}
                onPress={() => pick(date)}
              >
                <Text style={[s.dayText, date === today && s.today, edge && s.edgeText]}>
                  {day}
                </Text>
              </Touch>
            </View>
          );
        })}
      </View>
      <Text style={s.hint}>
        {!from ? '先点开始日期' : !to ? '再点结束日期' : `${from} 至 ${to}`}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: { gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  month: { ...typeScale.body, fontWeight: '600', color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.285714%', height: 40, alignItems: 'center', justifyContent: 'center' },
  weekday: { ...typeScale.caption, color: colors.muted },
  inside: { backgroundColor: colors.primarySoft },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  edge: { backgroundColor: colors.primary },
  dayText: { ...typeScale.body, color: colors.text },
  today: { fontWeight: '700', color: colors.warning },
  edgeText: { fontWeight: '700', color: colors.text },
  hint: { ...typeScale.caption, color: colors.muted, textAlign: 'center' },
});
