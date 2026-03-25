#!/usr/bin/env node
// Run with: node test-brief.mjs
// Requires: ANTHROPIC_API_KEY env var set

const API_KEY = process.env.ANTHROPIC_API_KEY;
if (!API_KEY) {
  console.error("❌ ANTHROPIC_API_KEY not set. Run: export ANTHROPIC_API_KEY=sk-...");
  process.exit(1);
}

const today = new Date().toLocaleDateString("en-US", {
  weekday: "long", year: "numeric", month: "long", day: "numeric"
});

async function call(body) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "anthropic-version": "2025-04-14",
      "x-api-key": API_KEY,
    },
    body: JSON.stringify({ model: "claude-sonnet-4-6-20250514", ...body }),
  });
  const data = await res.json();
  return { status: res.status, data };
}

// ── TEST 1: Basic call (no tools) ─────────────────────────────────────────
console.log("\n🔵 TEST 1: Basic API call (no tools)...");
{
  const { status, data } = await call({
    max_tokens: 100,
    messages: [{ role: "user", content: "Say hello in one word." }],
  });
  console.log("Status:", status);
  if (data.error) {
    console.error("❌ Error:", JSON.stringify(data.error, null, 2));
  } else {
    const text = data.content?.find(b => b.type === "text")?.text;
    console.log("✅ Response:", text);
    console.log("Stop reason:", data.stop_reason);
  }
}

// ── TEST 2: Web search tool ───────────────────────────────────────────────
console.log("\n🔵 TEST 2: Web search tool...");
{
  const { status, data } = await call({
    max_tokens: 500,
    tools: [{ type: "web_search_20250305", name: "web_search" }],
    messages: [{ role: "user", content: "What is today's S&P 500 level? Search and give me one number." }],
  });
  console.log("Status:", status);
  if (data.error) {
    console.error("❌ Error:", JSON.stringify(data.error, null, 2));
    console.log("→ Web search tool may not be available with your API key/plan.");
  } else {
    console.log("Stop reason:", data.stop_reason);
    console.log("Content blocks:", data.content?.map(b => b.type));
    const text = data.content?.filter(b => b.type === "text").map(b => b.text).join("");
    console.log("Text:", text?.slice(0, 300) || "(none)");
    console.log("✅ Web search: OK");
  }
}

// ── TEST 3: JSON formatting (no tools) ───────────────────────────────────
console.log("\n🔵 TEST 3: JSON formatting call...");
{
  const { status, data } = await call({
    max_tokens: 300,
    system: "Return ONLY a raw JSON object, no markdown, no fences.",
    messages: [{ role: "user", content: 'Format this as JSON: S&P 500 at 5218, up 0.5%, Gold at 2321, up 0.3%' }],
  });
  console.log("Status:", status);
  if (data.error) {
    console.error("❌ Error:", JSON.stringify(data.error, null, 2));
  } else {
    const text = data.content?.find(b => b.type === "text")?.text;
    console.log("Raw text:", text);
    try {
      const s = text.indexOf("{"), e = text.lastIndexOf("}");
      const parsed = JSON.parse(text.slice(s, e + 1));
      console.log("✅ JSON parse: OK", parsed);
    } catch (e) {
      console.error("❌ JSON parse failed:", e.message);
    }
  }
}

console.log("\n✅ Tests complete. Share the output above to diagnose the issue.");
