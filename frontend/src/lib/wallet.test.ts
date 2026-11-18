import { describe, expect, it } from "vitest";

import type { ChainInfo } from "../config";
import {
  RPC_ERROR,
  WalletError,
  addChainParams,
  connectWallet,
  ensureExpectedChain,
  parseChainId,
  rpcErrorCode,
  shortenAddress,
  walletErrorMessage,
} from "./wallet";

/** Hardhat account #0 — MetaMask trả địa chỉ chữ thường */
const ACCOUNT = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266";
const CHECKSUMMED = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

const LOCAL: ChainInfo = {
  chainId: 31337,
  name: "Hardhat Localhost",
  explorerUrl: null,
  defaultRpcUrl: "http://127.0.0.1:8545",
};
const SEPOLIA: ChainInfo = {
  chainId: 11155111,
  name: "Sepolia Testnet",
  explorerUrl: "https://sepolia.etherscan.io",
  defaultRpcUrl: "https://ethereum-sepolia-rpc.publicnode.com",
};

type RequestArgs = { method: string; params?: unknown[] | Record<string, unknown> };

function rpcError(code: number, message = "rpc error") {
  return Object.assign(new Error(message), { code });
}

/**
 * MetaMask giả theo EIP-1193: giữ chainId hiện tại, danh sách mạng ví đã biết,
 * ghi lại mọi lời gọi; `handlers` ghi đè hành vi của từng method (VD người dùng từ chối).
 */
function fakeEthereum(
  options: {
    chainId?: number;
    accounts?: string[];
    knownChains?: number[];
    handlers?: Record<string, (args: RequestArgs) => unknown>;
  } = {},
) {
  let chainId = options.chainId ?? LOCAL.chainId;
  const known = new Set(options.knownChains ?? [LOCAL.chainId]);
  const calls: RequestArgs[] = [];

  const targetChain = (params: RequestArgs["params"]) =>
    Number.parseInt((params as Array<{ chainId: string }>)[0].chainId, 16);

  return {
    calls,
    methods: () => calls.map((c) => c.method),
    async request(args: RequestArgs): Promise<unknown> {
      calls.push(args);
      const custom = options.handlers?.[args.method];
      if (custom) return custom(args);
      switch (args.method) {
        case "eth_chainId":
          return `0x${chainId.toString(16)}`;
        case "eth_accounts":
        case "eth_requestAccounts":
          return options.accounts ?? [ACCOUNT];
        case "wallet_switchEthereumChain": {
          const target = targetChain(args.params);
          if (!known.has(target)) throw rpcError(RPC_ERROR.UNRECOGNIZED_CHAIN, "Unrecognized chain ID");
          chainId = target;
          return null;
        }
        case "wallet_addEthereumChain": {
          const target = targetChain(args.params);
          known.add(target);
          chainId = target; // MetaMask thêm xong sẽ đề nghị chuyển luôn sang mạng mới
          return null;
        }
        default:
          throw new Error(`fakeEthereum chưa hỗ trợ ${args.method}`);
      }
    },
  };
}

describe("parseChainId / shortenAddress", () => {
  it("nhận chainId dạng hex, chuỗi thập phân và số", () => {
    expect(parseChainId("0x7a69")).toBe(31337);
    expect(parseChainId("0xaa36a7")).toBe(11155111);
    expect(parseChainId("31337")).toBe(31337);
    expect(parseChainId(31337)).toBe(31337);
  });

  it("ném WalletError với chainId rác", () => {
    expect(() => parseChainId("abc")).toThrow(WalletError);
    expect(() => parseChainId(undefined)).toThrow(WalletError);
    expect(() => parseChainId("0x0")).toThrow(WalletError);
  });

  it("rút gọn địa chỉ ví", () => {
    expect(shortenAddress(CHECKSUMMED)).toBe("0xf39F…2266");
    expect(shortenAddress(CHECKSUMMED, 6)).toBe("0xf39Fd6…b92266");
    expect(shortenAddress("0x1234")).toBe("0x1234");
  });
});

describe("rpcErrorCode / walletErrorMessage", () => {
  it("đọc mã lỗi ở mọi kiểu lỗi hay gặp", () => {
    expect(rpcErrorCode(rpcError(4001))).toBe(4001);
    expect(rpcErrorCode({ code: -32603, data: { originalError: { code: 4902 } } })).toBe(4902); // MetaMask mobile
    expect(rpcErrorCode({ code: "UNKNOWN_ERROR", info: { error: { code: 4001 } } })).toBe(4001); // ethers bọc
    expect(rpcErrorCode({ code: "ACTION_REJECTED" })).toBe("ACTION_REJECTED");
    expect(rpcErrorCode("lỗi")).toBeUndefined();
    expect(rpcErrorCode(null)).toBeUndefined();
  });

  it("dịch lỗi sang tiếng Việt", () => {
    expect(walletErrorMessage(rpcError(4001))).toMatch(/từ chối/);
    expect(walletErrorMessage({ code: "ACTION_REJECTED" })).toMatch(/từ chối/);
    expect(walletErrorMessage(rpcError(-32002))).toMatch(/đang có một yêu cầu chờ/);
    expect(walletErrorMessage(rpcError(4100))).toMatch(/chưa cho phép/);
    expect(walletErrorMessage(new Error("Lỗi riêng"))).toBe("Lỗi riêng");
    expect(walletErrorMessage(42)).toMatch(/không xác định/);
  });
});

