# File mẫu cho buổi demo (DỮ LIỆU GIẢ)

Mọi file đều có watermark “DỮ LIỆU MẪU — KHÔNG CÓ GIÁ TRỊ PHÁP LÝ”. Người, mã số, CCCD đều là giả, khớp dữ liệu seed và test vector của dự án. Dùng cho kịch bản [docs/06](../../docs/06-kich-ban-demo.md) và đoạn video TC3 ([docs/bao-cao/bao-slide-va-kich-ban-video.md](../../docs/bao-cao/bao-slide-va-kich-ban-video.md)).

| File | Dùng ở bước | SHA-256 |
| --- | --- | --- |
| `bang-tot-nghiep.pdf` | Issuer Portal → “File bằng” | `0xe34e2648037d1760e079544a7571fbb672ebdd38fc71213bade6703426175007` |
| `bang-diem.pdf` | Issuer Portal → “File bảng điểm” (được mã hóa AES-GCM trước khi upload) | `0xe239da8052516d8efecafd3b991b2aaac6ed947ae48be56ca842ca69cb30cf6a` |
| `xac-nhan-kinh-nghiem.pdf` | Công ty ABC phát hành “Xác nhận kinh nghiệm” | `0xf5ef978a2922cbe5653c8fecf3d7034b44475807d5ccf3b6c010212511c86e7e` |
| `bang-tot-nghiep-da-sua.pdf` | Verifier → kéo-thả để chứng minh phát hiện giả mạo (xếp loại “Khá” bị sửa thành “Giỏi”) | `0x7a03252a60e6d3878e5a76484acce1472d879723fc47483d6d296acc75db2dc1` |

## Dữ liệu nhập vào form Issuer Portal (khớp nội dung file)

| Trường | Bằng tốt nghiệp | Xác nhận kinh nghiệm |
| --- | --- | --- |
| Họ tên người nhận | Nguyễn Văn A | Nguyễn Văn A |
| Số CCCD | `079205001234` | `079205001234` |
| Loại | Bằng tốt nghiệp | Xác nhận kinh nghiệm làm việc |
| Tên văn bằng | Bằng Kỹ sư Hệ thống thông tin | Xác nhận kinh nghiệm: Thực tập sinh Blockchain Developer |
| Số hiệu | `UIT-2026-HTTT-DEMO01` (đổi hậu tố nếu đã dùng trên Sepolia) | `ABC-2026-WE-DEMO01` |
| Ngành / Năm tốt nghiệp | Hệ thống thông tin / 2026 | — |
| Vị trí / Thời gian | — | Thực tập sinh Blockchain Developer / 01/06/2026 → 30/09/2026 |
| GPA | `3.45` thang 4 | — |

Khi Verifier đối chiếu: nhập CCCD `079205001234` → **Khớp**; nhập `079205001235` → **Không khớp**.

## Tạo lại file

```bash
pip install reportlab
python shared/demo/make_demo_pdfs.py shared/demo   # Windows (dùng font Times New Roman có sẵn)
```

Script dùng chế độ `invariant` của reportlab nên chạy lại cho ra **đúng cùng byte** → SHA-256 ở bảng trên không đổi.
