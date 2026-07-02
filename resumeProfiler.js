require("dotenv").config();
const fs = require("fs");
const { GoogleGenAI } = require("@google/genai");
const { extractResumeText } = require("./resumeParser");

const RESUME_PDF_PATH = "./resume.pdf";
const RESUME_PROFILE_FILE = "./resumeProfile.json";

async function parseResumeWithLLM() {
  if (!process.env.GEMINI_API_KEY) {
    console.error("❌ GEMINI_API_KEY not found. Add it to your .env file.");
    process.exit(1);
  }

  if (!fs.existsSync(RESUME_PDF_PATH)) {
    console.error(`❌ Resume not found at ${RESUME_PDF_PATH}`);
    process.exit(1);
  }

  console.log("📄 Reading resume PDF...");
  const resumeText = await extractResumeText(RESUME_PDF_PATH);

  if (!resumeText || resumeText.trim().length < 100) {
    console.error("❌ Resume text too short — PDF may not be text-readable.");
    process.exit(1);
  }

  console.log(`   Resume text length: ${resumeText.length} characters`);
  if (resumeText.length > 8000) {
    console.log(
      "   ⚠️ Resume text is large — truncating to 8000 chars for API call",
    );
  }
  const truncatedResume = resumeText.slice(0, 8000); // Bug 1 fixed: used below

  const prompt = `You are a precise technical resume parser. Analyze this resume and return structured data.

CRITICAL: Return ONLY raw JSON. No markdown, no code fences, no explanation. Raw JSON only.

Required JSON structure:
{
  "totalYearsExperience": <number>,
  "currentRole": "<string, most recent job title>",
  "mySkills": [
    { "skill": "<canonical name>", "weight": "<strong|weak>", "aliases": ["<alt spelling>"] }
  ],
  "gapSkills": [
    { "skill": "<canonical name>", "weight": "<strong|weak>", "aliases": ["<alt spelling>"] }
  ]
}

Rules for mySkills (skills this candidate ACTUALLY HAS, explicitly stated in resume):
- weight "strong": specific frameworks, libraries, databases (Spring Boot, PostgreSQL, Redis, Next.js)
- weight "weak": general languages, generic tools (Java, JavaScript, Git, Docker, AWS)
- aliases: only real alternate spellings/names (Node.js → ["NodeJS"]). Never add generic words.
- Canonical name = most widely used industry form

Rules for gapSkills (common skills in this candidate's domain NOT in their resume, max 15):
- Pick skills that frequently appear in job descriptions for roles like this candidate's
- Same weight and alias rules apply
- Do NOT repeat any skill already in mySkills

Rules for totalYearsExperience:
- DO NOT read this from the summary or objective section. Candidates exaggerate or understate there.
- Scan every role in work history: full-time, part-time, internships, non-technical roles.
- Calculate duration from start to end date (or present) for each role.
- Sum all durations. Overlapping periods counted only once.
- Include internships at full value.
- Round to nearest 0.5. Return as a number, not a string.

Do not include: soft skills, methodologies, certifications, non-technical terms.

Resume:
${truncatedResume}`;

  // Bug 2 fixed: log before the call, not after
  console.log("🤖 Sending to Gemini for analysis...");

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  let raw;
  try {
    // Bug 3 + 4 fixed: timeout wraps the actual new-SDK call, no `model` reference
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error("Gemini API timed out after 60s")),
        60000,
      ),
    );

    const result = await Promise.race([
      ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      }),
      timeoutPromise,
    ]);

    raw = result.text;
  } catch (err) {
    console.error("❌ Gemini API call failed:", err.message);
    process.exit(1);
  }

  const clean = raw.replace(/```json|```/g, "").trim();

  let profile;
  try {
    profile = JSON.parse(clean);
  } catch {
    console.error("❌ Gemini returned invalid JSON:");
    console.error(raw.slice(0, 500));
    process.exit(1);
  }

  const missingFields = [
    "totalYearsExperience",
    "currentRole",
    "mySkills",
    "gapSkills",
  ].filter((k) => !(k in profile));
  if (missingFields.length > 0) {
    console.error(
      `❌ Profile missing required fields: ${missingFields.join(", ")}`,
    );
    console.error("Raw response:", raw.slice(0, 500));
    process.exit(1);
  }

  if (!Array.isArray(profile.mySkills) || profile.mySkills.length === 0) {
    console.error(
      "❌ No skills extracted. Check if your PDF is text-readable.",
    );
    process.exit(1);
  }

  profile.generatedAt = new Date().toISOString();
  fs.writeFileSync(RESUME_PROFILE_FILE, JSON.stringify(profile, null, 2));

  console.log(`\n✅ Resume profile saved to resumeProfile.json`);
  console.log(`   Role detected    : ${profile.currentRole}`);
  console.log(`   Years experience : ${profile.totalYearsExperience}`);
  console.log(`   Your skills      : ${profile.mySkills.length}`);
  console.log(`   Gap skills added : ${profile.gapSkills.length}`);
  console.log("\n⚠️  Review resumeProfile.json before running scans.");
  console.log(
    "   LLMs can hallucinate — verify the list matches your actual resume.",
  );
}

module.exports = { parseResumeWithLLM };
