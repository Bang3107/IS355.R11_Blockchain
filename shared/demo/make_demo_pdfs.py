"""Tạo 4 file PDF mẫu (DỮ LIỆU GIẢ) cho demo VeriCred. Chạy: python make_demo_pdfs.py <thư_mục_ra>"""

import sys
from pathlib import Path

from reportlab.lib.colors import Color, black, HexColor
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

pdfmetrics.registerFont(TTFont("TNR", "C:/Windows/Fonts/times.ttf"))
pdfmetrics.registerFont(TTFont("TNR-B", "C:/Windows/Fonts/timesbd.ttf"))

OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)
NAVY = HexColor("#1e3a8a")
WATERMARK = "DỮ LIỆU MẪU — KHÔNG CÓ GIÁ TRỊ PHÁP LÝ"


def new(name, size):
    c = canvas.Canvas(str(OUT / name), pagesize=size, invariant=1)
    c.setTitle(name)
    c.setAuthor("VeriCred demo (dữ liệu giả)")
    c.setCreator("VeriCred")
    return c


def watermark(c, w, h):
    size = 34 if w > h else 23  # khổ dọc hẹp hơn → chữ nhỏ hơn để không bị cắt
    c.saveState()
    c.setFillColor(Color(0.85, 0.1, 0.1, alpha=0.18))
    c.setFont("TNR-B", size)
    c.translate(w / 2, h / 2)
    c.rotate(28)
    c.drawCentredString(0, 0, WATERMARK)
    c.restoreState()


def footer(c, w, text, y=22):
    c.setFont("TNR", 10)
    c.setFillColor(HexColor("#555555"))
    c.drawCentredString(w / 2, y, text)
    c.setFillColor(black)


def diploma(name, rank):
    w, h = landscape(A4)
    c = new(name, (w, h))
    c.setStrokeColor(NAVY)
    c.setLineWidth(3)
    c.rect(24, 24, w - 48, h - 48)
    c.setLineWidth(1)
    c.rect(32, 32, w - 64, h - 64)

    c.setFont("TNR-B", 14)
    c.drawCentredString(w / 2, h - 70, "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM")
    c.setFont("TNR", 13)
    c.drawCentredString(w / 2, h - 88, "Độc lập – Tự do – Hạnh phúc")
    c.setFont("TNR", 13)
    c.drawCentredString(w / 2, h - 125, "TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN (dữ liệu minh họa cho đồ án)")
    c.setFillColor(NAVY)
    c.setFont("TNR-B", 34)
    c.drawCentredString(w / 2, h - 175, "BẰNG KỸ SƯ")
    c.setFillColor(black)
    c.setFont("TNR", 15)
    c.drawCentredString(w / 2, h - 205, "Ngành: Hệ thống thông tin")

    rows = [
        ("Cấp cho:", "Nguyễn Văn A"),
        ("Ngày sinh:", "01/01/2005"),
        ("Năm tốt nghiệp:", "2026"),
        ("Xếp loại tốt nghiệp:", rank),
        ("Hình thức đào tạo:", "Chính quy"),
        ("Số hiệu văn bằng:", "UIT-2026-HTTT-DEMO01"),
    ]
    y = h - 250
    for label, value in rows:
        c.setFont("TNR", 15)
        c.drawString(w / 2 - 190, y, label)
        c.setFont("TNR-B", 15)
        c.drawString(w / 2 + 10, y, value)
        y -= 26
    c.setFont("TNR", 13)
    c.drawString(w - 290, 95, "TP. Hồ Chí Minh, ngày 30 tháng 6 năm 2026")
    watermark(c, w, h)
    footer(c, w, "Tệp mẫu của đồ án IS355 — VeriCred. Không phải văn bằng thật.", y=42)
    c.showPage()
    c.save()


