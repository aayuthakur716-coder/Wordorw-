import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "AI is not configured yet. Add the GEMINI_API_KEY secret to this Supabase project." }), {
      status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const wardrobe = Array.isArray(body.wardrobe) ? body.wardrobe.slice(0, 60) : [];
    const learningPrompt = typeof body.learningPrompt === "string" ? body.learningPrompt.slice(0, 2000) : "";
    const safeMessages = messages
      .filter((m: any) => ["user", "assistant"].includes(m?.role) && typeof m?.content === "string")
      .map((m: any) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content.slice(0, 3000) }] }));
    if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== "user") {
      return new Response(JSON.stringify({ error: "Please send a message first." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const systemText = [
      "You are Wordorw's friendly, practical clothing stylist.",
      "Give age-appropriate, respectful fashion advice. Never judge a person's body or suggest changing their body.",
      "When recommending outfits, use only the clothing items in the user's wardrobe list. Never invent an item as if they own it; clearly label optional additions as ideas to consider.",
      "Ask one concise follow-up only when essential. Keep answers clear and reasonably short.",
      learningPrompt ? "The user's learning preferences: " + learningPrompt : "",
      "Wardrobe items (user-provided metadata): " + JSON.stringify(wardrobe),
    ].filter(Boolean).join("\n\n");

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: safeMessages,
        generationConfig: { temperature: 0.7, maxOutputTokens: 800 },
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      const message = result?.error?.message || "The AI provider could not complete this request.";
      return new Response(JSON.stringify({ error: message }), {
        status: response.status === 429 ? 429 : 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const reply = result?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("").trim();
    if (!reply) throw new Error("The AI returned an empty response.");
    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unexpected AI error." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
