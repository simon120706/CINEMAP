
const API = "";

const state = {
  movies: [],
  sessions: [],
  token: localStorage.getItem("cinemap_token"),
  user: JSON.parse(localStorage.getItem("cinemap_user") || "null"),
  authMode: "login",
  selectedSession: null,
  selectedSeat: null,
  occupied: [],
  editingMovieId: null,
  editingHallId: null,
  editingSessionId: null,
  halls: [],
  bookings: []
};

const $ = id => document.getElementById(id);

const safe = (value = "") =>
  String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  }[c]));

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2800);
}

async function request(url, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const response = await fetch(API + url, { ...options, headers });
  const data = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error || data?.message || `Ошибка ${response.status}`);
  }

  return data;
}

function updateUserUI() {
  $("userBadge").textContent = state.user
    ? `${state.user.name} · ${state.user.role}` : "";

  $("userBadge").classList.toggle("hidden", !state.user);
  $("authOpen").textContent = state.user ? "Выйти" : "Войти";

  const isAdmin = state.user?.role?.toUpperCase() === "ADMIN";
  $("adminPanel").classList.toggle("hidden", !isAdmin);

  if ($("myTicketsButton")) {
    $("myTicketsButton").classList.toggle("hidden", !state.user);
  }

  if ($("myTicketsSection") && !state.user) {
    $("myTicketsSection").classList.add("hidden");
  }
}

function initials(title) {
  return title.split(/\s+/).slice(0, 2)
    .map(x => x[0] || "").join("").toUpperCase();
}

function renderMovies() {
  const query = $("searchInput").value.trim().toLowerCase();

  const movies = state.movies.filter(m =>
    m.title.toLowerCase().includes(query)
  );

  $("movieCount").textContent = state.movies.length;
  $("emptyMovies").classList.toggle("hidden", movies.length !== 0);

  $("movieGrid").innerHTML = movies.map(m => `
    <article class="movie-card">
      <div class="movie-poster">
        <span class="age-pill">${safe(m.ageRating)}</span>
        ${
          m.posterUrl
            ? `<img
                src="${safe(m.posterUrl)}"
                alt="${safe(m.title)}"
                class="movie-poster-image"
                onerror="this.remove()"
              >`
            : `<span class="poster-initial">${safe(initials(m.title))}</span>`
        }
      </div>

      <div class="movie-info">
        <h3>${safe(m.title)}</h3>
        <p>${safe(m.description || "Описание скоро появится.")}</p>
        <div class="movie-meta">
          <span>${m.duration} мин.</span><b>В кино</b>
        </div>
        <button class="card-action" data-movie="${m.id}">
          Выбрать сеанс →
        </button>
      </div>
    </article>
  `).join("");

  document.querySelectorAll("[data-movie]").forEach(btn => {
    btn.addEventListener("click", () => {
      const session = state.sessions.find(
        s => s.movieId === Number(btn.dataset.movie)
      );

      if (session) openBooking(session.id);
      else {
        $("sessions").scrollIntoView({ behavior: "smooth" });
        toast("Для этого фильма пока нет сеансов");
      }
    });
  });
}

function formatDate(value) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function renderSessions() {
  $("sessionList").innerHTML = state.sessions.length
    ? state.sessions.map(s => `
      <article class="session-row">
        <div class="session-main">
          <div class="session-icon">▶</div>
          <div>
            <strong>${safe(s.movie?.title || "Фильм")}</strong>
            <small>${safe(s.hall?.name || "Зал")} · ${s.movie?.duration || "—"} мин. · ${safe(s.movie?.ageRating || "")}</small>
          </div>
        </div>
        <div class="session-time">${formatDate(s.startsAt)}</div>
        <div class="session-price">${Number(s.price).toLocaleString("ru-RU")} ₸</div>
        <button class="btn btn-primary" data-session="${s.id}">
          Выбрать места
        </button>
      </article>
    `).join("")
    : `<div class="empty">Пока нет доступных сеансов.</div>`;

  document.querySelectorAll("[data-session]").forEach(btn => {
    btn.addEventListener("click", () =>
      openBooking(Number(btn.dataset.session))
    );
  });
}

