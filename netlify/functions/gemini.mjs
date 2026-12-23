
export default async (request) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  if (request.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Gunakan metode POST" }),
      { status: 405, headers }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: "GEMINI_API_KEY belum tersedia di Netlify."
      }),
      { status: 500, headers }
    );
  }

  try {
    const body = await request.json();
    const question = String(body.message || "").trim();

    if (!question) {
      return new Response(
        JSON.stringify({ error: "Pesan tidak boleh kosong." }),
        { status: 400, headers }
      );
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text:
                "Kamu adalah asisten AI Wld Ai Trade Lite. " +
                "Gunakan bahasa Indonesia yang jelas dan profesional. " +
                "Bantu pengguna memahami Forex, XAUUSD, strategi trading, " +
                "analisis teknikal, dan manajemen risiko. " +
                "Jangan pernah mengarang harga pasar atau mengaku memiliki " +
                "data live jika belum tersedia. " +
                "Jangan menjanjikan keuntungan. Jelaskan risiko setiap skenario."
            }]
          },
          contents: [{
            role: "user",
            parts: [{ text: question }]
          }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 1500
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return new Response(
        JSON.stringify({
          error: data.error?.message || "Gemini gagal memberikan jawaban."
        }),
        { status: response.status, headers }
      );
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!answer) {
      return new Response(
        JSON.stringify({
          error: "Gemini belum menghasilkan jawaban. Silakan coba lagi."
        }),
        { status: 502, headers }
      );
    }

    return new Response(
      JSON.stringify({ answer }),
      { status: 200, headers }
    );

  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Kesalahan server: " + (error.message || "Tidak diketahui")
      }),
      { status: 500, headers }
    );
  }
};
