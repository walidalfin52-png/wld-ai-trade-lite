export default async (req) => {
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ ok: false, message: "Method not allowed" }),
      { status: 405, headers: { "Content-Type": "application/json" } }
    );
  }

  const headers = { "Content-Type": "application/json" };

  try {
    const {
      SUPABASE_URL,
      SUPABASE_SECRET_KEY,
      GEMINI_API_KEY
    } = process.env;

    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !GEMINI_API_KEY) {
      throw new Error("Konfigurasi server belum lengkap.");
    }

    const dbResponse = await fetch(
      `${SUPABASE_URL}/rest/v1/market_snapshot?id=eq.1&select=*`,
      {
        headers: {
          apikey: SUPABASE_SECRET_KEY,
          Authorization: `Bearer ${SUPABASE_SECRET_KEY}`
        }
      }
    );

    if (!dbResponse.ok) {
      throw new Error("Gagal mengambil data market.");
    }

    const rows = await dbResponse.json();
    const market = rows?.[0];

    if (!market) {
      return new Response(JSON.stringify({
        ok: false,
        signal: {
          decision: "WAIT",
          confidence: 0,
          reason: "Belum ada data market."
        }
      }), { status: 200, headers });
    }

    const updated = new Date(market.updated_at).getTime();
    const age = Date.now() - updated;

    if (!Number.isFinite(updated) || age > 30000 || age < -5000) {
      return new Response(JSON.stringify({
        ok: true,
        signal: {
          decision: "WAIT",
          confidence: 0,
          reason: "Data MT5 sudah tidak terbaru. Periksa koneksi bridge."
        },
        data_time: market.updated_at
      }), { status: 200, headers });
    }

    const prompt = `
Kamu adalah analis teknikal forex profesional.
Analisis data XAUUSD berikut. Data berasal dari MT5.

Harga:
Symbol: ${market.symbol}
Bid: ${market.bid}
Ask: ${market.ask}
Spread: ${market.spread}

Candlestick multi-timeframe:
${JSON.stringify(market.candles)}

Tugas:
1. Analisis arah tren H4 dan H1.
2. Periksa konfirmasi M30 dan M15.
3. Periksa momentum M5 dan M1.
4. Tentukan BUY, SELL, atau WAIT.
5. Jika sinyal tidak kuat atau data tidak cukup, pilih WAIT.
6. Jangan mengarang harga, entry, stop loss, atau take profit.

Balas HANYA JSON dengan format:
{
  "decision": "BUY atau SELL atau WAIT",
  "confidence": 0,
  "reason": "Alasan singkat dalam bahasa Indonesia",
  "timeframes": {
    "H4": "BULLISH, BEARISH, DOJI, atau UNKNOWN",
    "H1": "BULLISH, BEARISH, DOJI, atau UNKNOWN",
    "M30": "BULLISH, BEARISH, DOJI, atau UNKNOWN",
    "M15": "BULLISH, BEARISH, DOJI, atau UNKNOWN",
    "M5": "BULLISH, BEARISH, DOJI, atau UNKNOWN",
    "M1": "BULLISH, BEARISH, DOJI, atau UNKNOWN"
  }
}
`;

    const aiResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2
          }
        })
      }
    );

    if (!aiResponse.ok) {
      throw new Error("Gemini gagal menganalisis market.");
    }

    const aiData = await aiResponse.json();
    const raw = aiData.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!raw) {
      throw new Error("Gemini tidak memberikan hasil analisis.");
    }

    let result = JSON.parse(raw);

    const validDecisions = ["BUY", "SELL", "WAIT"];
    if (!validDecisions.includes(result.decision)) {
      result.decision = "WAIT";
    }

    result.confidence = Math.max(
      0,
      Math.min(100, Number(result.confidence) || 0)
    );

    if (!result.reason || typeof result.reason !== "string") {
      result.reason = "Analisis belum cukup kuat.";
      result.decision = "WAIT";
      result.confidence = 0;
    }

    if (!result.timeframes || typeof result.timeframes !== "object") {
      result.timeframes = {};
    }

    return new Response(JSON.stringify({
      ok: true,
      signal: result,
      market: {
        symbol: market.symbol,
        bid: market.bid,
        ask: market.ask,
        updated_at: market.updated_at
      },
      disclaimer: "Analisis AI untuk edukasi, bukan jaminan hasil trading."
    }), { status: 200, headers });

  } catch (error) {
    return new Response(JSON.stringify({
      ok: false,
      signal: {
        decision: "WAIT",
        confidence: 0,
        reason: error.message || "Terjadi kesalahan analisis."
      }
    }), { status: 500, headers });
  }
};
