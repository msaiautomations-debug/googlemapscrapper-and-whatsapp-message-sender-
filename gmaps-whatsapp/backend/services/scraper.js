const puppeteer = require("puppeteer");

const CATEGORY_EXPANSIONS = {
  gym: ["gym", "fitness center", "health club", "crossfit", "yoga studio", "pilates studio", "zumba class", "aerobics center"],
  restaurant: ["restaurant", "dhaba", "cafe", "food court", "fast food", "biryani", "pizza", "burger"],
  salon: ["salon", "beauty parlor", "hair salon", "spa", "nail salon", "barbershop"],
  hospital: ["hospital", "clinic", "nursing home", "diagnostic center", "medical center"],
  hotel: ["hotel", "lodge", "guest house", "inn", "resort", "homestay"],
  school: ["school", "college", "coaching center", "tuition", "academy", "institute"],
  shop: ["shop", "store", "showroom", "mall", "market", "boutique"],
};

function expandCategory(category) {
  const lower = category.toLowerCase();
  for (const [key, expansions] of Object.entries(CATEGORY_EXPANSIONS)) {
    if (lower.includes(key)) return expansions;
  }
  return [category];
}

const LAUNCH_ARGS = [
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--disable-accelerated-2d-canvas",
  "--no-first-run",
  "--no-zygote",
  "--single-process",
  "--disable-gpu",
  "--disable-extensions",
  "--disable-background-networking",
  "--disable-default-apps",
  "--disable-sync",
  "--disable-translate",
  "--mute-audio",
  "--no-default-browser-check",
  "--safebrowsing-disable-auto-update",
];

async function launchBrowser() {
  return puppeteer.launch({
    headless: "new",
    args: LAUNCH_ARGS,
  });
}

