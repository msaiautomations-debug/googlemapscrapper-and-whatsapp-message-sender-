const express = require("express");
const router = express.Router();
const { scrapeGoogleMaps, expandCategory } = require("../services/scraper");

// Start a scrape job
router.post("/start", async (req, res) => {
  const { query, city, area, maxResults = 100 } = req.body;
  const prisma = req.prisma;

  if (!query) return res.status(400).json({ error: "query required hai" });

  try {
    const job = await prisma.scrapeJob.create({
      data: { query, city: city || null, area: area || null, status: "pending" },
    });

    // Run async - don't await
    scrapeGoogleMaps({ query, city, area, jobId: job.id, maxResults }).catch(console.error);

    res.json({ jobId: job.id, message: "Scraping shuru ho gaya!" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get job status
router.get("/job/:id", async (req, res) => {
  const prisma = req.prisma;
  try {
    const job = await prisma.scrapeJob.findUnique({ where: { id: req.params.id } });
    if (!job) return res.status(404).json({ error: "Job nahi mila" });
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all jobs
router.get("/jobs", async (req, res) => {
  const prisma = req.prisma;
  try {
    const jobs = await prisma.scrapeJob.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get category expansions
router.get("/categories", (req, res) => {
  const { query } = req.query;
  if (!query) return res.json({ suggestions: [] });
  const suggestions = expandCategory(query);
  res.json({ suggestions });
});

module.exports = router;