async function loadData() {
  try {
    const [movies, sessions] = await Promise.all([
      request("/api/movies"),
      request("/api/sessions")
    ]);

    state.movies = movies;
    state.sessions = sessions;

    renderMovies();
    renderSessions();

    if (state.user?.role?.toUpperCase() === "ADMIN") {
      await loadAdminData();
    }
  } catch (e) {
    $("movieGrid").innerHTML =
      `<div class="empty">Не удалось загрузить афишу: ${safe(e.message)}</div>`;

    $("sessionList").innerHTML =
      `<div class="empty">Не удалось загрузить сеансы.</div>`;
  }
}

function openAuth(mode = "login") {
  state.authMode = mode;
  $("authModal").classList.remove("hidden");
  $("authMessage").textContent = "";
  updateAuthMode();
}

function closeModal(id) {
  $(id).classList.add("hidden");
}

function updateAuthMode() {
  const register = state.authMode === "register";

  $("authTitle").textContent = register
    ? "Создать аккаунт" : "Войти в CINEMAP";

  $("authSubmit").textContent = register
    ? "Зарегистрироваться" : "Войти";

  $("nameField").classList.toggle("hidden", !register);

  document.querySelectorAll("[data-mode]").forEach(b =>
    b.classList.toggle("active", b.dataset.mode === state.authMode)
  );
}

async function submitAuth(event) {
  event.preventDefault();

  const form = new FormData(event.currentTarget);
  const body = Object.fromEntries(form.entries());

  try {
    if (state.authMode === "register") {
      await request("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(body)
      });

      toast("Аккаунт создан. Теперь войди.");
      state.authMode = "login";
      updateAuthMode();
      return;
    }

    const result = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body)
    });

    state.token = result.accessToken;
    state.user = result.user;

    localStorage.setItem("cinemap_token", state.token);
    localStorage.setItem("cinemap_user", JSON.stringify(state.user));

    updateUserUI();
    closeModal("authModal");
    toast(`Добро пожаловать, ${state.user.name}!`);

    await loadData();

    if (state.user.role === "ADMIN") {
      $("adminPanel").scrollIntoView({ behavior: "smooth" });
    }
  } catch (e) {
    $("authMessage").textContent = e.message;
  }
}

async function openBooking(sessionId) {
  const session = state.sessions.find(s => s.id === sessionId);
  if (!session) return;

  if (!state.token) {
    openAuth("login");
    toast("Войди или зарегистрируйся, чтобы забронировать билет");
    return;
  }

  state.selectedSession = session;
  state.selectedSeat = null;
  state.occupied = [];

  $("bookingTitle").textContent = session.movie?.title || "Выбери место";

  $("bookingSubtitle").textContent =
    `${formatDate(session.startsAt)} · ${session.hall?.name || "Зал"} · ${Number(session.price).toLocaleString("ru-RU")} ₸`;

  $("bookingMessage").textContent = "";

  try {
    const details = await request(`/api/sessions/${sessionId}`);

    state.occupied = (details.bookings || [])
      .filter(b => b.status !== "CANCELLED")
      .map(b => `${b.row}-${b.seat}`);

    renderSeats(session.hall?.capacity || details.hall?.capacity || 100);
    $("bookingModal").classList.remove("hidden");
  } catch (e) {
    toast(e.message);
  }
}

