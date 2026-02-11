import express from "express";

const app = express();
const PORT = process.env.PORT || 8080;

// K8s service name of your existing Flutter web app
const FLUTTER_TARGET =
  process.env.FLUTTER_TARGET ||
  "http://web-website-dev.dev.svc.cluster.local"; // adjust namespace/name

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

app.listen(PORT, () => {
  console.log(`Metadata server listening on port ${PORT}, proxy to ${FLUTTER_TARGET}`);
});
