/* eslint-disable react-refresh/only-export-components -- print-only helper, never hot-reloaded as a page */
import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { formatEngine, formatFrame, formatPhone } from "@/lib/saleFormFormat";
import {
  ACCESSORY_KEYS,
  ACCESSORY_LABELS,
  accessoryTotal,
  saleTotal,
  formatRupees,
  type SaleForm,
} from "@/types/saleForm.types";

/**
 * Prints a sale form laid out like the paper "TSANGPOOL HONDA" application:
 * numbered rows 1–25 with each value on a ruled line, accessories and membership down
 * the right. It renders into a hidden iframe so the app's own page (headers,
 * buttons) never ends up on the sheet, then opens the browser's print dialog —
 * choose "Save as PDF" there to get a file.
 */

const CSS = `
@page { size: A4; margin: 8mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 8.5pt; color: #000; }
.sheet { border: 1.2px solid #000; }
.head { text-align: center; padding: 2mm 0 1mm; }
.title { font-size: 15pt; font-weight: 700; letter-spacing: .5px; }
.meta { display: flex; justify-content: space-between; padding: 1mm 4mm; font-weight: 700; font-size: 9.5pt; }
.meta span.fill { border-bottom: 1px dotted #000; padding: 0 2mm; font-weight: 600; }
.note { text-align: center; font-size: 7.5pt; padding-bottom: 1.5mm; letter-spacing: .4px; }
.grid { display: grid; grid-template-columns: 1fr 64mm; border-top: 1.2px solid #000; }
.rows { border-right: 1.2px solid #000; }
.row { display: flex; align-items: stretch; border-bottom: 1px solid #000; min-height: 8.2mm; }
.row:last-child { border-bottom: 0; }
.sn { width: 6mm; border-right: 1px solid #000; display: flex; align-items: center; justify-content: center; font-size: 7pt; }
.lbl { width: 33mm; border-right: 1px solid #000; padding: 0 1.5mm; display: flex; flex-direction: column; justify-content: center; font-weight: 700; font-size: 7.5pt; }
.val { flex: 1; display: flex; align-items: center; gap: 2mm; padding: 0 1mm; min-width: 0; }
.grp { display: flex; align-items: center; gap: 1mm; min-width: 0; }
.grp small { font-size: 6.5pt; font-weight: 700; }
.line { min-width: 0; min-height: 5.6mm; border-bottom: 1px dotted #000; padding: 0 1mm; line-height: 5.6mm; font-size: 9.5pt; font-weight: 600; letter-spacing: .3px; white-space: nowrap; overflow: hidden; }
.tick { display: inline-flex; align-items: center; justify-content: center; width: 3.6mm; height: 3.6mm; border: .8px solid #000; font-size: 8pt; line-height: 1; margin-right: 1.2mm; font-weight: 700; }
.tl { display: flex; align-items: center; height: 4mm; }
.side > div { border-bottom: 1px solid #000; }
.side > div:last-child { border-bottom: 0; }
.srow { display: flex; align-items: center; justify-content: space-between; padding: .6mm 2mm; font-weight: 700; font-size: 7.5pt; min-height: 5.6mm; }
.srow .price { font-weight: 600; font-size: 8pt; }
.srow .pv { display: inline-block; min-width: 14mm; text-align: right; border-bottom: 1px dotted #000; margin-right: 1.5mm; font-weight: 600; font-size: 8pt; min-height: 3.6mm; line-height: 3.6mm; }
.srow.total { background: #f2f2f2; }
.brk { display: block; margin-top: .6mm; font-weight: 400; font-size: 6.5pt; color: #333; }
.srow .plan { display: block; font-weight: 600; font-size: 6.5pt; color: #333; }
.shead { text-align: center; font-weight: 700; font-size: 8pt; padding: 1mm 0; border-bottom: 1px solid #000; }
.fld { padding: 1mm 2mm; font-weight: 700; font-size: 7.5pt; }
.fld .v { display: block; margin-top: .5mm; font-weight: 600; font-size: 9pt; min-height: 5mm; border-bottom: 1px dotted #000; }
.sig { min-height: 17mm; padding: 1mm 2mm; font-weight: 700; font-size: 7.5pt; }
.sig .v { display: block; margin-top: 1mm; font-weight: 600; font-size: 8pt; }
.foot { display: flex; justify-content: space-between; padding: 1mm 2mm; font-size: 6.5pt; color: #444; border-top: 1px solid #000; }
`;

