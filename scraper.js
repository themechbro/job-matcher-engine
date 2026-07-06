const {
  scrapeWorkdayJobs,
  fetchJobDetail: fetchWorkdayDetail,
} = require("./workdayScraper");
const {
  scrapeGreenhouseJobs,
  fetchGreenhouseJobDetail,
} = require("./greenhouseScraper");

async function scrapeJobs(target) {
  switch (target.atsType) {
    case "workday":
      return scrapeWorkdayJobs(target);
    case "greenhouse":
      return scrapeGreenhouseJobs(target);
    default:
      console.log(
        `⚠️  Unsupported ATS type "${target.atsType}" for ${target.companyName} — skipping.`,
      );
      return [];
  }
}

async function fetchJobDetail(target, rawPath) {
  switch (target.atsType) {
    case "workday":
      return fetchWorkdayDetail(target, rawPath);
    case "greenhouse":
      return fetchGreenhouseJobDetail(target, rawPath);
    default:
      return null;
  }
}

module.exports = { scrapeJobs, fetchJobDetail };
