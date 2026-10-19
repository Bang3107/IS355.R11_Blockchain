import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import hardhatToolboxMochaEthersPlugin from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";

// Nạp biến môi trường từ blockchain/.env (nếu có). configVariable() đọc theo thứ tự:
// keystore của Hardhat (`npx hardhat keystore set ...`) → biến môi trường.
const envFile = fileURLToPath(new URL("./.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const SOLC_VERSION = "0.8.34";
// evmVersion "cancun": tương thích Sepolia và hầu hết L2/testnet khác (Base Sepolia, Polygon Amoy...)
const compilerSettings = { optimizer: { enabled: true, runs: 200 }, evmVersion: "cancun" };

export default defineConfig({
  plugins: [hardhatToolboxMochaEthersPlugin],
  solidity: {
    profiles: {
      default: { version: SOLC_VERSION, settings: compilerSettings },
      production: { version: SOLC_VERSION, settings: compilerSettings },
    },
  },
  networks: {
    // Node cục bộ: chạy `npm run node` ở terminal riêng (chainId 31337)
    localhost: {
      type: "http",
      chainType: "l1",
      url: "http://127.0.0.1:8545",
    },
    // Testnet dùng khi demo (chainId 11155111)
    sepolia: {
      type: "http",
      chainType: "l1",
      url: configVariable("SEPOLIA_RPC_URL"),
      accounts: [configVariable("SEPOLIA_PRIVATE_KEY")],
    },
  },
  verify: {
    etherscan: {
      apiKey: configVariable("ETHERSCAN_API_KEY"),
    },
  },
});
