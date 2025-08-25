// ====== CONFIG ======
// 1) Create a free API key at https://www.themoviedb.org/
// 2) Replace the placeholder below. (Client-side key is fine for a demo.)
const TMDB_API_KEY = "39f9208ff49d9d5da074384647e6de0c";
const TMDB_BASE = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p/w500";

// ====== DOM ======
const grid = document.getElementById("grid");
const empty = document.getElementById("empty");
const sortSelect = document.getElementById("sort-select");
const genreSelect = document.getElementById("genre-select");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const pageIndicator = document.getElementById("page-indicator");

// Modal
const modalEl = document.getElementById("detailModal");
const modal = new bootstrap.Modal(modalEl);
const modalTitle = document.getElementById("modalTitle");
const modalPoster = document.getElementById("modalPoster");
const modalOverview = document.getElementById("modalOverview");
const modalMeta = document.getElementById("modalMeta");

// ====== STATE ======
let page = 1;
let lastQuery = null; // null => discover, string => search query
let totalPages = 1;
let genres = [];

// ====== INIT ======
document.addEventListener("DOMContentLoaded", async () => {
  await loadGenres();
  await loadMovies();
  wireEvents();
});

function wireEvents() {
  sortSelect.addEventListener("change", () => {
    page = 1;
    loadMovies();
  });

  genreSelect.addEventListener("change", () => {
    page = 1;
    loadMovies();
  });

  searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    page = 1;
    lastQuery = q.length ? q : null;
    loadMovies();
  });

  prevBtn.addEventListener("click", () => {
    if (page > 1) {
      page--;
      loadMovies();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (page < totalPages) {
      page++;
      loadMovies();
    }
  });

  // Delegate: open modal
  grid.addEventListener("click", (e) => {
    const card = e.target.closest("[data-movie-id]");
    if (!card) return;
    const id = card.getAttribute("data-movie-id");
    showDetails(id);
  });
}

// ====== API HELPERS ======
async function api(path, params = {}) {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set("api_key", TMDB_API_KEY);
  for (const [k, v] of Object.entries(params)) {
    if (v !== "" && v !== null && v !== undefined) {
      url.searchParams.set(k, v);
    }
  }

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadGenres() {
  const data = await api("/genre/movie/list", { language: "en-US" });
  genres = data.genres || [];
  // Populate select
  genreSelect.innerHTML = `<option value="">Filter: All Genres</option>` +
    genres.map(g => `<option value="${g.id}">${g.name}</option>`).join("");
}

function genreNames(ids = []) {
  return ids
    .map(id => genres.find(g => g.id === id)?.name)
    .filter(Boolean);
}

// ====== DATA LOADING ======
async function loadMovies() {
  grid.innerHTML = "";
  toggleEmpty(false);

  const params = {
    page,
    sort_by: sortSelect.value,
    with_genres: genreSelect.value || undefined,
    include_adult: false,
    language: "en-US"
  };

  let data;
  if (lastQuery) {
    // Search
    data = await api("/search/movie", { query: lastQuery, page, include_adult: false });
  } else {
    // Discover (trending feel via sort)
    data = await api("/discover/movie", params);
  }

  totalPages = Math.min(data.total_pages || 1, 500); // TMDB cap
  pageIndicator.textContent = `${page}`;
  prevBtn.disabled = page <= 1;
  nextBtn.disabled = page >= totalPages;

  const results = data.results || [];
  if (!results.length) {
    toggleEmpty(true);
    return;
  }

  const cards = results.map(renderCard).join("");
  grid.innerHTML = cards;
}

function renderCard(movie) {
  const poster = movie.poster_path ? `${IMG}${movie.poster_path}` : "https://via.placeholder.com/500x750?text=No+Image";
  const title = movie.title || "Untitled";
  const year = movie.release_date ? movie.release_date.slice(0, 4) : "—";
  const rating = movie.vote_average ? movie.vote_average.toFixed(1) : "—";
  const badge = `<span class="badge badge-soft">${rating} ★</span>`;
  const genreLabels = genreNames(movie.genre_ids).slice(0, 2).join(" • ");

  return `
    <div class="col-6 col-sm-4 col-md-3 col-lg-2 col-xl-2">
      <div class="card h-100 shadow-sm border-0" role="button" data-movie-id="${movie.id}">
        <img src="${poster}" alt="${title}" class="card-img-top" loading="lazy" />
        <div class="card-body">
          <h2 class="card-title h6 mb-1 text-truncate" title="${title}">${title}</h2>
          <div class="d-flex justify-content-between align-items-center">
            <small class="text-muted">${year}</small>
            ${badge}
          </div>
          <small class="text-muted d-block mt-1 text-truncate">${genreLabels || ""}</small>
        </div>
      </div>
    </div>
  `;
}

// ====== DETAILS ======
async function showDetails(id) {
  const data = await api(`/movie/${id}`, { append_to_response: "credits", language: "en-US" });

  modalTitle.textContent = `${data.title} (${(data.release_date || "—").slice(0,4)})`;
  modalPoster.src = data.poster_path ? `${IMG}${data.poster_path}` : "https://via.placeholder.com/800x1200?text=No+Image";
  modalPoster.alt = data.title;
  modalOverview.textContent = data.overview || "No overview available.";

  const runtime = data.runtime ? `${data.runtime} min` : "—";
  const rating = data.vote_average ? `${data.vote_average.toFixed(1)} ★` : "—";
  const genresLabel = (data.genres || []).map(g => g.name).join(" • ");
  const cast = (data.credits?.cast || []).slice(0, 5).map(c => c.name).join(", ");

  modalMeta.innerHTML = `
    <strong>Rating:</strong> ${rating} &nbsp;•&nbsp;
    <strong>Runtime:</strong> ${runtime} &nbsp;•&nbsp;
    <strong>Genres:</strong> ${genresLabel || "—"}<br/>
    <strong>Top cast:</strong> ${cast || "—"}
  `;

  modal.show();
}

// ====== UI ======
function toggleEmpty(isEmpty) {
  empty.classList.toggle("d-none", !isEmpty);
}
