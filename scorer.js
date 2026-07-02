function normalizeText(text) {
  return text.toLowerCase().replace(/[^\w\s+.#-]/g, " ");
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTermRegex(term) {
  const normalizedTerm = normalizeText(term).trim().replace(/\s+/g, " ");
  const escaped = escapeRegex(normalizedTerm);
  // Rejects false positives like "express" inside "expression", "git" inside "digital"
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
}

function entryMatches(entry, normalizedText) {
  const terms = [entry.skill, ...(entry.aliases || [])];
  return terms.some((term) => buildTermRegex(term).test(normalizedText));
}

function extractDictionarySkills(text, dictionary) {
  const normalized = normalizeText(text).replace(/\s+/g, " ");
  return dictionary.filter((entry) => entryMatches(entry, normalized));
}

// resumeProfile shape: { mySkills: [...], gapSkills: [...] }
// mySkills  = skills candidate actually has
// gapSkills = common domain skills candidate doesn't have (for gap detection in JDs)
function scoreJobAgainstResume(jdText, resumeProfile) {
  const mySkills = resumeProfile.mySkills || [];
  const gapSkills = resumeProfile.gapSkills || [];
  const fullDictionary = [...mySkills, ...gapSkills];

  const mySkillNames = new Set(mySkills.map((e) => e.skill));
  const jdSkillEntries = extractDictionarySkills(jdText, fullDictionary);

  const jdStrong = jdSkillEntries.filter((e) => e.weight === "strong");
  const jdWeak = jdSkillEntries.filter((e) => e.weight === "weak");

  // No strong-stack signal in JD = role isn't in your domain, don't score it
  if (jdStrong.length === 0) {
    return {
      score: null,
      matched: [],
      missing: jdSkillEntries.map((e) => e.skill),
      jdSkillCount: jdSkillEntries.length,
    };
  }

  const matchedStrong = jdStrong.filter((e) => mySkillNames.has(e.skill));
  const matchedWeak = jdWeak.filter((e) => mySkillNames.has(e.skill));
  const missing = jdSkillEntries
    .filter((e) => !mySkillNames.has(e.skill))
    .map((e) => e.skill);

  // Strong-skill matches count double — Spring Boot hit means more than a Git hit
  const totalWeight = jdStrong.length * 2 + jdWeak.length;
  const matchedWeight = matchedStrong.length * 2 + matchedWeak.length;
  const score = Math.round((matchedWeight / totalWeight) * 100);

  return {
    score,
    matched: [...matchedStrong, ...matchedWeak].map((e) => e.skill),
    missing,
    jdSkillCount: jdSkillEntries.length,
  };
}

module.exports = { extractDictionarySkills, scoreJobAgainstResume };
