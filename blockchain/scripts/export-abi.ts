/**
 * Chỉ xuất ABI (không deploy) sang frontend/backend — chạy sau khi sửa contract:
 *   npm run export-abi
 */
import { exportAbis } from "./lib/deployments.js";

await exportAbis();
