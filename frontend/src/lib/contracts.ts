import { Contract, JsonRpcProvider, type ContractRunner, type InterfaceAbi } from "ethers";

import { CHAIN_ID, DEPLOYMENT, RPC_URL } from "../config";
import registryAbi from "../contracts/abi/CredentialRegistry.json";
import sbtAbi from "../contracts/abi/CredentialSBT.json";

let readProvider: JsonRpcProvider | null = null;

/** Provider chỉ-đọc (không cần ví) — dùng cho Verifier Tool và mọi lời gọi view. */
export function getReadProvider(): JsonRpcProvider {
  readProvider ??= new JsonRpcProvider(RPC_URL, CHAIN_ID, { staticNetwork: true });
  return readProvider;
}

function requireDeployment() {
  if (!DEPLOYMENT) {
    throw new Error(
      `Chưa có địa chỉ hợp đồng cho chainId ${CHAIN_ID}. Chạy "npm run deploy:local" (hoặc deploy:sepolia) trong blockchain/.`,
    );
  }
  return DEPLOYMENT;
}

/**
 * Hợp đồng CredentialRegistry (Tiêu chí 1).
 * @param runner signer từ MetaMask để gửi giao dịch; bỏ trống = chỉ đọc.
 */
export function getRegistry(runner: ContractRunner = getReadProvider()): Contract {
  return new Contract(requireDeployment().CredentialRegistry, registryAbi as InterfaceAbi, runner);
}

/**
 * Hợp đồng CredentialSBT (Tiêu chí 4).
 * @param runner signer từ MetaMask để gửi giao dịch; bỏ trống = chỉ đọc.
 */
export function getSbt(runner: ContractRunner = getReadProvider()): Contract {
  return new Contract(requireDeployment().CredentialSBT, sbtAbi as InterfaceAbi, runner);
}