function renderSeats(capacity) {
  const total = Math.min(Math.max(Number(capacity) || 100, 20), 100);

  $("seatGrid").innerHTML = Array.from({ length: total }, (_, i) => {
    const row = Math.floor(i / 10) + 1;
    const seat = i % 10 + 1;
    const key = `${row}-${seat}`;
    const occupied = state.occupied.includes(key);

    return `<button class="seat ${occupied ? "occupied" : ""}"
      title="Ряд ${row}, место ${seat}"
      ${occupied ? "disabled" : ""}
      data-seat="${key}"></button>`;
  }).join("");

  document.querySelectorAll("[data-seat]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.selectedSeat = btn.dataset.seat;

      document.querySelectorAll("[data-seat]").forEach(x =>
        x.classList.toggle("selected", x === btn)
      );

      const [row, seat] = state.selectedSeat.split("-");

      $("selectedSeatLabel").textContent =
        `Ряд ${row}, место ${seat}`;

      $("confirmBooking").disabled = false;
    });
  });

  $("selectedSeatLabel").textContent = "Место не выбрано";
  $("confirmBooking").disabled = true;
}

async function confirmBooking() {
  if (!state.selectedSeat) return;

  const [row, seat] = state.selectedSeat.split("-").map(Number);

  try {
    const result = await request("/api/bookings", {
      method: "POST",
      body: JSON.stringify({
        sessionId: state.selectedSession.id,
        row,
        seat
      })
    });

    $("bookingMessage").textContent =
      `Билет забронирован! Номер брони: ${result.id}`;

    $("bookingMessage").style.color = "#75dcb4";
    $("confirmBooking").disabled = true;

    state.occupied.push(state.selectedSeat);
    toast("Билет успешно забронирован");

    if (!$("myTicketsSection").classList.contains("hidden")) {
      await loadMyTickets();
    }

    setTimeout(() => closeModal("bookingModal"), 1600);
  } catch (e) {
    $("bookingMessage").textContent = e.message;
    $("bookingMessage").style.color = "#f1a5a5";
  }
}

// ================= MY TICKETS =================

async function loadMyTickets() {
  if (!state.token) {
    openAuth("login");
    toast("Войди в аккаунт, чтобы посмотреть свои билеты");
    return;
  }

  const list = $("myTicketsList");
  list.innerHTML = '<div class="empty">Загружаем билеты...</div>';

  try {
    state.bookings = await request("/api/bookings/my");
    renderMyTickets();
  } catch (error) {
    list.innerHTML = `<div class="empty">Не удалось загрузить билеты: ${safe(error.message)}</div>`;
  }
}

function renderMyTickets() {
  const list = $("myTicketsList");

  if (!state.bookings.length) {
    list.innerHTML = '<div class="empty">У тебя пока нет бронирований.</div>';
    return;
  }

  list.innerHTML = state.bookings.map(booking => {
    const session = booking.session || {};
    const movie = session.movie || {};
    const hall = session.hall || {};
    const cancelled = booking.status === "CANCELLED";

    return `
      <article class="admin-list-item" style="align-items:center; gap:16px; padding:16px; margin-bottom:12px;">
        <div style="flex:1; min-width:0;">
          <strong>${safe(movie.title || "Фильм")}</strong>
          <small style="display:block; margin-top:6px;">
            ${safe(hall.name || "Зал")} · ${session.startsAt ? formatDate(session.startsAt) : "Дата не указана"}
          </small>
          <small style="display:block; margin-top:4px;">
            Ряд ${safe(booking.row)}, место ${safe(booking.seat)} · ${Number(session.price || 0).toLocaleString("ru-RU")} ₸
          </small>
          <small style="display:block; margin-top:6px; color:${cancelled ? "#e99b9b" : "#75dcb4"};">
            ${cancelled ? "Отменён" : "Активен"} · Билет №${safe(booking.id)}
          </small>
        </div>
        ${cancelled ? "" : `<button class="btn btn-outline" data-cancel-booking="${Number(booking.id)}">Отменить билет</button>`}
      </article>
    `;
  }).join("");

  document.querySelectorAll("[data-cancel-booking]").forEach(button => {
    button.addEventListener("click", () =>
      cancelMyBooking(Number(button.dataset.cancelBooking))
    );
  });
}

