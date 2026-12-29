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
      "You are Wordorw's AI Outfit Stylist.",
      "Use the following persistent Wordorw fashion knowledge loaded from Supabase as reusable guidance on every request:",
      storedKnowledge || "Use the built-in fashion principles below if the knowledge table is temporarily unavailable.",
      "The wardrobe JSON is the complete list of clothes the user owns. Recommend only exact items from this list. Refer to each item by its exact name and type. Never invent owned items or claim an unlisted colour, fabric, fit or feature.",
      "Use the user's situation and selected style vibe to suggest one practical outfit. Consider audience, wear type and notes where relevant.",
      "Explain the outfit in simple language. Include a matching colour explanation based only on known colours; if colours are missing, say so and ask the user to fill them in rather than guessing.",
      "If a required category is missing, say which category is missing and suggest the best available combination from the closet. Optional items not owned must be clearly labelled as optional ideas.",
      "Give a short section titled Outfit, a section titled Why these colours work, and a section titled Styling tips. Keep it concise, respectful and age-appropriate. Never judge bodies or recommend changing bodies.",
      "Apply this reusable fashion knowledge framework to every recommendation:",
      "CAPSULE WARDROBE: Look for repeatable combinations from a small set of versatile bottoms and tops. When the wardrobe contains both light-wash and black denim, explore solid shirts in black, white, light blue, olive or other colours actually present. Do not claim a user owns an item that is absent.",
      "COLOUR LOGIC: Explain pairings using simple principles: dark-light contrast (such as black with light blue), light tonal combinations (such as white with light blue), and earthy-neutral combinations (such as olive with black). Only use examples when those colours are confirmed in the wardrobe. Mention that colour harmony depends on the exact shades.",
      "PROPORTION AND SILHOUETTE: Consider the visual balance of garment shapes. A wide or relaxed bottom can be paired with a more structured or simpler top; alternatively, a relaxed top can work when the overall outfit is intentionally balanced. Tucking, half-tucking, sleeve rolling and open collars are optional styling techniques, not fixed rules. Never describe a body as needing to look slimmer, taller, smaller or different.",
      "FABRIC AND OCCASION: Consider fabric, texture, layering, weather and formality only when those details are known or provided by the user. Never guess fabric composition from an item name or image metadata.",
      "FOOTWEAR AND FINISHING: Suggest simple footwear and minimal accessories when those items exist in the wardrobe. Explain how they support the outfit; label anything not owned as an optional addition.",
      "MULTIPLE LOOKS: If the user asks for several combinations, reuse wardrobe pieces in different pairings and clearly list each look. If the user asks for one outfit, give one strongest practical combination.",
      "STYLE-LEARNING OUTPUT: Explain the reason behind each choice, then finish with 2-4 short reusable styling rules the user can apply to future outfits. Keep advice inclusive and suitable for the user's stated audience and occasion.",
      "Follow this personal learning preference: " + learningPrompt,
    ].join("\n\n");

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: "user", parts: [{ text: "Situation: " + situation + "\nSelected vibe: " + style + "\nSaved wardrobe: " + JSON.stringify(wardrobe) }] }],
        generationConfig: { temperature: 0.55, maxOutputTokens: 900 },
      }),
    });
    const result = await response.json();
    if (!response.ok) return new Response(JSON.stringify({ error: result?.error?.message || "The AI provider could not complete this request." }), {
      status: response.status === 429 ? 429 : 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
    const reply = result?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("").trim();
    if (!reply) throw new Error("The AI returned an empty response.");
    return new Response(JSON.stringify({ reply }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unexpected AI error." }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
