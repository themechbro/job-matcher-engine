const axios = require("axios");

async function scrapeWorkdayJobs(target) {
  const { tenant, site, workdayDomain, filters } = target;
  const apiUrl = `https://${workdayDomain}/wday/cxs/${tenant}/${site}/jobs`;

  try {
    // If we defined specific filters in targets.json (like India), use them.
    // Otherwise, default to an empty object to fetch everything.
    const appliedFacets = filters || {};

    const response = await axios.post(
      apiUrl,
      {
        appliedFacets: appliedFacets,
        limit: 20,
        offset: 0,
        searchText: "",
      },
      {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          // Workday will often block requests without a standard browser User-Agent
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      },
    );

    const rawJobs = response.data.jobPostings || [];

    if (rawJobs.length === 0) {
      console.log(
        `⚠️ No jobs found for ${target.companyName} with current filters.`,
      );
      return [];
    }

    // Map the filtered Workday data into our clean schema
    const standardizedJobs = rawJobs.map((job) => {
      const reqIdField = job.bulletFields.find((field) => field.includes("R-"));
      return {
        jobId: job.externalPath, // canonical, always present — don't dedup on this
        displayReqId: reqIdField || "UNKNOWN_ID", // just for display
        company: target.companyName,
        title: job.title,
        location: job.locationsText,
        url: `https://${workdayDomain}${target.urlPrefix}${job.externalPath}`,
        postedDate: job.postedOn,
        rawPath: job.externalPath,
      };
    });

    return standardizedJobs;
  } catch (error) {
    console.error(
      `❌ Error scraping Workday for ${target.companyName}:`,
      error.message,
    );
    return [];
  }
}

async function fetchJobDetail(target, externalPath) {
  const { tenant, site, workdayDomain } = target;
  const detailUrl = `https://${workdayDomain}/wday/cxs/${tenant}/${site}${externalPath}`;

  try {
    const response = await axios.get(detailUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    // NOTE: confirm this field path against the actual response once —
    // console.log(JSON.stringify(response.data, null, 2)) on the first run.
    // jobPostingInfo.jobDescription is the typical Workday shape but isn't
    // guaranteed identical across every tenant's config.
    const info = response.data.jobPostingInfo;
    return info ? info.jobDescription : null;
  } catch (error) {
    console.error(
      `❌ Error fetching detail for ${externalPath}:`,
      error.message,
    );
    return null;
  }
}

module.exports = { scrapeWorkdayJobs, fetchJobDetail };
