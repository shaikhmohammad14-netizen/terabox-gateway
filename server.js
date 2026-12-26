
const http = require("http");

const PORT = process.env.PORT || 3000;
const API_BASE = "https://tera-apiv2.teraboxapi.in";

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === "GET" && path === "/v1/health") {
    res.writeHead(200);
    return res.end(JSON.stringify({ status: "healthy" }));
  }

  if (req.method === "POST" && path === "/v1/resolve") {
    try {
      let body = "";

      for await (const chunk of req) {
        body += chunk;
      }

      const { url, provider } = JSON.parse(body);

      if (!url || provider !== "terabox") {
        res.writeHead(400);
        return res.end(JSON.stringify({
          error: "Invalid request"
        }));
      }

      const token = process.env.APIPANEL_TOKEN;

      if (!token) {
        throw new Error("API token not configured");
      }

      const apiUrl =
        `${API_BASE}/?url=${encodeURIComponent(url)}`;

      const response = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error("APIPANEL request failed");
      }

      const data = await response.json();

      const streamUrl =
        data.stream_url || data.direct_link || data.link;

      if (!streamUrl) {
        throw new Error("No stream URL returned");
      }

      const result = {
        streamUrl: streamUrl,
        mimeType: "video/mp4",
        title: data.file_name || "TeraBox video",
        headers: {},
        subtitles: [],
        qualities: data.quality ? [data.quality] : [],
        expiresAtEpochMs: Date.now() + 3600000,
        downloadPermitted: true
      };

      res.writeHead(200);
      return res.end(JSON.stringify(result));

    } catch (error) {
      res.writeHead(500);
      return res.end(JSON.stringify({
        error: error.message
      }));
    }
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, "0.0.0.0");
