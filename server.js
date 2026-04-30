const express = require("express");
const fetch = require("node-fetch");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Epic Games constants
const EPIC_CLIENT_ID = "3446cd72694c4a4485d81b77adbb2141"; // Fortnite client ID (public)
const EPIC_CLIENT_SECRET = "9209d4a5e25a457fb9b07489d313b41a"; // Fortnite client secret (public)
const BASIC_TOKEN = Buffer.from(`${EPIC_CLIENT_ID}:${EPIC_CLIENT_SECRET}`).toString("base64");

// Step 1: Get device code (user visits Epic login URL)
app.get("/api/auth/device-code", async (req, res) => {
  try {
    const response = await fetch("https://account-public-service-prod03.ol.epicgames.com/account/api/oauth/deviceAuthorization", {
      method: "POST",
      headers: {
        Authorization: `Basic ${BASIC_TOKEN}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "prompt=login",
    });

    if (!response.ok) {
      const err = await response.text();
      return res.status(500).json({ error: "Failed to get device code", details: err });
    }

    const data = await response.json();
    res.json({
      device_code: data.device_code,
      user_code: data.user_code,
      verification_uri: data.verification_uri_complete || data.verification_uri,
      expires_in: data.expires_in,
      interval: data.interval || 5,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Step 2: Poll for token using device code
app.post("/api/auth/token", async (req, res) => {
  const { device_code } = req.body;
  if (!device_code) return res.status(400).json({ error: "device_code required" });

  try {
    const response = await fetch("https://account-public-service-prod03.ol.epicgames.com/account/api/oauth/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${BASIC_TOKEN}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `grant_type=device_code&device_code=${device_code}`,
    });

    const data = await response.json();

    if (!response.ok) {
      // authorization_pending = user hasn't logged in yet
      return res.status(response.status).json(data);
    }

    res.json({ access_token: data.access_token, account_id: data.account_id });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Step 3: Fetch locker (QueryProfile)
app.post("/api/locker", async (req, res) => {
  const { access_token, account_id } = req.body;
  if (!access_token || !account_id) {
    return res.status(400).json({ error: "access_token and account_id required" });
  }

  try {
    const response = await fetch(
      `https://fortnite-public-service-prod11.ol.epicgames.com/fortnite/api/game/v2/profile/${account_id}/client/QueryProfile?profileId=athena&rvn=-1`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }
    );

    if (!response.ok) {
      const err = await response.text();
      return res.status(500).json({ error: "Failed to fetch locker", details: err });
    }

    const data = await response.json();
    const items = data.profileChanges?.[0]?.profile?.items || {};

    // Filter for cosmetics (skins, pickaxes, gliders, emotes, backblings, wraps)
    const COSMETIC_TYPES = ["AthenaCharacter", "AthenaPickaxe", "AthenaGlider", "AthenaDance", "AthenaBackpack", "AthenaItemWrap", "AthenaSkyDiveContrail", "AthenaLoadingScreen", "AthenaMusicPack"];

    const locker = Object.values(items)
      .filter((item) => COSMETIC_TYPES.includes(item.templateId?.split(":")[0]))
      .map((item) => ({
        id: item.templateId?.split(":")[1]?.toLowerCase(),
        type: item.templateId?.split(":")[0],
      }));

    res.json({ locker });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Step 4: Fetch cosmetic prices + info from fortnite-api.com
app.post("/api/prices", async (req, res) => {
  const { ids } = req.body;
  if (!ids || !Array.isArray(ids)) return res.status(400).json({ error: "ids array required" });

  try {
    const results = [];

    // Batch fetch — fortnite-api.com supports searching by ID
    // We'll fetch all cosmetics and filter (their API doesn't support bulk ID lookup easily)
    // Use a set for fast lookup
    const idSet = new Set(ids.map((i) => i.toLowerCase()));

    const response = await fetch("https://fortnite-api.com/v2/cosmetics/br");
    if (!response.ok) throw new Error("fortnite-api.com unreachable");

    const data = await response.json();
    const allCosmetics = data.data || [];

    for (const cosmetic of allCosmetics) {
      if (idSet.has(cosmetic.id?.toLowerCase())) {
        results.push({
          id: cosmetic.id,
          name: cosmetic.name,
          rarity: cosmetic.rarity?.displayValue || "Common",
          type: cosmetic.type?.displayValue || "Unknown",
          price: cosmetic.shopHistory ? getRarityPrice(cosmetic.rarity?.value) : null,
          image: cosmetic.images?.smallIcon || cosmetic.images?.icon || null,
        });
      }
    }

    res.json({ cosmetics: results });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Rarity-based V-Bucks pricing (standard Fortnite shop prices)
function getRarityPrice(rarity) {
  const prices = {
    common: 500,
    uncommon: 800,
    rare: 1200,
    epic: 1500,
    legendary: 2000,
    marvel: 1500,
    dc: 1500,
    icon: 1500,
    gaming_legends: 1500,
    star_wars: 1500,
    dark: 1200,
    shadow: 1200,
    frozen: 1500,
    lava: 1500,
  };
  return prices[rarity?.toLowerCase()] || 800;
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
