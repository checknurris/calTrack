const Database = require("better-sqlite3");
const path = require("path");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "caltrack.db");
const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS meals (
    id          TEXT PRIMARY KEY,
    created_at  TEXT NOT NULL,
    date        TEXT NOT NULL,
    type        TEXT NOT NULL,
    name        TEXT NOT NULL,
    transcript  TEXT DEFAULT '',
    ingredients TEXT DEFAULT '[]',
    totals      TEXT DEFAULT '{}',
    bookmarked  INTEGER DEFAULT 0,
    follow_ups  TEXT DEFAULT '[]',
    recipe      TEXT DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS idx_meals_date ON meals(date);
`);

try {
  db.prepare("ALTER TABLE meals ADD COLUMN recipe TEXT DEFAULT ''").run();
} catch {}

const stmtGetAll  = db.prepare("SELECT * FROM meals ORDER BY date DESC, created_at DESC");
const stmtGetById = db.prepare("SELECT * FROM meals WHERE id = ?");
const stmtInsert  = db.prepare(`
  INSERT INTO meals (id, created_at, date, type, name, transcript, ingredients, totals, bookmarked, follow_ups, recipe)
  VALUES (@id, @created_at, @date, @type, @name, @transcript, @ingredients, @totals, @bookmarked, @follow_ups, @recipe)
`);
const stmtUpdate  = db.prepare(`
  UPDATE meals SET
    date = @date, type = @type, name = @name, transcript = @transcript,
    ingredients = @ingredients, totals = @totals, bookmarked = @bookmarked,
    follow_ups = @follow_ups, recipe = @recipe
  WHERE id = @id
`);
const stmtDelete  = db.prepare("DELETE FROM meals WHERE id = ?");
const stmtCount   = db.prepare("SELECT COUNT(*) as count FROM meals");

function rowToMeal(row) {
  return {
    id:          row.id,
    createdAt:   row.created_at,
    date:        row.date,
    type:        row.type,
    name:        row.name,
    transcript:  row.transcript || "",
    ingredients: JSON.parse(row.ingredients || "[]"),
    totals:      JSON.parse(row.totals || "{}"),
    bookmarked:  Boolean(row.bookmarked),
    followUps:   JSON.parse(row.follow_ups || "[]"),
    recipe:      row.recipe || ""
  };
}

function mealToRow(meal) {
  return {
    id:          meal.id,
    created_at:  meal.createdAt,
    date:        meal.date,
    type:        meal.type,
    name:        meal.name,
    transcript:  meal.transcript || "",
    ingredients: JSON.stringify(meal.ingredients || []),
    totals:      JSON.stringify(meal.totals || {}),
    bookmarked:  meal.bookmarked ? 1 : 0,
    follow_ups:  JSON.stringify(meal.followUps || []),
    recipe:      meal.recipe || ""
  };
}

module.exports = {
  getAllMeals:  () => stmtGetAll.all().map(rowToMeal),
  getMealById: (id) => { const r = stmtGetById.get(id); return r ? rowToMeal(r) : null; },
  insertMeal:  (meal) => stmtInsert.run(mealToRow(meal)),
  updateMeal:  (meal) => stmtUpdate.run(mealToRow(meal)),
  deleteMeal:  (id) => stmtDelete.run(id),
  isFirstRun:  () => stmtCount.get().count === 0
};
