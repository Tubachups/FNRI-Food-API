const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX) || 200;
const SEARCH_RATE_LIMIT_MAX = Number(process.env.SEARCH_RATE_LIMIT_MAX) || 60;

// Needed when deployed behind cloud load balancers/reverse proxies.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(cors());
app.use(express.json());

const apiLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please try again later.'
  }
});

const searchLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  max: SEARCH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many search requests. Please try again later.'
  }
});

app.use('/api', apiLimiter);
app.use('/api/foods/search', searchLimiter);

function loadFoods() {
  const filePath = path.join(__dirname, 'output.json');
  const fileContent = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(fileContent);
}

function normalizeText(text) {
  return String(text || '').trim().toLowerCase();
}

app.get('/', (_req, res) => {
  res.json({
    message: 'FNRI Food API is running',
    endpoints: [
      'GET /api/foods',
      'GET /api/foods/:foodId',
      'GET /api/foods/search?q=<keyword>'
    ]
  });
});

app.get('/api/foods', (req, res) => {
  try {
    const foods = loadFoods();

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 20, 1);
    const start = (page - 1) * limit;
    const end = start + limit;

    const pagedFoods = foods.slice(start, end);

    res.json({
      total: foods.length,
      page,
      limit,
      total_pages: Math.ceil(foods.length / limit),
      data: pagedFoods
    });
  } catch (error) {
    res.status(500).json({ error: 'Unable to load food data.' });
  }
});

app.get('/api/foods/search', (req, res) => {
  try {
    const foods = loadFoods();
    const query = normalizeText(req.query.q);

    if (!query) {
      return res.status(400).json({
        error: 'Missing search query. Use /api/foods/search?q=<keyword>'
      });
    }

    const results = foods.filter((food) => {
      const name = normalizeText(food.food_name);
      const id = normalizeText(food.food_id);
      return name.includes(query) || id.includes(query);
    });

    return res.json({
      query,
      count: results.length,
      data: results
    });
  } catch (error) {
    return res.status(500).json({ error: 'Unable to search food data.' });
  }
});

app.get('/api/foods/:foodId', (req, res) => {
  try {
    const foods = loadFoods();
    const foodId = normalizeText(req.params.foodId);

    const food = foods.find((item) => normalizeText(item.food_id) === foodId);

    if (!food) {
      return res.status(404).json({ error: 'Food not found.' });
    }

    return res.json(food);
  } catch (error) {
    return res.status(500).json({ error: 'Unable to load food data.' });
  }
});

app.listen(PORT, () => {
  console.log(`FNRI API server running on http://localhost:${PORT}`);
});
