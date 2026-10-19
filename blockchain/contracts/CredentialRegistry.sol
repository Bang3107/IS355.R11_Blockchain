// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

import {ICredentialSBT} from "./interfaces/ICredentialSBT.sol";

/**
 * @title  CredentialRegistry — Sổ đăng ký văn bằng / chứng chỉ trên Ethereum (Tiêu chí 1)
 * @notice Quản lý danh sách đơn vị phát hành tin cậy (Issuers) và vòng đời chứng chỉ:
 *         issueCredential → verifyCredential (bao nhiêu lần cũng được, miễn phí) → revokeCredential.
 *         Mỗi chứng chỉ được mint thành 1 Soulbound Token qua ICredentialSBT.mintCredential.
 * @dev    Hai ràng buộc logic của đề bài:
 *         (1) Phân quyền: chỉ ví có ISSUER_ROLE và hồ sơ issuer đang active mới được phát hành;
 *             loại issuer quyết định loại chứng chỉ được phép cấp (trường học không cấp xác nhận
 *             kinh nghiệm làm việc, doanh nghiệp không cấp bằng tốt nghiệp).
 *         (2) Tính duy nhất: mỗi số hiệu (credentialNo) chỉ đăng ký được 1 lần trên toàn hệ thống.
 *         Dữ liệu cá nhân (CCCD, GPA) KHÔNG lưu dạng rõ: chỉ lưu keccak256(salt ‖ value) do client tính
 *         (xem docs/04-ipfs-va-bao-mat-du-lieu.md).
 */
