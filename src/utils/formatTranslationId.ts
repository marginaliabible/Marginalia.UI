/** Short catalog ids (≤4 chars) always display in all caps; longer ids keep their casing. */
export function formatTranslationId(id: string): string {
  const trimmed = id.trim();
  if (!trimmed) {
    return id;
  }

  return trimmed.length <= 4 ? trimmed.toUpperCase() : trimmed;
}
