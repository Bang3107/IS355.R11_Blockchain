// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title  ICredentialSBT
 * @notice Hai nghiệp vụ token của Tiêu chí 4 mà CredentialRegistry và nhà tuyển dụng sử dụng.
 */
interface ICredentialSBT {
    /**
     * @notice Mint NFT bằng cấp `tokenId` vào ví `to`; tokenURI = "ipfs://" + `metadataCID`.
     * @dev    Chỉ địa chỉ có MINTER_ROLE (hợp đồng CredentialRegistry) được gọi.
     *         Phát sự kiện ERC-5192 `Locked(tokenId)` vì token bị khóa ngay khi mint.
     */
    function mintCredential(address to, uint256 tokenId, string calldata metadataCID) external;

    /**
     * @notice Ví `holder` có đang nắm giữ NFT `tokenId` hay không.
     * @dev    Trả về false (không revert) nếu token không tồn tại hoặc `holder` = address(0).
     */
    function checkOwnership(address holder, uint256 tokenId) external view returns (bool);
}