describe("addChainParams", () => {
  it("mạng local: không có block explorer", () => {
    expect(addChainParams(LOCAL)).toEqual({
      chainId: "0x7a69",
      chainName: "Hardhat Localhost",
      rpcUrls: ["http://127.0.0.1:8545"],
      nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    });
  });

  it("Sepolia: kèm Etherscan", () => {
    expect(addChainParams(SEPOLIA)).toMatchObject({
      chainId: "0xaa36a7",
      blockExplorerUrls: ["https://sepolia.etherscan.io"],
    });
  });
});

describe("ensureExpectedChain", () => {
  it("đúng mạng rồi → không đề nghị chuyển", async () => {
    const eth = fakeEthereum({ chainId: 31337 });
    await ensureExpectedChain(eth, LOCAL);
    expect(eth.methods()).toEqual(["eth_chainId"]);
  });

  it("sai mạng, ví đã có mạng → wallet_switchEthereumChain", async () => {
    const eth = fakeEthereum({ chainId: 1, knownChains: [1, 31337] });
    await ensureExpectedChain(eth, LOCAL);
    expect(eth.methods()).toEqual(["eth_chainId", "wallet_switchEthereumChain", "eth_chainId"]);
    expect(eth.calls[1].params).toEqual([{ chainId: "0x7a69" }]);
  });

  it("ví chưa có mạng (4902) → wallet_addEthereumChain", async () => {
    const eth = fakeEthereum({ chainId: 31337, knownChains: [31337] });
    await ensureExpectedChain(eth, SEPOLIA);
    expect(eth.methods()).toEqual(["eth_chainId", "wallet_switchEthereumChain", "wallet_addEthereumChain", "eth_chainId"]);
    expect(eth.calls[2].params).toEqual([addChainParams(SEPOLIA)]);
  });

  it("4902 bị bọc kiểu MetaMask mobile vẫn được nhận ra", async () => {
    const eth = fakeEthereum({
      chainId: 1,
      handlers: {
        wallet_switchEthereumChain: () => {
          throw { code: -32603, message: "Internal error", data: { originalError: { code: 4902 } } };
        },
      },
    });
    await ensureExpectedChain(eth, LOCAL);
    expect(eth.methods()).toContain("wallet_addEthereumChain");
  });

  it("người dùng từ chối chuyển mạng → ném lỗi gốc 4001, không tự thêm mạng", async () => {
    const eth = fakeEthereum({
      chainId: 1,
      handlers: {
        wallet_switchEthereumChain: () => {
          throw rpcError(4001, "User rejected the request.");
        },
      },
    });
    const err = await ensureExpectedChain(eth, LOCAL).catch((e: unknown) => e);
    expect(rpcErrorCode(err)).toBe(4001);
    expect(walletErrorMessage(err)).toMatch(/từ chối/);
    expect(eth.methods()).not.toContain("wallet_addEthereumChain");
  });

  it("ví báo thành công nhưng vẫn ở mạng cũ → WalletError", async () => {
    const eth = fakeEthereum({ chainId: 1, handlers: { wallet_switchEthereumChain: () => null } });
    await expect(ensureExpectedChain(eth, LOCAL)).rejects.toThrow(/chưa chuyển sang mạng Hardhat Localhost/);
  });
});

describe("connectWallet", () => {
  it("không có MetaMask → WalletError hướng dẫn cài", async () => {
    await expect(connectWallet(null)).rejects.toThrow(/Không tìm thấy MetaMask/);
  });

  it("xin quyền → chuyển mạng → trả về signer đúng địa chỉ (checksum)", async () => {
    const eth = fakeEthereum({ chainId: 1, knownChains: [1, 31337] });
    const conn = await connectWallet(eth, LOCAL);

    expect(conn.address).toBe(CHECKSUMMED);
    expect(conn.chainId).toBe(31337);
    expect(await conn.signer.getAddress()).toBe(CHECKSUMMED);
    expect(eth.methods().slice(0, 3)).toEqual(["eth_requestAccounts", "eth_chainId", "wallet_switchEthereumChain"]);
  });

  it("ví không trả tài khoản nào (đang khóa) → WalletError", async () => {
    const eth = fakeEthereum({ accounts: [] });
    await expect(connectWallet(eth, LOCAL)).rejects.toThrow(/không trả về tài khoản/);
  });

  it("người dùng từ chối kết nối → ném 4001, không đụng tới mạng", async () => {
    const eth = fakeEthereum({
      handlers: {
        eth_requestAccounts: () => {
          throw rpcError(4001, "User rejected the request.");
        },
      },
    });
    const err = await connectWallet(eth, LOCAL).catch((e: unknown) => e);
    expect(walletErrorMessage(err)).toMatch(/từ chối/);
    expect(eth.methods()).toEqual(["eth_requestAccounts"]);
  });
});
