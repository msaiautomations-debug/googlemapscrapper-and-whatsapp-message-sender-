const axios = require("axios");

async function sendWhatsAppMessage({ apiUrl, instanceName, apiKey, phone, message }) {
  // Normalize phone number
  let normalized = phone.replace(/[^\d]/g, "");
  if (normalized.startsWith("0")) normalized = "91" + normalized.slice(1);
  if (!normalized.startsWith("91") && normalized.length === 10) normalized = "91" + normalized;

  const url = `${apiUrl}/message/sendText/${instanceName}`;

  const response = await axios.post(
    url,
    {
      number: normalized,
      textMessage: { text: message },
      options: { delay: 1200, presence: "composing" },
    },
    {
      headers: {
        apikey: apiKey,
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );

  return response.data;
}

async function checkInstanceStatus({ apiUrl, instanceName, apiKey }) {
  const url = `${apiUrl}/instance/connectionState/${instanceName}`;
  const response = await axios.get(url, {
    headers: { apikey: apiKey },
    timeout: 10000,
  });
  return response.data;
}

async function sendBulkMessages({ apiUrl, instanceName, apiKey, leads, message, delayMs = 3000, onProgress }) {
  const results = { sent: [], failed: [] };

  for (let i = 0; i < leads.length; i++) {
    const lead = leads[i];
    try {
      if (!lead.phone) {
        results.failed.push({ lead, reason: "No phone number" });
        continue;
      }

      // Replace template variables
      const personalizedMsg = message
        .replace(/\{\{name\}\}/gi, lead.name || "")
        .replace(/\{\{category\}\}/gi, lead.category || "")
        .replace(/\{\{city\}\}/gi, lead.city || "");

      await sendWhatsAppMessage({ apiUrl, instanceName, apiKey, phone: lead.phone, message: personalizedMsg });

      results.sent.push(lead.id);
      if (onProgress) onProgress({ index: i, total: leads.length, lead, status: "sent" });
    } catch (err) {
      results.failed.push({ lead, reason: err.message });
      if (onProgress) onProgress({ index: i, total: leads.length, lead, status: "failed", error: err.message });
    }

    // Delay between messages to avoid ban
    if (i < leads.length - 1) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return results;
}

module.exports = { sendWhatsAppMessage, sendBulkMessages, checkInstanceStatus };
