import { afterEach, describe, expect, it, vi } from "vitest";

import { BACKEND_URL, IPFS_GATEWAY } from "../config";
import { fetchFromIpfs, ipfsUrl, retrieveAndVerifyDocument, uploadFile, uploadJson } from "./ipfs";

/* Test ipfs.ts với fetch giả — không gọi backend / gateway thật. */
const DIPLOMA = "VeriCred sample diploma";
const DIPLOMA_SHA256 = "0x92d6ad396927fe134d7966dd547271b03a2daaca5c3cfb6415567876e9f66d35";
const UPLOADED = { cid: "bafkreiabc", size: 23, sha256: DIPLOMA_SHA256, gatewayUrl: "https://gw/ipfs/bafkreiabc" };

function mockFetch(impl: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => impl(String(input), init));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ipfs.ts", () => {
  it("ipfsUrl nối gateway và bỏ tiền tố ipfs://", () => {
    expect(ipfsUrl("bafyabc")).toBe(`${IPFS_GATEWAY}bafyabc`);
    expect(ipfsUrl("ipfs://bafyabc")).toBe(`${IPFS_GATEWAY}bafyabc`);
  });

  it("uploadFile gửi multipart (file, name) tới backend", async () => {
    const fetchFn = mockFetch(() => Response.json(UPLOADED));

    const res = await uploadFile(new Blob([DIPLOMA], { type: "application/pdf" }), "bang.pdf");

    expect(res).toEqual(UPLOADED);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BACKEND_URL}/api/ipfs/file`);
    const form = init?.body as FormData;
    expect(form.get("name")).toBe("bang.pdf");
    expect((form.get("file") as File).name).toBe("bang.pdf");
  });

  it("uploadJson gửi { name, content } dạng JSON", async () => {
    const fetchFn = mockFetch(() => Response.json(UPLOADED));

    await uploadJson({ a: 1 }, "metadata");

    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${BACKEND_URL}/api/ipfs/json`);
    expect(JSON.parse(init?.body as string)).toEqual({ name: "metadata", content: { a: 1 } });
  });

  it("lỗi backend → ném Error kèm detail", async () => {
    mockFetch(() => Response.json({ detail: "File vượt quá giới hạn 10 MB" }, { status: 413 }));
    await expect(uploadFile(new Blob(["x"]), "x")).rejects.toThrow("File vượt quá giới hạn 10 MB");

    mockFetch(() =>
      Response.json({ detail: { message: "Metadata không đúng lược đồ", errors: ["credential: lỗi"] } }, { status: 422 }),
    );
    await expect(uploadJson({}, "x")).rejects.toThrow("Metadata không đúng lược đồ — credential: lỗi");

    mockFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(uploadJson({}, "x")).rejects.toThrow("Không kết nối được backend");
  });

  it("fetchFromIpfs tải theo CID; 404 → lỗi rõ ràng", async () => {
    mockFetch((url) => (url.endsWith("/bafyok") ? new Response(DIPLOMA) : new Response("", { status: 404 })));

    expect(await (await fetchFromIpfs("bafyok")).text()).toBe(DIPLOMA);
    await expect(fetchFromIpfs("bafymissing")).rejects.toThrow("Không tìm thấy");
    await expect(fetchFromIpfs("")).rejects.toThrow("không có CID");
  });

  it("fetchFromIpfs hết thời gian chờ → báo gateway không phản hồi", async () => {
    mockFetch(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );

    await expect(fetchFromIpfs("bafyslow", 10)).rejects.toThrow("không phản hồi");
  });

  it("retrieveAndVerifyDocument so SHA-256 file tải về với documentHash on-chain", async () => {
    mockFetch((url) => new Response(url.endsWith("/bafygood") ? DIPLOMA : DIPLOMA + "!"));

    const good = await retrieveAndVerifyDocument("bafygood", DIPLOMA_SHA256);
    const bad = await retrieveAndVerifyDocument("bafytampered", DIPLOMA_SHA256);

    expect(good.match).toBe(true);
    expect(await good.file.text()).toBe(DIPLOMA);
    expect(bad.match).toBe(false);
  });
});
