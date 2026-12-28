"""PDF report, drawn entirely from a stored assessment."""

import math
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.shapes import Drawing, Polygon, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..schemas import AssessmentRead, SolarRead

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
GREEN = colors.HexColor("#15803d")
PALE = colors.HexColor("#dcfce7")
GREY = colors.HexColor("#64748b")
WIDTH = A4[0] - 36 * mm


def indian(value: float) -> str:
    """Whole number with Indian digit grouping (12,34,567), as on the web page."""
    digits = f"{abs(value):.0f}"
    head, tail = digits[:-3], digits[-3:]
    groups = []
    while head:
        groups.insert(0, head[-2:])
        head = head[:-2]
    return ("-" if value < 0 else "") + ",".join([*groups, tail])


def _text(value: str) -> str:
    """Escape markup, and flag text the built-in PDF font cannot draw."""
    try:
        value.encode("cp1252")
    except UnicodeEncodeError:
        return "(contains characters this report cannot display)"
    return escape(value)


def _roof(points: list[tuple[float, float]]) -> Drawing:
    height = 150.0
    lat0 = sum(p[0] for p in points) / len(points)
    xs = [lng * math.cos(math.radians(lat0)) for _, lng in points]
    ys = [lat for lat, _ in points]
    span_x, span_y = max(xs) - min(xs), max(ys) - min(ys)
    scale = min((WIDTH - 40) / max(span_x, 1e-12), (height - 30) / max(span_y, 1e-12))
    left = (WIDTH - span_x * scale) / 2
    bottom = (height - span_y * scale) / 2
    flat = [v for x, y in zip(xs, ys) for v in (left + (x - min(xs)) * scale, bottom + (y - min(ys)) * scale)]
    drawing = Drawing(WIDTH, height)
    drawing.add(Polygon(flat, fillColor=PALE, strokeColor=GREEN, strokeWidth=1.5))
    drawing.add(String(4, height - 12, "North is up", fontSize=8, fillColor=GREY))
    return drawing


def _chart(monthly: list[float], label: str) -> Drawing:
    drawing = Drawing(WIDTH, 170)
    chart = VerticalBarChart()
    chart.x, chart.y, chart.width, chart.height = 35, 22, WIDTH - 45, 130
    chart.data = [monthly]
    chart.categoryAxis.categoryNames = MONTHS
    chart.valueAxis.valueMin = 0
    chart.bars[0].fillColor = GREEN
    chart.bars[0].strokeColor = None
    chart.categoryAxis.labels.fontSize = chart.valueAxis.labels.fontSize = 8
    drawing.add(chart)
    drawing.add(String(4, 159, label, fontSize=8, fillColor=GREY))
    return drawing


_BASE = getSampleStyleSheet()
BODY = ParagraphStyle("body", parent=_BASE["BodyText"], fontSize=9.5, leading=13)
HEADING = ParagraphStyle("heading", parent=_BASE["Heading2"], fontSize=13, textColor=GREEN, spaceBefore=10)
TITLE = ParagraphStyle("title", parent=_BASE["Title"], alignment=0, textColor=GREEN, spaceAfter=2)


def _table(rows: list[tuple[str, str]]) -> Table:
    t = Table([[Paragraph(f"<b>{k}</b>", BODY), Paragraph(v, BODY)] for k, v in rows],
              colWidths=[WIDTH * 0.36, WIDTH * 0.64])
    t.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#e2e8f0")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    return t


def _opening(a: AssessmentRead | SolarRead, subtitle: str, roof_rows: list[tuple[str, str]]) -> list:
    i = a.inputs
    return [
        Paragraph("AQUA-SCAN", TITLE),
        Paragraph(subtitle, BODY), Spacer(1, 6),
        _table([
            ("Assessment ID", str(a.id)),
            ("Report date", a.created_at.strftime("%d %B %Y")),
            ("Property", _text(i.property_name)),
            ("Location", _text(i.address)),
            ("Coordinates", f"{i.latitude:.6f}, {i.longitude:.6f}"),
        ]),
        KeepTogether([
            Paragraph("Roof (measured on the map)", HEADING),
            _table([
                ("Roof area", f"{a.roof_area_m2:,.1f} m²"),
                ("Material", _text(a.roof_material_label)),
                *roof_rows,
            ]),
            _roof([(p.lat, p.lng) for p in i.polygon]),
        ]),
    ]


def _notes(a: AssessmentRead | SolarRead) -> list:
    return [
        Paragraph("Methodology", HEADING),
        *[Paragraph(f"• {escape(line)}", BODY) for line in a.methodology],
        Paragraph("Assumptions and limitations", HEADING),
        *[Paragraph(f"• {escape(line)}", BODY) for line in a.assumptions],
    ]


