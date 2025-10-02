// ===== Keys and Constants =====
const unsplashKey = "Y4DCNA_Lw_36AgItjriAnbbLXY1VazgkaH-i0rWXOLs";
const weatherKey = "e2ab0763203aa0392f68914268442ea2";
const GEO_API_KEY = "9cd240e359594b37b9239391c10efe63";
const WIKI_API = "https://en.wikipedia.org/w/api.php?origin=*";

// ===== Map Initialization (Global Scope) and Helpers (unchanged) =====
let map = null;
let markersLayer = new L.LayerGroup(); 

function initMap(lat, lng, zoom = 12) {
    if (map === null) {
        map = L.map('map').setView([lat, lng], zoom);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);
        markersLayer.addTo(map);
    } else {
        map.setView([lat, lng], zoom);
    }
}

function updateMapMarkers(lat, lng, query, nearbyPlaces = []) {
    markersLayer.clearLayers();
    L.marker([lat, lng])
        .bindPopup(`<b>${query}</b><br>Searched Location.`)
        .openPopup()
        .addTo(markersLayer);

    nearbyPlaces.forEach(p => {
        const n = p.properties.name || p.properties.formatted;
        const x = p.geometry.coordinates[1];
        const y = p.geometry.coordinates[0];
        L.marker([x, y])
            .bindPopup(`<b>Popular Place:</b> ${n}`)
            .addTo(markersLayer);
    });
}

function resetInfoSections() {
  document.querySelectorAll(".info-section").forEach(el => el.classList.remove("loaded"));
}

// ===== Travel Information Function (REMOVED: Logic moved to explore()) =====

