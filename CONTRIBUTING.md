# Quy ước làm việc nhóm

Áp dụng cho cả 4 thành viên. Kế hoạch & phân công: [docs/05-ke-hoach-trien-khai.md](docs/05-ke-hoach-trien-khai.md).

## 1. Chuẩn bị (làm 1 lần)

1. Cài **Git**, **Node.js 22 LTS**, **Python 3.12**, **VS Code** (mở repo sẽ gợi ý extension cần cài), tiện ích **MetaMask**.
2. Cấu hình Git bằng **tài khoản GitHub cá nhân của chính bạn** — commit sai email thì GitHub không tính đóng góp cho bạn:

   ```bash
   git config --global user.name  "<username GitHub>"
   git config --global user.email "<email đã gắn với tài khoản GitHub>"
   git config user.name && git config user.email   # kiểm tra lại
   ```

3. Clone và chạy thử theo mục **Chạy nhanh** trong [README](README.md#chay-nhanh).

## 2. Nhánh

- `main` luôn chạy được và **chỉ nhận code qua Pull Request**.
- Nhánh làm việc: `<loại>/<tiêu-chí>-<mô-tả>` — VD `feat/tc2-issuer-form`, `feat/tc3-pinata-upload`, `fix/tc2-wallet-chain`, `docs/report-ch6`.
- Mỗi nhánh làm **1 mã việc** trong kế hoạch, nên merge trong 3–4 ngày.

## 3. Commit

Theo [Conventional Commits](https://www.conventionalcommits.org/): `<loại>(<phạm vi>): <mô tả>`

| Loại | Khi nào | Ví dụ |
| --- | --- | --- |
| `feat` | Tính năng mới | `feat(frontend): form phát hành chứng chỉ` |
| `fix` | Sửa lỗi | `fix(backend): trả 413 khi file vượt giới hạn` |
| `test` | Thêm/sửa test | `test(contracts): kiểm tra thu hồi 2 lần` |
| `docs` | Tài liệu, báo cáo | `docs(report): chương 6 phân tích chi phí` |
| `refactor`, `chore` | Dọn code, cấu hình | `chore(ci): cache pip` |

Phạm vi: `contracts`, `frontend`, `backend`, `ipfs`, `docs`, `report`, `ci`. Commit nhỏ, thường xuyên.

## 4. Quy trình Pull Request

```bash
git checkout main && git pull
git checkout -b feat/tc2-issuer-form
# ... code + test ...
git add <các file cụ thể>          # tránh "git add ." khi chưa xem git status
git status                         # chắc chắn không có .env, node_modules, file build
git commit -m "feat(frontend): form phát hành chứng chỉ"
git push -u origin feat/tc2-issuer-form
```

1. Mở PR vào `main`, điền mẫu, ghi `Closes #<issue>`.
2. Cần **CI xanh** + **ít nhất 1 review** (Lead review mọi PR chạm `blockchain/contracts/`).
3. Merge bằng **Squash and merge**, xóa nhánh.

## 5. Bảo mật — repo PUBLIC

- **Không bao giờ commit:** `.env`, private key, seed phrase, JWT Pinata, API key Alchemy/Infura/Etherscan.
- Chỉ dùng **ví riêng cho testnet**, không chứa tài sản thật.
- Chia sẻ bí mật trong nhóm qua tin nhắn riêng — không qua issue, PR, README.
- **Lỡ đẩy bí mật lên GitHub:** thu hồi key đó **ngay lập tức** và tạo key mới, rồi báo Lead. Xóa khỏi lịch sử git là chưa đủ vì repo đã public.

## 6. Quy ước code

- **Solidity:** NatSpec cho hàm public; dùng custom error; mọi thay đổi kèm test. Sửa contract xong chạy `npm run export-abi` và commit ABI mới trong `frontend/src/contracts`, `backend/app/contracts`.
- **TypeScript/React:** `npm run lint` sạch; không đặt bí mật trong biến `VITE_*`; thông báo cho người dùng bằng tiếng Việt.
- **Python:** PEP 8, type hint; endpoint mới phải có test.
- Việc dang dở đánh dấu `TODO(<tên>)`; làm xong thì xóa TODO và bỏ `skip` của test đặc tả tương ứng.
- **Dữ liệu mẫu luôn là dữ liệu giả** — không dùng CCCD, bảng điểm, bằng thật của ai.

## 7. Lệnh hay dùng

| Việc | Lệnh |
| --- | --- |
| Test contract | `cd blockchain && npm test` |
| Node local + deploy + seed | `npm run node` · `npm run deploy:local` · `npm run seed:local` |
| Chạy frontend | `cd frontend && npm run dev` |
| Kiểm tra frontend như CI | `npm run lint && npm run build && npm test` |
| Chạy backend | `cd backend && uvicorn app.main:app --reload` |
| Test backend | `cd backend && pytest` |
| Tìm việc còn lại | Tìm `TODO(` trong VS Code |
