function normalizeText(text) {
  return text.toLowerCase().replace(/[^\w\s+.#-]/g, " ");
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSkillRegex(skill) {
  const normalizedSkill = normalizeText(skill).trim().replace(/\s+/g, " ");
  const escaped = escapeRegex(normalizedSkill);
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
}

function extractDictionarySkills(text, dictionary) {
  const normalized = normalizeText(text).replace(/\s+/g, " ");
  return dictionary.filter((entry) =>
    buildSkillRegex(entry.skill).test(normalized),
  );
}

function scoreJobAgainstResume(jdText, resumeSkillEntries, dictionary) {
  const resumeSkillNames = new Set(resumeSkillEntries.map((e) => e.skill));
  const jdSkillEntries = extractDictionarySkills(jdText, dictionary);

  const jdStrong = jdSkillEntries.filter((e) => e.weight === "strong");
  const jdWeak = jdSkillEntries.filter((e) => e.weight === "weak");

  // No strong-stack signal at all in the JD = score is meaningless, don't compute one
  if (jdStrong.length === 0) {
    return {
      score: null,
      matched: [],
      missing: jdSkillEntries.map((e) => e.skill),
      jdSkillCount: jdSkillEntries.length,
    };
  }

  const matchedStrong = jdStrong.filter((e) => resumeSkillNames.has(e.skill));
  const matchedWeak = jdWeak.filter((e) => resumeSkillNames.has(e.skill));
  const missing = jdSkillEntries
    .filter((e) => !resumeSkillNames.has(e.skill))
    .map((e) => e.skill);

  // Strong-skill matches count double — a Spring Boot hit means more than a Git hit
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
