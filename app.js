const express = require('express');
const swaggerUi = require('swagger-ui-express');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');

const todoRoutes = require('./routes/todo.routes');
const { todos, isValidState, toCsv } = require('./controllers/todo.controller');

const app = express();

// Middleware
app.use(express.json());
app.use(cookieParser());

// Secrets & Stores
const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || 'your-access-secret-key';
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET || 'your-refresh-secret-key';

const users = [{ username: 'admin', password: 'password123' }];
let refreshTokensStore = [];

// Rate Limiters
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: "Too many login attempts, please try again after 15 minutes." }
});

// Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: "Unauthorized", message: "Access token is missing." });
  }

  jwt.verify(token, ACCESS_TOKEN_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: "Forbidden", message: "Invalid or expired access token." });
    }
    req.user = user;
    next();
  });
};

// ====================
// AUTHENTICATION ENDPOINTS
// ====================

app.post('/login', loginLimiter, (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username && u.password === password);

  if (!user) {
    return res.status(401).json({ error: "Unauthorized", message: "Invalid username or password." });
  }

  const payload = { username: user.username };
  const accessToken = jwt.sign(payload, ACCESS_TOKEN_SECRET, { expiresIn: '15m' });
  const refreshToken = jwt.sign(payload, REFRESH_TOKEN_SECRET, { expiresIn: '7d' });

  refreshTokensStore.push(refreshToken);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  res.json({ accessToken, message: "Logged in successfully" });
});

app.post('/refresh', (req, res) => {
  const cookies = req.cookies;
  if (!cookies || !cookies.refreshToken) {
    return res.status(401).json({ error: "Unauthorized", message: "Refresh token cookie missing." });
  }

  const refreshToken = cookies.refreshToken;
  if (!refreshTokensStore.includes(refreshToken)) {
    return res.status(403).json({ error: "Forbidden", message: "Refresh token is invalid or expired." });
  }

  jwt.verify(refreshToken, REFRESH_TOKEN_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: "Forbidden", message: "Invalid refresh token." });
    }

    const accessToken = jwt.sign({ username: user.username }, ACCESS_TOKEN_SECRET, { expiresIn: '15m' });
    res.json({ accessToken });
  });
});

app.post('/logout', (req, res) => {
  const cookies = req.cookies;
  if (cookies && cookies.refreshToken) {
    const refreshToken = cookies.refreshToken;
    refreshTokensStore = refreshTokensStore.filter(token => token !== refreshToken);
  }

  res.clearCookie('refreshToken', {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production'
  });
  
  res.json({ message: "Logged out successfully." });
});

// ====================
// OPENAPI / SWAGGER SETUP WITH GLOBAL AUTH
// ====================
const swaggerDocument = {
  openapi: "3.0.0",
  info: {
    title: "Todo REST API with JWT Auth",
    version: "2.0.0",
    description: "API for managing Todo items with JWT authentication, rate limiting, and CSV support"
  },
  servers: [{ url: "http://localhost:3000", description: "Local server" }],
  // 1. Define global components and security schemes here
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Enter your Bearer token in the format: Bearer <token>"
      }
    }
  },
  // 2. Apply global security requirement to all paths automatically
  security: [
    {
      bearerAuth: []
    }
  ],
  paths: {
    "/login": {
      post: {
        summary: "User login to receive access token and set refresh cookie",
        security: [], // Public endpoint overrides global auth
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  username: { type: "string" },
                  password: { type: "string" }
                }
              }
            }
          }
        },
        responses: {
          "200": { description: "Logged in successfully" },
          "401": { description: "Invalid credentials" }
        }
      }
    },
    "/refresh": {
      post: {
        summary: "Get a new access token using the HTTP-only refresh cookie",
        security: [], // Public endpoint
        responses: {
          "200": { description: "New access token generated" },
          "401": { description: "Missing refresh token" },
          "403": { description: "Invalid refresh token" }
        }
      }
    },
    "/logout": {
      post: {
        summary: "Log out user, clear cookie, and invalidate refresh token",
        security: [], // Public endpoint
        responses: {
          "200": { description: "Logged out successfully" }
        }
      }
    },
    "/todos": {
      get: {
        summary: "Get all todos",
        parameters: [
          {
            in: "query",
            name: "state",
            schema: { type: "string", enum: ["todo", "doing", "done"] }
          }
        ],
        responses: {
          "200": { description: "Successful response" },
          "401": { description: "Unauthorized" }
        }
      },
      post: {
        summary: "Create a new todo item",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title"],
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  state: { type: "string", enum: ["todo", "doing", "done"] }
                }
              }
            }
          }
        },
        responses: {
          "201": { description: "Created successfully" },
          "401": { description: "Unauthorized" }
        }
      }
    }
  }
};

app.use('/doc', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// ====================
// MOUNT ROUTES
// ====================

app.get('/', (req, res) => {
  res.json({ message: "Welcome to the Secured Todo API! Use /login to get tokens and /doc for documentation." });
});

// Protect all /todos routes with authenticateToken middleware
app.use('/todos', authenticateToken, todoRoutes);

module.exports = { app, todos, isValidState, toCsv };