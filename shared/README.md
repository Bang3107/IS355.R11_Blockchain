# shared/ — Lược đồ dữ liệu dùng chung

| File | Dùng ở đâu |
| --- | --- |
| [`schemas/credential-metadata.schema.json`](schemas/credential-metadata.schema.json) | JSON Schema (draft 2020-12) của metadata chứng chỉ trên IPFS. Backend validate trước khi pin (`app/services/metadata.py`); frontend dựng metadata theo đúng lược đồ này (`src/lib/metadata.ts`). |
| [`examples/metadata.degree.example.json`](examples/metadata.degree.example.json) | Ví dụ bằng tốt nghiệp (có bảng điểm mã hóa) |
| [`examples/metadata.work-experience.example.json`](examples/metadata.work-experience.example.json) | Ví dụ xác nhận kinh nghiệm làm việc |

Quy tắc:

- Metadata là **công khai** → lược đồ đặt `additionalProperties: false` để chặn việc lỡ thêm CCCD, GPA, salt hay khóa giải mã.
- Đổi lược đồ = đổi `schemaVersion`, cập nhật cả ví dụ, rồi chạy `pytest` trong `backend/` (test kiểm tra mọi ví dụ đều hợp lệ).
- Toàn bộ dữ liệu trong `examples/` là **dữ liệu giả lập**.