def transcript():
    w, h = A4
    c = new("bang-diem.pdf", (w, h))
    c.setFont("TNR-B", 13)
    c.drawCentredString(w / 2, h - 60, "TRƯỜNG ĐẠI HỌC CÔNG NGHỆ THÔNG TIN (dữ liệu minh họa)")
    c.setFillColor(NAVY)
    c.setFont("TNR-B", 22)
    c.drawCentredString(w / 2, h - 95, "BẢNG ĐIỂM TOÀN KHÓA")
    c.setFillColor(black)
    c.setFont("TNR", 12)
    info = [
        "Họ và tên: Nguyễn Văn A          Mã số sinh viên: 23520000 (giả)",
        "Ngành: Hệ thống thông tin        Khóa: 2022–2026        Số hiệu văn bằng: UIT-2026-HTTT-DEMO01",
    ]
    y = h - 130
    for line in info:
        c.drawString(50, y, line)
        y -= 18

    courses = [
        ("IT001", "Nhập môn lập trình", 4, 8.5, "A"),
        ("IT002", "Lập trình hướng đối tượng", 4, 8.0, "B+"),
        ("IT003", "Cấu trúc dữ liệu và giải thuật", 4, 9.0, "A"),
        ("IS201", "Phân tích thiết kế hệ thống thông tin", 4, 8.5, "A"),
        ("IS210", "Cơ sở dữ liệu", 4, 7.5, "B"),
        ("IS336", "Hoạch định nguồn lực doanh nghiệp", 3, 8.0, "B+"),
        ("IS355", "Công nghệ Blockchain và ứng dụng", 4, 9.5, "A+"),
        ("NT106", "Lập trình mạng căn bản", 3, 7.0, "B"),
        ("MA006", "Giải tích", 4, 8.0, "B+"),
        ("SE104", "Nhập môn công nghệ phần mềm", 4, 8.5, "A"),
        ("IS403", "Khóa luận tốt nghiệp", 10, 9.0, "A"),
    ]
    y -= 12
    cols = [50, 110, 400, 450, 510]
    c.setFont("TNR-B", 12)
    for x, head in zip(cols, ["Mã HP", "Tên học phần", "Số TC", "Điểm", "Điểm chữ"]):
        c.drawString(x, y, head)
    c.line(45, y - 6, w - 45, y - 6)
    y -= 24
    c.setFont("TNR", 12)
    for code, title, credits, score, letter in courses:
        for x, val in zip(cols, [code, title, str(credits), f"{score:.1f}", letter]):
            c.drawString(x, y, val)
        y -= 20
    c.line(45, y + 8, w - 45, y + 8)
    y -= 14
    c.setFont("TNR-B", 13)
    c.drawString(50, y, "Tổng số tín chỉ tích lũy: 140")
    c.drawString(50, y - 22, "Điểm trung bình tích lũy (GPA): 3.45 / 4")
    c.drawString(50, y - 44, "Xếp loại tốt nghiệp: Khá")
    watermark(c, w, h)
    footer(c, w, "Tệp mẫu của đồ án IS355 — VeriCred. Bảng điểm này sẽ được MÃ HÓA AES-GCM trước khi upload IPFS.")
    c.showPage()
    c.save()


def work_experience():
    w, h = A4
    c = new("xac-nhan-kinh-nghiem.pdf", (w, h))
    c.setFont("TNR-B", 13)
    c.drawCentredString(w / 2, h - 55, "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM")
    c.setFont("TNR", 12)
    c.drawCentredString(w / 2, h - 72, "Độc lập – Tự do – Hạnh phúc")
    c.setFont("TNR-B", 13)
    c.drawString(50, h - 110, "CÔNG TY TNHH ABC (doanh nghiệp giả định)")
    c.setFont("TNR", 12)
    c.drawString(50, h - 127, "Địa chỉ: 123 Đường Mẫu, TP. Hồ Chí Minh")
    c.setFillColor(NAVY)
    c.setFont("TNR-B", 22)
    c.drawCentredString(w / 2, h - 175, "GIẤY XÁC NHẬN KINH NGHIỆM LÀM VIỆC")
    c.setFillColor(black)
    c.setFont("TNR", 13)
    lines = [
        "Công ty TNHH ABC xác nhận:",
        "Ông/Bà: Nguyễn Văn A",
        "Đã làm việc tại công ty với vị trí: Thực tập sinh Blockchain Developer",
        "Phòng ban: Phòng R&D",
        "Thời gian: từ 01/06/2026 đến 30/09/2026",
        "Trong thời gian làm việc, nhân sự hoàn thành tốt nhiệm vụ được giao,",
        "tham gia phát triển hợp đồng thông minh và tích hợp IPFS.",
        "Số hiệu xác nhận: ABC-2026-WE-DEMO01",
    ]
    y = h - 225
    for line in lines:
        c.drawString(70, y, line)
        y -= 24
    c.drawRightString(w - 60, y - 30, "TP. Hồ Chí Minh, ngày 01 tháng 10 năm 2026")
    c.setFont("TNR-B", 13)
    c.drawRightString(w - 110, y - 52, "ĐẠI DIỆN CÔNG TY (mẫu)")
    watermark(c, w, h)
    footer(c, w, "Tệp mẫu của đồ án IS355 — VeriCred. Không phải giấy xác nhận thật.")
    c.showPage()
    c.save()


diploma("bang-tot-nghiep.pdf", "Khá")
diploma("bang-tot-nghiep-da-sua.pdf", "Giỏi")
transcript()
work_experience()
print("OK")
