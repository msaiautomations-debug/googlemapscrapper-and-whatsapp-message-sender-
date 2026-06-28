const express = require("express");
const router = express.Router();

// Get all leads with filters
router.get("/", async (req, res) => {
  const prisma = req.prisma;
  const { city, area, category, messageSent, page = 1, limit = 100, search } = req.query;

  const where = {};
  if (city) where.city = { contains: city, mode: "insensitive" };
  if (area) where.area = { contains: area, mode: "insensitive" };
  if (category) where.category = { contains: category, mode: "insensitive" };
  if (messageSent !== undefined) where.messageSent = messageSent === "true";
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { phone: { contains: search } },
      { address: { contains: search, mode: "insensitive" } },
    ];
  }

  try {
    const [leads, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (parseInt(page) - 1) * parseInt(limit),
        take: parseInt(limit),
      }),
      prisma.lead.count({ where }),
    ]);

    res.json({ leads, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get stats
router.get("/stats", async (req, res) => {
  const prisma = req.prisma;
  try {
    const [total, withPhone, messageSent, cities] = await Promise.all([
      prisma.lead.count(),
      prisma.lead.count({ where: { phone: { not: null } } }),
      prisma.lead.count({ where: { messageSent: true } }),
      prisma.lead.groupBy({ by: ["city"], _count: true }),
    ]);

    res.json({ total, withPhone, messageSent, cities });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark leads as message sent (after bulk send)
router.patch("/mark-sent", async (req, res) => {
  const prisma = req.prisma;
  const { ids } = req.body;
  if (!ids?.length) return res.status(400).json({ error: "IDs required" });

  try {
    await prisma.lead.updateMany({
      where: { id: { in: ids } },
      data: { messageSent: true, sentAt: new Date() },
    });
    res.json({ updated: ids.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete leads
router.delete("/", async (req, res) => {
  const prisma = req.prisma;
  const { ids } = req.body;
  if (!ids?.length) return res.status(400).json({ error: "IDs required" });

  try {
    await prisma.lead.deleteMany({ where: { id: { in: ids } } });
    res.json({ deleted: ids.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Export leads as CSV
router.get("/export", async (req, res) => {
  const prisma = req.prisma;
  const { ids } = req.query;

  try {
    const where = ids ? { id: { in: ids.split(",") } } : {};
    const leads = await prisma.lead.findMany({ where });

    const csv = [
      "Name,Phone,Address,Category,Rating,Reviews,City,Area,Message Sent",
      ...leads.map((l) =>
        [l.name, l.phone, l.address, l.category, l.rating, l.reviews, l.city, l.area, l.messageSent]
          .map((v) => `"${String(v || "").replace(/"/g, '""')}"`)
          .join(",")
      ),
    ].join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=leads.csv");
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