async function scrapeGoogleMaps({ query, city, area, jobId, maxResults = 200 }) {
  const io = global.io;
  const prisma = global.prisma;

  const emit = (event, data) => {
    if (io) io.emit(event, { jobId, ...data });
  };

  emit("scrape:status", { status: "starting", message: "Browser launch ho rha hai..." });

  let browser;
  try {
    browser = await launchBrowser();

    const page = await browser.newPage();

    // Block unnecessary resources
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const rt = req.resourceType();
      if (["image", "stylesheet", "font", "media"].includes(rt)) {
        req.abort();
      } else {
        req.continue();
      }
    });

    await page.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36");
    await page.setViewport({ width: 1280, height: 720 });

    const locationSuffix = area ? `${area}, ${city}` : city;
    const searchQuery = locationSuffix ? `${query} in ${locationSuffix}` : query;

    emit("scrape:status", { status: "searching", message: `Searching: ${searchQuery}` });

    const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}`;
    await page.goto(mapsUrl, { waitUntil: "networkidle2", timeout: 30000 });

    // Wait for results feed
    await page.waitForSelector('[role="feed"]', { timeout: 15000 }).catch(() => {});

    const allLeads = [];
    let lastCount = 0;
    let noNewResultsCount = 0;

    emit("scrape:status", { status: "scrolling", message: "Results load ho rahe hain..." });

    while (allLeads.length < maxResults && noNewResultsCount < 5) {
      const results = await page.evaluate(() => {
        const items = document.querySelectorAll('[role="feed"] > div');
        return Array.from(items).map((item) => {
          const nameEl = item.querySelector(".qBF1Pd");
          const ratingEl = item.querySelector(".MW4etd");
          const reviewsEl = item.querySelector(".UY7F9");
          const spans = item.querySelectorAll(".W4Efsd span");
          const category = spans[0]?.textContent?.trim() || null;
          const address = spans[spans.length - 1]?.textContent?.trim() || null;

          if (!nameEl) return null;
          return {
            name: nameEl.textContent.trim(),
            rating: parseFloat(ratingEl?.textContent) || null,
            reviews: parseInt(reviewsEl?.textContent?.replace(/[^0-9]/g, "")) || null,
            category,
            address,
          };
        }).filter(Boolean);
      });

      if (results.length > lastCount) {
        lastCount = results.length;
        noNewResultsCount = 0;
        for (const r of results) {
          if (!allLeads.find((l) => l.name === r.name)) {
            allLeads.push(r);
          }
        }
        emit("scrape:progress", {
          count: allLeads.length,
          total: maxResults,
          message: `${allLeads.length} leads mili hain...`,
        });
      } else {
        noNewResultsCount++;
      }

      await page.evaluate(() => {
        const feed = document.querySelector('[role="feed"]');
        if (feed) feed.scrollTop += 1000;
      });
      await new Promise((r) => setTimeout(r, 1500));
    }

    emit("scrape:status", { status: "extracting_phones", message: "Phone numbers extract ho rahe hain..." });

    const toEnrich = allLeads.slice(0, Math.min(50, allLeads.length));

    for (let i = 0; i < toEnrich.length; i++) {
      const lead = toEnrich[i];
      try {
        const detailUrl = `https://www.google.com/maps/search/${encodeURIComponent(lead.name + " " + (locationSuffix || ""))}`;
        await page.goto(detailUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
        await new Promise((r) => setTimeout(r, 1000));

        const firstResult = await page.$('[role="feed"] > div:first-child a[href*="/maps/place/"]');
        if (firstResult) {
          await firstResult.click();
          await new Promise((r) => setTimeout(r, 2000));

          const phone = await page.evaluate(() => {
            const phoneEl = document.querySelector('button[data-tooltip="Copy phone number"] div div:last-child');
            if (phoneEl) return phoneEl.textContent.trim();
            const allBtns = document.querySelectorAll('button[aria-label*="phone"], button[data-item-id*="phone"]');
            for (const btn of allBtns) {
              const text = btn.textContent.trim();
              if (/[\d\+\-\(\) ]{7,}/.test(text)) return text;
            }
            return null;
          });

          if (phone) lead.phone = phone.replace(/[^\d+]/g, "");
        }
      } catch (e) {
        // skip
      }

      emit("scrape:progress", {
        count: allLeads.length,
        enriched: i + 1,
        total: toEnrich.length,
        message: `Phone enrichment: ${i + 1}/${toEnrich.length}`,
      });

      // Restart browser every 20 leads to save RAM
      if ((i + 1) % 20 === 0 && i < toEnrich.length - 1) {
        await page.close();
        await browser.close();
        browser = await launchBrowser();
        const newPage = await browser.newPage();
        await newPage.setRequestInterception(true);
        newPage.on("request", (req) => {
          if (["image", "stylesheet", "font", "media"].includes(req.resourceType())) req.abort();
          else req.continue();
        });
        await newPage.setUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");
        emit("scrape:status", { status: "extracting_phones", message: "Browser restart (memory save)..." });
      }
    }

    emit("scrape:status", { status: "saving", message: "Database me save ho rha hai..." });

    let savedCount = 0;
    for (const lead of allLeads) {
      try {
        await prisma.lead.create({
          data: {
            name: lead.name,
            phone: lead.phone || null,
            address: lead.address || null,
            rating: lead.rating || null,
            reviews: lead.reviews || null,
            category: lead.category || query,
            city: city || null,
            area: area || null,
            scrapeQuery: searchQuery,
          },
        });
        savedCount++;
      } catch (e) {
        // skip duplicates
      }
    }

    await prisma.scrapeJob.update({
      where: { id: jobId },
      data: { status: "done", total: allLeads.length, scraped: savedCount },
    });

    emit("scrape:done", {
      status: "done",
      total: allLeads.length,
      saved: savedCount,
      message: `Done! ${savedCount} leads save ho gayi!`,
    });
  } catch (err) {
    console.error("Scrape error:", err);
    await prisma.scrapeJob.update({ where: { id: jobId }, data: { status: "failed" } }).catch(() => {});
    emit("scrape:error", { status: "failed", message: err.message });
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

module.exports = { scrapeGoogleMaps, expandCategory };
