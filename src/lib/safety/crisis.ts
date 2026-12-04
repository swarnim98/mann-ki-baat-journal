/**
 * Lightweight keyword-based crisis-signal detector.
 *
 * This is deliberately simple and over-inclusive (keyword match, not
 * sentiment ML): it runs free, synchronously, on every journal entry,
 * independent of credits or any paid feature, and its only job is to
 * route someone to the helplines screen. False positives are fine;
 * false negatives are the failure mode to avoid.
 */

// English + commonly transliterated Hindi/Hinglish phrases. Not exhaustive —
// this is a safety net, not a diagnostic tool.
const CRISIS_PATTERNS: RegExp[] = [
  /\bsuicid(e|al)\b/i,
  /\bkill myself\b/i,
  /\bend my life\b/i,
  /\bend it all\b/i,
  /\bdon'?t want to (live|be alive)\b/i,
  /\bwant to die\b/i,
  /\bno reason to live\b/i,
  /\bself[\s-]?harm\b/i,
  /\bcutting myself\b/i,
  /\boverdose\b/i,
  /\bbetter off dead\b/i,
  // Hinglish / transliterated Hindi
  /\bmarna chahta\b/i,
  /\bmarna chahti\b/i,
  /\bmar jaana chahta\b/i,
  /\bmar jana chahti\b/i,
  /\bkhatam karna chahta\b/i,
  /\bzindagi khatam\b/i,
  /\bjeene ka man nahi\b/i,
  /\baatmahatya\b/i,
  /\bkhud ko nuksan\b/i,
];

export function detectCrisisSignal(text: string): boolean {
  if (!text) return false;
  return CRISIS_PATTERNS.some((pattern) => pattern.test(text));
}
