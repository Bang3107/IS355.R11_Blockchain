// SPDX-License-Identifier: CC0-1.0
pragma solidity ^0.8.24;

/**
 * @title  EIP-5192: Minimal Soulbound NFTs
 * @dev    https://eips.ethereum.org/EIPS/eip-5192 — interfaceId = 0xb45a3c0e
 */
interface IERC5192 {
    /// @notice Phát ra khi token chuyển sang trạng thái khóa (không thể chuyển nhượng).
    event Locked(uint256 tokenId);

    /// @notice Phát ra khi token được mở khóa (dự án này không bao giờ mở khóa).
    event Unlocked(uint256 tokenId);

    /// @notice Trạng thái khóa của SBT. Revert nếu token không tồn tại.
    function locked(uint256 tokenId) external view returns (bool);
}
