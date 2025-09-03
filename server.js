
import express from "express";
import axios from "axios";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { cities } from "./src/cities.js";

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors());


app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

async function fetchWeatherFor(lat, lon, timezone) {
  const url = "https://api.open-meteo.com/v1/forecast";
  const params = {
    latitude: lat,
    longitude: lon,
    current: "temperature_2m,wind_speed_10m",
    daily: "temperature_2m_max,temperature_2m_min",
    timezone: timezone || "auto"
  };

  const { data } = await axios.get(url, { params });
  const current = data.current || {};
  const daily = data.daily || { time: [], temperature_2m_max: [], temperature_2m_min: [] };

  const idx = 0;
  const day = {
    date: daily.time?.[idx],
    max_c: daily.temperature_2m_max?.[idx],
    min_c: daily.temperature_2m_min?.[idx]
  };

  return {
    coordinates: { latitude: data.latitude, longitude: data.longitude },
    current: {
      temperature_c: current.temperature_2m,
      wind_kmh: current.wind_speed_10m
    },
    daily: day
  };
}

app.get("/weather", async (req, res) => {
  try {
    const key = (req.query.city || "").toString().toLowerCase();
    if (!cities[key]) {
      return res.status(400).json({
        error: "Parâmetro 'city' inválido. Use: sao_paulo, damascus, dhaka"
      });
    }
    const { name, latitude, longitude, timezone } = cities[key];
    const result = await fetchWeatherFor(latitude, longitude, timezone);
    res.json({
      city: name,
      ...result,
      source: "https://open-meteo.com/"
    });
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: "Falha ao obter dados de clima." });
  }
});

app.get("/weather/all", async (_req, res) => {
  try {
    const keys = Object.keys(cities);
    const list = await Promise.all(keys.map(async (k) => {
      const { name, latitude, longitude, timezone } = cities[k];
      const result = await fetchWeatherFor(latitude, longitude, timezone);
      return { key: k, city: name, ...result, source: "https://open-meteo.com/" };
    }));
    res.json({ count: list.length, results: list });
  } catch (err) {
    console.error(err?.response?.data || err.message);
    res.status(500).json({ error: "Falha ao obter dados de clima." });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
