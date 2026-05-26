const http = require("http");
const fs = require("fs");
const path = require("path");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, "utf8");
  raw.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const equalsIndex = trimmed.indexOf("=");
    if (equalsIndex <= 0) return;
    const key = trimmed.slice(0, equalsIndex).trim();
    if (!key || process.env[key]) return;
    let value = trimmed.slice(equalsIndex + 1).trim();
    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  });
}

loadEnvFile(path.join(__dirname, ".env.local"));
loadEnvFile(path.join(__dirname, ".env"));

const db = require("./db");

const PORT = process.env.PORT || 4173;
const ROOT = __dirname;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const GEMINI_TRANSCRIBE_MODEL = process.env.GEMINI_TRANSCRIBE_MODEL || "gemini-3-flash-preview";
const GEMINI_PARSE_MODEL = process.env.GEMINI_PARSE_MODEL || "gemini-3.5-flash";

const SEED_DATA = [
  { id: "seed-01", createdAt: "2026-03-01T08:00:00+05:30", date: "2026-03-01", type: "Breakfast", name: "Protein Oats", transcript: "", ingredients: [], totals: { calories: 320, protein: 24, carbs: 41, fat: 7, fiber: 6 }, bookmarked: false, followUps: [] },
  { id: "seed-02", createdAt: "2026-03-03T13:00:00+05:30", date: "2026-03-03", type: "Lunch", name: "Lemon Chicken Bowl", transcript: "", ingredients: [], totals: { calories: 1180, protein: 90, carbs: 84, fat: 42, fiber: 8 }, bookmarked: false, followUps: [] },
  { id: "seed-03", createdAt: "2026-03-04T15:00:00+05:30", date: "2026-03-04", type: "Snack", name: "Coffee", transcript: "", ingredients: [], totals: { calories: 120, protein: 5, carbs: 11, fat: 4, fiber: 0 }, bookmarked: false, followUps: [] },
  { id: "seed-04", createdAt: "2026-03-08T19:00:00+05:30", date: "2026-03-08", type: "Dinner", name: "Wrap Night", transcript: "", ingredients: [], totals: { calories: 1260, protein: 73, carbs: 98, fat: 41, fiber: 9 }, bookmarked: false, followUps: [] },
  { id: "seed-05", createdAt: "2026-03-10T13:00:00+05:30", date: "2026-03-10", type: "Lunch", name: "Paneer Rice", transcript: "", ingredients: [], totals: { calories: 1175, protein: 62, carbs: 108, fat: 34, fiber: 7 }, bookmarked: false, followUps: [] },
  {
    id: "seed-06", createdAt: "2026-03-18T13:00:00+05:30", date: "2026-03-18", type: "Lunch",
    name: "Chicken Breast tomato soup",
    transcript: "Lunch. Chicken Breast tomato soup. 220 grams chicken breast. 300 grams tomato soup.",
    ingredients: [
      { item: "chicken breast", brand: "", grams: 220, quantityText: "220g", calories: 363, protein: 68, carbs: 0, fat: 8 },
      { item: "tomato soup", brand: "", grams: 300, quantityText: "300g", calories: 165, protein: 5, carbs: 30, fat: 5 }
    ],
    totals: { calories: 528, protein: 73, carbs: 30, fat: 13, fiber: 3 }, bookmarked: false, followUps: []
  },
  {
    id: "seed-07", createdAt: "2026-03-18T15:00:00+05:30", date: "2026-03-18", type: "Snack",
    name: "Kurkure Masala Munch x2",
    transcript: "Snack. Kurkure Masala Munch x2. 70 grams Masala Munch.",
    ingredients: [{ item: "masala munch", brand: "Kurkure", grams: 70, quantityText: "70g", calories: 381, protein: 5, carbs: 40, fat: 22 }],
    totals: { calories: 381, protein: 5, carbs: 40, fat: 22, fiber: 2 }, bookmarked: false, followUps: []
  },
  {
    id: "seed-08", createdAt: "2026-03-18T20:00:00+05:30", date: "2026-03-18", type: "Dinner",
    name: "Greek yogurt side bowl",
    transcript: "Dinner. Greek yogurt side bowl. 150 grams yogurt.",
    ingredients: [{ item: "yogurt", brand: "Greek", grams: 150, quantityText: "150g", calories: 132, protein: 15, carbs: 5, fat: 6 }],
    totals: { calories: 132, protein: 15, carbs: 5, fat: 6, fiber: 0 }, bookmarked: false, followUps: []
  },
  { id: "seed-09", createdAt: "2026-03-19T13:00:00+05:30", date: "2026-03-19", type: "Lunch", name: "Soup again", transcript: "", ingredients: [], totals: { calories: 890, protein: 64, carbs: 55, fat: 27, fiber: 4 }, bookmarked: false, followUps: [] },
  { id: "seed-10", createdAt: "2026-03-20T08:00:00+05:30", date: "2026-03-20", type: "Breakfast", name: "Egg wrap", transcript: "", ingredients: [], totals: { calories: 820, protein: 52, carbs: 71, fat: 31, fiber: 5 }, bookmarked: false, followUps: [] },
  { id: "seed-11", createdAt: "2026-03-21T13:00:00+05:30", date: "2026-03-21", type: "Lunch", name: "Burger combo", transcript: "", ingredients: [], totals: { calories: 1610, protein: 48, carbs: 146, fat: 66, fiber: 4 }, bookmarked: false, followUps: [] },
  { id: "seed-12", createdAt: "2026-03-22T13:00:00+05:30", date: "2026-03-22", type: "Lunch", name: "Lemon Chicken Breast Wrap with Hummus", transcript: "", ingredients: [], totals: { calories: 1245, protein: 92, carbs: 77, fat: 39, fiber: 8 }, bookmarked: true, followUps: [] },
  { id: "seed-13", createdAt: "2026-03-24T19:00:00+05:30", date: "2026-03-24", type: "Dinner", name: "Pasta", transcript: "", ingredients: [], totals: { calories: 1480, protein: 66, carbs: 143, fat: 46, fiber: 7 }, bookmarked: false, followUps: [] },
  { id: "seed-14", createdAt: "2026-03-30T13:00:00+05:30", date: "2026-03-30", type: "Lunch", name: "Chicken bowl", transcript: "", ingredients: [], totals: { calories: 1210, protein: 93, carbs: 86, fat: 37, fiber: 8 }, bookmarked: false, followUps: [] }
];

