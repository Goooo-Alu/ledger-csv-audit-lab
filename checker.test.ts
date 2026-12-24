// SPDX-License-Identifier: Apache-2.0
import { test } from "node:test";
import assert from "node:assert/strict";
import {audit,QUERY_TERMS} from "./checker.ts";
import type {AuditInput} from "./checker.ts";
const J="entry_id,line_id,date,account,currency,debit_minor,credit_minor";
const C="checkpoint,account,currency,balance_minor";
const points=["OPEN","LEFT_CLOSE","RIGHT_OPEN","CLOSE"];
const csv=(head:string, rows:string[])=>[head,...rows].join("\n")+"\n";
const journal=(entry:string,date:string,amount:string,currency="USD")=>[
  [entry,"01",date,"CASH",currency,amount,"0"].join(","),
  [entry,"02",date,"SALES",currency,"0",amount].join(",")
];
const controls=(values:bigint[],currency="USD")=>points.flatMap((p,i)=>[
  [p,"CASH",currency,values[i].toString()].join(","),
  [p,"SALES",currency,(-values[i]).toString()].join(",")
]);
const fixture=():AuditInput=>({
  start:"2026-01-01",cut:"2026-02-01",end:"2026-03-01",
  coverage:{left:true,right:true,independentControls:true},
  left:csv(J,journal("L001","2026-01-31","120")),
  right:csv(J,journal("R001","2026-02-01","30")),
  controls:csv(C,controls([0n,120n,120n,150n]))
});
const has=(r:ReturnType<typeof audit>,code:string)=>r.findings.some(f=>f.code===code);
test("valid handoff including posting on cut in right",()=>assert.equal(audit(fixture()).status,"PASS"));
test("valid explicit zero movements, complete exports",()=>{
  const f=fixture(); f.left=csv(J,[]); f.right=csv(J,[]); f.controls=csv(C,controls([0n,0n,0n,0n]));
  assert.equal(audit(f).status,"PASS");
});
test("offsetting bridge differences defeat global net; both rollforwards individually match",()=>{
  const f=fixture(); f.controls=csv(C,controls([0n,120n,130n,160n]));
  const r=audit(f); assert.equal(r.status,"HOLD");
  assert.deepEqual(r.findings.map(x=>x.code),["BRIDGE_DISCONTINUITY","BRIDGE_DISCONTINUITY"]);
});
test("opposing account residuals in period never cancel",()=>{
  const f=fixture(); f.controls=csv(C,controls([0n,100n,100n,130n]));
  const r=audit(f); assert.equal(r.status,"HOLD");
  assert.deepEqual(r.findings.map(x=>x.code),["LEFT_ROLLFORWARD_MISMATCH","LEFT_ROLLFORWARD_MISMATCH"]);
});
test("right-period discrepancy isolated",()=>{
  const f=fixture(); f.controls=csv(C,controls([0n,120n,120n,149n]));
  assert.deepEqual(audit(f).findings.map(x=>x.code),["RIGHT_ROLLFORWARD_MISMATCH","RIGHT_ROLLFORWARD_MISMATCH"]);
});
test("missing explicit zero is unknown",()=>{
  const f=fixture(); f.controls=f.controls.replace("OPEN,CASH,USD,0\n","");
  const r=audit(f); assert.equal(r.status,"UNKNOWN");assert.ok(has(r,"MISSING_EXPLICIT_CHECKPOINT_OPEN"));
});
test("missing right opening is unknown not inferred from left close",()=>{
  const f=fixture(); f.controls=f.controls.replace("RIGHT_OPEN,CASH,USD,120\n","");
  assert.equal(audit(f).status,"UNKNOWN");
});
test("unattested partial movement is unknown, suppress dependent residual",()=>{
  const f=fixture(); f.coverage.left=false; f.left=csv(J,[]);
  const r=audit(f); assert.equal(r.status,"UNKNOWN"); assert.ok(!has(r,"LEFT_ROLLFORWARD_MISMATCH"));
});
test("independence absent suppresses dependent bridge comparison",()=>{
  const f=fixture(); f.coverage.independentControls=false; f.controls=csv(C,controls([0n,120n,130n,160n]));
  const r=audit(f); assert.equal(r.status,"UNKNOWN"); assert.ok(!has(r,"BRIDGE_DISCONTINUITY"));
});
test("known period violation beats missing coverage",()=>{
  const f=fixture(); f.coverage.left=false; f.left=f.left.replaceAll("2026-01-31","2026-02-01");
  const r=audit(f); assert.equal(r.status,"HOLD"); assert.ok(has(r,"OUTSIDE_HALF_OPEN_WINDOW"));
});
test("end boundary excluded",()=>{
  const f=fixture(); f.right=f.right.replaceAll("2026-02-01","2026-03-01");
  assert.ok(has(audit(f),"OUTSIDE_HALF_OPEN_WINDOW"));
});
test("invalid calendar dates rejected",()=>{
  const f=fixture(); f.right=f.right.replaceAll("2026-02-01","2026-02-30");
  assert.ok(has(audit(f),"DATE_INVALID"));
});
test("entry split across partitions held even with different line IDs",()=>{
  const f=fixture(); f.right=f.right.replaceAll("R001","L001").replaceAll(",01,",",03,").replaceAll(",02,",",04,");
  assert.ok(has(audit(f),"ENTRY_SPANS_PARTITIONS_OR_DATES"));
});
test("duplicate entry line held",()=>{
  const f=fixture(); f.left=f.left+journal("L001","2026-01-31","120")[0]+"\n";
  assert.ok(has(audit(f),"DUPLICATE_ENTRY_LINE"));
});
test("duplicate checkpoint held not aggregated",()=>{
  const f=fixture(); f.controls+="OPEN,CASH,USD,0\n";assert.ok(has(audit(f),"DUPLICATE_CHECKPOINT_KEY"));
});
test("currency bucket checked; no cross-currency cancellation",()=>{
  const f=fixture(); f.left=f.left.replace("SALES,USD","SALES,EUR");
  assert.ok(has(audit(f),"ENTRY_CURRENCY_NOT_BALANCED"));
});
test("separate currency checkpoints and movements pass",()=>{
  const f=fixture(); f.left+=journal("L002","2026-01-10","20","EUR").join("\n")+"\n";
  f.right+=journal("R002","2026-02-02","4","EUR").join("\n")+"\n";
  f.controls+=controls([0n,20n,20n,24n],"EUR").join("\n")+"\n";
  assert.equal(audit(f).status,"PASS");
});
test("leading zero account IDs are distinct, unknown checkpoint not coerced",()=>{
  const f=fixture(); f.controls=f.controls.replaceAll("CASH","001"); f.left=f.left.replace("CASH","1"); f.right=f.right.replace("CASH","1");
  assert.ok(audit(f).status!=="PASS");
});
test("bigint precision beyond 2^53 exact",()=>{
  const f=fixture(), n=900719925474099312345n;
  f.left=csv(J,journal("L001","2026-01-31",n.toString()));
  f.right=csv(J,journal("R001","2026-02-01","1"));
  f.controls=csv(C,controls([0n,n,n,n+1n]));assert.equal(audit(f).status,"PASS");
  f.controls=csv(C,controls([0n,n,n,n]));assert.equal(audit(f).status,"HOLD");
});
test("noncanonical amount, both-sides, unsupported CSV and wrong header rejected",()=>{
  for(const token of ["1.2","1e2","-2","001","1 000"]) {
    const f=fixture(); f.left=f.left.replace("120,0",token+",0");
    assert.ok(has(audit(f),"MINOR_UNIT_INTEGER"));
  }
  let f=fixture(); f.left=f.left.replace("120,0","120,1");assert.ok(has(audit(f),"EXACTLY_ONE_POSITIVE_SIDE"));
  f=fixture(); f.left=f.left.replace("CASH","\"CA,SH\"");assert.ok(has(audit(f),"CSV_UNSUPPORTED_SYNTAX"));
  f=fixture(); f.left=f.left.replace("entry_id","entry");assert.ok(has(audit(f),"CSV_HEADER"));
});
test("BOM and CRLF explicit profile accepted",()=>{
  const f=fixture();f.left="\uFEFF"+f.left.replaceAll("\n","\r\n");assert.equal(audit(f).status,"PASS");
});
test("no known scope is unknown",()=>{
  const f=fixture(); f.left=csv(J,[]); f.right=csv(J,[]); f.controls=csv(C,[]);
  assert.ok(has(audit(f),"NO_ACCOUNT_CURRENCY_SCOPE"));assert.equal(audit(f).status,"UNKNOWN");
});
test("invalid manifest ordering or coverage shape held",()=>{
  let f=fixture(); f.cut=f.start;assert.ok(has(audit(f),"WINDOW_ORDER"));
  f=fixture(); (f.coverage as any).left="yes";assert.ok(has(audit(f),"COVERAGE_SHAPE"));
});
test("fixed query terms do not echo source data",()=>{
  assert.equal(Object.keys(QUERY_TERMS).length,4);
  assert.ok(Object.values(QUERY_TERMS).every(s=>/^LC-/.test(s)&&!s.includes("L001")));
});
test("exhaustive synthetic independent bridge offsets: 121 cases",()=>{
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const f=fixture();f.controls=csv(C,controls([BigInt(i),BigInt(i+120),BigInt(j+120),BigInt(j+150)]));
    assert.equal(audit(f).status,i===j?"PASS":"HOLD");
  }
});