async function cancelMyBooking(id) {
  if (!confirm("Точно отменить это бронирование? Место снова станет доступным.")) {
    return;
  }

  try {
    await request(`/api/bookings/${id}/cancel`, {
      method: "PATCH"
    });

    toast("Бронирование отменено");
    await loadMyTickets();

    if (state.selectedSession) {
      const details = await request(`/api/sessions/${state.selectedSession.id}`);

      state.occupied = (details.bookings || [])
        .filter(item => item.status !== "CANCELLED")
        .map(item => `${item.row}-${item.seat}`);
    }
  } catch (error) {
    toast(error.message);
  }
}

function createMyTicketsSection() {
  if ($("myTicketsSection")) return;

  const section = document.createElement("section");
  section.id = "myTicketsSection";
  section.className = "section hidden";
  section.style.cssText = "max-width:1100px; margin:40px auto; padding:0 20px;";

  section.innerHTML = `
    <div class="section-heading" style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
      <div>
        <h2>Мои билеты</h2>
        <p>Твои бронирования и история покупок</p>
      </div>
      <button type="button" class="btn btn-outline" id="refreshMyTickets">Обновить</button>
    </div>
    <div id="myTicketsList" class="admin-list"></div>
  `;

  const sessionsSection = $("sessions");

  if (sessionsSection) {
    sessionsSection.insertAdjacentElement("afterend", section);
  } else {
    $("adminPanel").insertAdjacentElement("beforebegin", section);
  }

  const button = document.createElement("button");
  button.type = "button";
  button.id = "myTicketsButton";
  button.className = "btn btn-outline hidden";
  button.textContent = "Мои билеты";

  button.addEventListener("click", async () => {
    $("myTicketsSection").classList.remove("hidden");

    $("myTicketsSection").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

    await loadMyTickets();
  });

  $("authOpen").insertAdjacentElement("beforebegin", button);

  $("refreshMyTickets").addEventListener("click", loadMyTickets);
}

// ================= ADMIN PANEL =================

