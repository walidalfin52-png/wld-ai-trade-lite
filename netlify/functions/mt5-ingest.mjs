
export default async (request) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Gunakan metode POST." }),
      { status: 405, headers }
    );
  }

  const token = process.env.MT5_INGEST_TOKEN;
  const suppliedToken = request.headers.get("x-mt5-token");

  if (!token || suppliedToken !== token) {
    return new Response(
      JSON.stringify({ error: "Akses ditolak." }),
      { status: 401, headers }
    );
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return new Response(
      JSON.stringify({ error: "Konfigurasi database belum lengkap." }),
      { status: 500, headers }
    );
  }

  try {
    const body = await request.json();

    const symbol = String(body.symbol || "");
    const bid = Number(body.bid);
    const ask = Number(body.ask);

    if (
      symbol !== "XAUUSDm" ||
      !Number.isFinite(bid) ||
      !Number.isFinite(ask) ||
      bid <= 0 ||
      ask <= 0 ||
      ask < bid
    ) {
      return new Response(
        JSON.stringify({ error: "Data market tidak valid." }),
        { status: 400, headers }
      );
    }

    const payload = {
      id: 1,
      symbol,
      bid,
      ask,
      spread: ask - bid,
      market_time: body.market_time,
      candles: body.candles || {},
      updated_at: new Date().toISOString()
    };

    const response = await fetch(
      `${supabaseUrl}/rest/v1/market_snapshot?on_conflict=id`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": supabaseKey,
          "Prefer": "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify(payload)
      }
    );

    if (!response.ok) {
      return new Response(
        JSON.stringify({
          error: "Database gagal menyimpan data.",
          status: response.status
        }),
        { status: 502, headers }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        message: "Data MT5 berhasil disimpan.",
        symbol
      }),
      { status: 200, headers }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({ error: "Permintaan tidak dapat diproses." }),
      { status: 500, headers }
    );
  }
};
