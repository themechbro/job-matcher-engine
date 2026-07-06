const axios = require("axios");

function stripHtml(html) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function scrapeGreenhouseJobs(target) {
  const { token } = target;
  const apiUrl = `https://boards-api.greenhouse.io/v1/boards/${token}/jobs`;

  try {
    const response = await axios.get(apiUrl);
    const rawJobs = response.data.jobs || [];

    if (rawJobs.length === 0) {
      console.log(`⚠️  No jobs found for ${target.companyName}.`);
      return [];
    }

    // Greenhouse doesn't support server-side location filtering on the public API
    // so we filter client-side if a location keyword is specified
    let filtered = rawJobs;
    if (target.filters?.location) {
      const keyword = target.filters.location.toLowerCase();
      filtered = rawJobs.filter((job) =>
        job.location?.name?.toLowerCase().includes(keyword),
      );
    }

    return filtered.map((job) => ({
      jobId: `/greenhouse/${token}/${job.id}`,
      displayReqId: String(job.id),
      company: target.companyName,
      title: job.title,
      location: job.location?.name || "Unknown",
      url: job.absolute_url,
      postedDate: job.updated_at,
      rawPath: String(job.id),
    }));
  } catch (error) {
    console.error(
      `❌ Error scraping Greenhouse for ${target.companyName}:`,
      error.message,
    );
    return [];
  }
}

async function fetchGreenhouseJobDetail(target, jobId) {
  const { token } = target;
  const url = `https://boards-api.greenhouse.io/v1/boards/${token}/jobs/${jobId}`;

  try {
    const response = await axios.get(url);
    const content = response.data.content;
    if (!content) return null;
    return stripHtml(content);
  } catch (error) {
    console.error(
      `❌ Error fetching Greenhouse detail for job ${jobId}:`,
      error.message,
    );
    return null;
  }
}

module.exports = { scrapeGreenhouseJobs, fetchGreenhouseJobDetail };
