// Backend + gateway IPFS giả lập cho kiểm thử trên trình duyệt (không gọi Pinata thật, không cần JWT).
//   POST /api/ipfs/file (multipart: file, name) · POST /api/ipfs/json ({ name, content })
//     → { cid, size, sha256, gatewayUrl } giống backend thật; thiếu header chữ ký ví → 401 (mô phỏng RBAC)
//   GET  /ipfs/<cid> → đúng nội dung đã upload · GET /api/health · GET /api/_uploads (nhật ký để kiểm tra)
import { createHash } from "node:crypto";
import http from "node:http";

const BASE32 = "abcdefghijklmnopqrstuvwxyz234567";

/** Mã hóa base32 chữ thường (RFC 4648, không padding) — để CID giả có dạng CIDv1 “bafkrei…”. */
function base32(bytes) {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

/** Chạy server trên `port`; trả về { url, uploads, close() }. */
export function startMockIpfsBackend(port = 8787) {
  const store = new Map(); // cid → { bytes, type }
  const uploads = []; // { path, name, cid, size, hasAuth }
  const url = `http://localhost:${port}`;

  function cors(res) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Upload-Address, X-Upload-Issued-At, X-Upload-Signature");
  }

  function json(res, status, body) {
    cors(res);
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  }

  function pin(bytes, type, name, path, hasAuth) {
    const digest = createHash("sha256").update(bytes).digest();
    const cid = `bafkrei${base32(digest)}`;
    store.set(cid, { bytes, type });
    uploads.push({ path, name, cid, size: bytes.length, hasAuth });
    return { cid, size: bytes.length, sha256: `0x${digest.toString("hex")}`, gatewayUrl: `${url}/ipfs/${cid}` };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url, url);
      if (req.method === "OPTIONS") {
        cors(res);
        res.writeHead(204);
        return res.end();
      }
      if (req.method === "GET" && reqUrl.pathname === "/api/health") return json(res, 200, { status: "ok", mock: true });
      if (req.method === "GET" && reqUrl.pathname === "/api/_uploads") return json(res, 200, uploads);
      if (req.method === "GET" && reqUrl.pathname.startsWith("/ipfs/")) {
        const item = store.get(reqUrl.pathname.slice("/ipfs/".length));
        cors(res);
        if (!item) {
          res.writeHead(404);
          return res.end("not found");
        }
        res.writeHead(200, { "Content-Type": item.type });
        return res.end(item.bytes);
      }

      const hasAuth = Boolean(req.headers["x-upload-signature"] && req.headers["x-upload-address"]);
      if (req.method === "POST" && !hasAuth) return json(res, 401, { detail: "Thiếu chữ ký ví (RBAC giả lập)" });

      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks);

      if (req.method === "POST" && reqUrl.pathname === "/api/ipfs/file") {
        const form = await new Response(raw, { headers: { "content-type": req.headers["content-type"] } }).formData();
        const file = form.get("file");
        const bytes = Buffer.from(await file.arrayBuffer());
        return json(res, 200, pin(bytes, file.type || "application/octet-stream", form.get("name"), reqUrl.pathname, hasAuth));
      }
      if (req.method === "POST" && reqUrl.pathname === "/api/ipfs/json") {
        const { name, content } = JSON.parse(raw.toString("utf8"));
        return json(res, 200, pin(Buffer.from(JSON.stringify(content)), "application/json", name, reqUrl.pathname, hasAuth));
      }
      json(res, 404, { detail: "not found" });
    } catch (err) {
      json(res, 500, { detail: String(err) });
    }
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, () =>
      resolve({ url, uploads, close: () => new Promise((done) => server.close(() => done())) }),
    );
  });
}