/** A ruled line carrying the value; `n` is only its share of the row's width. */
const Boxes = ({ value, n }: { value?: string; n: number }) => (
  <div className='line' style={{ flex: n }}>
    {(value ?? "").toUpperCase()}
  </div>
);

const Tick = ({ on }: { on?: boolean }) => <span className='tick'>{on ? "✓" : ""}</span>;

const Row = ({ sn, label, children }: { sn?: number; label: ReactNode; children: ReactNode }) => (
  <div className='row'>
    <div className='sn'>{sn ?? ""}</div>
    <div className='lbl'>{label}</div>
    <div className='val'>{children}</div>
  </div>
);

const Ticks = ({ options, value }: { options: string[]; value: string }) => (
  <>
    {options.map((o) => (
      <span key={o} className='tl'>
        <Tick on={value.toUpperCase() === o} />
        {o}
      </span>
    ))}
  </>
);

const dmySlashed = (iso?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? `${m[3]} / ${m[2]} / ${m[1]}` : "";
};

const PaperForm = ({ f }: { f: SaleForm }) => {
  const c = f.customer;
  const v = f.vehicle;
  const branchName = typeof f.branch === "object" ? f.branch.branchName : "";
  const extras = (f.extra_accessories ?? []).filter((a) => a.name || a.price);
  const total = accessoryTotal([
    ...ACCESSORY_KEYS.filter((k) => f.accessories?.[k]).map((k) => ({ price: f.accessory_prices?.[k] ?? "" })),
    ...extras,
  ]);
  const plansTotal = (f.vas_plans ?? [])
    .filter((p) => f.membership?.[p.key])
    .reduce((sum, p) => sum + (p.price || 0), 0);
  const signedByOtp = f.customerOtp?.verifiedAt
    ? `Verified by OTP on ${new Date(f.customerOtp.verifiedAt).toLocaleString("en-IN")}${
        f.customerOtp.verifiedPhone ? ` (+91 ${f.customerOtp.verifiedPhone})` : ""
      }`
    : "";

  return (
    <div className='sheet'>
      <div className='head'>
        <div className='title'>TSANGPOOL HONDA</div>
      </div>
      <div className='meta'>
        <div>
          APLN NO:- <span className='fill'>{f.application.application_no}</span>
        </div>
        <div>
          DATE :- <span className='fill'>{dmySlashed(f.application.date)}</span>
        </div>
      </div>
      <div className='note'>TO BE FILLED IN BLOCK LETTER ONLY</div>

      <div className='grid'>
        <div className='rows'>
          <Row sn={1} label={<Ticks options={["MR", "MRS", "MISS"]} value={c.title} />}>
            <Boxes value={c.name} n={26} />
          </Row>
          <Row sn={2} label={<Ticks options={["S/O", "W/O", "D/O"]} value={c.relation_type} />}>
            <Boxes value={c.relation_name} n={26} />
          </Row>
          <Row sn={3} label='MODEL'>
            <div className='grp'>
              <Boxes value={v.model} n={8} />
            </div>
            <div className='grp'>
              <small>TYPE</small>
              <Boxes value={v.type} n={6} />
            </div>
            <div className='grp'>
              <small>COLOUR</small>
              <Boxes value={v.colour} n={6} />
            </div>
            <div className='grp'>
              <small>CC</small>
              <Boxes value={v.cc} n={3} />
            </div>
          </Row>
          <Row sn={4} label='*VILL/TOWN'>
            <Boxes value={c.village_town} n={26} />
          </Row>
          <Row sn={5} label='*POST OFFICE'>
            <Boxes value={c.post_office} n={26} />
          </Row>
          <Row label='POLICE STATION'>
            <Boxes value={c.police_station} n={26} />
          </Row>
          <Row sn={6} label='*DISTRICT'>
            <Boxes value={c.district} n={26} />
          </Row>
          <Row sn={7} label='*PIN CODE'>
            <Boxes value={c.pin_code} n={6} />
          </Row>
          <Row sn={8} label='*MOBILE NO'>
            <Boxes value={formatPhone(c.mobile_no)} n={10} />
          </Row>
          <Row sn={9} label='*DATE OF BIRTH'>
            <Boxes value={dmySlashed(c.date_of_birth)} n={12} />
          </Row>
          <Row sn={10} label='KEY NO'>
            <Boxes value={v.key_no} n={10} />
          </Row>
          <Row sn={11} label='BATT NO'>
            <Boxes value={v.battery_no} n={14} />
          </Row>
          <Row sn={12} label='BOOKLET NO'>
            <Boxes value={v.booklet_no} n={10} />
          </Row>
          <Row sn={13} label='PRICE (EX.SHOWROOM)'>
            <Boxes value={v.ex_showroom_price} n={7} />
          </Row>
          <Row sn={14} label='INSURANCE'>
            <span className='tl'>
              <Tick on={f.insurance.insurance_1_plus_5_year} />
              1+5 Yr
            </span>
          </Row>
          <Row sn={15} label='INSURANCE'>
            <span className='tl'>
              <Tick on={f.insurance.insurance_5_year} />5 Yr
            </span>
            {f.insurance.insurance_price && (
              <span className='v'>{formatRupees(Number(f.insurance.insurance_price))}</span>
            )}
          </Row>
          <Row sn={16} label='REGISTRATION'>
            <span className='tl'>
              <Tick on={f.registration.registration} />
              YES
            </span>
            {f.registration.registration_price && (
              <span className='v'>{formatRupees(Number(f.registration.registration_price))}</span>
            )}
          </Row>
          <Row sn={17} label='FRAME NO'>
            <Boxes value={formatFrame(v.frame_no)} n={17} />
          </Row>
          <Row sn={18} label='ENG NO'>
            <Boxes value={formatEngine(v.engine_no)} n={15} />
          </Row>
          <Row sn={19} label='*NOMINEE'>
            <Boxes value={f.nominee.name} n={26} />
          </Row>
          <Row sn={20} label='*RELATION'>
            <Boxes value={f.nominee.relation} n={26} />
          </Row>
          <Row sn={21} label='FINANCE/ CASH'>
            <Boxes value={f.finance.finance_or_cash} n={10} />
          </Row>
          <Row sn={22} label='PDI'>
            <Boxes value={f.verification.pdi} n={20} />
          </Row>
          <Row sn={23} label="EXECUTIVE'S NAME">
            <Boxes value={f.verification.executive_name} n={26} />
          </Row>
          <Row sn={24} label='CONSENT FOR R.S.A'>
            <span className='tl'>
              <Tick on={f.verification.rsa_consent} />
              YES
            </span>
            <span className='tl'>
              <Tick />
              NO
            </span>
          </Row>
          <Row sn={25} label='MODE OF PAYMENT'>
            <Boxes value={f.finance.mode_of_payment} n={20} />
          </Row>
        </div>

        <div className='side'>
          <div>
            {(
              [
                ["EW", "ew"],
                ["AMC", "amc"],
                ["JOY CLUB", "joy_club"],
                ["RSA", "rsa"],
              ] as const
            ).map(([label, key]) => {
              const on = f.membership[key];
              // The plan Sales picked for a ticked box: name and term under the
              // label, price beside the tick (same pattern as the accessories).
              const plan = on ? f.vas_plans?.find((p) => p.key === key) : undefined;
              return (
                <div key={label} className='srow'>
                  <span>
                    {label}
                    {plan && (
                      <span className='plan'>
                        {plan.name} · {plan.years} yr
                      </span>
                    )}
                  </span>
                  <span style={{ display: "flex", alignItems: "center" }}>
                    {plan && (
                      <span className='price' style={{ marginRight: "1.5mm" }}>
                        {formatRupees(plan.price)}
                      </span>
                    )}
                    <Tick on={on} />
                  </span>
                </div>
              );
            })}
          </div>
          <div>
            <div className='shead'>ACCESSORY &nbsp;·&nbsp; PRICE (₹)</div>
            {ACCESSORY_KEYS.map((k) => (
              <div key={k} className='srow'>
                <span>{ACCESSORY_LABELS[k].toUpperCase()}</span>
                <span style={{ display: "flex", alignItems: "center" }}>
                  <span className='pv'>
                    {f.accessories?.[k] && f.accessory_prices?.[k]
                      ? formatRupees(Number(f.accessory_prices[k]))
                      : ""}
                  </span>
                  <Tick on={f.accessories?.[k]} />
                </span>
              </div>
            ))}
            {extras.map((a, i) => (
              <div key={i} className='srow'>
                <span>{(a.name || "OTHER").toUpperCase()}</span>
                <span style={{ display: "flex", alignItems: "center" }}>
                  <span className='pv'>{a.price ? formatRupees(Number(a.price)) : ""}</span>
                  <Tick on />
                </span>
              </div>
            ))}
            <div className='srow total'>
              <span>ACCESSORIES TOTAL</span>
              <span className='price'>{formatRupees(total)}</span>
            </div>
          </div>
          {f.finance.finance_or_cash !== "Cash" && (
            <div className='fld'>
              Financer name<span className='v'>{f.finance.financer_name}</span>
            </div>
          )}
          <div className='fld'>
            Total price<span className='v'>{formatRupees(saleTotal(f))}</span>
            {!f.finance.total_price && (
              <span className='brk'>
                Ex-showroom {formatRupees(Number(v.ex_showroom_price) || 0)}
                {Number(f.insurance.insurance_price) > 0 && ` + Insurance ${formatRupees(Number(f.insurance.insurance_price))}`}
                {Number(f.registration.registration_price) > 0 && ` + Registration ${formatRupees(Number(f.registration.registration_price))}`}
                {plansTotal > 0 && ` + Plans ${formatRupees(plansTotal)}`}
                {total > 0 && ` + Accessories ${formatRupees(total)}`}
              </span>
            )}
          </div>
          <div className='fld'>
            REG. NO<span className='v'>{f.registration.registration_no}</span>
          </div>
          <div className='fld'>
            A. NO<span className='v'>{f.registration.application_no}</span>
          </div>
          <div className='sig'>
            CUSTOMER SIGNATURE
            <span className='v'>{signedByOtp || f.verification.customer_signature}</span>
          </div>
          <div className='sig'>
            DSE SIGNATURE
            <span className='v'>{f.verification.dse_signature}</span>
          </div>
        </div>
      </div>
      <div className='foot'>
        <span>
          {branchName && `${branchName} · `}
          {f.financeReview?.downPaymentAmount != null &&
            `Down payment ${formatRupees(f.financeReview.downPaymentAmount)} · `}
          {f.status === "FINANCE_APPROVED" && f.financeReview?.reviewedByName
            ? `Approved by ${f.financeReview.reviewedByName}`
            : ""}
        </span>
        <span>Printed {new Date().toLocaleString("en-IN")}</span>
      </div>
    </div>
  );
};

/** Opens the print dialog for this form (Save as PDF to keep a file). */
export function printSaleForm(form: SaleForm): void {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(iframe);

  const win = iframe.contentWindow!;
  const doc = iframe.contentDocument!;
  // The title becomes the suggested PDF file name.
  const title = `Sale form ${form.application.application_no || form._id}`.replace(/[^\w .-]/g, "");
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>${CSS}</style></head><body><div id="root"></div></body></html>`);
  doc.close();

  const root = createRoot(doc.getElementById("root")!);
  flushSync(() => root.render(<PaperForm f={form} />));

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    root.unmount();
    iframe.remove();
  };
  win.onafterprint = cleanup;
  // Some browsers never fire afterprint; don't leave the iframe behind.
  setTimeout(cleanup, 5 * 60 * 1000);
  setTimeout(() => {
    win.focus();
    win.print();
  }, 150);
}
