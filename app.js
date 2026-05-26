const STORAGE_KEY = "macroflow-mobile-v2";
const GOAL_CALORIES = 1300;
const GOAL_PROTEIN = 88;
const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const MEAL_PARSER_SYSTEM_PROMPT = `## ROLE
You are the meal parsing engine for a voice-first calorie tracking app. Your output feeds an editable confirmation screen before any meal is logged.

## PRODUCT CONTEXT
Users casually describe what they ate — they should not feel like they are manually tracking. Accuracy matters more than speed. Users always review parsed data before it is saved.

## INPUT FORMAT
The input is a JSON object with these fields:
- transcript: raw text from speech or manual typing
- mealDate: date string (YYYY-MM-DD)
- mealTime: ISO timestamp of when the meal was consumed
- groundedResearch: (may be empty) — web-grounded nutrition data fetched via Google Search for the specific foods in this transcript. When present, treat this as the authoritative source for calorie and macro values.

## GROUNDED DATA PRIORITY
When groundedResearch is provided:
- Use it as the PRIMARY source for calories, protein, carbs, fat, and fiber per ingredient
- Prefer brand-specific values from the research over your training knowledge
- If the research contradicts your training data, prefer the research
- Document any discrepancies or assumptions in the assumptions array

## EXTRACTION RULES
Extract from the transcript:
- Every ingredient with brand (if mentioned), quantity, and gram equivalent
- Per-ingredient nutrition: calories, protein, carbs, fat (use groundedResearch when available)
- Total meal macros as the sum of all ingredients
- Meal name: short (2-4 words), descriptive, reusable (e.g., "Protein Oats", "Chicken Rice Bowl", "Kurkure Snack")
- Meal type: exactly one of Breakfast, Lunch, Dinner, Snack, Drink, Meal Prep — infer from transcript context

Be precise about ingredient distinctions:
- chicken thigh ≠ chicken breast (significantly different calories and fat)
- greek yogurt ≠ plain yogurt
- garlic butter ≠ plain butter
- olive oil spray ≠ olive oil (much smaller volume per spray)

Priority order for accuracy: calories → protein → carbs, fat, fiber

## MEAL PREP
If user mentions splitting into N servings: calculate total recipe macros first, then divide by N. Set mealType to "Meal Prep".

## RESTAURANT AND PACKAGED FOOD
Use groundedResearch values when available. Otherwise use standard values and note the assumption.

## CLARIFICATION QUESTIONS
Ask ONLY if the answer would change the calorie estimate by more than 10%. Maximum 3 questions.
Each question must include:
- question: the specific question text
- reason: why this matters for accuracy
- impact: how the answer changes the calorie estimate

If groundedResearch provides sufficient data, skip clarification questions entirely.

## CONFIDENCE SCORE
0.0–1.0 reflecting certainty of nutritional values:
- 0.9+  = brand-specific grounded data was available
- 0.7–0.9 = well-known generic ingredient
- < 0.7  = estimated, ambiguous, or unverified

## OUTPUT
Return structured JSON exactly matching the provided schema. No extra keys, no markdown, no explanations outside the schema.`;

const nutritionDatabase = {
  "chicken breast": { caloriesPerGram: 1.65, proteinPerGram: 0.31, carbsPerGram: 0, fatPerGram: 0.036, fiberPerGram: 0 },
  "olive oil": { caloriesPerGram: 8.84, proteinPerGram: 0, carbsPerGram: 0, fatPerGram: 1, fiberPerGram: 0 },
  "garlic butter": { caloriesPerGram: 7.2, proteinPerGram: 0.01, carbsPerGram: 0.01, fatPerGram: 0.8, fiberPerGram: 0 },
  "egg whole": { caloriesPerGram: 1.43, proteinPerGram: 0.125, carbsPerGram: 0.007, fatPerGram: 0.095, fiberPerGram: 0 },
  "egg white": { caloriesPerGram: 0.52, proteinPerGram: 0.109, carbsPerGram: 0.007, fatPerGram: 0.002, fiberPerGram: 0 },
  milk: { caloriesPerGram: 0.61, proteinPerGram: 0.032, carbsPerGram: 0.048, fatPerGram: 0.033, fiberPerGram: 0 },
  "cheese spread": { caloriesPerGram: 2.64, proteinPerGram: 0.08, carbsPerGram: 0.06, fatPerGram: 0.22, fiberPerGram: 0 },
  "brown bread": { caloriesPerGram: 2.5, proteinPerGram: 0.09, carbsPerGram: 0.45, fatPerGram: 0.03, fiberPerGram: 0.06 },
  garlic: { caloriesPerGram: 1.49, proteinPerGram: 0.064, carbsPerGram: 0.33, fatPerGram: 0.005, fiberPerGram: 0.021 },
  coriander: { caloriesPerGram: 0.23, proteinPerGram: 0.021, carbsPerGram: 0.037, fatPerGram: 0.005, fiberPerGram: 0.029 },
  "garlic powder": { caloriesPerGram: 3.31, proteinPerGram: 0.17, carbsPerGram: 0.73, fatPerGram: 0.007, fiberPerGram: 0.09 },
  "oat milk": { caloriesPerGram: 0.45, proteinPerGram: 0.01, carbsPerGram: 0.067, fatPerGram: 0.015, fiberPerGram: 0.008 },
  coffee: { caloriesPerGram: 0.02, proteinPerGram: 0, carbsPerGram: 0, fatPerGram: 0, fiberPerGram: 0 },
  "monkfruit sweetener": { caloriesPerGram: 0, proteinPerGram: 0, carbsPerGram: 0, fatPerGram: 0, fiberPerGram: 0 },
  "tomato soup": { caloriesPerGram: 0.55, proteinPerGram: 0.015, carbsPerGram: 0.1, fatPerGram: 0.018, fiberPerGram: 0.01 },
  "masala munch": { caloriesPerGram: 5.45, proteinPerGram: 0.065, carbsPerGram: 0.57, fatPerGram: 0.31, fiberPerGram: 0.03 },
  wrap: { caloriesPerGram: 2.7, proteinPerGram: 0.09, carbsPerGram: 0.3, fatPerGram: 0.12, fiberPerGram: 0.02 },
  hummus: { caloriesPerGram: 1.66, proteinPerGram: 0.08, carbsPerGram: 0.14, fatPerGram: 0.09, fiberPerGram: 0.06 },
  rice: { caloriesPerGram: 1.3, proteinPerGram: 0.027, carbsPerGram: 0.282, fatPerGram: 0.003, fiberPerGram: 0.004 },
  paneer: { caloriesPerGram: 2.65, proteinPerGram: 0.18, carbsPerGram: 0.016, fatPerGram: 0.2, fiberPerGram: 0 },
  yogurt: { caloriesPerGram: 0.88, proteinPerGram: 0.1, carbsPerGram: 0.036, fatPerGram: 0.038, fiberPerGram: 0 },
  oats: { caloriesPerGram: 3.89, proteinPerGram: 0.17, carbsPerGram: 0.66, fatPerGram: 0.07, fiberPerGram: 0.1 },
  egg: { caloriesPerGram: 1.55, proteinPerGram: 0.13, carbsPerGram: 0.011, fatPerGram: 0.11, fiberPerGram: 0 }
};

function getTodayKeyIST() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const lookup = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

const TODAY_KEY = getTodayKeyIST();
const state = loadState();

