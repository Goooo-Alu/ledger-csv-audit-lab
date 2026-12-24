// SPDX-License-Identifier: Apache-2.0
export type AuditInput = {
  left: string; right: string; controls: string;
  start: string; cut: string; end: string;
  coverage: { left?: boolean; right?: boolean; independentControls?: boolean };
};
type Rule = "LC-EVIDENCE" | "LC-PERIOD" | "LC-ROLLFORWARD" | "LC-BRIDGE";
type Finding = { severity: "HOLD" | "UNKNOWN"; rule: Rule; code: string; location: string };
export type AuditReport = { status: "PASS" | "HOLD" | "UNKNOWN"; findings: Finding[] };
const JOURNAL = "entry_id,line_id,date,account,currency,debit_minor,credit_minor";
const CONTROL = "checkpoint,account,currency,balance_minor";
const POINTS = ["OPEN", "LEFT_CLOSE", "RIGHT_OPEN", "CLOSE"] as const;
type Point = typeof POINTS[number];
const MAX_CHARS = 1_000_000;
const MAX_ROWS = 10_000;
class InputError extends Error {
  constructor(publicCode: string) { super(publicCode); }
}
const fail = (code: string): never => { throw new InputError(code); };
function parse(text: string, header: string): string[][] {
  if (typeof text !== "string" || text.length > MAX_CHARS) fail("CSV_LIMIT");
  // Deliberately narrow transport profile: not a general quoted-CSV parser.
  const normalized = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (/["\r\u0000]/.test(normalized)) fail("CSV_UNSUPPORTED_SYNTAX");
  const lines = normalized.split("\n");
  if (lines.at(-1) === "") lines.pop();
  if (lines.shift() !== header) fail("CSV_HEADER");
  if (lines.length > MAX_ROWS) fail("CSV_LIMIT");
  const columns = header.split(",").length;
  return lines.map(line => {
    const fields = line.split(",");
    if (fields.length !== columns) fail("CSV_COLUMNS");
    return fields;
  });
}
function id(v: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(v)) fail("IDENTIFIER");
  return v;
}
function key(account: string, currency: string): string {
  if (!/^[A-Z]{3}$/.test(currency)) fail("CURRENCY");
  return id(account) + "|" + currency;
}
function integer(v: string, signed = false): bigint {
  if (!(signed ? /^-?(0|[1-9]\d{0,23})$/ : /^(0|[1-9]\d{0,23})$/).test(v) || v === "-0")
    fail("MINOR_UNIT_INTEGER");
  return BigInt(v);
}
function day(v: string): string {
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(v)) fail("DATE_FORMAT");
  const d = new Date(v + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0,10) !== v) fail("DATE_INVALID");
  return v;
}
type Move = Map<string,bigint>;
const add = (m: Move, k: string, n: bigint) => m.set(k, (m.get(k) ?? 0n) + n);
export function audit(input: AuditInput): AuditReport {
  const findings: Finding[] = [];
  const note = (severity: Finding["severity"], rule: Rule, code: string, location: string) =>
    findings.push({severity, rule, code, location});
  const finish = (): AuditReport => ({
    status: findings.some(x=>x.severity==="HOLD") ? "HOLD" :
      findings.length ? "UNKNOWN" : "PASS", findings
  });
  let location = "manifest";
  try {
    const start=day(input.start), cut=day(input.cut), end=day(input.end);
    if (!(start<cut && cut<end)) fail("WINDOW_ORDER");
    if (!input.coverage || typeof input.coverage !== "object") fail("COVERAGE_SHAPE");
    const coverage = input.coverage;
    for (const k of ["left","right","independentControls"] as const) {
      if (coverage[k] !== undefined && typeof coverage[k] !== "boolean") fail("COVERAGE_SHAPE");
      if (coverage[k] !== true) note("UNKNOWN","LC-EVIDENCE","COVERAGE_NOT_ATTESTED",k);
    }
    const controls: Record<Point,Move> = {OPEN:new Map(), LEFT_CLOSE:new Map(),RIGHT_OPEN:new Map(),CLOSE:new Map()};
    location="controls";
    for (const [idx,row] of parse(input.controls,CONTROL).entries()) {
      location="controls:"+(idx+2);
      const [point,account,currency,balance]=row;
      if (!POINTS.includes(point as Point)) fail("CHECKPOINT");
      const k=key(account,currency), m=controls[point as Point];
      if (m.has(k)) fail("DUPLICATE_CHECKPOINT_KEY");
      m.set(k,integer(balance,true));
    }
    const movements: Record<"left"|"right",Move>={left:new Map(),right:new Map()};
    const lines = new Set<string>();
    const entries = new Map<string,{period:string,date:string,net:Move}>();
    for (const period of ["left","right"] as const) {
      location=period;
      for (const [idx,row] of parse(input[period],JOURNAL).entries()) {
        location=period+":"+(idx+2);
        const [entry,line,date,account,currency,debit,credit]=row;
        id(entry); id(line); day(date);
        const lineKey=entry+"|"+line;
        if (lines.has(lineKey)) fail("DUPLICATE_ENTRY_LINE");
        lines.add(lineKey);
        if (!(date >= (period==="left"?start:cut) && date < (period==="left"?cut:end))) {
          note("HOLD","LC-PERIOD","OUTSIDE_HALF_OPEN_WINDOW",location);
        }
        let e=entries.get(entry);
        if (!e) { e={period,date,net:new Map()}; entries.set(entry,e); }
        if (e.period!==period || e.date!==date) note("HOLD","LC-PERIOD","ENTRY_SPANS_PARTITIONS_OR_DATES",location);
        const k=key(account,currency), dr=integer(debit), cr=integer(credit);
        if ((dr===0n)===(cr===0n)) fail("EXACTLY_ONE_POSITIVE_SIDE");
        add(e.net,currency,dr-cr);
        add(movements[period],k,dr-cr);
      }
    }
    let ei=0;
    for (const e of entries.values()) {
      ei++;
      if ([...e.net.values()].some(n=>n!==0n)) note("HOLD","LC-PERIOD","ENTRY_CURRENCY_NOT_BALANCED","entry-index:"+ei);
    }
    // Invalid journal arithmetic must not produce misleading derived discrepancies.
    if (findings.some(f=>f.severity==="HOLD")) return finish();
    const keys = new Set<string>();
    for (const m of [...Object.values(controls),...Object.values(movements)]) for (const k of m.keys()) keys.add(k);
    if (!keys.size) note("UNKNOWN","LC-EVIDENCE","NO_ACCOUNT_CURRENCY_SCOPE","controls");
    let ki=0;
    for (const k of [...keys].sort()) {
      ki++;
      const loc="account-currency-index:"+ki;
      const vals=POINTS.map(p=>controls[p].get(k));
      for (const [i,v] of vals.entries()) if (v===undefined)
        note("UNKNOWN","LC-EVIDENCE","MISSING_EXPLICIT_CHECKPOINT_"+POINTS[i],loc);
      const [open,leftClose,rightOpen,close]=vals;
      if (coverage.independentControls!==true) continue;
      if (leftClose!==undefined && rightOpen!==undefined && leftClose!==rightOpen)
        note("HOLD","LC-BRIDGE","BRIDGE_DISCONTINUITY",loc);
      if (coverage.left===true && open!==undefined && leftClose!==undefined &&
          open+(movements.left.get(k)??0n)!==leftClose)
        note("HOLD","LC-ROLLFORWARD","LEFT_ROLLFORWARD_MISMATCH",loc);
      if (coverage.right===true && rightOpen!==undefined && close!==undefined &&
          rightOpen+(movements.right.get(k)??0n)!==close)
        note("HOLD","LC-ROLLFORWARD","RIGHT_ROLLFORWARD_MISMATCH",loc);
    }
    return finish();
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    note("HOLD","LC-EVIDENCE",error.message,location);
    return finish();
  }
}
// Fixed rule terms only; never include real record values in a retrieval query.
export const QUERY_TERMS: Record<Rule,string> = {
  "LC-EVIDENCE":"LC-EVIDENCE checkpoint coverage explicit zero",
  "LC-PERIOD":"LC-PERIOD half-open posting cutover",
  "LC-ROLLFORWARD":"LC-ROLLFORWARD account currency movement",
  "LC-BRIDGE":"LC-BRIDGE adjacent period checkpoint handoff"
};
