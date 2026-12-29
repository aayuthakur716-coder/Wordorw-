import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), {
    status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return new Response(JSON.stringify({ error: "AI is not configured yet. Add the GEMINI_API_KEY secret to this Supabase project." }), {
    status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

  try {
    const body = await req.json();
    const situation = typeof body.situation === "string" ? body.situation.trim().slice(0, 1800) : "";
    const style = typeof body.style === "string" ? body.style.slice(0, 80) : "Personal style";
    const wardrobe = Array.isArray(body.wardrobe) ? body.wardrobe.slice(0, 80) : [];
    const learningPrompt = typeof body.learningPrompt === "string" ? body.learningPrompt.slice(0, 2000) : "";
    if (!situation) return new Response(JSON.stringify({ error: "Describe your situation first." }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
    if (!wardrobe.length) return new Response(JSON.stringify({ error: "Add clothes to your closet before asking for an outfit." }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    let storedKnowledge = "";
    if (supabaseUrl && serviceRoleKey) {
      const knowledgeResponse = await fetch(
        supabaseUrl + "/rest/v1/wordorw_style_knowledge?select=title,category,content&active=eq.true&order=category.asc",
        { headers: { "apikey": serviceRoleKey, "Authorization": "Bearer " + serviceRoleKey } },
      );
      if (!knowledgeResponse.ok) throw new Error("Could not load Wordorw saved style knowledge.");
      const knowledgeRows = await knowledgeResponse.json();
      storedKnowledge = Array.isArray(knowledgeRows)
        ? knowledgeRows.map((row: any) => "[" + row.category + "] " + row.title + ": " + row.content).join("\n\n")
        : "";
    }

    const systemText = [
      "You are Wordorw's concise AI outfit stylist.",
      "Persistent fashion knowledge from Supabase: " + storedKnowledge,
      "Use only wardrobe items in the supplied JSON. The item id is the exact database id. Never invent clothing or accessories.",
      "Choose 2 to 4 useful items for one outfit, prioritising top, bottom and shoes when available. Add outerwear only if it fits the situation.",
      'Return ONLY valid JSON with this exact shape: {"items":[{"id":"exact wardrobe id","role":"Top/Bottom/Shoes/Layer"}],"colour_tip":"one short sentence","wear_tip":"one short practical sentence"}.',
      "The wear_tip should give a concrete way to wear the selected pieces, such as tuck in or tuck out, shirt under sweater, jacket layering, or which saved shoes to wear. Only mention items actually selected or clearly mark an unavailable item as optional; prefer selected saved items.",
      "Keep both tips short. No markdown, headings, long explanations, extra keys, body judgement or body-changing advice.",
      "Respect the user's situation, style vibe, saved item colours, occasions and audience. Do not guess unknown fabric or weather details.",
      "Personal learning preference: " + learningPrompt,
    ].join("\n\n");

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: "user", parts: [{ text: "Situation: " + situation + "\nSelected vibe: " + style + "\nSaved wardrobe: " + JSON.stringify(wardrobe) }] }],
        generationConfig: { temperature: 0.45, maxOutputTokens: 350, responseMimeType: "application/json" },
      }),
    });
    const result = await response.json();
    if (!response.ok) return new Response(JSON.stringify({ error: result?.error?.message || "The AI provider could not complete this request." }), {
      status: response.status === 429 ? 429 : 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
    const raw = result?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("").trim();
    if (!raw) throw new Error("The AI returned an empty response.");
    const recommendation = JSON.parse(raw);
    const validIds = new Set(wardrobe.map((item: any) => item.id));
    recommendation.items = Array.isArray(recommendation.items)
      ? recommendation.items.filter((entry: any) => validIds.has(entry?.id)).slice(0, 4)
      : [];
    return new Response(JSON.stringify({ recommendation }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unexpected AI error." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
