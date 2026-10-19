/**
 * Xác minh (verify) mã nguồn 2 hợp đồng trên Etherscan, đọc địa chỉ từ deployments/<network>.json.
 *   npm run verify:sepolia   # cần ETHERSCAN_API_KEY
 */
import hre, { network } from "hardhat";
import { verifyContract } from "@nomicfoundation/hardhat-verify/verify";

import { loadDeployment } from "./lib/deployments.js";

const { networkName } = await network.create();
const deployment = loadDeployment(networkName);
const { CredentialSBT, CredentialRegistry } = deployment.contracts;

const targets = [
  { name: "CredentialSBT", address: CredentialSBT.address, constructorArgs: [deployment.deployer] },
  {
    name: "CredentialRegistry",
    address: CredentialRegistry.address,
    constructorArgs: [deployment.deployer, CredentialSBT.address],
  },
];

for (const target of targets) {
  console.log(`Đang verify ${target.name} (${target.address})...`);
  await verifyContract({ address: target.address, constructorArgs: target.constructorArgs, provider: "etherscan" }, hre);
}
