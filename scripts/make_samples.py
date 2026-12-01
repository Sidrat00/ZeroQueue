import sys
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib import colors
out = sys.argv[1]
W,H = A4
# Biology notes: 12 pages, pages 4 and 9 have color diagrams, page 7 blank
c = canvas.Canvas(out+"/biology-chapter-1-notes.pdf", pagesize=A4)
c.setTitle("Biology Chapter 1 - Cell Structure Notes")
lorem = ("The cell is the basic structural and functional unit of all living organisms. "
 "Cells contain cytoplasm enclosed within a membrane, which holds many biomolecules such as proteins and nucleic acids. ")
for p in range(1,13):
    if p==7:
        c.showPage(); continue
    c.setFont("Helvetica-Bold", 18 if p==1 else 13)
    c.drawString(60, H-70, "Biology Chapter 1: Cell Structure" if p==1 else f"Chapter 1 - part {p}")
    c.setFont("Helvetica", 10.5)
    y = H-100
    for i in range(34 if p not in (4,9) else 14):
        c.drawString(60, y, (lorem*2)[i*3 % 60:][:92]); y -= 18
    if p in (4,9):
        c.setFillColor(colors.HexColor("#2e9d5b")); c.circle(W/2, 260, 120, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#f2c14e")); c.circle(W/2-30, 280, 45, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#d64545")); c.circle(W/2+60, 220, 18, fill=1, stroke=0)
        c.setFillColor(colors.black); c.drawString(W/2-60, 110, f"Figure {1 if p==4 else 2}: Plant cell diagram")
    c.setFont("Helvetica", 9); c.drawString(W/2-10, 30, str(p))
    c.showPage()
c.save()
# Certificate: 1 page color
c = canvas.Canvas(out+"/hsc-certificate.pdf", pagesize=A4)
c.setTitle("Certificate of Achievement")
c.setStrokeColor(colors.HexColor("#b08d2b")); c.setLineWidth(8); c.rect(30,30,W-60,H-60)
c.setFillColor(colors.HexColor("#0b5d4b")); c.setFont("Times-Bold", 34); c.drawCentredString(W/2, H-200, "Certificate of Achievement")
c.setFillColor(colors.black); c.setFont("Times-Roman", 16)
c.drawCentredString(W/2, H-260, "This certificate is awarded to"); c.setFont("Times-BoldItalic", 28); c.drawCentredString(W/2, H-310, "Nafisa Rahman")
c.setFont("Times-Roman", 14); c.drawCentredString(W/2, H-350, "for outstanding results in the Higher Secondary Certificate examination")
c.setFillColor(colors.HexColor("#c0392b")); c.circle(W/2, 220, 50, fill=1, stroke=0)
c.save()
