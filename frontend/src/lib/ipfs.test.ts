import { Wallet } from "ethers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BACKEND_URL, IPFS_GATEWAY } from "../config";
import {
  buildUploadAuthMessage,
  fetchFromIpfs,
  ipfsUrl,
  retrieveAndVerifyDocument,
  setUploadAuthProvider,
  uploadFile,
  uploadJson,
  type UploadAuth,
} from "./ipfs";

/** Chữ ký giả — RBAC thật được kiểm ở backend/tests/test_upload_auth.py */
const FAKE_AUTH: UploadAuth = {
  address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
  issuedAt: 1764000000,
  signature: "0xsig",
};
const authProvider = vi.fn(async () => FAKE_AUTH);

beforeEach(() => {
  authProvider.mockClear();
  setUploadAuthProvider(authProvider);
});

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
  setUploadAuthProvider(null);
});

describe("ipfs.ts — RBAC upload (chữ ký ví đơn vị phát hành)", () => {
  it("thông điệp + chữ ký khớp vector dùng chung với backend (test_upload_auth.py)", async () => {
    // Khóa công khai Hardhat #1 — chỉ dùng cho test
    const wallet = new Wallet("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
    const message = buildUploadAuthMessage(wallet.address.toLowerCase(), 11155111, 1764000000);

    expect(message).toBe(
      "VeriCred: xác nhận quyền upload lên IPFS\nVí: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8\nChain ID: 11155111\nThời điểm: 1764000000",
    );
    expect(await wallet.signMessage(message)).toBe(
      "0x4b8516e62824dc429eee2a0980355de5fc5ea4fb9874c88e3e66f3a30f29b7d50fcebf010a4dcc3edffffd81d8f9b46fa4cb0c68dbaab728b5f53e712b0e6d9d1c",
    );
  });

  it("gửi 3 header xác thực kèm mọi upload (file và JSON)", async () => {
    const fetchFn = mockFetch(() => Response.json(UPLOADED));

    await uploadFile(new Blob(["x"]), "x.pdf");
    await uploadJson({ a: 1 }, "m");

    for (const [, init] of fetchFn.mock.calls) {
      expect(init?.headers).toMatchObject({
        "X-Upload-Address": FAKE_AUTH.address,
        "X-Upload-Issued-At": "1764000000",
        "X-Upload-Signature": "0xsig",
      });
    }
    expect(fetchFn.mock.calls[1][1]?.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("backend báo 401 (chữ ký hết hạn) → ký lại đúng 1 lần rồi gửi lại", async () => {
    let calls = 0;
    mockFetch(() => (++calls === 1 ? Response.json({ detail: "hết hạn" }, { status: 401 }) : Response.json(UPLOADED)));

    expect(await uploadFile(new Blob(["x"]), "x.pdf")).toEqual(UPLOADED);
    expect(authProvider).toHaveBeenCalledTimes(2);
  });

  it("401 lần nữa hoặc 403 → báo lỗi của backend, không lặp vô hạn", async () => {
    mockFetch(() => Response.json({ detail: "Chữ ký không hợp lệ" }, { status: 401 }));
    await expect(uploadFile(new Blob(["x"]), "x.pdf")).rejects.toThrow("Chữ ký không hợp lệ");
    expect(authProvider).toHaveBeenCalledTimes(2);

    mockFetch(() => Response.json({ detail: "Ví này không phải đơn vị phát hành" }, { status: 403 }));
    await expect(uploadJson({}, "x")).rejects.toThrow("không phải đơn vị phát hành");
  });

  it("không có MetaMask → báo lỗi rõ ràng trước khi gọi backend", async () => {
    setUploadAuthProvider(null);
    const fetchFn = mockFetch(() => Response.json(UPLOADED));

    await expect(uploadFile(new Blob(["x"]), "x.pdf")).rejects.toThrow("MetaMask");
    expect(fetchFn).not.toHaveBeenCalled();
  });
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
