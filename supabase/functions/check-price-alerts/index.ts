import { withSupabase } from "npm:@supabase/server@1";
import * as webpush from "jsr:@negrel/webpush";

const CURRENCY = "INR";
const EGDATA = "https://api.egdata.app";

// ==========================================
// FETCH JSON
// ==========================================

async function fetchJson(url: string) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    headers: {
      accept: "application/json",
      "user-agent": "GamePrice/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`API error ${response.status}: ${url}`);
  }

  return response.json();
}

// ==========================================
// STEAM PRICE
// ==========================================

async function getSteamPrice(
  gameId: string,
): Promise<number | null> {
  const appId = gameId.slice(1);

  if (!/^\d+$/.test(appId)) return null;

  const data = await fetchJson(
    `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=in&l=en`,
  );

  const game = data[appId];

  if (!game?.success) return null;

  if (game.data?.is_free) return 0;

  const price = game.data?.price_overview;

  if (!price || price.currency !== CURRENCY) return null;

  return price.final / 100;
}

// ==========================================
// EPIC PRICE
// ==========================================

async function getEpicPrice(
  gameId: string,
): Promise<number | null> {
  const offerId = gameId.slice(1);

  if (!/^[A-Za-z0-9_-]+$/.test(offerId)) return null;

  const [offer, priceData] = await Promise.all([
    fetchJson(
      `${EGDATA}/offers/${encodeURIComponent(offerId)}?country=IN`,
    ),

    fetchJson(
      `${EGDATA}/offers/${encodeURIComponent(offerId)}/price?country=IN`,
    ).catch(() => null),
  ]);

  const price = priceData?.price ?? offer?.price?.price;

  if (!price || price.currencyCode !== CURRENCY) return null;

  if (price.originalPrice === 0) return 0;

  return price.discountPrice / 100;
}

// ==========================================
// EMAIL NOTIFICATION - RESEND
// ==========================================

async function sendPriceAlertEmail(
  email: string,
  gameTitle: string,
  store: string,
  currentPrice: number,
  targetPrice: number,
  alertId: string,
) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("ALERT_FROM_EMAIL");

  if (!apiKey || !from) {
    throw new Error("Resend secrets are not configured");
  }

  const response = await fetch(
    "https://api.resend.com/emails",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `price-alert-${alertId}`,
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `Price Alert: ${gameTitle} is now cheaper!`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto">
            <h2>Your GamePrice alert has been triggered!</h2>
            <h3>${gameTitle}</h3>
            <p>Store: ${store.toUpperCase()}</p>
            <p>Current price: <strong>₹${currentPrice}</strong></p>
            <p>Your target price: ₹${targetPrice}</p>
            <p>The game has reached your target price.</p>
            <a href="https://gamepricecompare.vercel.app"
               style="display:inline-block;padding:12px 20px;background:#16a34a;color:white;text-decoration:none;border-radius:6px">
              View GamePrice
            </a>
          </div>
        `,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Resend failed: ${await response.text()}`,
    );
  }

  return response.json();
}

// ==========================================
// VAPID KEY CONVERSION
// ==========================================

function base64urlToBytes(value: string): Uint8Array {
  const padding = "=".repeat(
    (4 - (value.length % 4)) % 4,
  );

  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/") + padding;

  const binary = atob(base64);

  return Uint8Array.from(
    binary,
    (char) => char.charCodeAt(0),
  );
}

function bytesToBase64url(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
}

function convertVapidKeysToJWK(
  publicKey: string,
  privateKey: string,
) {
  const publicBytes = base64urlToBytes(publicKey);
  const privateBytes = base64urlToBytes(privateKey);

  if (
    publicBytes.length !== 65 ||
    publicBytes[0] !== 4 ||
    privateBytes.length !== 32
  ) {
    throw new Error("Invalid VAPID keys.");
  }

  const x = bytesToBase64url(
    publicBytes.slice(1, 33),
  );

  const y = bytesToBase64url(
    publicBytes.slice(33, 65),
  );

  const d = bytesToBase64url(privateBytes);

  return {
    publicKey: {
      kty: "EC",
      crv: "P-256",
      alg: "ES256",
      x,
      y,
      key_ops: ["verify"],
      ext: true,
    },

    privateKey: {
      kty: "EC",
      crv: "P-256",
      alg: "ES256",
      x,
      y,
      d,
      key_ops: ["sign"],
      ext: true,
    },
  };
}

// ==========================================
// MOBILE PUSH NOTIFICATIONS
// ==========================================

