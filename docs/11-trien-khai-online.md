# 11 · Triển khai online (Render + Vercel)

> Phụ trách: Nguyễn Gia Bảo · Theo [docs/09](09-lo-trinh-hoan-thanh.md) §2: demo chạy **online, trỏ Sepolia**, không chạy trên máy từng người.

```mermaid
flowchart LR
    B["Trình duyệt / điện thoại"] -- HTTPS --> V["Vercel<br/>frontend (React)"]
    B -- "eth_call (đọc)" --> RPC["RPC Sepolia"]
    B -- "ký giao dịch" --> MM["MetaMask"] --> RPC
    B -- "upload (có chữ ký ví issuer)" --> R["Render<br/>backend FastAPI"]
    R -- "Bearer PINATA_JWT" --> P["Pinata / IPFS"]
    R -- "isTrustedIssuer()" --> RPC
    B -- "tải file" --> G["Gateway Pinata"]
```

| Thành phần | Nền tảng | Cấu hình trong repo | Địa chỉ |
| --- | --- | --- | --- |
| Frontend | Vercel (Hobby, miễn phí) | [`frontend/vercel.json`](../frontend/vercel.json): build Vite, mọi đường dẫn rewrite về `index.html` để link `/verify?no=…` mở thẳng được | `https://<tên>.vercel.app` (**[điền sau khi deploy]**) |
| Backend | Render (Free) | [`render.yaml`](../render.yaml) (Blueprint) | `https://vericred-api.onrender.com` (**[điền sau khi deploy]**) |
| Hợp đồng | Sepolia | Đã deploy 16/11 | Xem README |

## Bước 1 — Backend lên Render (làm trước để có địa chỉ API)

1. Đăng nhập https://render.com bằng GitHub → **New → Blueprint** → chọn repo `IS355.R11_Blockchain` → Render đọc `render.yaml`.
2. Render hỏi 3 biến bí mật (`sync: false`):

   | Biến | Giá trị |
   | --- | --- |
   | `PINATA_JWT` | JWT Pinata (chỉ dán ở đây, **không** commit, không gửi qua nhóm chat) |
   | `PINATA_GATEWAY` | `https://cyan-sophisticated-boa-280.mypinata.cloud/ipfs/` |
   | `CORS_ORIGINS` | Tạm để `http://localhost:5173` — sửa ở bước 3 |

3. **Apply** → chờ build xong (2–4 phút). Mở `https://<tên-service>.onrender.com/api/health` → phải thấy `"chainId":11155111,"rpcConnected":true`.

> Gói Free tự “ngủ” sau ~15 phút không có request; lần gọi đầu mất 30–60 giây để thức dậy. **Mở `/api/health` vài phút trước buổi demo.**

## Bước 2 — Frontend lên Vercel

1. Đăng nhập https://vercel.com bằng GitHub → **Add New → Project** → import repo.
2. **Root Directory: `frontend`** (bắt buộc). Framework tự nhận Vite; lệnh build lấy từ `vercel.json`.
3. **Environment Variables** (đều là thông tin công khai — mọi biến `VITE_*` bị nhúng vào JS, tuyệt đối không đặt JWT ở đây):

   | Biến | Giá trị |
   | --- | --- |
   | `VITE_CHAIN_ID` | `11155111` |
   | `VITE_RPC_URL` | `https://ethereum-sepolia-rpc.publicnode.com` |
   | `VITE_BACKEND_URL` | Địa chỉ Render ở bước 1, không có `/` cuối |
   | `VITE_IPFS_GATEWAY` | `https://cyan-sophisticated-boa-280.mypinata.cloud/ipfs/` |

4. **Deploy** → nhận địa chỉ `https://<tên>.vercel.app`. Có thể đổi tên gọn hơn ở *Settings → Domains* (VD `vericred-uit.vercel.app`).

## Bước 3 — Nối hai bên

1. Render → service → **Environment** → sửa `CORS_ORIGINS` = địa chỉ Vercel (VD `https://vericred-uit.vercel.app`; nhiều địa chỉ thì phân tách bằng dấu phẩy) → *Save* (Render tự deploy lại).
2. Vercel tự deploy lại mỗi khi `main` thay đổi; Render chỉ deploy lại khi `backend/`, `shared/` hoặc `render.yaml` thay đổi.

## Bước 4 — Kiểm tra (trước khi báo nhóm)

| # | Kiểm tra | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Mở trang chủ bản online | “Kết nối hợp đồng: OK — N chứng chỉ on-chain”, mạng Sepolia |
| 2 | Mở thẳng `https://<tên>.vercel.app/verify?no=UIT-2026-HTTT-SEED01` (gõ vào thanh địa chỉ, không bấm từ trang chủ) | Không lỗi 404; Verifier báo **HỢP LỆ** |
| 3 | Verifier → “Retrieve từ IPFS & đối chiếu” | “Khớp — file nguyên vẹn” |
| 4 | Mở trên **điện thoại** (4G, không cùng Wi-Fi) → Quét QR | Camera bật được (cần HTTPS — Vercel có sẵn) |
| 5 | Issuer Portal bằng ví đã được định danh → phát hành 1 chứng chỉ thử | Upload IPFS thành công, MetaMask ký, có tx hash |
| 6 | DevTools → Network khi phát hành | Request upload đi tới Render, không có JWT trong request/JS |

Xong thì gửi 2 địa chỉ vào nhóm và ghi vào README (mục Tiến độ / link demo).

## Sự cố thường gặp

| Hiện tượng | Nguyên nhân / cách xử lý |
| --- | --- |
| Mở `/verify?...` trực tiếp bị 404 | Root Directory trên Vercel chưa là `frontend` nên không đọc được `vercel.json` |
| Upload báo “Không kết nối được backend” | `VITE_BACKEND_URL` sai, hoặc backend đang ngủ (mở `/api/health` rồi thử lại); sửa biến trên Vercel thì phải **Redeploy** |
| Console báo lỗi CORS | `CORS_ORIGINS` trên Render chưa có đúng địa chỉ Vercel (có `https://`, không có `/` cuối) |
| Upload báo 502 “Pinata từ chối JWT” | `PINATA_JWT` trên Render sai/hết hạn |
| `/api/health` có `rpcConnected:false` | RPC công cộng tạm lỗi → đổi `RPC_URL` sang RPC Alchemy/Infura của Vũ |
| Trang chủ báo “chưa deploy” | `VITE_CHAIN_ID` chưa đặt `11155111` |
