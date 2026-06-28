const express = require("express");
const router = express.Router();
const { sendBulkMessages, checkInstanceStatus } = require("../services/whatsapp");

// Check instance status
router.post("/status", async (req, res) => {
  const { apiUrl, instanceName, apiKey } = req.body;
  if (!apiUrl || !instanceName || !apiKey) {
    return res.status(400).json({ error: "apiUrl, instanceName, aur apiKey required hain" });
  }

  try {
    const status = await checkInstanceStatus({ apiUrl, instanceName, apiKey });
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Send bulk messages
router.post("/send-bulk", async (req, res) => {
  const { apiUrl, instanceName, apiKey, leadIds, message, delayMs = 3000 } = req.body;
  const prisma = req.prisma;
  const io = req.io;

  if (!apiUrl || !instanceName || !apiKey) {
    return res.status(400).json({ error: "Evolution API config required hai" });
  }
  if (!leadIds?.length) return res.status(400).json({ error: "Lead IDs required hain" });
  if (!message) return res.status(400).json({ error: "Message required hai" });

  try {
    const leads = await prisma.lead.findMany({ where: { id: { in: leadIds } } });

    // Start async send - respond immediately
    res.json({ message: "Sending shuru ho gaya!", total: leads.length });

    const results = await sendBulkMessages({
      apiUrl,
      instanceName,
      apiKey,
      leads,
      message,
      delayMs,
      onProgress: ({ index, total, lead, status, error }) => {
        io.emit("whatsapp:progress", {
          index,
          total,
          leadName: lead.name,
          phone: lead.phone,
          status,
          error,
        });
      },
    });

    // Mark sent in DB
    if (results.sent.length > 0) {
      await prisma.lead.updateMany({
        where: { id: { in: results.sent } },
        data: { messageSent: true, sentAt: new Date() },
      });
    }

    io.emit("whatsapp:done", {
      sent: results.sent.length,
      failed: results.failed.length,
      failedLeads: results.failed.map((f) => ({ name: f.lead.name, reason: f.reason })),
    });
  } catch (err) {
    io.emit("whatsapp:error", { message: err.message });
  }
});

module.exports = router;