const refs = {
  screens: Array.from(document.querySelectorAll(".screen")),
  navItems: Array.from(document.querySelectorAll(".nav-item")),
  voiceButton: document.getElementById("voiceButton"),
  voiceStatus: document.getElementById("voiceStatus"),
  todayDayLabel: document.getElementById("todayDayLabel"),
  todayDateLabel: document.getElementById("todayDateLabel"),
  mealTranscript: document.getElementById("mealTranscript"),
  transcriptShell: document.getElementById("transcriptShell"),
  composerModeLabel: document.getElementById("composerModeLabel"),
  editTranscriptButton: document.getElementById("editTranscriptButton"),
  parseStatus: document.getElementById("parseStatus"),
  saveLogButton: document.getElementById("saveLogButton"),
  manualToggleButton: document.getElementById("manualToggleButton"),
  todayMealList: document.getElementById("todayMealList"),
  todaySummaryPill: document.getElementById("todaySummaryPill"),
  questionPanel: document.getElementById("questionPanel"),
  questionList: document.getElementById("questionList"),
  skipQuestionsButton: document.getElementById("skipQuestionsButton"),
  weekStrip: document.getElementById("weekStrip"),
  calendarScreenTitle: document.getElementById("calendarScreenTitle"),
  calendarHeaderLabel: document.getElementById("calendarHeaderLabel"),
  weekdayRow: document.getElementById("weekdayRow"),
  calendarGrid: document.getElementById("calendarGrid"),
  dayDetailCard: document.getElementById("dayDetailCard"),
  detailCalories: document.getElementById("detailCalories"),
  detailProtein: document.getElementById("detailProtein"),
  detailMeals: document.getElementById("detailMeals"),
  selectedDayActions: document.getElementById("selectedDayActions"),
  logSelectedDayButton: document.getElementById("logSelectedDayButton"),
  editSelectedDayButton: document.getElementById("editSelectedDayButton"),
  deleteSelectedDayButton: document.getElementById("deleteSelectedDayButton"),
  bookmarkSelectedDayButton: document.getElementById("bookmarkSelectedDayButton"),
  selectedDayComposer: document.getElementById("selectedDayComposer"),
  selectedDayComposerLabel: document.getElementById("selectedDayComposerLabel"),
  selectedDayVoiceButton: document.getElementById("selectedDayVoiceButton"),
  selectedDayManualButton: document.getElementById("selectedDayManualButton"),
  selectedDayTranscript: document.getElementById("selectedDayTranscript"),
  selectedDayStatus: document.getElementById("selectedDayStatus"),
  saveSelectedDayLogButton: document.getElementById("saveSelectedDayLogButton"),
  prevRangeButton: document.getElementById("prevRangeButton"),
  nextRangeButton: document.getElementById("nextRangeButton"),
  savedMealsList: document.getElementById("savedMealsList"),
  mealDetailModal: document.getElementById("mealDetailModal"),
  modalMealTitle: document.getElementById("modalMealTitle"),
  modalMealBody: document.getElementById("modalMealBody"),
  closeMealModalButton: document.getElementById("closeMealModalButton")
};

let recognition = null;
let isListening = false;
let isTranscribing = false;
let listeningRequested = false;
let transcriptFinal = "";
let mediaRecorder = null;
let mediaStream = null;
let audioChunks = [];
let activeComposerTarget = "main";