if (db.isFirstRun()) {
  SEED_DATA.forEach((meal) => db.insertMeal(meal));
  console.log(`Seeded ${SEED_DATA.length} demo meals.`);
}

const MEAL_PARSE_SCHEMA = {
  type: "object",
  description: "Editable confirmation payload for one meal log.",
  properties: {
    mealName: { type: "string", description: "Short reusable meal name (2-4 words)." },
    mealType: {
      type: "string",
      enum: ["Breakfast", "Lunch", "Dinner", "Snack", "Drink", "Meal Prep"],
      description: "Meal type — must be exactly one of the listed values."
    },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item:         { type: "string" },
          brand:        { type: "string" },
          quantityText: { type: "string" },
          grams:        { type: "number", minimum: 0 },
          calories:     { type: "number", minimum: 0 },
          protein:      { type: "number", minimum: 0 },
          carbs:        { type: "number", minimum: 0 },
          fat:          { type: "number", minimum: 0 }
        },
        required: ["item", "brand", "quantityText", "grams", "calories", "protein", "carbs", "fat"]
      }
    },
    totals: {
      type: "object",
      properties: {
        calories: { type: "number", minimum: 0 },
        protein:  { type: "number", minimum: 0 },
        carbs:    { type: "number", minimum: 0 },
        fat:      { type: "number", minimum: 0 },
        fiber:    { type: "number", minimum: 0 }
      },
      required: ["calories", "protein", "carbs", "fat", "fiber"]
    },
    assumptions: {
      type: "array",
      items: { type: "string" }
    },
    clarificationQuestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          reason:   { type: "string" },
          impact:   { type: "string" }
        },
        required: ["question", "reason", "impact"]
      }
    },
    confidenceScore: { type: "number", minimum: 0, maximum: 1 },
    calendarReadyData: {
      type: "object",
      properties: {
        title:     { type: "string" },
        calories:  { type: "number", minimum: 0 },
        protein:   { type: "number", minimum: 0 },
        timestamp: { type: "string" }
      },
      required: ["title", "calories", "protein", "timestamp"]
    },
    savedMealReadyData: {
      type: "object",
      properties: {
        name:            { type: "string" },
        type:            { type: "string" },
        defaultServings: { type: "number", minimum: 0 }
      },
      required: ["name", "type", "defaultServings"]
    }
  },
  required: [
    "mealName", "mealType", "ingredients", "totals",
    "assumptions", "clarificationQuestions", "confidenceScore",
    "calendarReadyData", "savedMealReadyData"
  ]
};

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8"
};

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => { data += chunk; });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

function geminiUrl(model) {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

function sanitizeMimeType(value, fallback) {
  const raw = String(value || "").trim();
  if (!raw) return fallback;
  const baseType = raw.split(";")[0].trim().toLowerCase();
  return baseType || fallback;
}

function extractGeminiText(data) {
  return (data.candidates || [])
    .flatMap((candidate) => candidate.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();
}

async function callGemini(model, payload, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const response = await fetch(geminiUrl(model), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
      },
      body: JSON.stringify(payload)
    });

    const raw = await response.text();
    let data = {};
    try {
      data = JSON.parse(raw);
    } catch (error) {
      data = { error: { message: raw || "Gemini request failed." } };
    }

    const isOverloaded = !response.ok && (response.status === 503 || (data.error?.message || "").includes("high demand"));
    if (isOverloaded && attempt < retries) {
      await new Promise((r) => setTimeout(r, attempt * 2000));
      continue;
    }

    return { response, data };
  }
}

