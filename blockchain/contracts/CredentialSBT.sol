// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC721} from "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";

import {ICredentialSBT} from "./interfaces/ICredentialSBT.sol";
import {IERC5192} from "./interfaces/IERC5192.sol";

/**
 * @title  CredentialSBT — Soulbound Token cho bằng cấp / chứng chỉ (Tiêu chí 4)
 * @notice Mỗi chứng chỉ phát hành trên CredentialRegistry được mint thành đúng 1 NFT ERC-721 vào ví
 *         người sở hữu. Token bị khóa vĩnh viễn theo ERC-5192: không transfer, không approve, nên
 *         bằng cấp luôn gắn với danh tính (ví) của người học.
 * @dev    - tokenId == credentialId bên CredentialRegistry (quan hệ 1-1).
 *         - Chỉ địa chỉ có MINTER_ROLE (CredentialRegistry) được mint.
 *         - tokenURI = "ipfs://<metadataCID>" để MetaMask/marketplace đọc metadata JSON trên IPFS.
 *         - Thu hồi chứng chỉ KHÔNG burn token: trạng thái hiệu lực do CredentialRegistry quản lý,
 *           token được giữ lại làm lịch sử.
 */
contract CredentialSBT is ERC721, ERC721URIStorage, AccessControl, IERC5192, ICredentialSBT {
    /// @notice Role được phép mint — cấp cho hợp đồng CredentialRegistry khi deploy.
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    /// @notice Mọi hành vi chuyển nhượng SBT đều bị chặn.
    error SoulboundTransferBlocked(uint256 tokenId);
    /// @notice approve / setApprovalForAll bị chặn vì SBT không thể chuyển.
    error SoulboundApprovalBlocked();
    /// @notice Địa chỉ nhận là address(0).
    error InvalidRecipient();
    /// @notice metadataCID rỗng.
    error EmptyMetadataCID();
    /// @notice tokenId đã được mint trước đó.
    error TokenAlreadyMinted(uint256 tokenId);

    constructor(address admin) ERC721("VeriCred Credential", "VCRED") {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ───────────────────────── Nghiệp vụ Tiêu chí 4 ─────────────────────────

    /// @inheritdoc ICredentialSBT
    function mintCredential(address to, uint256 tokenId, string calldata metadataCID)
        external
        onlyRole(MINTER_ROLE)
    {
        if (to == address(0)) revert InvalidRecipient();
        if (bytes(metadataCID).length == 0) revert EmptyMetadataCID();
        if (_ownerOf(tokenId) != address(0)) revert TokenAlreadyMinted(tokenId);

        _mint(to, tokenId);
        _setTokenURI(tokenId, metadataCID);
        emit Locked(tokenId);
    }

    /// @inheritdoc ICredentialSBT
    function checkOwnership(address holder, uint256 tokenId) external view returns (bool) {
        return holder != address(0) && _ownerOf(tokenId) == holder;
    }

    /// @inheritdoc IERC5192
    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }

    // ───────────────────────── Soulbound: chặn chuyển nhượng ─────────────────────────

    /**
     * @dev Hook trung tâm của ERC-721 (OpenZeppelin v5) — mọi mint/transfer/burn đều đi qua đây.
     *      Cho phép mint (from = 0) và burn (to = 0); chặn mọi transfer giữa hai ví.
     */
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) revert SoulboundTransferBlocked(tokenId);
        return super._update(to, tokenId, auth);
    }

    /// @dev Không cho approve vì token không thể chuyển nhượng.
    function approve(address, uint256) public pure override(ERC721, IERC721) {
        revert SoulboundApprovalBlocked();
    }

    /// @dev Không cho setApprovalForAll vì token không thể chuyển nhượng.
    function setApprovalForAll(address, bool) public pure override(ERC721, IERC721) {
        revert SoulboundApprovalBlocked();
    }

    // ───────────────────────── Metadata & ERC-165 ─────────────────────────

    function _baseURI() internal pure override returns (string memory) {
        return "ipfs://";
    }

    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage, AccessControl)
        returns (bool)
    {
        return interfaceId == type(IERC5192).interfaceId || super.supportsInterface(interfaceId);
    }
}