// ===== Explore (Updated for consolidation) =====
async function explore() { 
  const searchBox = document.getElementById("searchBox");
  const query = searchBox.value.trim();
  if (!query) return alert("Enter a place!");
  
  searchBox.value = query;

  const coords = document.getElementById("place-coords");
  const info = document.getElementById("city-info");
  const desc = document.getElementById("place-desc");
  const nearby = document.getElementById("nearby-list");
  const resultsDiv = document.getElementById("results");
  
  const advisoryDiv = document.getElementById("travel-advisory");
  const hotelDiv = document.getElementById("hotel-search-link"); // We will still use this container, but simplify the content


  // --- Start of Loading State and Cleanup ---
  resetInfoSections();
  coords.innerHTML = info.innerHTML = desc.innerHTML = nearby.innerHTML = "";
  
  // Clear the Travel Info Tab sections 
  advisoryDiv.innerHTML = ""; 
  hotelDiv.innerHTML = "";
  
  resultsDiv.innerHTML = '<div class="loading">Loading city data...</div>';

  let lat, lng;
  let countryCode = ''; 
  let countryName = '';

  // 1. Geocode
  try {
    const geoRes = await fetch(
      `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(query)}&limit=1&apiKey=${GEO_API_KEY}`
    );
    const geoJson = await geoRes.json();
    if (!geoJson.features.length) {
        resultsDiv.innerHTML = "Place not found";
        return;
    }
    const props = geoJson.features[0].properties;
    lat = geoJson.features[0].geometry.coordinates[1];
    lng = geoJson.features[0].geometry.coordinates[0];
    countryCode = props.country_code ? props.country_code.toUpperCase() : ''; 
    countryName = props.country || ''; 

    coords.innerHTML = `<b>Latitude:</b> ${lat.toFixed(4)}, <b>Longitude:</b> ${lng.toFixed(4)}`;
    coords.classList.add("loaded"); 
    initMap(lat, lng);

  } catch (error) {
    coords.innerHTML = "Geocoding failed.";
    console.error("Geocoding Error:", error);
    return;
  }
  
  // Clear loading state after successful geocoding
  resultsDiv.innerHTML = ""; 

  // 2. Wikipedia summary
  try {
    const wikiRes = await fetch(
      `${WIKI_API}&action=query&format=json&prop=extracts|pageimages&exintro&explaintext&titles=${encodeURIComponent(query)}&pithumbsize=100`
    );
    const wikiJson = await wikiRes.json();
    const page = wikiJson.query.pages[Object.keys(wikiJson.query.pages)[0]];
    if (page.extract) {
      const shortText = page.extract.split(". ").slice(0, 2).join(". ") + ".";
      desc.innerHTML = `<p>${shortText} <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(query)}" target="_blank">Read more</a></p>`;
    } else {
        desc.innerHTML = "<p>No Wikipedia summary found.</p>";
    }
    desc.classList.add("loaded"); 
  } catch (error) {
    desc.innerHTML = "Wikipedia retrieval failed.";
    console.error("Wikipedia Error:", error);
  }


  // 3. Weather + Local Time
  try {
    const weatherRes = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(query)}&appid=${weatherKey}&units=metric`
    );
    const w = await weatherRes.json();
    if (w.main) {
      const utcTime = new Date(new Date().getTime() + new Date().getTimezoneOffset() * 60000);
      const localDate = new Date(utcTime.getTime() + w.timezone * 1000);

      let hours = localDate.getHours();
      const mins = localDate.getMinutes().toString().padStart(2, "0");
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12;
      hours = hours ? hours : 12; 
      const formattedTime = `${hours}:${mins} ${ampm}`;
      
      const weatherIcon = w.weather[0].icon;
      const iconUrl = `https://openweathermap.org/img/wn/${weatherIcon}@2x.png`;

      info.innerHTML = `
        <img src="${iconUrl}" style="height: 30px; vertical-align: middle;">
        ${query} — 🌡 ${Math.round(w.main.temp)}°C | 🕒 ${formattedTime}`;
      info.classList.add("loaded"); 

      if (localDate.getHours() >= 6 && localDate.getHours() < 18) {
        document.querySelector(".overlay").style.backgroundColor = "rgba(255, 255, 255, 0.25)";
        document.body.style.color = "black";
      } else {
        document.querySelector(".overlay").style.backgroundColor = "rgba(0, 0, 0, 0.6)";
        document.body.style.color = "white";
      }
    }
  } catch (error) {
    info.innerHTML = "Weather data unavailable.";
    console.error("Weather Error:", error);
  }

  // --- TRAVEL INFO INTEGRATION (CONSOLIDATED) ---
  const hotelSuggestions = [
      { name: "Luxury Hotels (e.g., Four Seasons, Ritz)", search: "5 star hotel" },
      { name: "Mid-Range Comfort (e.g., Marriott, Hilton)", search: "Hilton or Marriott" },
      { name: "Budget-Friendly Stays (e.g., Hostels, Motels)", search: "budget accommodation" }
  ];

  let htmlContent = `
    <h4>Safety Information: Please use a dedicated travel advisory service for the latest alerts.</h4>
    <h4>Suggested Hotel Searches in ${query}</h4>
    <ul>`;
  
  hotelSuggestions.forEach(suggestion => {
      const bookingLink = `https://www.booking.com/searchresults.en-us.html?ss=${encodeURIComponent(query + " " + suggestion.search)}`;

      htmlContent += `
          <li>
              <a href="${bookingLink}" target="_blank" style="font-weight: bold; color: #ff7eb3;">
                  ${suggestion.name} 🔗
              </a>
          </li>
      `;
  });
  htmlContent += `
      <li>
          <br>
          <a href="https://www.expedia.com/Hotel-Search?destination=${encodeURIComponent(query)}" target="_blank" style="font-weight: bold; color: inherit; text-shadow: 1px 1px 2px #333;">
              Or, Search All Hotels on Expedia
          </a>
      </li>
  </ul>`;

  // Place all consolidated content into the top Travel Info div
  advisoryDiv.innerHTML = htmlContent; 
  advisoryDiv.classList.add("loaded"); 
  hotelDiv.innerHTML = ""; // Ensure the old hotel div is empty
  // ---------------------------------


  // 4. Unsplash photos
  try {
    const photoRes = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&client_id=${unsplashKey}&per_page=5`
    );
    const photoData = await photoRes.json();
    if (photoData.results.length) {
      document.body.style.backgroundImage = `url(${photoData.results[0].urls.full})`;
      resultsDiv.innerHTML = photoData.results
        .map(p => `<div class="card"><img src="${p.urls.regular}" alt="${p.alt_description || query}"></div>`)
        .join("");
    } else {
        resultsDiv.innerHTML = "No stunning photos found for this place.";
    }
  } catch (error) {
    resultsDiv.innerHTML = "Photo service failed.";
    console.error("Unsplash Error:", error);
  }
  
  // 5. Nearby popular places
  let nearbyFeatures = [];
  try {
    const placesRes = await fetch(
      `https://api.geoapify.com/v2/places?categories=tourism,entertainment,leisure&filter=circle:${lng},${lat},100000&limit=6&apiKey=${GEO_API_KEY}`
    );
    const placesJson = await placesRes.json();
    const near = placesJson.features || [];
    nearbyFeatures = near; 
    
    if (near.length > 0) {
        nearby.innerHTML = "<h4>Popular Spots (Tourism, Entertainment, Leisure) within 100km</h4>";
        near.forEach(p => {
          const n = p.properties.name || p.properties.formatted;
          const x = p.geometry.coordinates[1];
          const y = p.geometry.coordinates[0];
          
          const content = `<a href="javascript:void(0)" onclick="exploreNearby('${n}')">${n}</a> (${x.toFixed(3)}, ${y.toFixed(3)})`;
          nearby.innerHTML += `<div>${content}</div>`;
        });
    } else {
        nearby.innerHTML = "<h4>No popular spots found within 100km.</h4>";
    }
    
  } catch (error) {
    nearby.innerHTML = "Nearby search failed.";
    console.error("Nearby Error:", error);
  }
  
  // Update Markers after fetching nearby data
  updateMapMarkers(lat, lng, query, nearbyFeatures);
}

// Global function to allow nearby places to trigger a new search
function exploreNearby(placeName) {
    document.getElementById("searchBox").value = placeName;
    explore(); 
}