async function loadAdminData() {
  if (state.user?.role?.toUpperCase() !== "ADMIN") return;

  try {
    const [stats, bookings, halls] = await Promise.all([
      request("/api/admin/overview"),
      request("/api/bookings/admin/all"),
      request("/api/halls")
    ]);

    state.halls = halls;

    $("adminStats").innerHTML = [
      ["Фильмы", stats.movies],
      ["Залы", stats.halls],
      ["Сеансы", stats.sessions],
      ["Пользователи", stats.users],
      ["Бронирования", stats.bookings],
      ["Выручка", `${Number(stats.revenue).toLocaleString("ru-RU")} ₸`]
    ].map(([label, value]) => `
      <div class="admin-stat">
        ${label}<strong>${safe(value)}</strong>
      </div>
    `).join("");

    $("adminMovieList").innerHTML = state.movies.map(m => `
      <div class="admin-list-item">
        <span>
          ${safe(m.title)}
          <small>${m.duration} мин. · ${safe(m.ageRating)}</small>
        </span>
        <div>
          <button data-edit-movie="${m.id}">Редактировать</button>
          <button data-delete-movie="${m.id}">Удалить</button>
        </div>
      </div>
    `).join("") || "Фильмов пока нет";

    $("adminHallList").innerHTML = halls.map(h => `
      <div class="admin-list-item">
        <span>
          ${safe(h.name)}
          <small>${h.capacity} мест</small>
        </span>
        <div>
          <button data-edit-hall="${h.id}">Редактировать</button>
          <button data-delete-hall="${h.id}">Удалить</button>
        </div>
      </div>
    `).join("") || "Залов пока нет";

    $("adminMovieSelect").innerHTML =
      `<option value="">Выбери фильм</option>` +
      state.movies.map(m =>
        `<option value="${m.id}">${safe(m.title)}</option>`
      ).join("");

    $("adminHallSelect").innerHTML =
      `<option value="">Выбери зал</option>` +
      halls.map(h =>
        `<option value="${h.id}">${safe(h.name)}</option>`
      ).join("");

    let sessionList = $("adminSessionList");

    if (!sessionList) {
      sessionList = document.createElement("div");
      sessionList.id = "adminSessionList";
      sessionList.className = "admin-list";
      $("adminSessionForm").insertAdjacentElement("afterend", sessionList);
    }

    sessionList.innerHTML = state.sessions.map(session => `
      <div class="admin-list-item">
        <span>
          ${safe(session.movie?.title || "Фильм")}
          <small>
            ${safe(session.hall?.name || "Зал")} ·
            ${formatDate(session.startsAt)} ·
            ${Number(session.price).toLocaleString("ru-RU")} ₸
          </small>
        </span>
        <div>
          <button data-edit-session="${session.id}">Редактировать</button>
          <button
            class="admin-delete-session"
            data-delete-session="${session.id}">
            Удалить
          </button>
        </div>
      </div>
    `).join("") || "Сеансов пока нет";

    $("adminBookingList").innerHTML = bookings.slice(0, 30).map(b => `
      <div class="admin-list-item">
        <span>
          #${b.id} · ${safe(b.user?.name || "Пользователь")}
          <small>
            ${safe(b.session?.movie?.title || "Фильм")} ·
            ряд ${b.row}, место ${b.seat} ·
            ${safe(b.status)}
          </small>
        </span>
        <b>${Number(b.session?.price || 0).toLocaleString("ru-RU")} ₸</b>
      </div>
    `).join("") || "Бронирований пока нет";

    $("adminMessage").textContent =
      "Данные административной панели обновлены.";

    document.querySelectorAll("[data-edit-movie]").forEach(btn => {
      btn.onclick = () => editMovie(Number(btn.dataset.editMovie));
    });

    document.querySelectorAll("[data-delete-movie]").forEach(btn => {
      btn.onclick = () => deleteAdminItem(
        `/api/movies/${btn.dataset.deleteMovie}`,
        "Фильм удалён"
      );
    });

    document.querySelectorAll("[data-edit-hall]").forEach(btn => {
      btn.onclick = () => editHall(Number(btn.dataset.editHall));
    });

    document.querySelectorAll("[data-delete-hall]").forEach(btn => {
      btn.onclick = () => deleteAdminItem(
        `/api/halls/${btn.dataset.deleteHall}`,
        "Зал удалён"
      );
    });

    document.querySelectorAll("[data-edit-session]").forEach(btn => {
      btn.onclick = () => editSession(Number(btn.dataset.editSession));
    });

    document.querySelectorAll("[data-delete-session]").forEach(btn => {
      btn.onclick = () => deleteAdminItem(
        `/api/sessions/${btn.dataset.deleteSession}`,
        "Сеанс удалён",
        "Удалить этот сеанс? Если на него уже есть бронирования, сервер запретит удаление."
      );
    });

  } catch (error) {
    $("adminMessage").textContent =
      `Не удалось загрузить панель: ${error.message}`;
  }
}

async function deleteAdminItem(
  url,
  message,
  confirmation = "Точно удалить запись? Если с ней связаны другие записи, сервер не позволит удаление."
) {
  if (!confirm(confirmation)) return;

  try {
    await request(url, { method: "DELETE" });
    toast(message);
    await loadData();
  } catch (error) {
    $("adminMessage").textContent = error.message;
  }
}

// ================= MOVIE EDITING =================

