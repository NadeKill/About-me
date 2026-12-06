const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-search");
const statusMessage = document.querySelector("#status-message");
const weatherContent = document.querySelector("#weather-content");
const forecastList = document.querySelector("#forecast-list");

const weatherTypes = {
  0: { label: "Clear sky", icon: "☀", tone: "sun" },
  1: { label: "Mainly clear", icon: "🌤", tone: "sun" },
  2: { label: "Partly cloudy", icon: "⛅", tone: "cloud" },
  3: { label: "Overcast", icon: "☁", tone: "cloud" },
  45: { label: "Foggy", icon: "≋", tone: "cloud" },
  48: { label: "Rime fog", icon: "≋", tone: "cloud" },
  51: { label: "Light drizzle", icon: "🌦", tone: "rain" },
  53: { label: "Drizzle", icon: "🌦", tone: "rain" },
  55: { label: "Heavy drizzle", icon: "🌧", tone: "rain" },
  56: { label: "Freezing drizzle", icon: "🌧", tone: "rain" },
  57: { label: "Heavy freezing drizzle", icon: "🌧", tone: "rain" },
  61: { label: "Light rain", icon: "🌦", tone: "rain" },
  63: { label: "Rain", icon: "🌧", tone: "rain" },
  65: { label: "Heavy rain", icon: "🌧", tone: "rain" },
  66: { label: "Freezing rain", icon: "🌧", tone: "rain" },
  67: { label: "Heavy freezing rain", icon: "🌧", tone: "rain" },
  71: { label: "Light snow", icon: "🌨", tone: "snow" },
  73: { label: "Snow", icon: "❄", tone: "snow" },
  75: { label: "Heavy snow", icon: "❄", tone: "snow" },
  77: { label: "Snow grains", icon: "❄", tone: "snow" },
  80: { label: "Light showers", icon: "🌦", tone: "rain" },
  81: { label: "Showers", icon: "🌧", tone: "rain" },
  82: { label: "Heavy showers", icon: "🌧", tone: "rain" },
  85: { label: "Snow showers", icon: "🌨", tone: "snow" },
  86: { label: "Heavy snow showers", icon: "❄", tone: "snow" },
  95: { label: "Thunderstorm", icon: "⛈", tone: "storm" },
  96: { label: "Thunderstorm with hail", icon: "⛈", tone: "storm" },
  99: { label: "Heavy thunderstorm", icon: "⛈", tone: "storm" },
};

function weatherFor(code) {
  return weatherTypes[code] || { label: "Conditions unavailable", icon: "☁", tone: "cloud" };
}

function setStatus(message, state) {
  statusMessage.textContent = message;
  statusMessage.dataset.state = state || "";
}

function formatClock(value) {
  const time = value.split("T")[1];
  if (!time) return "Local time unavailable";
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
}

function formatDay(value, options) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, options);
}

function formatTime(value) {
  if (!value) return "—";
  return formatClock(value);
}

function uvDescription(value) {
  if (value < 3) return "Low · little protection needed";
  if (value < 6) return "Moderate · consider protection";
  if (value < 8) return "High · protection recommended";
  if (value < 11) return "Very high · extra protection";
  return "Extreme · avoid midday sun";
}

function renderForecast(daily) {
  forecastList.replaceChildren();
  daily.time.forEach((date, index) => {
    const weather = weatherFor(daily.weather_code[index]);
    const card = document.createElement("article");
    card.className = "forecast-day";
    const weekday = document.createElement("p");
    weekday.className = "forecast-name";
    weekday.textContent = index === 0 ? "Today" : formatDay(date, { weekday: "long" });
    const dateLabel = document.createElement("p");
    dateLabel.className = "forecast-date";
    dateLabel.textContent = formatDay(date, { month: "short", day: "numeric" });
    const icon = document.createElement("div");
    icon.className = "forecast-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = weather.icon;
    const condition = document.createElement("p");
    condition.className = "forecast-condition";
    condition.textContent = weather.label;
    const temperatures = document.createElement("p");
    temperatures.className = "forecast-temps";
    const high = document.createElement("span");
    high.textContent = `${Math.round(daily.temperature_2m_max[index])}°`;
    const low = document.createElement("span");
    low.textContent = `${Math.round(daily.temperature_2m_min[index])}°`;
    temperatures.append(high, low);
    card.append(weekday, dateLabel, icon, condition, temperatures);
    forecastList.append(card);
  });
}

