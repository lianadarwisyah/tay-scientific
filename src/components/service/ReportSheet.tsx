"use client";
import { useEffect, useRef } from "react";
import { REPORT_JOB_TYPES, REPORT_LETTERHEAD as L, longDate, shortDate, type ServiceJob } from "@/lib/serviceJobs";

/**
 * The printable service report: an exact copy of the Word form "SR V2.0".
 * Everything is measured in points (pt) from the Word PDF, on an A4 page with 0.5" side margins,
 * using Tahoma 8 pt. The font is bundled with the website and always used (public/fonts, Wine Tahoma: same letter
 * widths as Microsoft Tahoma), so the report looks and prints the same on every computer, tablet and phone.
 * Printing: always A4, the report's own margins (see globals.css), letterhead repeated on every page,
 * "SR V2.0" at the bottom of every page, and Section E filling the rest of page 1 like the Word form.
 */

/** Same order as the paper form */
const REPORT_WARRANTY_ORDER = ["Over warranty", "Maintenance contract", "Under warranty", "Non-TSI sales"];

const LINE = 9.66;                // one line of Tahoma 8 pt (Word "single" spacing), in pt
const GAP = 10.45;                // the empty line Word leaves after each section label / table
const RULE = "0.5pt solid #000";  // table lines, as in Word
const PAGE1_BOTTOM_PT = 795;      // Section E's box ends here on page 1 (just above "SR V2.0")
const PT = 4 / 3;                 // CSS px per pt

/** Word's ☒ / ☐ tick box, drawn (not a font character) so it is identical on every device. */
function Box({ on }: { on: boolean }) {
  return (
    <span aria-label={on ? "ticked" : "not ticked"} style={{ display: "inline-block", position: "relative", width: "7pt", height: "7pt", border: "0.45pt solid #000", verticalAlign: "-0.7pt", marginRight: "3.2pt", boxSizing: "border-box" }}>
      {on && (
        <svg viewBox="0 0 10 10" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden="true">
          <path d="M1.2 1.2 L8.8 8.8 M8.8 1.2 L1.2 8.8" stroke="#000" strokeWidth="0.75" />
        </svg>
      )}
    </span>
  );
}

/** Yellow "SECTION X" label followed by its title. */
function SectionLabel({ code, title, top = GAP, width = 70.6 }: { code: string; title: string; top?: number; width?: number }) {
  return (
    <div style={{ marginTop: `${top}pt`, display: "flex", alignItems: "center", height: `${LINE}pt` }}>
      <span style={{ display: "inline-block", width: `${width}pt`, height: "9pt", lineHeight: "9pt", background: "#FFC000", paddingLeft: "5.4pt", fontWeight: 700, boxSizing: "border-box" }}>{code}</span>
      <span style={{ marginLeft: "5.5pt" }}>{title}</span>
    </div>
  );
}