async function sendPushNotification(
  ctx: any,
  userId: string,
  title: string,
  body: string,
) {
  const publicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const subject = Deno.env.get("VAPID_SUBJECT");

  if (!publicKey || !privateKey || !subject) {
    throw new Error("VAPID secrets are missing.");
  }

  // Get all devices subscribed by this user.
  const { data: subscriptions, error } =
    await ctx.supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, keys")
      .eq("user_id", userId);

  if (error) throw error;

  if (!subscriptions?.length) {
    console.log("No push subscriptions for user:", userId);
    return;
  }

  // Import VAPID keys.
  const vapidKeys = await webpush.importVapidKeys(
    convertVapidKeysToJWK(publicKey, privateKey),
    { extractable: false },
  );

  // Create push application server.
  const appServer = await webpush.ApplicationServer.new({
    contactInformation: subject,
    vapidKeys,
  });

  // Send notification to each subscribed device.
  for (const sub of subscriptions) {
    try {
      const subscriber = appServer.subscribe({
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
        },
      });

      await subscriber.pushTextMessage(
        JSON.stringify({
          title,
          body,
          url: "/notifications",
        }),
        {
          ttl: 60 * 60,
          urgency: "high",
        },
      );

      console.log(
        "Push notification sent:",
        sub.id,
      );
    } catch (pushError) {
      console.error(
        "Push delivery failed:",
        pushError,
      );

      // Remove expired subscriptions.
      if (
        pushError instanceof webpush.PushMessageError &&
        pushError.isGone()
      ) {
        await ctx.supabaseAdmin
          .from("push_subscriptions")
          .delete()
          .eq("id", sub.id);
      }
    }
  }
}

// ==========================================
// MAIN EDGE FUNCTION
// ==========================================

export default {
  fetch: withSupabase(
    { auth: "secret" },

    async (_req, ctx) => {
      try {
        // Fetch active price alerts.
        const { data: alerts, error } =
          await ctx.supabaseAdmin
            .from("price_alerts")
            .select("*")
            .eq("is_active", true)
            .eq("is_triggered", false);

        if (error) throw error;

        let checked = 0;
        let triggered = 0;
        let skipped = 0;

        const results = [];

        for (const alert of alerts ?? []) {
          checked++;

          try {
            // Get current store price.
            const currentPrice =
              alert.store === "steam"
                ? await getSteamPrice(alert.game_id)
                : alert.store === "epic"
                  ? await getEpicPrice(alert.game_id)
                  : null;

            if (currentPrice === null) {
              skipped++;

              results.push({
                game: alert.game_title,
                status: "price_unavailable",
              });

              continue;
            }

            // Check target price.
            if (
              currentPrice >
              Number(alert.target_price)
            ) {
              results.push({
                game: alert.game_title,
                currentPrice,
                targetPrice: Number(alert.target_price),
                status: "not_reached",
              });

              continue;
            }

            // Mark alert as triggered.
            const { data: updated, error: updateError } =
              await ctx.supabaseAdmin
                .from("price_alerts")
                .update({
                  is_triggered: true,
                  is_active: false,
                })
                .eq("id", alert.id)
                .eq("is_triggered", false)
                .select("id");

            if (updateError) throw updateError;

            // Prevent duplicate processing.
            if (!updated || updated.length === 0) {
              continue;
            }

            // ==================================
            // IN-APP NOTIFICATION
            // ==================================

            const { error: notificationError } =
              await ctx.supabaseAdmin
                .from("notifications")
                .insert({
                  user_id: alert.user_id,
                  title: "Price Alert Triggered!",
                  message: `${alert.game_title} is now available on ${alert.store} for ₹${currentPrice}. Your target price was ₹${alert.target_price}.`,
                  type: "price_alert",
                  is_read: false,
                });

            if (notificationError) {
              // Restore alert if in-app notification fails.
              await ctx.supabaseAdmin
                .from("price_alerts")
                .update({
                  is_triggered: false,
                  is_active: true,
                })
                .eq("id", alert.id);

              throw notificationError;
            }

            // ==================================
            // GET USER EMAIL
            // ==================================

            const { data: userData, error: userError } =
              await ctx.supabaseAdmin.auth.admin
                .getUserById(alert.user_id);

            if (userError) {
              console.error(
                "Could not fetch user:",
                userError.message,
              );
            }

            // ==================================
            // SEND EMAIL
            // ==================================

            if (userData?.user?.email) {
              try {
                await sendPriceAlertEmail(
                  userData.user.email,
                  alert.game_title,
                  alert.store,
                  currentPrice,
                  Number(alert.target_price),
                  alert.id,
                );

                console.log(
                  "Price alert email sent:",
                  alert.game_title,
                );
              } catch (emailError) {
                console.error(
                  "Email delivery failed:",
                  emailError,
                );
              }
            }

            // ==================================
            // SEND MOBILE PUSH
            // ==================================

            try {
              await sendPushNotification(
                ctx,
                alert.user_id,
                "GamePrice Price Alert!",
                `${alert.game_title} is now ₹${currentPrice} on ${alert.store.toUpperCase()}!`,
              );

              console.log(
                "Push notification processed:",
                alert.game_title,
              );
            } catch (pushError) {
              console.error(
                "Push notification failed:",
                pushError,
              );
            }

            // ==================================
            // SUCCESS
            // ==================================

            triggered++;

            results.push({
              game: alert.game_title,
              currentPrice,
              targetPrice: Number(alert.target_price),
              status: "triggered",
            });

          } catch (error) {
            console.error(
              `Alert failed: ${alert.game_title}`,
              error,
            );

            results.push({
              game: alert.game_title,
              status: "error",
              error:
                error instanceof Error
                  ? error.message
                  : "Unknown error",
            });
          }
        }

        return Response.json({
          success: true,
          message: "Price checking completed!",
          checked,
          triggered,
          skipped,
          results,
        });

      } catch (error) {
        console.error(
          "Price checker error:",
          error,
        );

        return Response.json(
          {
            success: false,
            error:
              error instanceof Error
                ? error.message
                : "Unknown error",
          },
          { status: 500 },
        );
      }
    },
  ),
};