function renderWeather(place, data) {
  const current = data.current;
  const currentWeather = weatherFor(current.weather_code);
  const nextRainChance = data.hourly.precipitation_probability.find((chance, index) => data.hourly.time[index] >= current.time);
  const nextHigh = Math.max(...data.daily.temperature_2m_max.slice(0, 2));
  const nextLow = Math.min(...data.daily.temperature_2m_min.slice(0, 2));

  document.querySelector("#city-name").textContent = [place.name, place.admin1, place.country]
    .filter((part, index, parts) => part && parts.indexOf(part) === index)
    .join(", ");
  document.querySelector("#local-time").textContent = `Local time · ${formatClock(current.time)}`;
  document.querySelector("#current-icon").textContent = currentWeather.icon;
  document.querySelector("#temperature").textContent = `${Math.round(current.temperature_2m)}°`;
  document.querySelector("#conditions").textContent = currentWeather.label;
  document.querySelector("#feels-like").textContent = `Feels like ${Math.round(current.apparent_temperature)}°`;
  document.querySelector("#day-summary").textContent = `${currentWeather.label} now, with a ${nextLow}°–${nextHigh}° range over the next two days.`;
  document.querySelector("#sunrise").textContent = formatTime(data.daily.sunrise[0]);
  document.querySelector("#sunset").textContent = formatTime(data.daily.sunset[0]);
  document.querySelector("#humidity").textContent = `${Math.round(current.relative_humidity_2m)}%`;
  document.querySelector("#wind").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  document.querySelector("#rain-chance").textContent = `${nextRainChance ?? 0}%`;
  document.querySelector("#uv-index").textContent = Number(data.daily.uv_index_max[0]).toFixed(1);
  document.querySelector("#uv-note").textContent = uvDescription(data.daily.uv_index_max[0]);
  renderForecast(data.daily);
  weatherContent.hidden = false;
  setStatus(`Forecast loaded for ${document.querySelector("#city-name").textContent}.`, "");
}

async function loadWeather(query) {
  const city = query.trim();
  if (!city) {
    cityInput.focus();
    return;
  }
  searchForm.querySelector("button").disabled = true;
  weatherContent.hidden = true;
  setStatus(`Finding ${city}…`, "");

  try {
    const geocodingResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`);
    if (!geocodingResponse.ok) throw new Error("City search is temporarily unavailable. Please try again.");
    const geocoding = await geocodingResponse.json();
    const place = geocoding.results && geocoding.results[0];
    if (!place) {
      setStatus(`No city found for “${city}”. Check the spelling and try another search.`, "error");
      return;
    }

    setStatus(`Loading the forecast for ${place.name}…`, "");
    const params = new URLSearchParams({
      latitude: place.latitude,
      longitude: place.longitude,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
      hourly: "precipitation_probability",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max",
      timezone: "auto",
      forecast_days: "5",
    });
    const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!weatherResponse.ok) throw new Error("The forecast service is temporarily unavailable. Please try again.");
    const data = await weatherResponse.json();
    if (!data.current || !data.daily || !data.hourly || !data.daily.time || data.daily.time.length < 5) {
      throw new Error("The forecast came back incomplete. Please search again in a moment.");
    }
    renderWeather(place, data);
  } catch (error) {
    setStatus(error instanceof TypeError
      ? "Could not connect to the weather service. Check your internet connection and try again."
      : error.message, "error");
  } finally {
    searchForm.querySelector("button").disabled = false;
  }
}

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadWeather(cityInput.value);
});

loadWeather("Bucharest");
