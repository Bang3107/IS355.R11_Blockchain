# 10 · Bộ test case end-to-end trên testnet

> Sinh tự động bởi `npm run e2e:sepolia` (`blockchain/scripts/e2e-testnet.ts`) · mạng **Sepolia** (chainId 11155111) · 27/11/2026 16:23 · mã lần chạy `E2E-20261127-BDFF`
> `CredentialRegistry` [`0xc71D…eA72`](https://sepolia.etherscan.io/address/0xc71Dc18Ee6c77384cBbfd7Cf77A8554803FAeA72) · `CredentialSBT` [`0x569A…0B11`](https://sepolia.etherscan.io/address/0x569A64b4C0dbCab8BC229eF25BCfeF869Ea40B11) · ví chạy (quản trị) [`0xe1fC…deFB`](https://sepolia.etherscan.io/address/0xe1fC1b16ffdEbf7854dCd1d87167B33dDD58deFB)

**Kết quả: 31/31 đạt** · 6 giao dịch thật, tổng 4237445 gas, phí 0.001089860279515469 ETH · các ca bị chặn kiểm bằng `eth_call` (mô phỏng giao dịch, không tốn gas).

| ID | Nhóm | Test case | Kết quả mong đợi | Kết quả thực tế | Đạt | Minh chứng |
| --- | --- | --- | --- | --- | :---: | --- |
| TC01 | Quản trị & phân quyền | Ví quản trị tự định danh làm trường thử nghiệm | Sự kiện `IssuerAdded`, `isTrustedIssuer` = true | `IssuerAdded`: có · `isTrustedIssuer` = true | ✅ | [tx 0x6b427f66…](https://sepolia.etherscan.io/tx/0x6b427f66d6d30e749c7979816eb5cb2777dbd72ecf336b6b37a612b5b6da024f) |
| TC02 | Quản trị & phân quyền | Ví quản trị thêm doanh nghiệp thử nghiệm | Sự kiện `IssuerAdded`, `isTrustedIssuer` = true | `IssuerAdded`: có · `isTrustedIssuer` = true | ✅ | [tx 0x5d3f70fe…](https://sepolia.etherscan.io/tx/0x5d3f70fe99fcd44a026facb90bbaa761bb240aa9b873dd69098e2b784309c2d4) |
| TC03 | Quản trị & phân quyền | Ví không phải quản trị thêm đơn vị | Bị chặn: `AccessControlUnauthorizedAccount` | Bị chặn: `AccessControlUnauthorizedAccount(0x2429…8370, DEFAULT_ADMIN_ROLE)` | ✅ | eth_call |
| TC04 | Quản trị & phân quyền | Thêm lại đơn vị đang hoạt động | Bị chặn: `IssuerAlreadyActive` | Bị chặn: `IssuerAlreadyActive(0x0fCc…293F)` | ✅ | eth_call |
| TC05 | Quản trị & phân quyền | Thêm đơn vị với địa chỉ 0x000…000 | Bị chặn: `InvalidAddress` | Bị chặn: `InvalidAddress()` | ✅ | eth_call |
| TC06 | Quản trị & phân quyền | Thêm đơn vị không có tên | Bị chặn: `MissingField("name")` | Bị chặn: `MissingField("name")` | ✅ | eth_call |
| TC07 | Phát hành | Trường phát hành bằng tốt nghiệp cho ví người nhận | Sự kiện `CredentialIssued`; SBT được mint trong cùng giao dịch | `CredentialIssued` #4 · SBT mint: có | ✅ | [tx 0x75bdbc18…](https://sepolia.etherscan.io/tx/0x75bdbc18e1f4548b0006ff019e98d43076319717e8df03a993a037e1ac715f76) |
| TC08 | Phát hành | Xác thực số hiệu vừa phát hành (không cần ví) | `isValid` = true, trạng thái Valid | `isValid` = true, trạng thái Valid | ✅ | eth_call |
| TC09 | Phát hành | Kiểm tra SBT của chứng chỉ | `ownerOf` = người nhận, `tokenURI` trỏ metadata, `locked` = true, `checkOwnership` = true | `ownerOf` 0x6170…0EcE · `tokenURI` ipfs://bafkrei… · `locked` = true · `checkOwnership` = true | ✅ | eth_call |
| TC10 | Phát hành | Phát hành trùng số hiệu | Bị chặn: `CredentialNoAlreadyUsed` | Bị chặn: `CredentialNoAlreadyUsed("E2E-20261127-BDFF-01")` | ✅ | eth_call |
| TC11 | Phát hành | Ví chưa được định danh phát hành | Bị chặn: `NotTrustedIssuer` | Bị chặn: `NotTrustedIssuer(0x2429…8370)` | ✅ | eth_call |
| TC12 | Phát hành | Doanh nghiệp phát hành bằng tốt nghiệp | Bị chặn: `CredentialTypeNotAllowed` | Bị chặn: `CredentialTypeNotAllowed(1, 0)` | ✅ | eth_call |
| TC13 | Phát hành | Doanh nghiệp phát hành xác nhận kinh nghiệm (mô phỏng) | Được phép, trả về mã chứng chỉ mới | Được phép (mô phỏng trả về #5) | ✅ | eth_call |
| TC14 | Phát hành | Ngày hết hạn ở quá khứ | Bị chặn: `InvalidExpiry` | Bị chặn: `InvalidExpiry(1795684962)` | ✅ | eth_call |
| TC15 | Phát hành | Thiếu tên văn bằng | Bị chặn: `MissingField("title")` | Bị chặn: `MissingField("title")` | ✅ | eth_call |
| TC16 | Phát hành | Thiếu mã băm CCCD | Bị chặn: `MissingField("citizenIdHash")` | Bị chặn: `MissingField("citizenIdHash")` | ✅ | eth_call |
| TC17 | Phát hành | Ví người nhận là 0x000…000 | Bị chặn: `InvalidAddress` | Bị chặn: `InvalidAddress()` | ✅ | eth_call |
| TC18 | Soulbound Token | Người nhận chuyển SBT sang ví khác | Bị chặn: `SoulboundTransferBlocked` | Bị chặn: `SoulboundTransferBlocked(4)` | ✅ | eth_call |
| TC19 | Soulbound Token | Người nhận ủy quyền (approve) SBT cho ví khác | Bị chặn: `SoulboundApprovalBlocked` | Bị chặn: `SoulboundApprovalBlocked()` | ✅ | eth_call |
| TC20 | Soulbound Token | Mint SBT trực tiếp, không qua CredentialRegistry | Bị chặn: `AccessControlUnauthorizedAccount` | Bị chặn: `AccessControlUnauthorizedAccount(0xe1fC…deFB, MINTER_ROLE)` | ✅ | eth_call |
| TC21 | Thu hồi & xác thực | Đơn vị khác thu hồi chứng chỉ không do mình cấp | Bị chặn: `NotCredentialIssuer` | Bị chặn: `NotCredentialIssuer(4, 0x0fCc…293F)` | ✅ | eth_call |
| TC22 | Thu hồi & xác thực | Thu hồi không ghi lý do | Bị chặn: `MissingField("reason")` | Bị chặn: `MissingField("reason")` | ✅ | eth_call |
| TC23 | Thu hồi & xác thực | Đơn vị cấp thu hồi chứng chỉ kèm lý do | Sự kiện `CredentialRevoked` | `CredentialRevoked`: có | ✅ | [tx 0x307aed07…](https://sepolia.etherscan.io/tx/0x307aed072e463d2b5dd17eebcd02b00856e3f0d7c439fe035dba3e178f75ed74) |
| TC24 | Thu hồi & xác thực | Xác thực sau khi thu hồi | `isValid` = false, trạng thái Revoked, đúng lý do | `isValid` = false, trạng thái Revoked, lý do “[Kiểm thử E2E] Cấp nhầm thông tin” | ✅ | eth_call |
| TC25 | Thu hồi & xác thực | Thu hồi lần thứ hai | Bị chặn: `CredentialAlreadyRevoked` | Bị chặn: `CredentialAlreadyRevoked(4)` | ✅ | eth_call |
| TC26 | Thu hồi & xác thực | Xác thực số hiệu không tồn tại | `isValid` = false, trạng thái NotFound | `isValid` = false, trạng thái NotFound | ✅ | eth_call |
| TC27 | Thu hồi & xác thực | Tra cứu theo ví người nhận và theo đơn vị cấp | Cả hai danh sách đều có chứng chỉ vừa phát hành | Theo ví: [4] · theo đơn vị: 2 chứng chỉ, có #4 | ✅ | eth_call |
| TC28 | Gỡ quyền đơn vị | Ví quản trị gỡ quyền doanh nghiệp thử nghiệm | Sự kiện `IssuerRemoved`, `isTrustedIssuer` = false | `IssuerRemoved`: có · `isTrustedIssuer` = false | ✅ | [tx 0x45e5a3ac…](https://sepolia.etherscan.io/tx/0x45e5a3acce5c8fdc0ba96aeada768b83c9ab8e846a6ff6da72db554347ae6a6e) |
| TC29 | Gỡ quyền đơn vị | Đơn vị đã bị gỡ quyền phát hành chứng chỉ | Bị chặn: `NotTrustedIssuer` | Bị chặn: `NotTrustedIssuer(0x0fCc…293F)` | ✅ | eth_call |
| TC30 | Gỡ quyền đơn vị | Gỡ quyền một đơn vị lần thứ hai | Bị chặn: `IssuerNotActive` | Bị chặn: `IssuerNotActive(0x0fCc…293F)` | ✅ | eth_call |
| TC31 | Gỡ quyền đơn vị | Dọn dẹp: gỡ quyền trường thử nghiệm (chính ví chạy) | Sự kiện `IssuerRemoved` | `IssuerRemoved`: có | ✅ | [tx 0xab5eebf2…](https://sepolia.etherscan.io/tx/0xab5eebf228d477570298e68a4070b1962f2cc093f7a043e4106ce54c880de445) |

**Ghi chú**

- Ví người nhận, doanh nghiệp thử nghiệm và ví “chưa định danh” là ví ngẫu nhiên sinh cho mỗi lần chạy; các ca bị chặn mô phỏng giao dịch từ chính các ví đó.
- Trạng thái *Hết hạn* phải chờ qua thời điểm hết hạn nên được kiểm bằng unit test tua thời gian trong `blockchain/test/CredentialRegistry.ts`.
- Dữ liệu thử nghiệm gắn nhãn “[Kiểm thử E2E]”, số hiệu bắt đầu bằng `E2E-20261127-BDFF`; chứng chỉ thử nghiệm đã được thu hồi ngay trong bộ test.
