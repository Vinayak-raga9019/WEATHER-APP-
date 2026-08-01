/**
 * Aura Weather - Professional Application Logic
 * 
 * CORE FEATURES:
 * 1. Multi-Endpoint Integration (Weather v2.5, Forecast v2.5, Air Pollution)
 * 2. Visual Trend Data using Chart.js
 * 3. Dynamic Theme Switching based on meteorological conditions
 * 4. Coordinate-based AQI fetching
 */

const API_KEY = 'fd7c0568595c621679c52ed9a2e019bf';
const BASE_URL = 'https://api.openweathermap.org/data/2.5/';

// --- DOM ELEMENTS ---
const searchInput = document.getElementById('city-search');
const searchBtn = document.getElementById('search-btn');
const dashboard = document.getElementById('weather-dashboard');
const loader = document.getElementById('loading-spinner');
const errorSection = document.getElementById('error-section');
const errorText = document.getElementById('error-text');

// Weather Display Elements
const cityDisplay = document.getElementById('city-display');
const dateDisplay = document.getElementById('date-display');
const mainIcon = document.getElementById('main-weather-icon');
const currentTemp = document.getElementById('current-temp');
const weatherDesc = document.getElementById('weather-desc');
const aqiBadge = document.getElementById('aqi-badge');
const tempMaxEl = document.getElementById('temp-max');
const tempMinEl = document.getElementById('temp-min');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind-speed');
const forecastContainer = document.getElementById('forecast-container');

let tempChartInstance = null; // Store chart instance to destroy before re-render

/**
 * STARTUP: Initialize with a default city
 */
document.addEventListener('DOMContentLoaded', () => {
    handleWeatherSearch('London');
});

/**
 * EVENT LISTENERS
 */
searchBtn.addEventListener('click', () => triggerSearch());
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') triggerSearch();
});

function triggerSearch() {
    const city = searchInput.value.trim();
    if (city) handleWeatherSearch(city);
}

/**
 * MAIN ORCHESTRATOR
 * Coordinates all API hits and UI updates
 */
async function handleWeatherSearch(city) {
    toggleUIStates('loading');

    try {
        // 1. Fetch Current Weather (Provides basic data + coordinates for AQI)
        const weatherData = await fetchAPI('weather', `q=${city}`);

        // 2. Fetch Forecast & Pollution in parallel using the city name/coords
        const [forecastData, pollutionData] = await Promise.all([
            fetchAPI('forecast', `q=${city}`),
            fetchAPI('air_pollution', `lat=${weatherData.coord.lat}&lon=${weatherData.coord.lon}`)
        ]);

        // 3. Render all components
        renderDashboard(weatherData, pollutionData);
        renderForecast(forecastData);
        renderChart(forecastData);
        updateTheme(weatherData.weather[0].main);

        toggleUIStates('success');
    } catch (error) {
        console.error("Meteorological Insight Error:", error);
        toggleUIStates('error', error.message);
    }
}

/**
 * GENERIC API WRAPPER
 */
async function fetchAPI(endpoint, queryParams) {
    const url = `${BASE_URL}${endpoint}?${queryParams}&appid=${API_KEY}&units=metric`;
    const response = await fetch(url);

    if (!response.ok) {
        if (response.status === 404) throw new Error('City meteorological data not located.');
        if (response.status === 401) throw new Error('API Authentication failure.');
        throw new Error('Satellite disruption. Please try again.');
    }

    return await response.json();
}

/**
 * UI RENDERING: CORE DASHBOARD
 */
function renderDashboard(weather, pollution) {
    const date = new Date().toLocaleDateString('en-US', {
        weekday: 'long', month: 'long', day: 'numeric'
    });

    cityDisplay.textContent = `${weather.name}, ${weather.sys.country}`;
    dateDisplay.textContent = date;
    currentTemp.textContent = Math.round(weather.main.temp);
    weatherDesc.textContent = weather.weather[0].description;
    mainIcon.src = `https://openweathermap.org/img/wn/${weather.weather[0].icon}@4x.png`;

    tempMaxEl.textContent = Math.round(weather.main.temp_max);
    tempMinEl.textContent = Math.round(weather.main.temp_min);
    humidityEl.textContent = weather.main.humidity;
    windEl.textContent = (weather.wind.speed * 3.6).toFixed(1); // Convert m/s to km/h

    // AQI Translation
    const aqiLevels = ["Unknown", "Good", "Fair", "Moderate", "Poor", "Very Poor"];
    const aqi = pollution.list[0].main.aqi;
    aqiBadge.textContent = `AQI: ${aqiLevels[aqi] || "N/A"}`;
}

/**
 * UI RENDERING: 5-DAY FORECAST
 */
function renderForecast(data) {
    forecastContainer.innerHTML = '';

    // API returns 3-hour steps. We filter for ~12:00 PM each day.
    const middayForecasts = data.list.filter(item => item.dt_txt.includes("12:00:00"));

    middayForecasts.forEach(day => {
        const dateObj = new Date(day.dt * 1000);
        const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });

        const card = document.createElement('div');
        card.className = 'forecast-item';
        card.innerHTML = `
            <div class="day">${dayName}</div>
            <img src="https://openweathermap.org/img/wn/${day.weather[0].icon}@2x.png" alt="icon">
            <div class="high">${Math.round(day.main.temp)}°</div>
            <div class="cond">${day.weather[0].main}</div>
        `;
        forecastContainer.appendChild(card);
    });
}

/**
 * DATA VISUALIZATION: Chart.js
 */
function renderChart(data) {
    const ctx = document.getElementById('tempChart').getContext('2d');

    // Extract labels (Times) and values (Temps) for the next 24 hours
    const slice = data.list.slice(0, 8);
    const labels = slice.map(i => new Date(i.dt * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    const temperatures = slice.map(i => i.main.temp);

    if (tempChartInstance) tempChartInstance.destroy();

    tempChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Temperature (°C)',
                data: temperatures,
                borderColor: '#00e5ff',
                backgroundColor: 'rgba(0, 229, 255, 0.1)',
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                pointRadius: 3,
                pointBackgroundColor: '#00e5ff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { display: false },
                x: { ticks: { color: 'rgba(255,255,255,0.5)', font: { size: 10 } } }
            },
            plugins: {
                legend: { display: false }
            }
        }
    });
}

/**
 * THEME MANAGEMENT
 */
function updateTheme(condition) {
    const c = condition.toLowerCase();
    document.body.className = ''; // Reset

    if (c.includes('cloud')) document.body.classList.add('clouds');
    else if (c.includes('rain') || c.includes('drizzle')) document.body.classList.add('rain');
    else if (c.includes('snow')) document.body.classList.add('snow');
    else if (c.includes('storm')) document.body.classList.add('storm');
    else document.body.classList.add('clear');
}

/**
 * STATE MANAGEMENT
 */
function toggleUIStates(state, msg = '') {
    loader.classList.add('hidden');
    errorSection.classList.add('hidden');
    dashboard.classList.add('hidden');

    if (state === 'loading') loader.classList.remove('hidden');
    else if (state === 'success') dashboard.classList.remove('hidden');
    else if (state === 'error') {
        errorSection.classList.remove('hidden');
        errorText.textContent = msg;
    }
}
