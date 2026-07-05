/**
 * Cloudflare Worker для серверной валидации Telegram Web App initData
 * 
 * Как использовать:
 * 1. Зайди на https://dash.cloudflare.com → Workers & Pages → Create Worker
 * 2. Вставь этот код
 * 3. Настрой переменные окружения:
 *    - BOT_TOKEN = твой токен бота (из @BotFather)
 *    - ALLOWED_USERS = JSON массив ID, например: ["5817328317", "123456789"]
 * 4. Deploy
 * 5. Скопируй URL воркера (типа https://your-worker.yourname.workers.dev)
 * 6. Вставь этот URL в HTML в переменную VALIDATION_ENDPOINT
 */

export default {
  async fetch(request, env) {
    // Разрешаем CORS (чтобы Mini App мог обращаться)
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    try {
      const { initData } = await request.json();

      if (!initData) {
        return jsonResponse({ ok: false, error: "initData is required" }, 400);
      }

      // Валидация initData
      const isValid = await validateInitData(initData, env.BOT_TOKEN);
      
      if (!isValid) {
        return jsonResponse({ ok: false, error: "Invalid signature" }, 403);
      }

      // Парсим данные пользователя
      const params = new URLSearchParams(initData);
      const user = JSON.parse(params.get("user") || "{}");
      const authDate = parseInt(params.get("auth_date") || "0", 10);

      // Проверка, что данные не устарели (максимум 1 день)
      if (Date.now() / 1000 - authDate > 86400) {
        return jsonResponse({ ok: false, error: "Data is too old" }, 403);
      }

      // Проверка, есть ли пользователь в белом списке (опционально)
      const allowedUsers = JSON.parse(env.ALLOWED_USERS || "[]");
      const isAllowed = allowedUsers.length === 0 || allowedUsers.includes(String(user.id));

      if (!isAllowed) {
        return jsonResponse({ 
          ok: false, 
          error: "User not in allowed list",
          user: { id: user.id, first_name: user.first_name }
        }, 403);
      }

      // Успех
      return jsonResponse({
        ok: true,
        user: {
          id: user.id,
          first_name: user.first_name,
          last_name: user.last_name || "",
          username: user.username || "",
          is_premium: !!user.is_premium
        },
        auth_date: authDate
      });

    } catch (e) {
      return jsonResponse({ ok: false, error: e.message }, 500);
    }
  }
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

/**
 * Проверка подписи initData (официальный алгоритм Telegram)
 */
async function validateInitData(initData, botToken) {
  const urlParams = new URLSearchParams(initData);
  const hash = urlParams.get("hash");
  
  if (!hash) return false;

  urlParams.delete("hash");

  // Сортируем и собираем data-check-string
  const dataCheckString = [...urlParams.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  // Создаём secret_key = HMAC_SHA256("WebAppData", bot_token)
  const encoder = new TextEncoder();
  const secretKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode("WebAppData"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const secretKeyBuffer = await crypto.subtle.sign(
    "HMAC",
    secretKey,
    encoder.encode(botToken)
  );

  // Вычисляем HMAC от dataCheckString
  const key = await crypto.subtle.importKey(
    "raw",
    secretKeyBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(dataCheckString)
  );

  // Преобразуем в hex
  const computedHash = Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");

  return computedHash === hash;
}