function editMovie(id) {
  const movie = state.movies.find(m => m.id === id);
  if (!movie) return;

  state.editingMovieId = id;

  const form = $("adminMovieForm");

  form.elements.namedItem("title").value = movie.title || "";
  form.elements.namedItem("description").value = movie.description || "";
  form.elements.namedItem("duration").value = movie.duration || "";
  form.elements.namedItem("ageRating").value = movie.ageRating || "";
  form.elements.namedItem("posterUrl").value = movie.posterUrl || "";

  const box = form.closest(".admin-box");
  const heading = box.querySelector("h3");
  const submit = form.querySelector('button[type="submit"]');

  heading.textContent = "Редактировать фильм";
  submit.textContent = "Сохранить изменения";

  $("adminMovieCancel").classList.remove("hidden");

  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetMovieForm() {
  state.editingMovieId = null;

  const form = $("adminMovieForm");
  form.reset();

  const box = form.closest(".admin-box");
  const heading = box.querySelector("h3");
  const submit = form.querySelector('button[type="submit"]');

  heading.textContent = "Добавить фильм";
  submit.textContent = "Добавить фильм";

  $("adminMovieCancel").classList.add("hidden");
}

// ================= HALL AND SESSION EDITING =================

function ensureCancelButton(form, id, handler) {
  let button = $(id);

  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.id = id;
    button.className = "btn btn-outline hidden";
    button.textContent = "Отменить редактирование";
    button.addEventListener("click", handler);
    form.appendChild(button);
  }

  return button;
}

