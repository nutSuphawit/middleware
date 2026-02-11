import express from "express";
import { createProxyMiddleware } from "http-proxy-middleware";

const app = express();
const PORT = process.env.PORT || 8080;

// K8s service name of your existing Flutter web app
const FLUTTER_TARGET =
  process.env.FLUTTER_TARGET ||
  "http://web-website-dev.dev.svc.cluster.local"; // adjust namespace/name

const BOT_UA_REGEX =
  /facebookexternalhit|Facebot|Twitterbot|Slackbot|Slackbot-LinkExpanding|Slack-ImgProxy|WhatsApp|TelegramBot|LinkedInBot|line|Line|Discordbot|Googlebot|bingbot|DuckDuckBot/i;

function isBot(req) {
  const ua = req.headers["user-agent"] || "";
  return BOT_UA_REGEX.test(ua);
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// --- Dynamic meta builders ----

// Example: fetch product info from your API
async function fetchProductMeta(productId) {
  // TODO: call your real API here using fetch/axios
  // const res = await fetch(`${process.env.API_BASE_URL}/product/${productId}`);
  // const p = await res.json();

  return {
    title: `Product ${productId} - Bangkok Drugstore`,
    description: `ซื้อสินค้า ${productId} จาก Bangkok Drugstore พร้อมส่งไว`,
    image: "https://your-cdn.example.com/og/product-default.png",
    url: `https://web.bangkokdrugstore.co.th/product/${productId}`,
  };
}

function defaultMeta(path) {
  return {
    title: "ร้านยากรุงเทพ: ปรึกษาเภสัชกรตลอด 24 ชั่วโมง",
    description: "ปรึกษาเภสัชกรตลอด 24 ชั่วโมง ไม่มีค่าใช้จ่าย ส่งด่วนถึงมือคุณภายใน 4 ชั่วโมง ยังมีบริการและสิทธิประโยชน์อื่นๆอีกมากมาย เช่น ค้นหาสาขาและเภสัชกรร้านยากรุงเทพใกล้บ้าน มีสินค้ามากมายให้คุณได้เลือก วิตามิน อาหารเสริม เวชภัณฑ์ และผลิตภัณฑ์สุขภาพมากกว่า 2,000 รายการ",
    image: "https://storage.googleapis.com/bds_mobile/partner/Test-Logo.svg.png",
    url: `https://dev-mobile.bangkokdrugstore.co.th${path}`,
  };
}

function renderMetaHtml({ title, description, image, url }) {
  return `<!DOCTYPE html>
<html lang="th">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />

    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${image}" />

    <meta name="robots" content="index,follow" />

    <meta property="fb:app_id" content="1311767897024089" />
    <meta property="al:android:url" content="dev-mobile.bangkokdrugstore://dev-mobile.bangkokdrugstore.co.th" />
    <meta property="al:android:package" content="com.bds.mobile.debug" />
    <meta property="al:android:app_name" content="ร้านยากรุงเทพ" />
    <meta property="al:ios:url" content="dev-mobile.bangkokdrugstore://dev-mobile.bangkokdrugstore.co.th" />
    <meta property="al:ios:app_store_id" content="1525525915" />
    <meta property="al:ios:app_name" content="ร้านยากรุงเทพ" />
  </head>
  <body>
  </body>
</html>`;
}

// Proxy middleware to your existing Flutter service
const flutterProxy = createProxyMiddleware({
  target: FLUTTER_TARGET,
  changeOrigin: true,
});

const TRUEMONEY_FE_BASE_URL =
  process.env.TRUEMONEY_FE_BASE_URL ||
  "https://dev-mobile.bangkokdrugstore.co.th/truemoney";

app.get("/middleware/truemoney*", (req, res) => {
  const token = req.header("TMN-Access-Token");
  const token_type = req.header("TMN-Token-Type");
  const state = req.header("TMN-State");
  const ttl = req.header("TMN-Expires-In");

  if (!token || !token_type || !ttl) {
    console.warn("[TRUEMONEY] Missing one or more TMN headers", {
      token: !!token,
      tokenType: !!token_type,
      state: !!state,
      ttl: !!ttl,
    });
    return res.status(400).send("Missing TMN headers");
  }

  const extraPath = req.path.replace("/middleware/truemoney", "") || "";
  let redirectUrl = `${TRUEMONEY_FE_BASE_URL}${extraPath}`;

  const params = new URLSearchParams();
  params.append("token", token);
  params.append("token_type", token_type);
  params.append("state", state);
  params.append("ttl", ttl);

  for (const [key, value] of Object.entries(req.query)) {
      params.append(key, value);
    }

  redirectUrl += `?${params.toString()}`;

  console.log(`[TRUEMONEY] Redirecting to: ${redirectUrl}`);
  return res.redirect(302, redirectUrl);
});

// Single middleware: if bot → meta, else → proxy to Flutter
app.use(async (req, res, next) => {
  console.log(
    `[REQ] ${req.method} ${req.originalUrl} UA=${req.headers['user-agent'] || ''}`
  );

  if (!isBot(req)) {
    return flutterProxy(req, res, next);
  }

  try {
    const path = req.path;
    let meta;
    console.log('path', path)
    if (path.startsWith("/product")) {
      const productId = path.split("/")[2];
      // meta = await fetchProductMeta(productId);
      meta = {
        title: `product - Bangkok Drugstore`,
        description: "product ดีๆ จาก Bangkok Drugstore",
        image: "https://storage.googleapis.com/bds_mobile/partner/hibro.png",
        url: `https://dev-mobile.bangkokdrugstore.co.th${path}`,
      };
      console.log('product')
    } else if (path.startsWith("/promotion")) {
      const slug = req.query.id
      meta = {
        title: `โปรโมชัน ${slug} - Bangkok Drugstore`,
        description: "โปรดีๆ จาก Bangkok Drugstore",
        image: "https://storage.googleapis.com/bds_mobile/partner/ais.jpeg",
        url: `https://dev-mobile.bangkokdrugstore.co.th${path}`,
      };
      console.log('promotion', slug)
    } else {
      meta = defaultMeta(path);
    }

    const html = renderMetaHtml(meta);
    return res.status(200).send(html);
  } catch (e) {
    console.error("Error building metadata:", e);
    const meta = defaultMeta(req.path);
    const html = renderMetaHtml(meta);
    return res.status(200).send(html);
  }
});

app.listen(PORT, () => {
  console.log(`Metadata server listening on port ${PORT}, proxy to ${FLUTTER_TARGET}`);
});
