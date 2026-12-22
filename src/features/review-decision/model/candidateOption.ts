const MAX_LABEL_LENGTH = 60;

/**
 * Candidate titles are a path ("Heading > Subheading > ..."), often several hundred characters.
 * A native select popup sizes itself to its longest option, so each option shows only the last
 * part, cut to 60 characters. The full title is shown as helper text under the select.
 */
export function shortCandidateTitle(title: string): string {
  const lastPart = title.slice(title.lastIndexOf(">") + 1).trim();
  const text = lastPart === "" ? title.trim() : lastPart;
  if (text.length <= MAX_LABEL_LENGTH) return text;
  return `${text.slice(0, MAX_LABEL_LENGTH - 1).trimEnd()}…`;
}

export function candidateOptionLabel(candidate: { code: string; title: string }): string {
  return `${candidate.code} - ${shortCandidateTitle(candidate.title)}`;
}
