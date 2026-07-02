function extractMinYearsRequired(jdText) {
  const regex = /(\d{1,2})\s*\+?\s*(?:to|-)?\s*\d{0,2}\s*\+?\s*years?/gi;
  const matches = [...jdText.matchAll(regex)];

  const candidates = [];
  for (const match of matches) {
    const index = match.index;
    const windowStart = Math.max(0, index - 40);
    const windowEnd = Math.min(jdText.length, index + match[0].length + 40);
    const window = jdText.slice(windowStart, windowEnd).toLowerCase();

    // Only count if near the word "experience" — filters out "170 years of history" type boilerplate
    if (window.includes("experience")) {
      candidates.push(parseInt(match[1], 10));
    }
  }

  if (candidates.length === 0) return null;
  // Take the minimum — if JD says "3-5 years", 3 is the real entry bar
  return Math.min(...candidates);
}

// userYearsExperience comes from resumeProfile.totalYearsExperience — not hardcoded
function checkExperienceWarning(jdText, userYearsExperience) {
  if (!userYearsExperience) return null;
  const minYears = extractMinYearsRequired(jdText);
  if (minYears === null) return null;
  if (minYears > userYearsExperience) {
    return `JD states ${minYears}+ years required — you have ~${userYearsExperience}, verify before applying`;
  }
  return null;
}

module.exports = { checkExperienceWarning, extractMinYearsRequired };
