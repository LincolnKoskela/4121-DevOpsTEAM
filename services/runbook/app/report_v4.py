import hmac
from io import BytesIO
from pathlib import Path
from datetime import datetime, timezone
from html import escape

from fastapi import FastAPI, HTTPException, Header
from fastapi.responses import Response

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    LongTable,
    CondPageBreak,
    TableStyle,
)

app = FastAPI(
    title="CloudOps Report Service",
    docs_url=None,
    redoc_url=None,
    openapi_url=None
)

NAVY = colors.HexColor("#122A46")
BLUE = colors.HexColor("#2563EB")
GREEN = colors.HexColor("#15803D")
GRAY = colors.HexColor("#64748B")
LIGHT = colors.HexColor("#F1F5F9")

styles = getSampleStyleSheet()

styles.add(ParagraphStyle(
    name="ReportHeading",
    fontName="Helvetica-Bold",
    fontSize=23,
    leading=28,
    textColor=NAVY,
    spaceAfter=12
))

styles.add(ParagraphStyle(
    name="ReportSection",
    fontName="Helvetica-Bold",
    fontSize=13,
    leading=18,
    textColor=NAVY,
    spaceBefore=16,
    keepWithNext=True,
    spaceAfter=10
))

styles.add(ParagraphStyle(
    name="ReportBody",
    fontSize=9,
    leading=14,
    spaceAfter=6,
    splitLongWords=True
))

styles.add(ParagraphStyle(
    name="TableHeader",
    fontName="Helvetica-Bold",
    fontSize=9,
    leading=13,
    textColor=colors.white
))


def safe(value):
    if value is None or value == "":
        return "Not documented"

    return escape(str(value))


def paragraph(value):
    return Paragraph(safe(value), styles["ReportBody"])


def format_time(value):
    if not value:
        return "Not recorded"

    try:
        parsed = datetime.fromisoformat(
            str(value).replace("Z", "+00:00")
        )

        if parsed.tzinfo is None:
            return str(value)

        return parsed.astimezone(timezone.utc).strftime(
            "%b %d, %Y %H:%M:%S UTC"
        )

    except ValueError:
        return str(value)


def section(title):
    return Paragraph(
        safe(title),
        styles["ReportSection"]
    )


def report_table(headers, rows, widths):
    data = [[
        Paragraph(safe(h), styles["TableHeader"])
        for h in headers
    ]]

    data.extend([
        [paragraph(cell) for cell in row]
        for row in rows
    ])

    table = LongTable(
        data,
        colWidths=widths,
        repeatRows=1,
        hAlign="LEFT"
    )

    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1),
         [colors.white, LIGHT]),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("LINEBELOW", (0, 0), (-1, 0), 1, BLUE),
        ("LINEBELOW", (0, -1), (-1, -1),
         0.5, colors.lightgrey),
    ]))

    return table


def page_layout(canvas, document):
    width, height = letter

    canvas.setFillColor(NAVY)
    canvas.rect(
        0, height - 46, width, 46,
        fill=1, stroke=0
    )

    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 15)

    canvas.drawString(
        40, height - 29,
        "CloudOps Control Tower"
    )

    canvas.setStrokeColor(colors.lightgrey)
    canvas.line(40, 40, width - 40, 40)

    canvas.setFillColor(GRAY)
    canvas.setFont("Helvetica", 8)

    canvas.drawString(
        40, 26,
        "Incident Command | Internal Report"
    )

    canvas.drawRightString(
        width - 40, 26,
        f"Page {document.page}"
    )


