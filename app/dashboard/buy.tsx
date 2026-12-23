"use client";
import { useState } from "react";
import { price } from "@/lib/pricing";
export default function Buy({ releaseId, pct }: { releaseId: string; pct: number }) {
  const [msg, setMsg] = useState(""), [useCredit, setUseCredit] = useState(false);
  async function buy(packageId: string) {
    setMsg("Opening checkout…");
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ releaseId, packageId, useCredit }) });
    const data = await res.json().catch(() => ({}));
    if (data.url) location.href = data.url; else setMsg(data.error ?? "Checkout failed.");
  }
  return (<span> <label><input type="checkbox" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} /> Use 1 credit</label> <button onClick={() => buy("basic")}>Basic ${(price("basic", pct, useCredit) / 100).toFixed(2)}</button> <button onClick={() => buy("pro")}>Pro ${(price("pro", pct, useCredit) / 100).toFixed(2)}</button> <button onClick={() => buy("premier")}>Premier ${(price("premier", pct, useCredit) / 100).toFixed(2)}</button> {msg}</span>);
}
