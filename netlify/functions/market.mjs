
export default async (request) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  if (request.method !== "GET") {
    return new Response(
      JSON.stringify({ error: "Gunakan metode GET." }),
      { status: 405, headers }
    );
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    return new Response(
      JSON.stringify({ error: "Konfigurasi Supabase belum lengkap." }),
      { status: 500, headers }
    );
  }

  try {
    const response = await fetch(
      `${url}/rest/v1/market_snapshot?id=eq.1&select=*`,
      {
        headers: {
          "apikey": key,
          "Authorization": `Bearer ${key}`
        }
      }
    );

    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: "Gagal membaca database." }),
        { status: 502, headers }
      );
    }

    const rows = await response.json();

    return new Response(
      JSON.stringify({
        ok: true,
        data: rows[0] || null
      }),
      { status: 200, headers }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({ error: "Kesalahan server." }),
      { status: 500, headers }
    );
  }
};