def audit_description(event):
    action = event.get("action", "")
    details = event.get("details") or {}

    if action in (
        "incident.status_changed",
        "incident.reopened"
    ):
        return (
            f"{details.get('previous_status', '')}"
            f" -> {details.get('new_status', '')}"
        )

    if action == "incident.responder_assigned":
        return (
            f"{details.get('assigned_username', '')} "
            f"({details.get('assigned_role', '')})"
        )

    if action == "incident.responder_reassigned":
        return (
            f"{details.get('previous_username', '')}"
            f" -> {details.get('assigned_username', '')}"
        )

    if action == "incident.runbook_assigned":
        return str(details.get("template_key", ""))

    if action == "incident.runbook_step_updated":
        state = (
            "Completed"
            if details.get("completed") is True
            else "Reopened"
        )

        return f"Step {details.get('step_order')}: {state}"

    if action == "incident.created":
        return f"Priority: {details.get('priority', '')}"

    return event.get("outcome", "")


def generate_report(data):
    incident = data["incident"]
    review = data.get("review") or {}

    responders = data.get("responders", [])
    runbooks = data.get("runbooks", [])
    events = data.get("events", [])
    audits = data.get("audit_logs", [])

    all_steps = [
        step
        for runbook in runbooks
        for step in runbook.get("steps", [])
    ]

    total = len(all_steps)

    completed = sum(
        step.get("completed") is True
        for step in all_steps
    )

    progress = round(completed / total * 100) if total else 0

    final = incident.get("status") == "closed"

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        rightMargin=40,
        leftMargin=40,
        topMargin=65,
        bottomMargin=55,
        title="CloudOps Incident Report",
        author="Incident Command"
    )

    story = []

    story.append(Paragraph(
        "Incident Postmortem Report"
        if final
        else "Preliminary Incident Report",
        styles["ReportHeading"]
    ))

    story.append(Paragraph(
        safe(incident.get("title")),
        styles["Heading2"]
    ))

    story.append(paragraph(
        f"Incident ID: {incident.get('id')}"
    ))

    story.append(Spacer(1, 12))

    metrics = Table(
        [
            ["PRIORITY", "STATUS", "CHECKLIST"],
            [
                str(incident.get("priority", "N/A")),
                str(incident.get("status", "")).upper(),
                f"{progress}%"
            ]
        ],
        colWidths=[177, 177, 178]
    )

    metrics.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), LIGHT),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica"),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("TEXTCOLOR", (0, 0), (-1, 0), GRAY),
        ("TEXTCOLOR", (0, 1), (-1, 1), NAVY),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("FONTSIZE", (0, 1), (-1, 1), 18),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, -1), 11),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 11),
    ]))

    story.append(metrics)

    story.append(section("01 - Executive Summary"))

    story.append(paragraph(
        f"The incident is currently "
        f"{incident.get('status', 'unknown')}. "
        f"{len(responders)} personnel "
        f"{'assignment' if len(responders) == 1 else 'assignments'} and "
        f"{len(runbooks)} recovery "
        f"{'runbook' if len(runbooks) == 1 else 'runbooks'} are recorded. "
        f"{completed} of {total} checklist steps "
        f"have been marked complete."
    ))

    story.append(paragraph(
        "Checklist completion records user confirmation. "
        "It does not independently verify service restoration."
    ))

    story.append(section("02 - Incident Details"))

    story.append(report_table(
        ["Field", "Value"],
        [
            ["Declared by", incident.get("declared_by")],
            ["Declared at",
             format_time(incident.get("declared_at"))],
            ["Resolved at",
             format_time(incident.get("resolved_at"))],
            ["Escalated at",
             format_time(incident.get("escalation_sent_at"))],
            ["Description", incident.get("description")]
        ],
        [135, 397]
    ))

    story.append(section("03 - Incident Response Team"))

    if responders:
        story.append(report_table(
            ["Username", "Incident role", "Assigned at"],
            [
                [
                    r.get("user_name"),
                    r.get("role"),
                    format_time(r.get("assigned_at"))
                ]
                for r in responders
            ],
            [175, 150, 207]
        ))
    else:
        story.append(paragraph(
            "No personnel assignments recorded."
        ))

    story.append(CondPageBreak(120))
    story.append(section("04 - Recovery Runbook Activities"))

    for runbook in runbooks:
        steps = sorted(
            runbook.get("steps", []),
            key=lambda item: item.get("order", 0)
        )

        finished = sum(
            step.get("completed") is True
            for step in steps
        )

        story.append(Paragraph(
            safe(runbook.get("name")),
            styles["Heading3"]
        ))

        story.append(paragraph(
            f"{finished} of {len(steps)} steps completed"
        ))

        story.append(report_table(
            ["No.", "Recovery step", "Instructions", "Status"],
            [
                [
                    step.get("order"),
                    step.get("title"),
                    step.get("instructions"),
                    "Completed"
                    if step.get("completed") is True
                    else "Pending"
                ]
                for step in steps
            ],
            [35, 125, 287, 85]
        ))

        story.append(Spacer(1, 10))

    if not runbooks:
        story.append(paragraph("No runbooks assigned."))

    story.append(section("05 - Incident Activity History"))

    if audits:
        story.append(report_table(
            ["Timestamp (UTC)", "Actor", "Activity", "Details"],
            [
                [
                    format_time(event.get("created_at")),
                    event.get("actor_username") or "System",
                    str(event.get("action", ""))
                    .replace("incident.", "")
                    .replace("alert.", "Alert ")
                    .replace("_", " ")
                    .capitalize(),
                    audit_description(event)
                ]
                for event in audits
            ],
            [115, 105, 140, 172]
        ))

    else:
        story.append(paragraph(
            "No incident audit records available."
        ))

    if data.get("audit_truncated"):
        story.append(paragraph(
            "Report contains the 500 most recent audit events."
        ))

    story.append(section("06 - Monitoring and Alert Events"))

    if events:
        story.append(report_table(
            ["Received at", "Source", "Event", "Message"],
            [
                [
                    format_time(event.get("received_at")),
                    event.get("source"),
                    (event.get("payload") or {}).get("event"),
                    (event.get("payload") or {}).get("message")
                ]
                for event in events
            ],
            [115, 90, 130, 197]
        ))
    else:
        story.append(paragraph(
            "No linked monitoring alerts recorded."
        ))

    if data.get("events_truncated"):
        story.append(paragraph(
            "Report contains the 500 most recent alert events."
        ))

    story.append(section("07 - Investigation and Root Cause"))

    for label, key in [
        ("Business Impact", "business_impact"),
        ("Root Cause", "root_cause"),
        ("Resolution Summary", "resolution_summary")
    ]:
        story.append(Paragraph(label, styles["Heading3"]))
        story.append(paragraph(review.get(key)))

    story.append(section("08 - Lessons Learned and Follow-up"))

    for label, key in [
        ("Corrective and Preventive Actions", "corrective_actions"),
        ("Lessons Learned", "lessons_learned"),
        ("Follow-up Owner", "follow_up_owner"),
        ("Target Completion Date", "follow_up_deadline")
    ]:
        story.append(Paragraph(label, styles["Heading3"]))
        story.append(paragraph(review.get(key)))

    if review.get("updated_at"):
        story.append(paragraph(
            f"Review revision {review.get('revision')} "
            f"updated by {review.get('updated_by')} on "
            f"{format_time(review.get('updated_at'))}"
        ))

    story.append(Spacer(1, 15))

    story.append(paragraph(
        f"Generated: {format_time(datetime.now(timezone.utc))}"
    ))

    document.build(
        story,
        onFirstPage=page_layout,
        onLaterPages=page_layout
    )

    return buffer.getvalue()


@app.get("/health")
def health():
    return {"status": "ok", "service": "cloudops-report"}


@app.post("/report")
def report(
    data: dict,
    authorization: str = Header(default="")
):
    token = Path(
        "/run/secrets/report_token"
    ).read_text().strip()

    if not token or not hmac.compare_digest(
        authorization.encode(),
        f"Bearer {token}".encode()
    ):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized report request"
        )

    pdf = generate_report(data)

    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Cache-Control": "no-store"}
    )