def _render(story: list, title: str) -> bytes:
    def footer(canvas, doc):
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(GREY)
        canvas.drawString(18 * mm, 10 * mm, "AQUA-SCAN | Weather data by Open-Meteo.com (CC BY 4.0)")
        canvas.drawRightString(A4[0] - 18 * mm, 10 * mm, f"Page {doc.page}")

    buffer = BytesIO()
    SimpleDocTemplate(
        buffer, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=18 * mm,
        title=title, author="AQUA-SCAN",
    ).build(story, onFirstPage=footer, onLaterPages=footer)
    return buffer.getvalue()


def build_pdf(a: AssessmentRead) -> bytes:
    i, rain = a.inputs, a.rainfall
    if a.tank is None:
        tank_rows = [("Recommendation", "Not calculated. Missing: " + ", ".join(a.tank_missing_inputs))]
    else:
        pick = a.tank.recommended
        tank_rows = [
            ("Indicative tank size", f"{indian(pick.capacity_litres)} litres" if pick else "No suitable size"),
            ("Basis", escape(a.tank.explanation)),
        ]
        if pick:
            tank_rows.append(("Simulated supply", f"{indian(pick.annual_supply_litres)} litres per year"))
    if a.annual_savings is None:
        saving = "Not calculated. Missing: " + ", ".join(a.savings_missing_inputs)
    else:
        saving = f"INR {indian(a.annual_savings)} per year at INR {i.tariff_per_kl:,.2f} per 1,000 litres"

    return _render([
        *_opening(a, "Rooftop rainwater harvesting assessment", [("Runoff coefficient", f"{i.runoff_coefficient:g}")]),
        KeepTogether([
            Paragraph("Rainfall (external data)", HEADING),
            _table([
                ("Source", rain.source),
                ("Period", f"{rain.start_year} to {rain.end_year} ({len(rain.years_used)} years used)"),
                ("Average annual rainfall", f"{indian(rain.annual_mm)} mm"),
            ]),
            Spacer(1, 6), _chart(rain.monthly_mm, "Average rainfall (mm)"),
        ]),
        KeepTogether([
            Paragraph("Harvesting potential (calculated estimate)", HEADING),
            _table([
                ("Rain falling on the roof", f"{indian(a.theoretical_litres)} litres per year"),
                ("Harvestable water", f"<b>{indian(a.harvestable_litres)} litres per year</b>"),
            ]),
        ]),
        KeepTogether([Paragraph("Storage tank (calculated estimate)", HEADING), _table(tank_rows)]),
        KeepTogether([Paragraph("Potential savings (calculated estimate)", HEADING), _table([("Savings", saving)])]),
        *_notes(a),
    ], "AQUA-SCAN rainwater assessment")


def build_solar_pdf(a: SolarRead) -> bytes:
    sun, pick = a.sunlight, a.suggested
    rows = [
        ("Sunlight source", f"{sun.source}, {sun.start_year} to {sun.end_year}"),
        ("Average sunlight", f"{indian(sun.annual_kwh_m2)} kWh per m² per year"),
        ("Usable roof", f"{a.usable_area_m2:,.1f} m² ({a.inputs.usable_roof_pct:g}% of the roof)"),
        ("Most the roof could hold", f"{a.max_capacity_kwp:,.1f} kWp, about "
                                     f"<b>{indian(a.max_annual_kwh)} kWh per year</b>"),
    ]
    if pick:
        rows.append(("Suggested size for your use", f"{pick.capacity_kwp:,.1f} kWp, about "
                     f"{indian(pick.annual_kwh)} kWh per year, covering {pick.use_covered_pct:.0f}% of use"))
    if a.annual_savings is not None:
        rows.append(("Potential savings", f"INR {indian(a.annual_savings)} per year"))
    if a.estimated_cost is not None:
        rows.append(("Cost at your price", f"INR {indian(a.estimated_cost)}"))
    if a.payback_years is not None:
        rows.append(("Simple payback", f"{a.payback_years:.1f} years"))
    if a.missing_inputs:
        rows.append(("Not provided", ", ".join(a.missing_inputs)))
    return _render([
        *_opening(a, "Rooftop solar assessment", []),
        PageBreak(),
        Paragraph("Rooftop solar (calculated estimate)", HEADING), _table(rows), Spacer(1, 6),
        _chart(a.max_monthly_kwh, "Estimated output with the usable roof filled (kWh)"),
        *_notes(a),
    ], "AQUA-SCAN solar assessment")