function normalizeParsedMeal(parsedMeal, mealTime) {
  const totals = parsedMeal.totals || {};
  return {
    mealName:   parsedMeal.mealName || "",
    mealType:   parsedMeal.mealType || "",
    ingredients: Array.isArray(parsedMeal.ingredients) ? parsedMeal.ingredients : [],
    calories: Number(totals.calories ?? parsedMeal.calories ?? 0),
    protein:  Number(totals.protein  ?? parsedMeal.protein  ?? 0),
    carbs:    Number(totals.carbs    ?? parsedMeal.carbs    ?? 0),
    fat:      Number(totals.fat      ?? parsedMeal.fat      ?? 0),
    fiber:    Number(totals.fiber    ?? parsedMeal.fiber    ?? 0),
    assumptions: Array.isArray(parsedMeal.assumptions) ? parsedMeal.assumptions : [],
    clarificationQuestions: Array.isArray(parsedMeal.clarificationQuestions)
      ? parsedMeal.clarificationQuestions.map((entry) => {
          if (typeof entry === "string") return { question: entry, reason: "", impact: "" };
          return {
            question: entry.question || "",
            reason:   entry.reason   || "",
            impact:   entry.impact   || ""
          };
        })
      : [],
    confidenceScore: Number(parsedMeal.confidenceScore ?? 0),
    calendarReadyData: {
      title:     parsedMeal.calendarReadyData?.title    || parsedMeal.mealName || "",
      calories:  Number(parsedMeal.calendarReadyData?.calories  ?? totals.calories ?? 0),
      protein:   Number(parsedMeal.calendarReadyData?.protein   ?? totals.protein  ?? 0),
      timestamp: parsedMeal.calendarReadyData?.timestamp || mealTime || new Date().toISOString()
    },
    savedMealReadyData: {
      name:            parsedMeal.savedMealReadyData?.name || parsedMeal.mealName || "",
      type:            parsedMeal.savedMealReadyData?.type || parsedMeal.mealType || "",
      defaultServings: Number(parsedMeal.savedMealReadyData?.defaultServings ?? 1)
    }
  };
}

async function handleTranscribe(req, res) {
  if (!GEMINI_API_KEY) {
    return sendJson(res, 500, { error: "GEMINI_API_KEY is not configured on the server." });
  }

  const body = JSON.parse(await readBody(req));
  const { audioBase64, mimeType, prompt } = body;
  const safeMimeType = sanitizeMimeType(mimeType, "audio/webm");
  const transcriptionPrompt = prompt ||
    "Transcribe this meal log clearly. Preserve brand names, packet names, quantities, units, and cooking words exactly when possible. Return only the transcript text.";

  const { response, data } = await callGemini(GEMINI_TRANSCRIBE_MODEL, {
    systemInstruction: {
      parts: [{ text: "You are a precise speech transcription engine for a meal logging app." }]
    },
    contents: [{
      role: "user",
      parts: [
        { text: transcriptionPrompt },
        { inlineData: { mimeType: safeMimeType, data: audioBase64 } }
      ]
    }]
  });

  if (!response.ok) {
    return sendJson(res, response.status, {
      error: data.error?.message || "Gemini transcription request failed.",
      code:  data.error?.status  || data.error?.code || null
    });
  }

  return sendJson(res, 200, { text: extractGeminiText(data) });
}

