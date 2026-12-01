/** The expense saved last, so its row can flash once when the list shows it. Read once, in memory. */
let recent: string | null = null;

export function markRecentExpense(id: string) {
  recent = id;
}

export function takeRecentExpense(id: string): boolean {
  if (recent !== id) return false;
  recent = null;
  return true;
}