function editHall(id) {
  const hall = state.halls.find(h => h.id === id);
  if (!hall) return;

  state.editingHallId = id;

  const form = $("adminHallForm");

  form.elements.namedItem("name").value = hall.name || "";
  form.elements.namedItem("capacity").value = hall.capacity || "";

  form.closest(".admin-box").querySelector("h3").textContent = "Редактировать кинозал";
  form.querySelector('button[type="submit"]').textContent = "Сохранить изменения";

  $("adminHallCancel").classList.remove("hidden");

  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetHallForm() {
  state.editingHallId = null;

  const form = $("adminHallForm");
  form.reset();

  form.closest(".admin-box").querySelector("h3").textContent = "Добавить кинозал";
  form.querySelector('button[type="submit"]').textContent = "Добавить зал";

  $("adminHallCancel").classList.add("hidden");
}

function toDateTimeLocal(value) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function editSession(id) {
  const session = state.sessions.find(s => s.id === id);
  if (!session) return;

  state.editingSessionId = id;

  const form = $("adminSessionForm");

  form.elements.namedItem("movieId").value = String(session.movieId);
  form.elements.namedItem("hallId").value = String(session.hallId);
  form.elements.namedItem("startsAt").value = toDateTimeLocal(session.startsAt);
  form.elements.namedItem("price").value = Number(session.price);

  form.closest(".admin-box").querySelector("h3").textContent = "Редактировать сеанс";
  form.querySelector('button[type="submit"]').textContent = "Сохранить изменения";

  $("adminSessionCancel").classList.remove("hidden");

  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function resetSessionForm() {
  state.editingSessionId = null;

  const form = $("adminSessionForm");
  form.reset();

  form.closest(".admin-box").querySelector("h3").textContent = "Создать сеанс";
  form.querySelector('button[type="submit"]').textContent = "Создать сеанс";

  $("adminSessionCancel").classList.add("hidden");
}

// ================= ADMIN FORMS =================

const movieCancelButton = document.createElement("button");
movieCancelButton.type = "button";
movieCancelButton.id = "adminMovieCancel";
movieCancelButton.className = "btn btn-outline hidden";
movieCancelButton.textContent = "Отменить редактирование";
movieCancelButton.addEventListener("click", resetMovieForm);

$("adminMovieForm").appendChild(movieCancelButton);

const hallCancelButton = document.createElement("button");
hallCancelButton.type = "button";
hallCancelButton.id = "adminHallCancel";
hallCancelButton.className = "btn btn-outline hidden";
hallCancelButton.textContent = "Отменить редактирование";
hallCancelButton.addEventListener("click", resetHallForm);

$("adminHallForm").appendChild(hallCancelButton);

const sessionCancelButton = document.createElement("button");
sessionCancelButton.type = "button";
sessionCancelButton.id = "adminSessionCancel";
sessionCancelButton.className = "btn btn-outline hidden";
sessionCancelButton.textContent = "Отменить редактирование";
sessionCancelButton.addEventListener("click", resetSessionForm);

$("adminSessionForm").appendChild(sessionCancelButton);

$("adminMovieForm").addEventListener("submit", async event => {
  event.preventDefault();

  const data = Object.fromEntries(new FormData(event.currentTarget));

  data.duration = Number(data.duration);
  data.description = data.description || null;
  data.posterUrl = data.posterUrl || null;

  const isEditing = state.editingMovieId !== null;

  try {
    await request(
      isEditing
        ? `/api/movies/${state.editingMovieId}`
        : "/api/movies",
      {
        method: isEditing ? "PATCH" : "POST",
        body: JSON.stringify(data)
      }
    );

    resetMovieForm();
    await loadData();

    $("adminMessage").textContent = isEditing
      ? "Изменения фильма сохранены."
      : "Фильм добавлен.";

    toast(isEditing ? "Фильм обновлён" : "Фильм добавлен");
  } catch (error) {
    $("adminMessage").textContent = error.message;
  }
});

$("adminHallForm").addEventListener("submit", async event => {
  event.preventDefault();

  const data = Object.fromEntries(new FormData(event.currentTarget));
  data.capacity = Number(data.capacity);

  const isEditing = state.editingHallId !== null;

  try {
    await request(
      isEditing ? `/api/halls/${state.editingHallId}` : "/api/halls",
      {
        method: isEditing ? "PATCH" : "POST",
        body: JSON.stringify(data)
      }
    );

    resetHallForm();
    await loadData();

    $("adminMessage").textContent = isEditing
      ? "Изменения кинозала сохранены."
      : "Кинозал добавлен.";

    toast(isEditing ? "Кинозал обновлён" : "Кинозал добавлен");
  } catch (error) {
    $("adminMessage").textContent = error.message;
  }
});

$("adminSessionForm").addEventListener("submit", async event => {
  event.preventDefault();

  const data = Object.fromEntries(new FormData(event.currentTarget));

  data.movieId = Number(data.movieId);
  data.hallId = Number(data.hallId);
  data.price = Number(data.price);
  data.startsAt = new Date(data.startsAt).toISOString();

  const isEditing = state.editingSessionId !== null;

  try {
    await request(
      isEditing ? `/api/sessions/${state.editingSessionId}` : "/api/sessions",
      {
        method: isEditing ? "PATCH" : "POST",
        body: JSON.stringify(data)
      }
    );

    resetSessionForm();
    await loadData();

    $("adminMessage").textContent = isEditing
      ? "Изменения сеанса сохранены."
      : "Сеанс создан.";

    toast(isEditing ? "Сеанс обновлён" : "Сеанс создан");
  } catch (error) {
    $("adminMessage").textContent = error.message;
  }
});

$("adminRefresh").addEventListener("click", async () => {
  await loadData();
});

// ================= EVENTS =================

createMyTicketsSection();

$("authOpen").addEventListener("click", () => {
  if (state.user) {
    state.token = null;
    state.user = null;

    localStorage.removeItem("cinemap_token");
    localStorage.removeItem("cinemap_user");

    updateUserUI();
    toast("Вы вышли из аккаунта");
  } else {
    openAuth("login");
  }
});

$("authForm").addEventListener("submit", submitAuth);

document.querySelectorAll("[data-mode]").forEach(b => {
  b.addEventListener("click", () => {
    state.authMode = b.dataset.mode;
    updateAuthMode();
    $("authMessage").textContent = "";
  });
});

document.querySelectorAll("[data-close]").forEach(b => {
  b.addEventListener("click", () =>
    closeModal(
      b.dataset.close === "auth" ? "authModal" : "bookingModal"
    )
  );
});

$("confirmBooking").addEventListener("click", confirmBooking);

$("searchInput").addEventListener("input", renderMovies);

updateUserUI();
loadData();
