
const http = require("http");

const PORT = process.env.PORT || 3000;
const API_BASE = "https://tera-apiv2.teraboxapi.in";

function send(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*"
  });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === "GET" &&
      path.replace(/\/+$/, "") === "/v1/health") {
    return send(res, 200, {
      status: "healthy"
    });
  }

  if (req.method === "POST" &&
      path.replace(/\/+$/, "") === "/v1/resolve") {
    try {
      let body = "";

      for await (const chunk of req) {
        body += chunk;
      }

      const input = JSON.parse(body);
      const url = input.url;

      if (!url || input.provider !== "terabox") {
        return send(res, 400, {
          error: "Invalid request"
        });
      }

      const token = process.env.APIPANEL_TOKEN;

      if (!token) {
        return send(res, 500, {
          error: "APIPANEL token is missing"
        });
      }

      const apiUrl = API_BASE + "/?url=" +
        encodeURIComponent(url);

      const response = await fetch(apiUrl, {
        headers: {
          Authorization: "Bearer " + token
        }
      });

      if (!response.ok) {
        return send(res, 502, {
          error: "APIPANEL request failed",
          status: response.status
        });
      }

      const data = await response.json();

      const streamUrl =
        data.stream_url ||
        data.direct_link ||
        data.link;

      if (!streamUrl) {
        return send(res, 502, {
          error: "No stream URL returned"
        });
      }

      return send(res, 200, {
        streamUrl,
        mimeType: "video/mp4",
        title: data.file_name || "TeraBox video",
        headers: {},
        subtitles: [],
        qualities: data.quality ? [data.quality] : [],
        expiresAtEpochMs: Date.now() + 3600000,
        downloadPermitted: true
      });

    } catch (error) {
      return send(res, 500, {
        error: "Resolve failed"
      });
    }
  }

  return send(res, 404, {
    error: "Not found",
    path
  });
});

server.listen(PORT, "0.0.0.0");
