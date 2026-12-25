const express = require('express');
const cors = require('cors');
const cookieParser= require('cookie-parser')
const authRoutes = require('./routes/auth.routes')
const musicRoutes = require('./routes/music.routes')

const app = express();

// Trust Render / reverse proxy headers so secure cookies and protocol detection work properly
app.set('trust proxy', 1);

function normalizeOrigin(url) {
    return url ? url.trim().replace(/\/+$/, '') : '';
}

const envOrigins = (process.env.CLIENT_ORIGIN || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

const allowedOrigins = [
    "http://127.0.0.1:5500",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
    "https://melody-frontend.vercel.app",
    ...envOrigins
];

app.use(express.json());
app.use(cookieParser());
app.use(cors({
    origin(origin, callback) {
        if (!origin) {
            return callback(null, true);
        }
        if (allowedOrigins.includes(normalizeOrigin(origin))) {
            return callback(null, true);
        }
        console.warn("CORS blocked origin:", origin);
        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Range", "Accept-Ranges", "Content-Length"]
}));

app.get('/', (req, res) => {
    res.status(200).json({ status: 'ok', service: 'MELODY Backend' });
});

app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', service: 'MELODY Backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/music', musicRoutes);





module.exports =app