contract CredentialRegistry is AccessControl {
    // ═══════════════════════════════ Kiểu dữ liệu ═══════════════════════════════

    /// @notice Role của đơn vị phát hành. Chỉ cấp/thu qua addIssuer/removeIssuer.
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    /// @notice Loại đơn vị phát hành.
    enum IssuerType {
        Education, // 0 - Cơ sở giáo dục
        Enterprise // 1 - Doanh nghiệp
    }

    /// @notice Loại chứng chỉ.
    enum CredentialType {
        Degree, //         0 - Bằng tốt nghiệp (chỉ Education)
        Certificate, //    1 - Chứng chỉ (Education & Enterprise)
        WorkExperience //  2 - Xác nhận kinh nghiệm làm việc (chỉ Enterprise)
    }

    /// @notice Trạng thái chứng chỉ khi xác thực.
    enum CredentialStatus {
        NotFound, // 0 - không tồn tại
        Valid, //    1 - hợp lệ, còn hiệu lực
        Revoked, //  2 - đã bị thu hồi
        Expired //   3 - đã hết hạn
    }

    struct Issuer {
        string name; //          VD "Trường ĐH Công nghệ Thông tin - ĐHQG-HCM"
        IssuerType issuerType;
        string website; //       Thông tin định danh để đối chiếu ngoài chuỗi
        bool active;
        uint64 registeredAt;
    }

    /// @dev Thứ tự field được sắp để các field nhỏ dùng chung storage slot (tiết kiệm gas).
    struct Credential {
        uint256 id; //                    = tokenId của SBT
        string credentialNo; //           Số hiệu bằng/chứng chỉ — mã dùng để xác thực
        string title; //                  Tên văn bằng, VD "Bằng Kỹ sư Hệ thống thông tin"
        CredentialType credentialType;
        address issuer;
        address holder;
        uint64 issuedAt; //               Thời điểm ghi nhận on-chain
        uint64 expiresAt; //              0 = vô thời hạn
        uint64 revokedAt; //              0 = chưa thu hồi
        bool revoked;
        bytes32 citizenIdHash; //         keccak256(salt ‖ "CCCD:" ‖ số CCCD)
        bytes32 gpaHash; //               keccak256(salt ‖ "GPA:" ‖ gpa) — bytes32(0) nếu không áp dụng
        bytes32 documentHash; //          SHA-256 của file bằng/chứng chỉ gốc (PDF/ảnh)
        string documentCID; //            CID file bằng gốc trên IPFS
        string transcriptCID; //          CID bảng điểm đã mã hóa — rỗng nếu không có
        string metadataCID; //            CID metadata JSON (cũng là tokenURI của SBT)
        string revocationReason;
    }

    /// @notice Tham số phát hành, gom vào struct để tránh lỗi "stack too deep".
    struct IssueRequest {
        address holder;
        string credentialNo;
        CredentialType credentialType;
        string title;
        bytes32 citizenIdHash;
        bytes32 gpaHash;
        bytes32 documentHash;
        string documentCID;
        string transcriptCID;
        string metadataCID;
        uint64 expiresAt;
    }

    // ═══════════════════════════════ Trạng thái ═══════════════════════════════

    /// @notice Hợp đồng Soulbound Token (Tiêu chí 4).
    ICredentialSBT public immutable credentialSBT;

    /// @notice Tổng số chứng chỉ đã phát hành; credentialId chạy từ 1..totalCredentials.
    uint256 public totalCredentials;

    mapping(address account => Issuer) private _issuers;
    address[] private _issuerAccounts;

    mapping(uint256 credentialId => Credential) private _credentials;
    mapping(bytes32 credentialNoHash => uint256 credentialId) private _credentialIdByNoHash;
    mapping(address holder => uint256[]) private _holderCredentialIds;
    mapping(address issuer => uint256[]) private _issuerCredentialIds;

    // ═══════════════════════════════ Sự kiện & lỗi ═══════════════════════════════

    event IssuerAdded(address indexed account, string name, IssuerType issuerType);
    event IssuerRemoved(address indexed account);
    event CredentialIssued(
        uint256 indexed credentialId,
        address indexed issuer,
        address indexed holder,
        string credentialNo,
        CredentialType credentialType
    );
    event CredentialRevoked(uint256 indexed credentialId, address indexed issuer, string reason);

    error InvalidAddress();
    error MissingField(string field);
    error NotTrustedIssuer(address account);
    error IssuerAlreadyActive(address account);
    error IssuerNotActive(address account);
    error CredentialNoAlreadyUsed(string credentialNo);
    error CredentialTypeNotAllowed(IssuerType issuerType, CredentialType credentialType);
    error InvalidExpiry(uint64 expiresAt);
    error CredentialNotFound(uint256 credentialId);
    error NotCredentialIssuer(uint256 credentialId, address caller);
    error CredentialAlreadyRevoked(uint256 credentialId);

    // ═══════════════════════════════ Khởi tạo ═══════════════════════════════

    /**
     * @param admin Ví quản trị hệ thống (VD: Bộ GD&ĐT / đơn vị vận hành) — được thêm/gỡ issuer.
     * @param sbt   Địa chỉ CredentialSBT; sau khi deploy phải cấp MINTER_ROLE cho hợp đồng này.
     */
    constructor(address admin, ICredentialSBT sbt) {
        if (admin == address(0) || address(sbt) == address(0)) revert InvalidAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        credentialSBT = sbt;
    }

    modifier onlyTrustedIssuer() {
        if (!isTrustedIssuer(msg.sender)) revert NotTrustedIssuer(msg.sender);
        _;
    }

    // ═══════════════════════════════ Quản lý Issuer (admin) ═══════════════════════════════

    /**
     * @notice Định danh một ví là "Cơ sở giáo dục" hoặc "Doanh nghiệp" được phép phát hành.
     * @dev    Gọi lại cho issuer đã bị gỡ sẽ kích hoạt lại (cập nhật thông tin mới).
     */
    function addIssuer(address account, string calldata name, IssuerType issuerType, string calldata website)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (account == address(0)) revert InvalidAddress();
        if (bytes(name).length == 0) revert MissingField("name");

        Issuer storage issuer = _issuers[account];
        if (issuer.active) revert IssuerAlreadyActive(account);
        if (issuer.registeredAt == 0) _issuerAccounts.push(account); // đăng ký lần đầu

        issuer.name = name;
        issuer.issuerType = issuerType;
        issuer.website = website;
        issuer.active = true;
        issuer.registeredAt = uint64(block.timestamp);
        _grantRole(ISSUER_ROLE, account);

        emit IssuerAdded(account, name, issuerType);
    }

    /**
     * @notice Gỡ quyền phát hành của một issuer.
     * @dev    Chứng chỉ đã phát hành trước đó vẫn giữ trạng thái hiện tại; issuer đã gỡ vẫn có thể
     *         thu hồi chứng chỉ của chính mình (thu hồi chỉ làm giảm niềm tin, không tạo thêm).
     */
    function removeIssuer(address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        Issuer storage issuer = _issuers[account];
        if (!issuer.active) revert IssuerNotActive(account);

        issuer.active = false;
        _revokeRole(ISSUER_ROLE, account);

        emit IssuerRemoved(account);
    }

    /// @notice Ví `account` có đang là đơn vị phát hành tin cậy hay không.
    function isTrustedIssuer(address account) public view returns (bool) {
        return _issuers[account].active && hasRole(ISSUER_ROLE, account);
    }

    /// @notice Hồ sơ issuer (registeredAt = 0 nghĩa là chưa từng đăng ký).
    function getIssuer(address account) external view returns (Issuer memory) {
        return _issuers[account];
    }

    /// @notice Tất cả ví từng được đăng ký làm issuer (kể cả đã gỡ).
    function getIssuerAccounts() external view returns (address[] memory) {
        return _issuerAccounts;
    }

    // ═══════════════════════════════ Nghiệp vụ chính (Tiêu chí 1) ═══════════════════════════════

    /**
     * @notice Cơ quan phát hành tạo chứng chỉ mới gắn với ví `req.holder`, đồng thời mint SBT vào ví đó.
     * @return credentialId Mã nội bộ của chứng chỉ (= tokenId của SBT).
     */
    function issueCredential(IssueRequest calldata req) external onlyTrustedIssuer returns (uint256 credentialId) {
        _validateIssueRequest(req);

        bytes32 noHash = keccak256(bytes(req.credentialNo));
        if (_credentialIdByNoHash[noHash] != 0) revert CredentialNoAlreadyUsed(req.credentialNo);

        credentialId = ++totalCredentials;

        Credential storage c = _credentials[credentialId];
        c.id = credentialId;
        c.credentialNo = req.credentialNo;
        c.title = req.title;
        c.credentialType = req.credentialType;
        c.issuer = msg.sender;
        c.holder = req.holder;
        c.issuedAt = uint64(block.timestamp);
        c.expiresAt = req.expiresAt;
        c.citizenIdHash = req.citizenIdHash;
        c.gpaHash = req.gpaHash;
        c.documentHash = req.documentHash;
        c.documentCID = req.documentCID;
        c.transcriptCID = req.transcriptCID;
        c.metadataCID = req.metadataCID;

        _credentialIdByNoHash[noHash] = credentialId;
        _holderCredentialIds[req.holder].push(credentialId);
        _issuerCredentialIds[msg.sender].push(credentialId);

        emit CredentialIssued(credentialId, msg.sender, req.holder, req.credentialNo, req.credentialType);

        // Tiêu chí 4: mint Soulbound Token vào ví người học trong cùng giao dịch
        credentialSBT.mintCredential(req.holder, credentialId, req.metadataCID);
    }

    /**
     * @notice Cơ quan phát hành hủy bỏ chứng chỉ của chính mình (VD do sai sót hoặc vi phạm).
     * @dev    Không burn SBT: token được giữ làm lịch sử, verifyCredential sẽ trả về Revoked.
     */
    function revokeCredential(uint256 credentialId, string calldata reason) external {
        Credential storage c = _credentials[credentialId];
        if (c.id == 0) revert CredentialNotFound(credentialId);
        if (c.issuer != msg.sender) revert NotCredentialIssuer(credentialId, msg.sender);
        if (c.revoked) revert CredentialAlreadyRevoked(credentialId);
        if (bytes(reason).length == 0) revert MissingField("reason");

        c.revoked = true;
        c.revokedAt = uint64(block.timestamp);
        c.revocationReason = reason;

        emit CredentialRevoked(credentialId, msg.sender, reason);
    }

    /**
     * @notice Kiểm tra một số hiệu chứng chỉ có hợp lệ và còn hiệu lực hay không.
     * @dev    Hàm view: gọi qua eth_call nên không tốn gas, không cần ví.
     * @return isValid    true khi status == Valid
     * @return status     NotFound / Valid / Revoked / Expired
     * @return credential Toàn bộ thông tin on-chain (struct rỗng nếu NotFound)
     */
    function verifyCredential(string calldata credentialNo)
        external
        view
        returns (bool isValid, CredentialStatus status, Credential memory credential)
    {
        uint256 credentialId = _credentialIdByNoHash[keccak256(bytes(credentialNo))];
        if (credentialId == 0) return (false, CredentialStatus.NotFound, credential);

        credential = _credentials[credentialId];
        status = _statusOf(credential.revoked, credential.expiresAt);
        isValid = status == CredentialStatus.Valid;
    }

    // ═══════════════════════════════ Truy vấn ═══════════════════════════════

    /// @notice Thông tin chứng chỉ theo credentialId (= tokenId).
    function getCredential(uint256 credentialId) external view returns (Credential memory) {
        if (_credentials[credentialId].id == 0) revert CredentialNotFound(credentialId);
        return _credentials[credentialId];
    }

    /// @notice Trạng thái chứng chỉ theo credentialId.
    function getCredentialStatus(uint256 credentialId) external view returns (CredentialStatus) {
        Credential storage c = _credentials[credentialId];
        if (c.id == 0) return CredentialStatus.NotFound;
        return _statusOf(c.revoked, c.expiresAt);
    }

    /// @notice credentialId ứng với số hiệu (0 nếu chưa đăng ký).
    function getCredentialIdByNo(string calldata credentialNo) external view returns (uint256) {
        return _credentialIdByNoHash[keccak256(bytes(credentialNo))];
    }

    /// @notice Số hiệu đã được đăng ký hay chưa — Issuer Portal kiểm tra trước khi ký giao dịch.
    function isCredentialNoUsed(string calldata credentialNo) external view returns (bool) {
        return _credentialIdByNoHash[keccak256(bytes(credentialNo))] != 0;
    }

    /// @notice Danh sách credentialId mà ví `holder` sở hữu (User Portfolio).
    function getCredentialsByHolder(address holder) external view returns (uint256[] memory) {
        return _holderCredentialIds[holder];
    }

    /// @notice Danh sách credentialId do `issuer` phát hành (Issuer Portal).
    function getCredentialsByIssuer(address issuer) external view returns (uint256[] memory) {
        return _issuerCredentialIds[issuer];
    }

    // ═══════════════════════════════ Nội bộ ═══════════════════════════════

    function _validateIssueRequest(IssueRequest calldata req) private view {
        if (req.holder == address(0)) revert InvalidAddress();
        if (bytes(req.credentialNo).length == 0) revert MissingField("credentialNo");
        if (bytes(req.title).length == 0) revert MissingField("title");
        if (req.citizenIdHash == bytes32(0)) revert MissingField("citizenIdHash");
        if (req.documentHash == bytes32(0)) revert MissingField("documentHash");
        if (bytes(req.documentCID).length == 0) revert MissingField("documentCID");
        if (bytes(req.metadataCID).length == 0) revert MissingField("metadataCID");
        if (req.expiresAt != 0 && req.expiresAt <= block.timestamp) revert InvalidExpiry(req.expiresAt);

        IssuerType issuerType = _issuers[msg.sender].issuerType;
        if (!_isTypeAllowed(issuerType, req.credentialType)) {
            revert CredentialTypeNotAllowed(issuerType, req.credentialType);
        }
    }

    function _isTypeAllowed(IssuerType issuerType, CredentialType credentialType) private pure returns (bool) {
        if (credentialType == CredentialType.Certificate) return true;
        if (credentialType == CredentialType.Degree) return issuerType == IssuerType.Education;
        return issuerType == IssuerType.Enterprise; // WorkExperience
    }

    function _statusOf(bool revoked, uint64 expiresAt) private view returns (CredentialStatus) {
        if (revoked) return CredentialStatus.Revoked;
        if (expiresAt != 0 && block.timestamp >= expiresAt) return CredentialStatus.Expired;
        return CredentialStatus.Valid;
    }
}
