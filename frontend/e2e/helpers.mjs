// Tiện ích dùng chung cho kiểm thử trên trình duyệt (Puppeteer + Edge/Chrome không giao diện).

/**
 * Ví MetaMask giả lập theo EIP-1193, chạy TRONG trang (truyền vào page.evaluateOnNewDocument):
 * tài khoản cố định, chainId 31337, mọi lệnh khác (eth_sendTransaction, personal_sign, eth_call…) chuyển thẳng
 * tới Hardhat node — tài khoản thử nghiệm của Hardhat đã mở khóa nên node tự ký. Chỉ dùng với mạng local.
 */
export function injectHardhatWallet(account) {
  const listeners = {};
  let seq = 0;
  async function rpc(method, params) {
    const res = await fetch("http://127.0.0.1:8545", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method, params: params ?? [] }),
    });
    const body = await res.json();
    if (body.error) {
      const err = new Error(body.error.message);
      err.code = body.error.code;
      err.data = body.error.data;
      throw err;
    }
    return body.result;
  }
  window.__watchedAsset = null;
  window.ethereum = {
    isMetaMask: true,
    async request({ method, params }) {
      switch (method) {
        case "eth_requestAccounts":
        case "eth_accounts":
          return [account];
        case "eth_chainId":
          return "0x7a69";
        case "net_version":
          return "31337";
        case "wallet_switchEthereumChain":
        case "wallet_addEthereumChain":
        case "wallet_revokePermissions":
          return null;
        case "wallet_watchAsset":
          window.__watchedAsset = params;
          return true;
        default:
          return rpc(method, params);
      }
    },
    on(event, fn) {
      (listeners[event] ??= []).push(fn);
    },
    removeListener(event, fn) {
      listeners[event] = (listeners[event] ?? []).filter((f) => f !== fn);
    },
  };
}

/** Bộ ghi kết quả kiểm tra: in PASS/FAIL từng dòng, giữ lại để tổng kết. */
export function createChecker(prefix) {
  const results = [];
  function check(name, ok, detail = "") {
    results.push({ name: `${prefix} · ${name}`, ok: Boolean(ok), detail });
    console.log(`${ok ? "PASS" : "FAIL"} ${prefix} · ${name}${detail ? ` — ${detail}` : ""}`);
  }
  return { results, check };
}

/** Trang mới: cỡ màn hình, gắn ví giả lập (nếu có), gom lỗi console, tự đồng ý hộp thoại confirm/beforeunload. */
export async function openPage(browser, { account = null, viewport = { width: 1280, height: 900 }, errors }) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`[${account ?? "không ví"}] ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("dialog", (dialog) => void dialog.accept());
  if (account) await page.evaluateOnNewDocument(injectHardhatWallet, account);
  return page;
}

/** Chờ đoạn chữ xuất hiện. Dò theo thời gian (không theo requestAnimationFrame) vì tab có thể bị đẩy xuống nền. */
export function waitText(page, needle, timeout = 20_000) {
  return page.waitForFunction((n) => document.body.innerText.includes(n), { timeout, polling: 300 }, needle);
}

export const bodyText = (page) => page.evaluate(() => document.body.innerText);

/** Bấm phần tử đầu tiên khớp selector và có chữ chứa `label`. */
export async function clickByText(page, selector, label) {
  for (const handle of await page.$$(selector)) {
    const text = await handle.evaluate((el) => el.innerText.trim());
    if (text.includes(label)) {
      await handle.click();
      return;
    }
  }
  throw new Error(`Không thấy “${label}” (${selector})`);
}

/** Xóa ô nhập rồi gõ giá trị mới. */
export async function typeInto(page, selector, value) {
  await page.click(selector, { clickCount: 3 });
  await page.keyboard.press("Backspace");
  await page.type(selector, value, { delay: 0 });
}
