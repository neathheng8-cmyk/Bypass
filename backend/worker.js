// Cloudflare Worker API adapter for an authorized link-processing provider.
// Configure secrets/vars in Cloudflare. Never put provider credentials in frontend code.
const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
  "Access-Control-Allow-Headers": "Content-Type",
  "Vary": "Origin"
});

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(origin) }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowedOrigin = env.ALLOWED_ORIGIN || "";
    if (origin && origin !== allowedOrigin) return new Response("Origin not allowed", {status:403});
    if (request.method === "OPTIONS") return new Response(null, {headers:corsHeaders(allowedOrigin)});
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ok:true, configured:Boolean(env.PROVIDER_URL && env.PROVIDER_API_KEY)}, 200, allowedOrigin);
    }
    if (request.method !== "POST" || url.pathname !== "/api/process") {
      return json({error:"Not found"}, 404, allowedOrigin);
    }
    if (!env.PROVIDER_URL || !env.PROVIDER_API_KEY) {
      return json({error:"Backend provider is not configured. Add PROVIDER_URL and PROVIDER_API_KEY secrets."}, 503, allowedOrigin);
    }

    let body;
    try { body = await request.json(); } catch { return json({error:"Invalid JSON body"},400,allowedOrigin); }
    const input = typeof body.url === "string" ? body.url : "";
    let target;
    try { target = new URL(input); } catch { return json({error:"A valid URL is required"},400,allowedOrigin); }
    if (!["http:","https:"].includes(target.protocol)) return json({error:"Only HTTP and HTTPS URLs are accepted"},400,allowedOrigin);

    // Optional comma-separated host allowlist, e.g. "docs.example.com,files.example.com".
    // Leave unset only if your provider contract explicitly permits arbitrary public URLs.
    if (env.ALLOWED_TARGET_HOSTS) {
      const hosts = env.ALLOWED_TARGET_HOSTS.split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
      if (!hosts.includes(target.hostname.toLowerCase())) return json({error:"This destination host is not allowlisted"},403,allowedOrigin);
    }

    try {
      const upstream = await fetch(env.PROVIDER_URL, {
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "Authorization":`Bearer ${env.PROVIDER_API_KEY}`
        },
        body:JSON.stringify({url:target.href}),
        signal:AbortSignal.timeout(25000)
      });
      const data = await upstream.json().catch(()=>({}));
      if (!upstream.ok) return json({error:data.message || data.error || `Provider returned ${upstream.status}`},502,allowedOrigin);

      // Adapt this field mapping to your provider's documented response schema.
      const result = data.result || data.url || data.destination;
      if (typeof result !== "string") return json({error:"Provider response did not contain result, url, or destination"},502,allowedOrigin);
      let destination;
      try { destination = new URL(result); } catch { return json({error:"Provider returned an invalid result URL"},502,allowedOrigin); }
      if (!["http:","https:"].includes(destination.protocol)) return json({error:"Provider returned an unsupported URL scheme"},502,allowedOrigin);
      return json({result:destination.href},200,allowedOrigin);
    } catch (error) {
      return json({error:error.name === "TimeoutError" ? "Provider timed out" : "Could not reach provider"},502,allowedOrigin);
    }
  }
};
