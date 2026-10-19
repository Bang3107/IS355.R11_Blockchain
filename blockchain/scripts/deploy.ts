/**
 * Deploy CredentialSBT + CredentialRegistry, cấp MINTER_ROLE cho Registry,
 * rồi xuất ABI + địa chỉ cho frontend/backend.
 *
 *   npm run deploy:local     # cần `npm run node` đang chạy ở terminal khác
 *   npm run deploy:sepolia   # cần SEPOLIA_RPC_URL, SEPOLIA_PRIVATE_KEY (.env hoặc keystore)
 */
import { network } from "hardhat";

import { exportAbis, saveDeployment } from "./lib/deployments.js";

const { ethers, networkName, networkConfig } = await network.create();
const isInMemory = networkConfig.type === "edr-simulated";

const [deployer] = await ethers.getSigners();
const chainId = Number((await ethers.provider.getNetwork()).chainId);
const balance = await ethers.provider.getBalance(deployer.address);

console.log(`Mạng: ${networkName} (chainId ${chainId})`);
console.log(`Deployer: ${deployer.address} — số dư ${ethers.formatEther(balance)} ETH\n`);

const sbt = await ethers.deployContract("CredentialSBT", [deployer.address]);
await sbt.waitForDeployment();
const sbtAddress = await sbt.getAddress();
const startBlock = (await sbt.deploymentTransaction()!.wait())!.blockNumber;
console.log(`CredentialSBT       → ${sbtAddress}`);

const registry = await ethers.deployContract("CredentialRegistry", [deployer.address, sbtAddress]);
await registry.waitForDeployment();
const registryAddress = await registry.getAddress();
console.log(`CredentialRegistry  → ${registryAddress}`);

const grantTx = await sbt.grantRole(await sbt.MINTER_ROLE(), registryAddress);
await grantTx.wait();
console.log(`✔ Đã cấp MINTER_ROLE của SBT cho CredentialRegistry (tx ${grantTx.hash})\n`);

await exportAbis();

if (isInMemory) {
  console.log("ℹ Mạng in-memory sẽ mất khi script kết thúc → không lưu địa chỉ. Dùng --network localhost.");
} else {
  saveDeployment({
    network: networkName,
    chainId,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    startBlock,
    contracts: {
      CredentialSBT: { address: sbtAddress, txHash: sbt.deploymentTransaction()!.hash },
      CredentialRegistry: { address: registryAddress, txHash: registry.deploymentTransaction()!.hash },
    },
  });
}

if (networkName === "sepolia") {
  console.log("\nBước tiếp theo: npm run verify:sepolia  (xác minh mã nguồn trên Etherscan)");
}