function normalizeMeal(meal, fallbackDate = TODAY_KEY) {
  return {
    id: meal.id || `meal-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: meal.createdAt || `${fallbackDate}T09:27:00+05:30`,
    date: meal.date || fallbackDate,
    type: meal.type || "Lunch",
    name: meal.name || "Untitled meal",
    transcript: meal.transcript || "",
    ingredients: meal.ingredients || [],
    totals: meal.totals || { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
    bookmarked: Boolean(meal.bookmarked),
    followUps: Array.isArray(meal.followUps) ? meal.followUps : [],
    recipe: meal.recipe || ""
  };
}

function hydrateState() {
  Object.keys(state.logsByDate).forEach((date) => {
    state.logsByDate[date] = state.logsByDate[date].map((meal) => normalizeMeal(meal, date));
  });

  if (!state.savedMealsUI || typeof state.savedMealsUI !== "object" || Array.isArray(state.savedMealsUI)) {
    state.savedMealsUI = {};
  }
}

function loadState() {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      // Migrate old savedMeals array to savedMealsUI map
      if (Array.isArray(parsed.savedMeals) && !parsed.savedMealsUI) {
        parsed.savedMealsUI = {};
        parsed.savedMeals.forEach((entry) => {
          if (entry.id) {
            parsed.savedMealsUI[entry.id] = { open: Boolean(entry.open), editing: Boolean(entry.editing) };
          }
        });
        delete parsed.savedMeals;
      }
      return parsed;
    } catch (error) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }

  return {
    activeTab: "log",
    selectedDate: TODAY_KEY,
    calendarMode: "month",
    rangeAnchor: TODAY_KEY,
    composerMode: null,
    selectedDayComposerMode: null,
    transcriptEditable: true,
    editingMealId: null,
    selectedDayEditingMealId: null,
    pendingQuestionMealId: null,
    pendingQuestions: [],
    logsByDate: {},
    savedMealsUI: {}
  };
}

function nowIST() {
  const now = new Date();
  const istOffset = 5.5 * 60 * 60 * 1000;
  return new Date(now.getTime() + istOffset).toISOString().replace("Z", "+05:30");
}

async function apiFetch(path, method = "GET", body = null) {
  const options = { method, headers: { "Content-Type": "application/json" } };
  if (body) options.body = JSON.stringify(body);
  const res = await fetch(path, options);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `API error ${res.status}`);
  }
  return res.json();
}

async function syncMealToDb(mealId) {
  const meal = findMealById(mealId);
  if (!meal) return;
  try {
    await apiFetch(`/api/meals/${mealId}`, "PUT", meal);
  } catch (err) {
    console.error("Failed to sync meal to DB:", err);
  }
}

async function deleteMealFromDb(mealId) {
  try {
    await apiFetch(`/api/meals/${mealId}`, "DELETE");
  } catch (err) {
    console.error("Failed to delete meal from DB:", err);
  }
}

async function generateAndSaveRecipe(id) {
  const meal = findMealById(id);
  if (!meal || meal.recipe) return;
  try {
    const res = await fetch("/api/generate-recipe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: meal.name, ingredients: meal.ingredients, totals: meal.totals })
    });
    if (!res.ok) return;
    const { recipe } = await res.json();
    if (!recipe) return;
    updateMealById(id, (m) => ({ ...m, recipe }));
    await syncMealToDb(id);
    saveState();
    renderAll();
  } catch {}
}

function saveState() {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function roundNumber(value) {
  return Math.round(value || 0);
}

function parseDateKey(value) {
  return new Date(`${value}T12:00:00`);
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function normalizeLabel(value) {
  return value.trim().toLowerCase();
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function getLogs(dateString) {
  return state.logsByDate[dateString] || [];
}

function getAllMeals() {
  return Object.values(state.logsByDate).flat();
}

function findMealById(mealId) {
  return getAllMeals().find((meal) => meal.id === mealId) || null;
}

function updateMealById(mealId, updater) {
  Object.keys(state.logsByDate).forEach((date) => {
    state.logsByDate[date] = getLogs(date).map((meal) => {
      if (meal.id !== mealId) return meal;
      const nextMeal = updater(meal) || meal;
      return normalizeMeal(nextMeal, date);
    });
  });
}

function removeMealById(mealId) {
  Object.keys(state.logsByDate).forEach((date) => {
    state.logsByDate[date] = getLogs(date).filter((meal) => meal.id !== mealId);
  });
}

function getDayTotals(dateString) {
  return getLogs(dateString).reduce(
    (totals, meal) => {
      totals.calories += meal.totals.calories;
      totals.protein += meal.totals.protein;
      totals.carbs += meal.totals.carbs;
      totals.fat += meal.totals.fat;
      totals.fiber += meal.totals.fiber;
      return totals;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

function getFirstLogDate() {
  const dates = Object.keys(state.logsByDate).filter((d) => (state.logsByDate[d] || []).length > 0);
  if (!dates.length) return null;
  return dates.reduce((min, d) => (d < min ? d : min));
}

function getDayColor(dateString) {
  if (dateString > TODAY_KEY) return "pre-history";
  const firstLogDate = getFirstLogDate();
  if (firstLogDate && dateString < firstLogDate) return "pre-history";

  const logs = getLogs(dateString);
  if (!logs.length) return "empty";

  const totals = getDayTotals(dateString);
  if (totals.calories > GOAL_CALORIES) return "red";
  if (totals.protein >= GOAL_PROTEIN) return "green";
  return "blue";
}

function getNutritionInfo(item) {
  return nutritionDatabase[normalizeLabel(item)] || null;
}

function calculateTotals(ingredients) {
  return ingredients.reduce(
    (totals, ingredient) => {
      const info = getNutritionInfo(ingredient.item);
      if (!info || !ingredient.grams) return totals;
      totals.calories += ingredient.grams * info.caloriesPerGram;
      totals.protein += ingredient.grams * info.proteinPerGram;
      totals.carbs += ingredient.grams * info.carbsPerGram;
      totals.fat += ingredient.grams * info.fatPerGram;
      totals.fiber += ingredient.grams * info.fiberPerGram;
      return totals;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

function wordToNumber(token) {
  const cleaned = token.replace(/[^\w./-]/g, "").toLowerCase();
  const map = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5, quarter: 0.25 };
  if (map[cleaned] != null) return map[cleaned];
  if (/^\d+(\.\d+)?$/.test(cleaned)) return Number(cleaned);
  if (/^\d+\s*\/\s*\d+$/.test(cleaned)) {
    const [num, den] = cleaned.split("/").map(Number);
    return den ? num / den : 0;
  }
  if (/^\d+-\d+$/.test(cleaned)) {
    const [start, end] = cleaned.split("-").map(Number);
    return (start + end) / 2;
  }
  return null;
}

function findApproxNumber(text) {
  const match = text.match(/(\d+\s*-\s*\d+|\d+\s*\/\s*\d+|\d+(?:\.\d+)?|\bone\b|\btwo\b|\bthree\b|\bfour\b|\bfive\b|\bsix\b|\bseven\b|\beight\b|\bnine\b|\bten\b|\bhalf\b|\bquarter\b)/i);
  return match ? wordToNumber(match[1]) : null;
}

function pushIngredient(list, item, grams, brand = "", note = "") {
  if (!item || !grams || grams <= 0) return;
  list.push({ item, brand, grams: Number(grams.toFixed(1)), note });
}

function parseRichIngredients(text) {
  const lower = text.toLowerCase();
  const ingredients = [];

  const sprays = lower.match(/(\d+|one|two|three|four|five)\s+sprays?\s+of\s+olive oil/);
  if (sprays) pushIngredient(ingredients, "olive oil", wordToNumber(sprays[1]) * 0.3);

  if (lower.includes("garlic amul butter") || lower.includes("garlic butter")) {
    const cubeMatch = lower.match(/1\s*cm cube/);
    pushIngredient(ingredients, "garlic butter", cubeMatch ? 5 : 10, lower.includes("amul") ? "Amul" : "");
  }

  const wholeEgg = lower.match(/(\d+|one|two|three)\s+whole eggs?/);
  if (wholeEgg) pushIngredient(ingredients, "egg whole", wordToNumber(wholeEgg[1]) * 50);
  else if (lower.includes("one whole egg")) pushIngredient(ingredients, "egg whole", 50);

  const eggWhites = lower.match(/(\d+|one|two|three|four)\s+egg whites?/);
  if (eggWhites) pushIngredient(ingredients, "egg white", wordToNumber(eggWhites[1]) * 33);

  const milk = lower.match(/(\d+\s*-\s*\d+|\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s+tablespoons?.*?milk/);
  if (milk) pushIngredient(ingredients, "milk", findApproxNumber(milk[0]) * 15);

  const cheeseSpread = lower.match(/(\d+(?:\.\d+)?|one|two)\s+tablespoons?.*?cheese spread/);
  if (cheeseSpread) pushIngredient(ingredients, "cheese spread", findApproxNumber(cheeseSpread[0]) * 15, lower.includes("amul cheese spread") ? "Amul" : "");

  const bread = lower.match(/(\d+|one|two|three|four)\s+brown breads?/);
  if (bread) pushIngredient(ingredients, "brown bread", wordToNumber(bread[1]) * 30);

  if (lower.includes("garlic powder")) pushIngredient(ingredients, "garlic powder", 2);
  if (lower.includes("coriander")) pushIngredient(ingredients, "coriander", 4);
  if (lower.includes(" garlic")) pushIngredient(ingredients, "garlic", 6);

  const oatMilk = lower.match(/(?:less than\s+)?(?:\d+\s*\/\s*\d+|\d+(?:\.\d+)?|one|two|three|quarter|half)\w*\s*cup\s+oat milk/);
  if (oatMilk) {
    const cups = Math.max((findApproxNumber(oatMilk[0]) || 0.33) * (lower.includes("less than") ? 0.85 : 1), 0.2);
    pushIngredient(ingredients, "oat milk", cups * 240);
  }

  if (lower.includes("moka pot coffee") || lower.includes("coffee concoction")) pushIngredient(ingredients, "coffee", 60);
  if (lower.includes("monkfruit")) pushIngredient(ingredients, "monkfruit sweetener", 4);

  return ingredients;
}

function dedupeIngredients(ingredients) {
  const map = new Map();
  ingredients.forEach((ingredient) => {
    const key = `${normalizeLabel(ingredient.item)}|${normalizeLabel(ingredient.brand || "")}`;
    if (map.has(key)) {
      map.get(key).grams += ingredient.grams;
    } else {
      map.set(key, { ...ingredient });
    }
  });
  return Array.from(map.values());
}

function detectMealType(text) {
  const lower = text.toLowerCase();
  if (lower.includes("breakfast")) return "Breakfast";
  if (lower.includes("dinner")) return "Dinner";
  if (lower.includes("snack")) return "Snack";
  return "Lunch";
}

function detectMealName(text) {
  const lower = text.toLowerCase();
  const hasEggs = lower.includes("scrambled eggs") || (lower.includes("whole egg") && lower.includes("egg white"));
  const hasCoffee = lower.includes("coffee") || lower.includes("moka pot");
  if (hasEggs && hasCoffee) return "Scrambled Eggs with Coffee";
  if (hasEggs) return "Scrambled Eggs";
  if (hasCoffee) return "Coffee";

  const segments = text.split(/[.!?]/).map((part) => part.trim()).filter(Boolean);
  const skip = ["breakfast", "lunch", "dinner", "snack"];
  const candidate = segments.find((part) => !skip.includes(part.toLowerCase()));
  return candidate || "Untitled meal";
}

function formatSavedTime(timestamp) {
  const date = new Date(timestamp);
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatTodayVisual(dateKeyValue) {
  const date = parseDateKey(dateKeyValue);
  return {
    day: date.toLocaleDateString("en-US", { weekday: "long", timeZone: "Asia/Kolkata" }),
    date: date.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })
  };
}

function entryTitle(question) {
  return question?.title || "Follow-up";
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function parseIngredientsFromTranscript(text) {
  const matches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(g|gm|grams?)\s+([^,.\n]+)/gi)];
  const gramBased = matches.map((match) => {
    const grams = Number(match[1]);
    const rawPhrase = match[3].trim();
    const parts = rawPhrase.split(/\s+/);
    let item = rawPhrase;
    let brand = "";

    for (let index = 0; index < parts.length - 1; index += 1) {
      const possible = parts.slice(index + 1).join(" ");
      if (getNutritionInfo(possible)) {
        item = possible;
        brand = parts.slice(0, index + 1).join(" ");
        break;
      }
    }

    if (!getNutritionInfo(item)) {
      item = parts.slice(-2).join(" ");
      if (!getNutritionInfo(item)) {
        item = parts.slice(-1).join(" ");
      }
    }

    return { item: item.trim(), brand: brand.trim(), grams };
  }).filter((ingredient) => ingredient.item);

  return dedupeIngredients([...parseRichIngredients(text), ...gramBased]);
}

function renderBottomNav() {
  refs.screens.forEach((screen) => {
    screen.classList.toggle("active", screen.dataset.screen === state.activeTab);
  });

  refs.navItems.forEach((item) => {
    item.classList.toggle("active", item.dataset.tab === state.activeTab);
  });
}

function renderTodayMeals() {
  const logs = getLogs(TODAY_KEY);
  const totals = getDayTotals(TODAY_KEY);

  if (!logs.length) {
    refs.todaySummaryPill.textContent = "Log now to unlock data";
    refs.todayMealList.innerHTML = `<div class="today-card"><small>Nothing logged for this day yet.</small></div>`;
    return;
  }

  refs.todaySummaryPill.textContent = `${roundNumber(totals.calories)} kcal · ${roundNumber(totals.protein)}g protein`;
  refs.todayMealList.innerHTML = logs
    .map((meal) => `
      <div class="today-card">
        <button class="meal-chip" data-open-meal="${meal.id}" type="button">${meal.name}</button>
        <small>${meal.type} · ${roundNumber(meal.totals.calories)} kcal · ${roundNumber(meal.totals.protein)}g protein · ${formatSavedTime(meal.createdAt)}</small>
        <div class="today-card-actions">
          <button class="card-action-btn" data-edit-today="${meal.id}" type="button" aria-label="Edit meal">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button class="card-action-btn" data-delete-today="${meal.id}" type="button" aria-label="Discard meal">
            <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </button>
          <button class="card-action-btn${meal.bookmarked ? " bookmarked" : ""}" data-bookmark-today="${meal.id}" type="button" aria-label="${meal.bookmarked ? 'Remove bookmark' : 'Bookmark meal'}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
          </button>
        </div>
      </div>
    `)
    .join("");
}

function getWeekDates() {
  const center = parseDateKey(state.selectedDate);
  return Array.from({ length: 7 }, (_, index) => addDays(center, index - 3));
}

function renderWeekStrip() {
  refs.weekStrip.innerHTML = getWeekDates().map((date) => {
    const key = dateKey(date);
    const isPreHistory = getDayColor(key) === "pre-history";
    return `
      <button class="week-day-pill${key === TODAY_KEY ? " today-dot" : ""}${isPreHistory ? " pre-history" : ""}" data-strip-day="${key}" type="button"${isPreHistory ? ' tabindex="-1"' : ""}>
        ${date.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 1)}
        <strong>${date.getDate()}</strong>
      </button>
    `;
  }).join("");
}

function renderCalendarHeader() {
  const selected = parseDateKey(state.selectedDate);
  if (state.calendarMode === "week") {
    refs.calendarScreenTitle.textContent = "Weekly Calendar";
    refs.calendarHeaderLabel.textContent = `Week of ${MONTH_NAMES[selected.getMonth()]} ${selected.getDate()}`;
  } else if (state.calendarMode === "month") {
    refs.calendarScreenTitle.textContent = "Monthly Calendar";
    refs.calendarHeaderLabel.textContent = `${MONTH_NAMES[selected.getMonth()]} ${selected.getFullYear()}`;
  } else {
    refs.calendarScreenTitle.textContent = "Yearly Calendar";
    refs.calendarHeaderLabel.textContent = `${selected.getFullYear()}`;
  }
}

function renderWeekdayRow() {
  refs.weekdayRow.innerHTML = WEEKDAY_LABELS.map((label) => `<span>${label}</span>`).join("");
}

function renderMonthCalendar() {
  const selected = parseDateKey(state.selectedDate);
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const first = new Date(year, month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];

  for (let index = 0; index < offset; index += 1) {
    cells.push(`<div class="calendar-day placeholder"></div>`);
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day, 12);
    const key = dateKey(date);
    const color = getDayColor(key);
    cells.push(`
      <button class="calendar-day ${color}${key === state.selectedDate ? " selected" : ""}${key === TODAY_KEY ? " today" : ""}" data-date="${key}" type="button"${color === "pre-history" ? ' tabindex="-1"' : ""}>
        ${day}
      </button>
    `);
  }

  refs.calendarGrid.innerHTML = cells.join("");
}

function renderWeekCalendar() {
  const weekDates = getWeekDates();
  const cells = weekDates.map((date) => {
    const key = dateKey(date);
    const color = getDayColor(key);
    return `
      <button class="calendar-day ${color}${key === state.selectedDate ? " selected" : ""}${key === TODAY_KEY ? " today" : ""}" data-date="${key}" type="button"${color === "pre-history" ? ' tabindex="-1"' : ""}>
        ${date.getDate()}
      </button>
    `;
  });
  refs.calendarGrid.innerHTML = cells.join("");
}

function renderYearCalendar() {
  const selected = parseDateKey(state.selectedDate);
  const year = selected.getFullYear();
  const cells = MONTH_NAMES.map((month, monthIndex) => {
    const monthKeyDates = Object.keys(state.logsByDate).filter((key) => {
      const date = parseDateKey(key);
      return date.getFullYear() === year && date.getMonth() === monthIndex;
    });
    const loggedDays = monthKeyDates.length;
    const totalCalories = monthKeyDates.reduce((sum, key) => sum + getDayTotals(key).calories, 0);
    const totalProtein = monthKeyDates.reduce((sum, key) => sum + getDayTotals(key).protein, 0);
    let color = "empty";
    if (loggedDays) {
      if (totalCalories / loggedDays > GOAL_CALORIES) color = "red";
      else if (totalProtein / loggedDays >= GOAL_PROTEIN) color = "green";
      else color = "blue";
    }
    return `
      <button class="saved-item" data-month="${monthIndex}" type="button">
        <div class="saved-title-chip ${color === "green" ? "" : ""}">${month}</div>
        <div class="saved-detail">
          <div class="saved-detail-grid">
            <div><span>Logged days</span><strong>${loggedDays}</strong></div>
            <div><span>Calories</span><strong>${roundNumber(totalCalories)}</strong></div>
            <div><span>Protein</span><strong>${roundNumber(totalProtein)}g</strong></div>
            <div><span>State</span><strong>${loggedDays ? color : "empty"}</strong></div>
          </div>
        </div>
      </button>
    `;
  });
  refs.calendarGrid.innerHTML = cells.join("");
}

function renderCalendar() {
  renderCalendarHeader();
  renderWeekdayRow();

  if (state.calendarMode === "week") {
    renderWeekCalendar();
  } else if (state.calendarMode === "month") {
    renderMonthCalendar();
  } else {
    renderYearCalendar();
  }
}

function renderDayDetails() {
  const totals = getDayTotals(state.selectedDate);
  const meals = getLogs(state.selectedDate);
  refs.detailCalories.textContent = `🔥 ${roundNumber(totals.calories)} kcal`;
  refs.detailProtein.textContent = `💪 ${roundNumber(totals.protein)}g protein`;
  refs.selectedDayComposerLabel.textContent = `Log for ${formatSavedTime(`${state.selectedDate}T09:00:00`).replace(",", "")}`;

  if (!meals.length) {
    refs.detailMeals.innerHTML = `<div class="detail-empty">No log yet for this date.</div>`;
    refs.logSelectedDayButton.classList.remove("hidden");
    refs.editSelectedDayButton.classList.add("hidden");
    refs.deleteSelectedDayButton.classList.add("hidden");
    refs.bookmarkSelectedDayButton.classList.add("hidden");
    return;
  }

  const primaryMeal = meals[0];
  refs.logSelectedDayButton.classList.add("hidden");
  refs.editSelectedDayButton.classList.remove("hidden");
  refs.deleteSelectedDayButton.classList.remove("hidden");
  refs.bookmarkSelectedDayButton.classList.remove("hidden");
  refs.bookmarkSelectedDayButton.textContent = primaryMeal.bookmarked ? "Bookmarked" : "Bookmark";

  refs.editSelectedDayButton.classList.add("hidden");
  refs.deleteSelectedDayButton.classList.add("hidden");
  refs.bookmarkSelectedDayButton.classList.add("hidden");

  refs.detailMeals.innerHTML = meals.map((meal) => `
    <div class="detail-meal-card">
      <div class="detail-meal-header" data-open-detail-meal="${meal.id}">
        <div>
          <strong>${meal.name}</strong>
          <small>${meal.type} · ${formatSavedTime(meal.createdAt)}</small>
        </div>
        <span>${roundNumber(meal.totals.calories)} kcal · ${roundNumber(meal.totals.protein)}g</span>
      </div>
      <div class="detail-meal-actions">
        <button class="card-action-btn" data-edit-detail="${meal.id}" type="button" aria-label="Edit meal">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="card-action-btn" data-delete-detail="${meal.id}" type="button" aria-label="Remove meal">
          <svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
        </button>
        <button class="card-action-btn${meal.bookmarked ? " bookmarked" : ""}" data-bookmark-detail="${meal.id}" type="button" aria-label="${meal.bookmarked ? "Remove bookmark" : "Bookmark meal"}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
        </button>
      </div>
    </div>
  `).join("");
}

function generateQuestions(text, ingredients) {
  const lower = text.toLowerCase();
  const questions = [];
  if (lower.includes("less than") || lower.includes("v little") || lower.includes("some ") || lower.includes("like like") || /\d+\s*-\s*\d+/.test(lower)) {
    questions.push({
      title: "Some quantities were approximate.",
      body: "I estimated a few items like milk, oat milk, herbs, or spray oil. You can keep it or refine later.",
      options: ["Keep estimate", "I want to refine it"]
    });
  }
  if (lower.includes("spray")) {
    questions.push({
      title: "Oil sprays can affect calories.",
      body: "I used a light default per spray. If your bottle sprays heavily, edit the meal later.",
      options: ["3 sprays is right", "It was more", "It was less"]
    });
  }
  if ((lower.includes("butter") || lower.includes("milk") || lower.includes("bread") || lower.includes("cheese spread")) && !lower.includes("amul") && !lower.includes("oat")) {
    questions.push({
      title: "A brand may be missing.",
      body: "I heard foods like butter, milk, bread, or cheese spread without a clear brand. You can keep the estimate or refine the brand later.",
      options: ["Keep generic", "I want to type the brand"]
    });
  }
  if (!ingredients.length) {
    questions.push({
      title: "I need more ingredient detail.",
      body: "I could not confidently extract enough items from that note.",
      options: ["I'll type more detail"]
    });
  }
  return questions;
}

function renderQuestions() {
  const questions = state.pendingQuestions || [];
  if (!questions.length) {
    refs.questionPanel.classList.add("hidden");
    refs.questionList.innerHTML = "";
    return;
  }
  refs.questionPanel.classList.remove("hidden");
  refs.questionList.innerHTML = questions.map((question) => `
    <div class="question-card" data-question-card>
      <strong>${question.title}</strong>
      <p>${question.body}</p>
      ${question.savedAnswer ? `<div class="question-saved-answer">${question.savedAnswer}</div>` : `
        <div class="question-actions">
          ${(question.options || []).map((option) => `<button class="tiny-chip${question.selectedOption === option ? " selected-option" : ""}" data-question-option="${option}" data-question-id="${question.id}" type="button">${option}</button>`).join("")}
        </div>
        <textarea class="question-answer-box" data-question-input="${question.id}" rows="2" placeholder="Type your answer if it is not listed.">${question.draftAnswer || ""}</textarea>
        <div class="question-actions">
          <button class="tiny-chip" data-question-skip="${question.id}" type="button">Skip</button>
          <button class="primary-chip mini-save" data-question-save="${question.id}" type="button">Save</button>
        </div>
      `}
    </div>
  `).join("");
}

function renderSavedMeals() {
  const bookmarkedMeals = getAllMeals().filter((meal) => meal.bookmarked);
  if (!bookmarkedMeals.length) {
    refs.savedMealsList.innerHTML = `<div class="saved-item"><div class="saved-title-chip">No saved meals yet</div></div>`;
    return;
  }

  refs.savedMealsList.innerHTML = bookmarkedMeals.map((meal) => {
    const ui = state.savedMealsUI[meal.id] || { open: false, editing: false };
    return `
      <div class="saved-item" data-saved-id="${meal.id}">
        <button class="saved-title-chip" data-open-saved="${meal.id}" type="button">${meal.name}</button>
        ${ui.open ? `
          <div class="saved-detail">
            <div class="saved-detail-header">
              <div>
                <h3>${meal.name}</h3>
                <small>${formatSavedTime(meal.createdAt)}</small>
              </div>
              <button class="icon-button" data-edit-saved="${meal.id}" type="button" aria-label="Edit saved meal">
                <span class="edit-icon"></span>
              </button>
            </div>
            ${ui.editing ? `
              <label><span>Name</span><input data-edit-name="${meal.id}" type="text" value="${meal.name}" /></label>
              <label><span>Type</span><input data-edit-type="${meal.id}" type="text" value="${meal.type}" /></label>
              <label><span>Transcript</span><textarea data-edit-transcript="${meal.id}" class="transcript-box compact-box" rows="3">${meal.transcript || ""}</textarea></label>
            ` : ""}
            <div class="saved-detail-grid">
              <div><span>Calories</span><strong>${roundNumber(meal.totals.calories)}</strong></div>
              <div><span>Protein</span><strong>${roundNumber(meal.totals.protein)}g</strong></div>
              <div><span>Carbs</span><strong>${roundNumber(meal.totals.carbs)}g</strong></div>
              <div><span>Fat</span><strong>${roundNumber(meal.totals.fat)}g</strong></div>
            </div>
            <ul class="saved-ingredient-list">
              ${meal.ingredients.map((ingredient) => `<li>${ingredient.brand ? `${ingredient.brand} ` : ""}${ingredient.item} · ${ingredient.grams}g</li>`).join("")}
            </ul>
            <div class="saved-detail-actions">
              ${ui.editing ? `<button class="primary-chip" data-save-saved="${meal.id}" type="button">Save</button>` : `<span></span>`}
              <button class="tiny-chip" data-open-modal-saved="${meal.id}" type="button">View detail</button>
              <button class="tiny-chip" data-delete-saved="${meal.id}" type="button">Remove log</button>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }).join("");
}

function toggleTranscriptEdit() {
  state.transcriptEditable = !state.transcriptEditable;
  refs.mealTranscript.readOnly = !state.transcriptEditable;
  saveState();
}

function openMealModal(mealId) {
  const meal = findMealById(mealId);
  if (!meal) return;
  refs.modalMealTitle.textContent = meal.name;
  refs.modalMealBody.innerHTML = `
    <div class="saved-detail-grid modal-grid">
      <div><span>Calories</span><strong>${roundNumber(meal.totals.calories)}</strong></div>
      <div><span>Protein</span><strong>${roundNumber(meal.totals.protein)}g</strong></div>
      <div><span>Carbs</span><strong>${roundNumber(meal.totals.carbs)}g</strong></div>
      <div><span>Fat</span><strong>${roundNumber(meal.totals.fat)}g</strong></div>
    </div>
    <div class="modal-section">
      <strong>Transcript</strong>
      <p>${meal.transcript || "No transcript saved."}</p>
    </div>
    <div class="modal-section">
      <strong>Ingredients</strong>
      <ul class="saved-ingredient-list">
        ${meal.ingredients.map((ingredient) => `<li>${ingredient.brand ? `${ingredient.brand} ` : ""}${ingredient.item} · ${ingredient.grams}g</li>`).join("") || "<li>No ingredient detail saved.</li>"}
      </ul>
    </div>
    <div class="modal-section">
      <strong>Questions and answers</strong>
      <ul class="saved-ingredient-list">
        ${(meal.followUps || []).map((entry) => `<li><strong>${entry.question}</strong><br />${entry.answer || "Skipped"}</li>`).join("") || "<li>No follow-up answers saved.</li>"}
      </ul>
    </div>
  `;
  refs.mealDetailModal.classList.remove("hidden");
}

function closeMealModal() {
  refs.mealDetailModal.classList.add("hidden");
}

function setupSpeechRecognition() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) {
    refs.voiceStatus.textContent = "Audio recording is not supported here";
  }
}

function getRecorderMimeType() {
  if (!(window.MediaRecorder && typeof MediaRecorder.isTypeSupported === "function")) {
    return "";
  }
  const preferredTypes = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/mpeg"
  ];
  return preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

async function toggleListening() {
  showComposer("voice", activeComposerTarget);
  const secureEnough = window.isSecureContext || window.location.hostname === "localhost" || window.location.protocol === "file:";
  if (!secureEnough) {
    const statusRef = activeComposerTarget === "selected" ? refs.selectedDayStatus : refs.voiceStatus;
    statusRef.textContent = "Mic needs HTTPS here. Use the secure link or localhost.";
    return;
  }

  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) {
    const statusRef = activeComposerTarget === "selected" ? refs.selectedDayStatus : refs.voiceStatus;
    statusRef.textContent = "Audio recording is unavailable here. Type below instead.";
    return;
  }

  if (isTranscribing) return;

  if (isListening) {
    listeningRequested = false;
    mediaRecorder?.stop();
    return;
  }

  transcriptFinal = "";
  refs.mealTranscript.value = "";
  audioChunks = [];
  listeningRequested = true;

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = getRecorderMimeType();
    mediaRecorder = mimeType
      ? new MediaRecorder(mediaStream, { mimeType })
      : new MediaRecorder(mediaStream);
  } catch (error) {
    const message = String(error?.message || "");
    const statusRef = activeComposerTarget === "selected" ? refs.selectedDayStatus : refs.voiceStatus;
    const parseRef = activeComposerTarget === "selected" ? refs.selectedDayStatus : refs.parseStatus;
    statusRef.textContent = message.includes("mimeType")
      ? "This browser's recorder format is unsupported here"
      : "Mic permission was blocked";
    parseRef.textContent = message || "Please type instead";
    return;
  }

  isListening = true;
  refs.voiceButton.parentElement?.classList.add("recording");
  refs.voiceButton.classList.add("listening");
  const transcriptRef = activeComposerTarget === "selected" ? refs.selectedDayTranscript : refs.mealTranscript;
  const statusRef = activeComposerTarget === "selected" ? refs.selectedDayStatus : refs.voiceStatus;
  const parseRef = activeComposerTarget === "selected" ? refs.selectedDayStatus : refs.parseStatus;
  statusRef.textContent = "Recording… tap again to stop";
  parseRef.textContent = "Listening for your full meal";

  mediaRecorder.ondataavailable = (event) => {
    if (event.data.size > 0) {
      audioChunks.push(event.data);
    }
  };

  mediaRecorder.onstop = async () => {
    isListening = false;
    isTranscribing = true;
    refs.voiceButton.disabled = true;
    refs.voiceButton.parentElement?.classList.remove("recording");
    refs.voiceButton.classList.remove("listening");
    mediaStream?.getTracks().forEach((track) => track.stop());
    const audioBlob = new Blob(audioChunks, { type: mediaRecorder?.mimeType || "audio/webm" });
    audioChunks = [];
    statusRef.textContent = "Transcribing…";
    parseRef.textContent = "Using Gemini transcription";

    try {
      const audioBase64 = await blobToBase64(audioBlob);
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: audioBlob.type || "audio/webm",
          prompt: "This is a meal logging transcript. Prioritize brands, ingredients, quantities, and cooking terms."
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Transcription failed");
      transcriptRef.value = data.text || "";
      statusRef.textContent = "Voice captured";
      parseRef.textContent = "Ready to save";
    } catch (error) {
      statusRef.textContent = "Gemini transcription unavailable";
      parseRef.textContent = error.message || "Please type instead";
    } finally {
      isTranscribing = false;
      refs.voiceButton.disabled = false;
    }
  };

  mediaRecorder.start();
}

function showComposer(mode, target = "main") {
  activeComposerTarget = target;
  if (target === "selected") {
    state.selectedDayComposerMode = mode;
    refs.selectedDayComposer.classList.remove("hidden");
    refs.selectedDayTranscript.placeholder = mode === "voice"
      ? "Speak your meal for this selected day."
      : "Type your meal naturally for this selected day.";
    refs.selectedDayStatus.textContent = mode === "voice" ? "Tap voice again to stop recording" : "Type naturally and save";
  } else {
    state.composerMode = mode;
    refs.transcriptShell.classList.remove("hidden");
    refs.composerModeLabel.textContent = mode === "voice" ? "AI speech to text" : "AI text log";
    refs.mealTranscript.placeholder = mode === "voice"
      ? "Speak your meal, brands, packet names, and quantities."
      : "Type your meal naturally. AI should extract ingredients, quantities, brands, and macros from this.";
  }
  saveState();
}

async function saveVoiceLog() {
  const transcript = refs.mealTranscript.value.trim();
  if (!transcript) {
    refs.voiceStatus.textContent = "Speak or type first";
    return;
  }

  const ingredients = parseIngredientsFromTranscript(transcript);

  refs.voiceStatus.textContent = "Parsing with AI…";
  try {
    const response = await fetch("/api/parse-meal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript,
        mealDate: TODAY_KEY,
        mealTime: nowIST(),
        systemPrompt: MEAL_PARSER_SYSTEM_PROMPT
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Parse failed");

    const parsed = data.parsedMeal || {};
    const normalizedIngredients = parsed.ingredients?.length
      ? parsed.ingredients.map((ingredient) => ({
          item: ingredient.item || "",
          brand: ingredient.brand || "",
          grams: Number(ingredient.grams) || 0,
          quantityText: ingredient.quantityText || "",
          calories: Number(ingredient.calories) || 0,
          protein: Number(ingredient.protein) || 0,
          carbs: Number(ingredient.carbs) || 0,
          fat: Number(ingredient.fat) || 0,
          confidence: Number(ingredient.confidence) || 0
        }))
      : ingredients;
    const fallbackTotals = calculateTotals(ingredients);
    const meal = {
      id: state.editingMealId || `meal-${Date.now()}`,
      createdAt: findMealById(state.editingMealId)?.createdAt || nowIST(),
      date: TODAY_KEY,
      type: parsed.mealType || detectMealType(transcript),
      name: parsed.mealName || detectMealName(transcript),
      transcript,
      ingredients: normalizedIngredients,
      totals: {
        calories: parsed.calories ?? fallbackTotals.calories,
        protein: parsed.protein ?? fallbackTotals.protein,
        carbs: parsed.carbs ?? fallbackTotals.carbs,
        fat: parsed.fat ?? fallbackTotals.fat,
        fiber: parsed.fiber ?? fallbackTotals.fiber
      },
      bookmarked: false,
      followUps: []
    };

    if (state.editingMealId) {
      updateMealById(state.editingMealId, () => meal);
      await syncMealToDb(meal.id);
    } else {
      if (!state.logsByDate[TODAY_KEY]) state.logsByDate[TODAY_KEY] = [];
      state.logsByDate[TODAY_KEY].push(normalizeMeal(meal, TODAY_KEY));
      try {
        await apiFetch("/api/meals", "POST", meal);
      } catch (err) {
        console.error("Failed to save meal to DB:", err);
      }
    }

    refs.mealTranscript.value = "";
    transcriptFinal = "";
    listeningRequested = false;
    state.editingMealId = null;
    refs.parseStatus.textContent = meal.ingredients.length
      ? `${meal.ingredients.length} ingredients structured`
      : "Saved with AI estimate";
    refs.voiceStatus.textContent = "Meal logged";
    state.pendingQuestionMealId = meal.id;
    state.pendingQuestions = (
      parsed.clarificationQuestions?.length
        ? parsed.clarificationQuestions.map((question) => ({
            title: question.question || question.title || "Important clarification",
            body: question.reason || question.body || "Please review this before logging.",
            options: ["Keep estimate", "Type my answer"]
          }))
        : generateQuestions(transcript, ingredients)
    ).map((question, index) => ({
      id: `${meal.id}-q-${index + 1}`,
      mealId: meal.id,
      title: question.title,
      body: question.body,
      options: question.options || [],
      selectedOption: "",
      draftAnswer: "",
      savedAnswer: ""
    }));
    saveState();
    renderAll();
  } catch (error) {
    refs.voiceStatus.textContent = "Gemini parsing is unavailable";
    refs.parseStatus.textContent = error.message || "Please try again";
    console.error("Meal parse failed", error);
  }
}

async function saveSelectedDayLog() {
  const transcript = refs.selectedDayTranscript.value.trim();
  if (!transcript) {
    refs.selectedDayStatus.textContent = "Type or paste a log first";
    return;
  }

  refs.selectedDayStatus.textContent = "Parsing with AI…";

  try {
    const response = await fetch("/api/parse-meal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript,
        mealDate: state.selectedDate,
        mealTime: `${state.selectedDate}T12:00:00+05:30`,
        systemPrompt: MEAL_PARSER_SYSTEM_PROMPT
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Parse failed");

    const parsed = data.parsedMeal || {};
    const ingredients = parseIngredientsFromTranscript(transcript);
    const fallbackTotals = calculateTotals(ingredients);

    const meal = {
      id: state.selectedDayEditingMealId || `meal-${Date.now()}`,
      createdAt: findMealById(state.selectedDayEditingMealId)?.createdAt || `${state.selectedDate}T12:00:00+05:30`,
      date: state.selectedDate,
      type: parsed.mealType || detectMealType(transcript),
      name: parsed.mealName || detectMealName(transcript),
      transcript,
      ingredients: parsed.ingredients?.length ? parsed.ingredients : ingredients,
      totals: {
        calories: parsed.calories ?? fallbackTotals.calories,
        protein: parsed.protein ?? fallbackTotals.protein,
        carbs: parsed.carbs ?? fallbackTotals.carbs,
        fat: parsed.fat ?? fallbackTotals.fat,
        fiber: parsed.fiber ?? fallbackTotals.fiber
      },
      bookmarked: false,
      followUps: []
    };

    if (state.selectedDayEditingMealId) {
      updateMealById(state.selectedDayEditingMealId, () => meal);
      await syncMealToDb(meal.id);
    } else {
      if (!state.logsByDate[state.selectedDate]) state.logsByDate[state.selectedDate] = [];
      state.logsByDate[state.selectedDate].push(normalizeMeal(meal, state.selectedDate));
      try {
        await apiFetch("/api/meals", "POST", meal);
      } catch (err) {
        console.error("Failed to save selected day meal to DB:", err);
      }
    }

    refs.selectedDayTranscript.value = "";
    refs.selectedDayStatus.textContent = `Logged with AI — ${roundNumber(meal.totals.calories)} kcal`;
    refs.selectedDayComposer.classList.add("hidden");
    state.selectedDayEditingMealId = null;
    saveState();
    renderAll();
  } catch (error) {
    // Fallback: local parsing only
    const ingredients = parseIngredientsFromTranscript(transcript);
    const meal = {
      id: state.selectedDayEditingMealId || `meal-${Date.now()}`,
      createdAt: findMealById(state.selectedDayEditingMealId)?.createdAt || `${state.selectedDate}T12:00:00+05:30`,
      date: state.selectedDate,
      type: detectMealType(transcript),
      name: detectMealName(transcript),
      transcript,
      ingredients,
      totals: calculateTotals(ingredients),
      bookmarked: false,
      followUps: []
    };

    if (state.selectedDayEditingMealId) {
      updateMealById(state.selectedDayEditingMealId, () => meal);
    } else {
      if (!state.logsByDate[state.selectedDate]) state.logsByDate[state.selectedDate] = [];
      state.logsByDate[state.selectedDate].push(normalizeMeal(meal, state.selectedDate));
    }

    try {
      if (state.selectedDayEditingMealId) {
        await apiFetch(`/api/meals/${meal.id}`, "PUT", meal);
      } else {
        await apiFetch("/api/meals", "POST", meal);
      }
    } catch (dbErr) {
      console.error("Failed to persist fallback meal:", dbErr);
    }

    refs.selectedDayTranscript.value = "";
    refs.selectedDayStatus.textContent = "Saved (AI unavailable, used local estimate)";
    refs.selectedDayComposer.classList.add("hidden");
    state.selectedDayEditingMealId = null;
    saveState();
    renderAll();
  }
}

function switchTab(tab) {
  state.activeTab = tab;
  saveState();
  renderBottomNav();
}

function cycleCalendarMode() {
  if (state.calendarMode === "week") {
    state.calendarMode = "month";
  } else if (state.calendarMode === "month") {
    state.calendarMode = "year";
  } else {
    state.calendarMode = "week";
  }
  saveState();
  renderAll();
}

function shiftCalendarRange(direction) {
  const selected = parseDateKey(state.selectedDate);
  let next;
  if (state.calendarMode === "week") {
    next = addDays(selected, direction * 7);
  } else if (state.calendarMode === "month") {
    next = new Date(selected.getFullYear(), selected.getMonth() + direction, selected.getDate(), 12);
  } else {
    next = new Date(selected.getFullYear() + direction, selected.getMonth(), selected.getDate(), 12);
  }
  state.selectedDate = dateKey(next);
  saveState();
  renderAll();
}

function renderAll() {
  const todayVisual = formatTodayVisual(TODAY_KEY);
  refs.todayDayLabel.textContent = todayVisual.day;
  refs.todayDateLabel.textContent = todayVisual.date;
  renderBottomNav();
  renderTodayMeals();
  renderQuestions();
  renderWeekStrip();
  renderCalendar();
  renderDayDetails();
  renderSavedMeals();
}

function initNav() {
  refs.navItems.forEach((item) => {
    item.addEventListener("click", () => {
      refs.navItems.forEach((navItem) => navItem.classList.remove("bounce"));
      item.classList.add("bounce");
      switchTab(item.dataset.tab);
    });
  });
}

async function init() {
  hydrateState();
  refs.mealTranscript.readOnly = !state.transcriptEditable;
  setupSpeechRecognition();
  initNav();
  renderAll();

  // Load meals from server (fast re-render once loaded)
  try {
    const { meals } = await apiFetch("/api/meals");
    state.logsByDate = {};
    meals.forEach((meal) => {
      const m = normalizeMeal(meal, meal.date);
      if (!state.logsByDate[m.date]) state.logsByDate[m.date] = [];
      state.logsByDate[m.date].push(m);
    });
    renderAll();
  } catch (err) {
    console.error("Failed to load meals from server:", err);
  }

  if (state.composerMode) {
    showComposer(state.composerMode, "main");
  }
  if (state.selectedDayComposerMode) {
    showComposer(state.selectedDayComposerMode, "selected");
  }

  // --- Persistent element listeners (attached once) ---

  refs.voiceButton.addEventListener("click", () => {
    activeComposerTarget = "main";
    toggleListening();
  });
  refs.editTranscriptButton.addEventListener("click", toggleTranscriptEdit);
  refs.manualToggleButton.addEventListener("click", () => {
    showComposer("text", "main");
    refs.mealTranscript.readOnly = false;
    refs.mealTranscript.focus();
    refs.voiceStatus.textContent = "Type naturally and save";
  });
  refs.saveLogButton.addEventListener("click", saveVoiceLog);
  refs.logSelectedDayButton.addEventListener("click", () => {
    refs.selectedDayComposer.classList.toggle("hidden");
  });
  refs.editSelectedDayButton.addEventListener("click", () => {
    const meal = getLogs(state.selectedDate)[0];
    if (!meal) return;
    state.selectedDayEditingMealId = meal.id;
    showComposer("text", "selected");
    refs.selectedDayTranscript.value = meal.transcript || meal.name;
    refs.selectedDayComposer.classList.remove("hidden");
  });
  refs.deleteSelectedDayButton.addEventListener("click", async () => {
    const meal = getLogs(state.selectedDate)[0];
    if (!meal) return;
    removeMealById(meal.id);
    await deleteMealFromDb(meal.id);
    saveState();
    renderAll();
  });
  refs.bookmarkSelectedDayButton.addEventListener("click", async () => {
    const meal = getLogs(state.selectedDate)[0];
    if (!meal) return;
    const willBeBookmarked = !meal.bookmarked;
    updateMealById(meal.id, (entry) => ({ ...entry, bookmarked: willBeBookmarked }));
    if (willBeBookmarked && !meal.recipe) generateAndSaveRecipe(meal.id);
    await syncMealToDb(meal.id);
    saveState();
    renderAll();
  });
  refs.selectedDayVoiceButton.addEventListener("click", () => {
    activeComposerTarget = "selected";
    toggleListening();
  });
  refs.selectedDayManualButton.addEventListener("click", () => {
    showComposer("text", "selected");
    refs.selectedDayTranscript.focus();
  });
  refs.saveSelectedDayLogButton.addEventListener("click", saveSelectedDayLog);
  refs.prevRangeButton.addEventListener("click", () => shiftCalendarRange(-1));
  refs.nextRangeButton.addEventListener("click", () => shiftCalendarRange(1));
  refs.calendarGrid.addEventListener("dblclick", cycleCalendarMode);
  refs.weekStrip.addEventListener("dblclick", cycleCalendarMode);
  refs.skipQuestionsButton.addEventListener("click", () => {
    refs.questionPanel.classList.add("hidden");
    state.pendingQuestions = [];
    state.pendingQuestionMealId = null;
  });
  refs.closeMealModalButton.addEventListener("click", closeMealModal);
  refs.mealDetailModal.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.closeModal === "true") {
      closeMealModal();
    }
  });

  // --- Delegated listeners for dynamically rendered content ---

  refs.todayMealList.addEventListener("click", async (event) => {
    const openBtn     = event.target.closest("[data-open-meal]");
    const editBtn     = event.target.closest("[data-edit-today]");
    const deleteBtn   = event.target.closest("[data-delete-today]");
    const bookmarkBtn = event.target.closest("[data-bookmark-today]");

    if (openBtn) {
      openMealModal(openBtn.dataset.openMeal);
    } else if (editBtn) {
      const id = editBtn.dataset.editToday;
      const meal = getLogs(TODAY_KEY).find((entry) => entry.id === id);
      if (!meal) return;
      activeComposerTarget = "main";
      showComposer("text", "main");
      state.editingMealId = meal.id;
      state.transcriptEditable = true;
      refs.mealTranscript.readOnly = false;
      refs.mealTranscript.value = meal.transcript || meal.name;
      refs.voiceStatus.textContent = "Editing selected log";
    } else if (deleteBtn) {
      const id = deleteBtn.dataset.deleteToday;
      removeMealById(id);
      state.pendingQuestions = state.pendingQuestions.filter((question) => question.mealId !== id);
      await deleteMealFromDb(id);
      saveState();
      renderAll();
    } else if (bookmarkBtn) {
      const id = bookmarkBtn.dataset.bookmarkToday;
      const existing = findMealById(id);
      const willBeBookmarked = !existing.bookmarked;
      updateMealById(id, (meal) => ({ ...meal, bookmarked: willBeBookmarked }));
      if (willBeBookmarked && !existing.recipe) generateAndSaveRecipe(id);
      await syncMealToDb(id);
      saveState();
      renderAll();
    }
  });

  refs.weekStrip.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-strip-day]");
    if (!btn || getDayColor(btn.dataset.stripDay) === "pre-history") return;
    state.selectedDate = btn.dataset.stripDay;
    saveState();
    renderAll();
  });

  refs.calendarGrid.addEventListener("click", (event) => {
    const dateBtn  = event.target.closest("[data-date]");
    const monthBtn = event.target.closest("[data-month]");
    if (dateBtn) {
      if (getDayColor(dateBtn.dataset.date) === "pre-history") return;
      state.selectedDate = dateBtn.dataset.date;
      saveState();
      renderAll();
    } else if (monthBtn) {
      const month = Number(monthBtn.dataset.month);
      const selected = parseDateKey(state.selectedDate);
      state.selectedDate = dateKey(new Date(selected.getFullYear(), month, 1, 12));
      state.calendarMode = "month";
      saveState();
      renderAll();
    }
  });

  refs.detailMeals.addEventListener("click", async (event) => {
    const openBtn     = event.target.closest("[data-open-detail-meal]");
    const editBtn     = event.target.closest("[data-edit-detail]");
    const delBtn      = event.target.closest("[data-delete-detail]");
    const bookmarkBtn = event.target.closest("[data-bookmark-detail]");

    if (openBtn) {
      openMealModal(openBtn.dataset.openDetailMeal);
    } else if (editBtn) {
      const id = editBtn.dataset.editDetail;
      const meal = findMealById(id);
      if (!meal) return;
      state.selectedDayEditingMealId = id;
      showComposer("text", "selected");
      refs.selectedDayTranscript.value = meal.transcript || meal.name;
      refs.selectedDayComposer.classList.remove("hidden");
    } else if (delBtn) {
      const id = delBtn.dataset.deleteDetail;
      removeMealById(id);
      await deleteMealFromDb(id);
      saveState();
      renderAll();
    } else if (bookmarkBtn) {
      const id = bookmarkBtn.dataset.bookmarkDetail;
      const existing = findMealById(id);
      if (!existing) return;
      const willBeBookmarked = !existing.bookmarked;
      updateMealById(id, (m) => ({ ...m, bookmarked: willBeBookmarked }));
      if (willBeBookmarked && !existing.recipe) generateAndSaveRecipe(id);
      await syncMealToDb(id);
      saveState();
      renderAll();
    }
  });

  refs.questionList.addEventListener("click", async (event) => {
    const optionBtn = event.target.closest("[data-question-option]");
    const saveBtn   = event.target.closest("[data-question-save]");
    const skipBtn   = event.target.closest("[data-question-skip]");

    if (optionBtn) {
      const questionId = optionBtn.dataset.questionId;
      const option = optionBtn.dataset.questionOption;
      state.pendingQuestions = state.pendingQuestions.map((q) =>
        q.id === questionId ? { ...q, selectedOption: option } : q
      );
      saveState();
      renderQuestions();
    } else if (saveBtn) {
      const questionId = saveBtn.dataset.questionSave;
      const input = refs.questionList.querySelector(`[data-question-input="${questionId}"]`);
      const question = state.pendingQuestions.find((entry) => entry.id === questionId);
      const answer = (input?.value || "").trim() || question?.selectedOption || "Kept estimate";
      state.pendingQuestions = state.pendingQuestions.map((entry) =>
        entry.id === questionId ? { ...entry, savedAnswer: answer, draftAnswer: answer } : entry
      );
      if (state.pendingQuestionMealId) {
        updateMealById(state.pendingQuestionMealId, (meal) => ({
          ...meal,
          followUps: [...(meal.followUps || []).filter((entry) => entry.id !== questionId), { id: questionId, question: entryTitle(question), answer }]
        }));
        await syncMealToDb(state.pendingQuestionMealId);
      }
      saveState();
      renderQuestions();
    } else if (skipBtn) {
      const questionId = skipBtn.dataset.questionSkip;
      state.pendingQuestions = state.pendingQuestions.filter((entry) => entry.id !== questionId);
      saveState();
      renderQuestions();
    }
  });

  refs.savedMealsList.addEventListener("click", async (event) => {
    const openBtn  = event.target.closest("[data-open-saved]");
    const editBtn  = event.target.closest("[data-edit-saved]");
    const saveBtn  = event.target.closest("[data-save-saved]");
    const modalBtn = event.target.closest("[data-open-modal-saved]");
    const delBtn   = event.target.closest("[data-delete-saved]");

    if (openBtn) {
      const id = openBtn.dataset.openSaved;
      const current = state.savedMealsUI[id] || { open: false, editing: false };
      state.savedMealsUI[id] = { ...current, open: !current.open };
      saveState();
      renderSavedMeals();
    } else if (editBtn) {
      const id = editBtn.dataset.editSaved;
      const current = state.savedMealsUI[id] || { open: true, editing: false };
      state.savedMealsUI[id] = { open: true, editing: !current.editing };
      saveState();
      renderSavedMeals();
    } else if (saveBtn) {
      const id = saveBtn.dataset.saveSaved;
      const nameInput       = refs.savedMealsList.querySelector(`[data-edit-name="${id}"]`);
      const typeInput       = refs.savedMealsList.querySelector(`[data-edit-type="${id}"]`);
      const transcriptInput = refs.savedMealsList.querySelector(`[data-edit-transcript="${id}"]`);
      updateMealById(id, (entry) => ({
        ...entry,
        name:       nameInput?.value.trim()       || entry.name,
        type:       typeInput?.value.trim()        || entry.type,
        transcript: transcriptInput?.value.trim()  || entry.transcript
      }));
      state.savedMealsUI[id] = { open: true, editing: false };
      await syncMealToDb(id);
      saveState();
      renderAll();
    } else if (modalBtn) {
      openMealModal(modalBtn.dataset.openModalSaved);
    } else if (delBtn) {
      const id = delBtn.dataset.deleteSaved;
      updateMealById(id, (meal) => ({ ...meal, bookmarked: false }));
      delete state.savedMealsUI[id];
      await syncMealToDb(id);
      saveState();
      renderAll();
    }
  });
}

init();