/** Letterhead: repeated at the top of every printed page (it is the table header). */
function Letterhead() {
  const line = { height: `${LINE}pt`, whiteSpace: "nowrap" as const };
  const link = { color: "#0563C1", textDecoration: "underline" };
  return (
    <div style={{ position: "relative", paddingTop: "35.4pt", height: "107.8pt", boxSizing: "border-box" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/report-logo.png" alt="" style={{ position: "absolute", left: 0, top: "36.5pt", width: "55.8pt", height: "55.8pt" }} />
      <div style={{ marginLeft: "64.9pt" }}>
        <p style={{ fontSize: "12pt", fontWeight: 700, lineHeight: "14.4pt", whiteSpace: "nowrap" }}>
          {L.name} <sup style={{ fontSize: "6.5pt", verticalAlign: "4.5pt", lineHeight: 0 }}>{L.regNo}</sup>
        </p>
        <p style={line}>[{L.hq.label}] {L.hq.address}</p>
        <p style={{ ...line, paddingLeft: "20.2pt" }}>Tel. No.: {L.hq.tel}</p>
        <p style={{ ...line, paddingLeft: "20.1pt" }}>Email: <span style={link}>{L.hq.email}</span></p>
        <p style={line}>[{L.branch.label}] {L.branch.address}</p>
        <p style={{ ...line, paddingLeft: "57.6pt" }}>Tel. No.: {L.branch.tel}</p>
        <p style={{ ...line, marginLeft: "-7.3pt" }}>Email: <span style={link}>{L.branch.email}</span></p>
      </div>
    </div>
  );
}

/** "7 October, 2026" (as written in Section I of the Word form) */
const declDate = (d: string | null | undefined) => {
  const s = longDate(d);
  return s ? s.replace(/ (\d{4})$/, ", $1") : "";
};

export default function ReportSheet({ j }: { j: ServiceJob }) {
  const sheetRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Section E's box runs to the bottom of page 1 (like the Word form), and the sheet is scaled down to fit small screens.
  useEffect(() => {
    const sheet = sheetRef.current, box = boxRef.current, wrap = wrapRef.current;
    if (!sheet || !box || !wrap) return;
    const fit = (forPrint: boolean) => {
      sheet.style.zoom = "1";
      box.style.minHeight = "0px";
      const top = box.getBoundingClientRect().top - sheet.getBoundingClientRect().top; // px from the top of page 1
      const room = PAGE1_BOTTOM_PT * PT - top;
      if (room > 0) box.style.minHeight = `${room}px`;
      if (!forPrint) {
        const scale = Math.min(1, wrap.clientWidth / sheet.offsetWidth);
        sheet.style.zoom = scale < 1 ? String(scale) : "1";
      }
    };
    const onScreen = () => fit(false);
    const onPrint = () => fit(true);
    fit(false);
    document.fonts?.ready.then(onScreen).catch(() => {});
    window.addEventListener("resize", onScreen);
    window.addEventListener("beforeprint", onPrint);
    window.addEventListener("afterprint", onScreen);
    return () => {
      window.removeEventListener("resize", onScreen);
      window.removeEventListener("beforeprint", onPrint);
      window.removeEventListener("afterprint", onScreen);
    };
  }, []);

  const otherType = !(REPORT_JOB_TYPES as readonly string[]).includes(j.service_type);
  const work = j.work_items.filter((w) => w.task || w.photos.length);
  const equipment = [
    { instrument: j.instrument, brand: j.brand, model: j.model, serial_number: j.serial_number },
    ...(j.extra_equipment ?? []).filter((e) => e.instrument || e.brand || e.model || e.serial_number),
  ];
  const eqCols = Math.max(3, equipment.length); // the Word form has 3 instrument columns
  const logs = j.time_logs.length ? j.time_logs : [null];

  const cell = { border: RULE, padding: "0 5.6pt", lineHeight: `${LINE}pt`, verticalAlign: "top" as const };
  const tickRow = { display: "grid", height: "11.2pt", lineHeight: "11.2pt", alignItems: "center" };

  return (
    <div ref={wrapRef} className="report-wrap">
      <article ref={sheetRef} className="report-sheet"
        style={{ fontFamily: '"Report Tahoma", Tahoma, Verdana, sans-serif', fontSize: "8pt", lineHeight: `${LINE}pt`, color: "#000" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><td style={{ padding: 0 }}><Letterhead /></td></tr></thead>
          {/* Print: keeps the space at the bottom of every page, where "SR V2.0" is printed */}
          <tfoot className="report-print-only-group"><tr><td style={{ padding: 0, height: "47pt" }} /></tr></tfoot>
          <tbody><tr><td style={{ padding: 0, verticalAlign: "top" }}>

            {/* Title and SR No. */}
            <div style={{ position: "relative", marginTop: "4.5pt", height: "43.45pt" }}>
              <p style={{ fontSize: "36pt", lineHeight: "43.45pt", fontWeight: 700, color: "#A6A6A6", whiteSpace: "nowrap", marginLeft: "0.8pt" }}>Service Report</p>
              <div style={{ position: "absolute", left: "369pt", top: "12.5pt", fontSize: "10pt", fontWeight: 700, lineHeight: "12.4pt", whiteSpace: "nowrap" }}>
                <p>SR No.: {j.sr_no}</p>
                <p>Issue Date: &nbsp;{longDate(j.report_date) || longDate(j.date_out)}</p>
              </div>
            </div>

            {/* A: Warranty */}
            <SectionLabel code="SECTION A" title="Warranty Status" top={1.45} />
            <div style={{ ...tickRow, marginTop: "10.64pt", gridTemplateColumns: "72pt 108.1pt 144pt 108pt 1fr" }}>
              <span><Box on={!!j.invoice_no} />Invoice</span>
              {REPORT_WARRANTY_ORDER.map((w) => <span key={w}><Box on={j.warranty === w} />{w.replace("Maintenance contract", "Maintenance Contract")}</span>)}
            </div>
            <p style={{ whiteSpace: "nowrap" }}>
              [Document No.: <span style={{ display: "inline-block", width: "104.5pt", borderBottom: "0.5pt solid #000", paddingLeft: "14.3pt", lineHeight: "8.6pt", boxSizing: "border-box" }}>{j.invoice_no ?? ""}</span>]
            </p>

            {/* B: Job type */}
            <SectionLabel code="SECTION B" title="Job Type" top={11.04} />
            <div style={{ ...tickRow, marginTop: "10.54pt", gridTemplateColumns: "180.1pt 144pt 108pt 1fr" }}>
              {REPORT_JOB_TYPES.map((t) => <span key={t}><Box on={j.service_type === t} />{t.replace("New unit installation", "New Unit Installation")}</span>)}
            </div>
            {otherType && j.service_type && <p><Box on />Other: {j.service_type}</p>}

            {/* C: Customer */}
            <SectionLabel code="SECTION C" title="Customer Details" top={10.3} />
            <table style={{ marginTop: "10.2pt", width: "524.6pt", borderCollapse: "collapse", tableLayout: "fixed" }}>
              <colgroup><col style={{ width: "85pt" }} /><col style={{ width: "13.7pt" }} /><col /></colgroup>
              <tbody>
                {([["Company Name", j.company.toUpperCase()], ["Delivery Address", (j.delivery_address ?? "").toUpperCase()],
                  ["Contact Person", (j.contact_person ?? "").toUpperCase()], ["Contact No.", j.company_phone ?? ""], ["Email", j.company_email ?? ""]] as const).map(([k, v]) => (
                  <tr key={k}>
                    <td style={{ ...cell, borderRight: "none" }}>{k}</td>
                    <td style={{ ...cell, borderLeft: "none", padding: "0 0 0 5.5pt" }}>:</td>
                    <td style={{ ...cell, whiteSpace: "pre-line" }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* D: Equipment */}
            <SectionLabel code="SECTION D" title="Equipment Details" top={10.34} />
            <table style={{ marginTop: "10.44pt", width: eqCols > 3 ? "524.6pt" : "423.4pt", borderCollapse: "collapse", tableLayout: "fixed" }}>
              <colgroup><col style={{ width: "127pt" }} />{Array.from({ length: eqCols }, (_, i) => <col key={i} />)}</colgroup>
              <tbody>
                {([["Equipment/Item Description", "instrument"], ["Brand", "brand"], ["Model", "model"], ["Serial Number", "serial_number"]] as const).map(([label, key]) => (
                  <tr key={key}>
                    <td style={{ ...cell, fontWeight: 700, whiteSpace: "nowrap" }}>{label}</td>
                    {Array.from({ length: eqCols }, (_, i) => {
                      const e = equipment[i];
                      return <td key={i} style={{ ...cell, textAlign: "center", padding: "0 2pt" }}>{e ? (key === "brand" ? e.brand.toUpperCase() : e[key] || "") : ""}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* E: Work. One box that runs to the bottom of page 1 and carries on to the next page (closed on both). */}
            <SectionLabel code="SECTION E" title="Work Description" top={10.44} />
            <div ref={boxRef} className="report-box" style={{ marginTop: "10.4pt", width: "524.6pt", border: RULE, padding: "0 5.6pt 19.3pt", boxSizing: "border-box" }}>
              <p>Work scope:</p>
              {work.map((w, i) => (
                <div key={i} style={{ breakInside: "avoid", paddingLeft: "12.5pt" }}>
                  <p style={{ display: "flex" }}>
                    <span style={{ width: "18pt", flexShrink: 0 }}>{i + 1}.</span>
                    <span>{w.task}{w.result ? ` – ${w.result.toUpperCase()}` : ""}{w.note ? ` (${w.note})` : ""}</span>
                  </p>
                  {w.photos.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", paddingLeft: "18pt" }}>
                      {w.photos.map((p) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={p} src={p} alt="" style={{ display: "block", objectFit: "contain", breakInside: "avoid",
                          // Word form sizes: one photo about 4 x 5.4 cm, several side by side about 3.2 x 4.3 cm each
                          ...(w.photos.length === 1 ? { maxHeight: "152pt", maxWidth: "114pt" } : { maxHeight: "122pt", maxWidth: "91pt" }) }} />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* F: Time */}
            <SectionLabel code="SECTION F" title="Working/Travelling Time" top={10.45} />
            <table style={{ marginTop: "10.45pt", width: "524.6pt", borderCollapse: "collapse", tableLayout: "fixed", textAlign: "center" }}>
              <colgroup>{[64.4, 64, 65.5, 71.9, 74.8, 71.2, 67.3, 45.5].map((w, i) => <col key={i} style={{ width: `${w}pt` }} />)}</colgroup>
              <thead>
                <tr>{["Date", "Start", "Stop", "Working Hours", "Travelling Hours", "Distance (km)", "Overnight stay", "GA/GW"].map((h) => (
                  <th key={h} style={{ ...cell, padding: 0, fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {logs.map((t, i) => (
                  <tr key={i}>
                    {[t ? shortDate(t.date) : " ", t?.start, t?.stop, t?.working_hours, t?.travel_hours, t?.distance, t?.overnight, t?.ga_gw].map((v, k) => (
                      <td key={k} style={{ ...cell, padding: 0 }}>{v || " "}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* G, H (left) and I (right): kept together on one page */}
            <div style={{ breakInside: "avoid", display: "flex", gap: "3.9pt" }}>
              <div style={{ width: "305.6pt" }}>
                <SectionLabel code="SECTION G" title="Service" top={10.34} />
                <p style={{ marginTop: "10.64pt" }}>The service job is completed. The customer was informed about any changes made.</p>
                <div style={{ display: "grid", gridTemplateColumns: "72pt 72.1pt 1fr", marginTop: "3.3pt" }}>
                  <span><Box on={j.job_completed === "yes"} />Yes</span><span><Box on={j.job_completed === "no"} />No</span><span><Box on={j.job_completed === "n/a"} />N/A</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "72pt 72.1pt 1fr", marginTop: "4.14pt" }}>
                  <span>The instrument is</span>
                  <span><Box on={j.repairable === "repairable"} />repairable</span>
                  <span><Box on={j.repairable === "non-repairable"} />non-repairable.</span>
                </div>
                <p style={{ marginTop: "8.04pt" }}>The service will continue on: {j.continue_on ?? ""}</p>
                <SectionLabel code="SECTION H" title="Recommendation" top={11.04} />
                <div style={{ marginTop: "10.4pt", border: RULE, padding: "0 5.6pt", minHeight: "49.3pt", whiteSpace: "pre-line", boxSizing: "border-box" }}>{j.recommendation}</div>
              </div>

              <div style={{ marginTop: "5.4pt", width: "213pt", height: "157.2pt", border: "0.75pt solid #000", padding: "0 0 0 7.9pt", boxSizing: "border-box" }}>
                <SectionLabel code="SECTION I" title="Declaration" top={4.4} width={57.9} />
                <div style={{ display: "grid", gridTemplateColumns: "107.4pt 1fr", marginTop: "11pt" }}>
                  {[
                    { who: "Service Engineer", name: (j.engineer_name || j.serviced_by || "").toUpperCase(), date: declDate(j.report_date) },
                    { who: "Customer Approval", name: (j.customer_approval_name ?? "").toUpperCase(), date: declDate(j.customer_approval_date) },
                  ].map((s) => (
                    <div key={s.who}>
                      <p>{s.who}</p>
                      <div style={{ marginTop: "3pt", width: "84.5pt", height: "46.8pt", border: "1.5pt solid #1F3864", borderRadius: "9pt", display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box",
                        fontFamily: "Arial, Helvetica, sans-serif", fontSize: "11pt", fontWeight: 700, fontStyle: "italic", color: "#D9D9D9" }}>Signature</div>
                      <p style={{ marginTop: "2.6pt", fontStyle: "italic", fontSize: "8.5pt", lineHeight: "10.8pt" }}>Name</p>
                      <p style={{ fontWeight: 700, textDecoration: "underline", minHeight: `${LINE}pt` }}>{s.name}</p>
                      <p style={{ marginTop: "10.7pt", fontStyle: "italic", fontSize: "8.5pt", lineHeight: "10.8pt" }}>Date</p>
                      <p style={{ fontWeight: 700, textDecoration: "underline", fontSize: "7pt", lineHeight: "8.4pt" }}>{s.date}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <p style={{ marginTop: "6pt", fontSize: "7pt", lineHeight: "8.4pt", fontStyle: "italic", color: "#C00000" }}>
              This is a computer-generated report by {L.name}. Only the customer&apos;s signature is required.
            </p>

          </td></tr></tbody>
        </table>

        {/* "SR V2.0": bottom right of every printed page (and at the end on screen) */}
        <p className="report-form-version" style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: "6.3pt", lineHeight: "7.6pt", fontWeight: 700, fontStyle: "italic", textAlign: "right" }}>{L.formVersion}</p>
      </article>
    </div>
  );
}
