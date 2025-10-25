import express from "express";
import { WebSocketServer } from "ws";
import { google } from "googleapis";

const app = express();
const PORT = process.env.PORT || 8080;

// --- Google Sheets setup ---
const auth = new google.auth.GoogleAuth({
  credentials: JSON.parse(process.env.SERVICE_KEY),
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});
const sheets = google.sheets({ version: "v4", auth });
const SPREADSHEET_ID = process.env.SPREADSHEET_ID;

// --- HTTP ---
app.get("/", (req, res) => res.send("✅ Chat server is live!"));

// --- WebSocket ---
const server = app.listen(PORT, () =>
  console.log(`✅ Chat server running on ${PORT}`)
);
const wss = new WebSocketServer({ server });
let clients = [];

wss.on("connection", ws => {
  clients.push(ws);
  ws.on("close", () => (clients = clients.filter(c => c !== ws)));

  ws.on("message", async msg => {
    const text = msg.toString();
    const [from, message] = text.split("::");
    const timestamp = new Date().toISOString();

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: "Sheet1!A:C",
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [[timestamp, from, message]] },
    });

    // broadcast
    for (const client of clients) {
      if (client.readyState === 1)
        client.send(JSON.stringify({ from, message, timestamp }));
    }
  });
});
