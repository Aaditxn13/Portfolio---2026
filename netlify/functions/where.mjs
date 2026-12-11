// Tells the page which city the visitor is in, for the small note in the
// bottom-left corner (script.js, "Corner notes").
//
// Netlify already works out a rough location from the visitor's IP address at
// its edge and hands it to every function as context.geo. This only passes the
// city name and the two-letter country code back. Nothing is stored or logged here, and no outside service is
// called. The location is approximate (it is where the visitor's internet
// provider places them), and can be empty.
export default async function handler(request, context) {
    const city = String(context?.geo?.city || "").slice(0, 80);
    const country = String(context?.geo?.country?.code || "").slice(0, 2).toUpperCase();
    return new Response(JSON.stringify({ city, country }), {
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            // Per visitor, so never shared between people by a cache.
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff"
        }
    });
}

export const config = {
    path: "/api/where",
    method: "GET"
};
