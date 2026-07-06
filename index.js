require("dotenv").config();
const fs = require("fs");
const readline = require("node:readline/promises");
const targets = require("./targets.json");
const { scoreJobAgainstResume } = require("./scorer");
const { checkExperienceWarning } = require("./experienceChecker");
const { parseResumeWithLLM } = require("./resumeProfiler");
const { scrapeJobs, fetchJobDetail } = require("./scraper");

const SEEN_JOBS_FILE = "./seenJobs.json";
const SCORE_THRESHOLD = 50;
const APPLIED_JOBS_FILE = "./appliedJobs.json";
const RESUME_PROFILE_FILE = "./resumeProfile.json";

const SENIOR_TITLE_KEYWORDS = [
  "lead",
  "senior",
  "staff",
  "principal",
  "director",
  "avp",
  "vp",
  "vice president",
  "head of",
  "manager",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function checkSeniorityWarning(title) {
  const lower = title.toLowerCase();
  const hit = SENIOR_TITLE_KEYWORDS.find((kw) => lower.includes(kw));
  return hit
    ? `Title suggests senior-level ("${hit}") — verify required years of experience before applying`
    : null;
}

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function getCompanyFilter() {
  const arg = process.argv.find((a) => a.startsWith("--company="));
  return arg ? slugify(arg.split("=")[1]) : null;
}

function loadSeenJobs() {
  if (!fs.existsSync(SEEN_JOBS_FILE)) return {};
  return JSON.parse(fs.readFileSync(SEEN_JOBS_FILE, "utf-8"));
}

function saveSeenJobs(seen) {
  fs.writeFileSync(SEEN_JOBS_FILE, JSON.stringify(seen, null, 2));
}

function loadAppliedJobs() {
  if (!fs.existsSync(APPLIED_JOBS_FILE)) return {};
  return JSON.parse(fs.readFileSync(APPLIED_JOBS_FILE, "utf-8"));
}

function saveAppliedJobs(applied) {
  fs.writeFileSync(APPLIED_JOBS_FILE, JSON.stringify(applied, null, 2));
}

function loadResumeProfile() {
  if (!fs.existsSync(RESUME_PROFILE_FILE)) {
    console.error("❌ resumeProfile.json not found.");
    console.error("   Run this first: node index.js --parse-resume");
    process.exit(1);
  }
  const profile = JSON.parse(fs.readFileSync(RESUME_PROFILE_FILE, "utf-8"));
  console.log(
    `📋 Resume profile loaded (generated: ${profile.generatedAt?.slice(0, 10) || "unknown"})`,
  );
  console.log(
    `   Role: ${profile.currentRole} | Experience: ${profile.totalYearsExperience} yrs | Skills: ${profile.mySkills?.length || 0}\n`,
  );
  return profile;
}

function showAppliedStats() {
  const applied = loadAppliedJobs();
  const entries = Object.values(applied);
  if (entries.length === 0) {
    console.log("No jobs logged yet in appliedJobs.json");
    return;
  }

  const byCompany = entries.reduce((acc, job) => {
    acc[job.company] = (acc[job.company] || 0) + 1;
    return acc;
  }, {});

  console.log(`\n📊 Applied Jobs Summary`);
  console.log(`   Total applied : ${entries.length}`);
  console.log(`   By company:`);
  Object.entries(byCompany)
    .sort((a, b) => b[1] - a[1])
    .forEach(([company, count]) => {
      console.log(`     ${company}: ${count}`);
    });
}

async function runEngine() {
  // --parse-resume: generate resumeProfile.json from resume PDF then exit
  if (process.argv.includes("--parse-resume")) {
    await parseResumeWithLLM();
    return;
  }
  if (process.argv.includes("--stats")) {
    showAppliedStats();
    return;
  }

  console.log("🚀 Starting Job Matcher Engine...\n");

  const resumeProfile = loadResumeProfile();
  const seenJobs = loadSeenJobs();
  const matchedJobs = [];

  const FORCE_RESCAN = process.argv.includes("--force");
  const companyFilter = getCompanyFilter();

  let targetsToRun = targets;
  if (companyFilter) {
    targetsToRun = targets.filter(
      (t) => slugify(t.companyName) === companyFilter,
    );
    if (targetsToRun.length === 0) {
      console.log(`⚠️  No target matches --company=${companyFilter}`);
      console.log(
        `   Available: ${targets.map((t) => slugify(t.companyName)).join(", ")}`,
      );
      return;
    }
  }

  for (const target of targetsToRun) {
    if (!target.active) continue;

    console.log(`Scraping ${target.companyName}...`);
    const jobs = await scrapeJobs(target);
    const newJobs = FORCE_RESCAN
      ? jobs
      : jobs.filter((job) => !seenJobs[job.jobId]);
    console.log(`  ${newJobs.length} new job(s).`);

    for (const job of newJobs) {
      seenJobs[job.jobId] = {
        firstSeen: new Date().toISOString(),
        title: job.title,
      };

      const jdText = await fetchJobDetail(target, job.rawPath);
      if (!jdText) {
        console.log(
          `  ⚠️  No JD text for "${job.title}" — detail endpoint returned nothing.`,
        );
        continue;
      }

      const { score, matched, missing, jdSkillCount } = scoreJobAgainstResume(
        jdText,
        resumeProfile,
      );

      if (score === null) {
        console.log(
          `  [debug] "${job.title}" — no strong-stack signal in JD (${jdSkillCount} weak hit(s) only), skipping.`,
        );
        continue;
      }

      console.log(
        `  [debug] "${job.title}" — dictionary hits: ${jdSkillCount}, score: ${score}%`,
      );

      if (score >= SCORE_THRESHOLD) {
        matchedJobs.push({
          ...job,
          score,
          matched,
          missing,
          seniorityWarning: checkSeniorityWarning(job.title),
          experienceWarning: checkExperienceWarning(
            jdText,
            resumeProfile.totalYearsExperience,
          ),
        });
      }

      await sleep(1500 + Math.random() * 1500);
    }
  }

  saveSeenJobs(seenJobs);
  matchedJobs.sort((a, b) => b.score - a.score);

  console.log(
    `\n✅ ${matchedJobs.length} job(s) matched ≥${SCORE_THRESHOLD}%:\n`,
  );
  matchedJobs.forEach((job, i) => {
    console.log(
      `[${i + 1}] [${job.score}%] ${job.company} — ${job.title} (${job.location})`,
    );
    console.log(`  ${job.url}`);
    if (job.seniorityWarning) console.log(`  ⚠️  ${job.seniorityWarning}`);
    if (job.experienceWarning) console.log(`  ⚠️  ${job.experienceWarning}`);
    if (job.matched.length)
      console.log(`  Matched : ${job.matched.join(", ")}`);
    if (job.missing.length)
      console.log(`  Gaps    : ${job.missing.join(", ")}`);
  });

  fs.writeFileSync("./matchedJobs.json", JSON.stringify(matchedJobs, null, 2));

  if (matchedJobs.length > 0) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await rl.question(
      "\nEnter job number(s) you applied to (comma-separated), or press Enter to skip: ",
    );
    rl.close();

    const indices = answer
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number);

    const appliedJobs = loadAppliedJobs();
    for (const idx of indices) {
      const job = matchedJobs[idx - 1];
      if (!job) {
        console.log(`  ⚠️  "${idx}" is not a valid job number — skipped.`);
        continue;
      }
      appliedJobs[job.jobId] = {
        title: job.title,
        company: job.company,
        url: job.url,
        score: job.score,
        appliedOn: new Date().toISOString(),
      };
      console.log(`  ✅ Logged: ${job.title}`);
    }
    saveAppliedJobs(appliedJobs);
  }
}

runEngine();
