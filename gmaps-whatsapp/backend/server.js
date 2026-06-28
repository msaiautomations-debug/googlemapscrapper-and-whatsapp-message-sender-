require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const { PrismaClient } = require("@prisma/client");

const scrapeRoutes = require("./routes/scrape");
const leadsRoutes = require("./routes/leads");
const whatsappRoutes = require("./routes/whatsapp");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

// Attach io to req so routes can emit
app.use((req, res, next) => {
  req.io = io;
  req.prisma = prisma;
  next();
});

app.use("/api/scrape", scrapeRoutes);
app.use("/api/leads", leadsRoutes);
app.use("/api/whatsapp", whatsappRoutes);

app.get("/health", (req, res) => res.json({ status: "ok" }));

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);
  socket.on("disconnect", () => console.log("Client disconnected:", socket.id));
});

// Global io access for scraper service
global.io = io;
global.prisma = prisma;

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