async function handleParseMeal(req, res) {
  if (!GEMINI_API_KEY) {
    return sendJson(res, 500, { error: "GEMINI_API_KEY is not configured on the server." });
  }

  const body = JSON.parse(await readBody(req));
  const { transcript, mealDate, mealTime, systemPrompt } = body;

  // Phase 2a: grounded nutritional research via Google Search
  // NOTE: responseSchema cannot be used alongside googleSearch — they're mutually exclusive in the API
  let groundedResearch = "";
  try {
    const { response: gr, data: gd } = await callGemini(GEMINI_PARSE_MODEL, {
      systemInstruction: {
        parts: [{ text: "You are a nutrition researcher. Use Google Search to find accurate calorie, protein, carbs, fat, and fiber data per 100g for the specific foods and brands mentioned. Be concise and factual." }]
      },
      contents: [{
        role: "user",
        parts: [{
          text: `Find nutritional data for each food and brand in this meal log. Include calories, protein, carbs, fat per 100g.\n\nMeal: ${transcript}\nDate: ${mealDate}`
        }]
      }],
      tools: [{ googleSearch: {} }]
    });

    if (gr.ok) {
      groundedResearch = extractGeminiText(gd);
    } else {
      console.warn("Phase 2a grounded search failed:", gd.error?.message);
    }
  } catch (err) {
    console.warn("Phase 2a error (non-fatal, continuing without grounding):", err.message);
  }

  // Phase 2b: structured extraction using grounded research + original transcript
  const { response, data } = await callGemini(GEMINI_PARSE_MODEL, {
    systemInstruction: {
      parts: [{ text: systemPrompt }]
    },
    contents: [{
      role: "user",
      parts: [{
        text: JSON.stringify({
          transcript,
          mealDate,
          mealTime,
          groundedResearch,
          task: "Extract structured meal nutrition data. Use groundedResearch as the primary source for calorie values when available. Keep clarificationQuestions to at most 3."
        })
      }]
    }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: MEAL_PARSE_SCHEMA
    }
  });

  if (!response.ok) {
    return sendJson(res, response.status, {
      error: data.error?.message || "Gemini meal parsing request failed.",
      code:  data.error?.status  || data.error?.code || null
    });
  }

  let parsedMeal = {};
  try {
    parsedMeal = JSON.parse(extractGeminiText(data) || "{}");
  } catch (error) {
    return sendJson(res, 500, { error: "Could not parse Gemini response into JSON." });
  }

  return sendJson(res, 200, { parsedMeal: normalizeParsedMeal(parsedMeal, mealTime) });
}

async function handleGenerateRecipe(req, res) {
  const { name, ingredients, totals } = JSON.parse(await readBody(req));
  const ingredientList = (ingredients || [])
    .map((i) => `${i.quantityText || (i.grams + "g")} ${i.item}`)
    .join(", ");
  const kcal = Math.round(totals?.calories || 0);
  const prompt =
    `Write a brief recipe for "${name}" (${kcal} kcal). ` +
    `Ingredients: ${ingredientList || "as needed"}. ` +
    `Give 3-5 numbered steps, plain text only, under 120 words.`;

  const { response, data } = await callGemini(GEMINI_PARSE_MODEL, {
    contents: [{ role: "user", parts: [{ text: prompt }] }]
  });
  if (!response.ok) return sendJson(res, 500, { error: "Recipe generation failed" });

  const recipe = extractGeminiText(data).trim();
  return sendJson(res, 200, { recipe });
}

const server = http.createServer(async (req, res) => {
  // CORS headers for localtunnel / iOS Safari access
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  // Permanently bypass localtunnel's visitor-verification landing page.
  // When this cookie is present on *.loca.lt, the proxy skips its splash screen.
  res.setHeader("Set-Cookie", "bypass-tunnel-reminder=1; Path=/; SameSite=None; Secure");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  try {
    if (req.method === "POST" && req.url === "/api/transcribe") {
      return await handleTranscribe(req, res);
    }

    if (req.method === "POST" && req.url === "/api/parse-meal") {
      return await handleParseMeal(req, res);
    }

    if (req.method === "POST" && req.url === "/api/generate-recipe") {
      return await handleGenerateRecipe(req, res);
    }

    if (req.method === "GET" && req.url === "/api/meals") {
      return sendJson(res, 200, { meals: db.getAllMeals() });
    }

    if (req.method === "POST" && req.url === "/api/meals") {
      const meal = JSON.parse(await readBody(req));
      db.insertMeal(meal);
      return sendJson(res, 201, { ok: true });
    }

    const putMatch = req.method === "PUT" && req.url.match(/^\/api\/meals\/([^/?]+)$/);
    if (putMatch) {
      const id = decodeURIComponent(putMatch[1]);
      const meal = JSON.parse(await readBody(req));
      if (!db.getMealById(id)) return sendJson(res, 404, { error: "Meal not found" });
      db.updateMeal({ ...meal, id });
      return sendJson(res, 200, { ok: true });
    }

    const deleteMatch = req.method === "DELETE" && req.url.match(/^\/api\/meals\/([^/?]+)$/);
    if (deleteMatch) {
      const id = decodeURIComponent(deleteMatch[1]);
      db.deleteMeal(id);
      return sendJson(res, 200, { ok: true });
    }

    let requestPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const filePath = path.join(ROOT, requestPath);
    if (!filePath.startsWith(ROOT)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    fs.readFile(filePath, (err, fileData) => {
      if (err) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": mime[path.extname(filePath)] || "text/plain; charset=utf-8" });
      res.end(fileData);
    });
  } catch (error) {
    console.error("Server route error:", error);
    sendJson(res, 500, { error: error.message || "Server error" });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`LISTENING http://0.0.0.0:${PORT}`);
});
