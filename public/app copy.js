const API = "";
const state = { movies: [], sessions: [], token: localStorage.getItem("cinemap_token"), user: JSON.parse(localStorage.getItem("cinemap_user") || "null"), authMode: "login", selectedSession: null, selectedSeat: null, occupied: [] };
const $ = (id) => document.getElementById(id);
const safe = (value = "") => String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800)}
async function request(url, options={}) {
  const headers = { "Content-Type":"application/json", ...(options.headers||{}) };
  if(state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(API+url,{...options,headers});
  const data = response.status===204 ? null : await response.json().catch(()=>null);
  if(!response.ok) throw new Error(data?.error || data?.message || `Ошибка ${response.status}`);
  return data;
}
function updateUserUI(){
  $("userBadge").textContent = state.user ? `${state.user.name} · ${state.user.role}` : "";
  $("userBadge").classList.toggle("hidden",!state.user);
  $("authOpen").textContent = state.user ? "Выйти" : "Войти";
  const adminPanel = $("adminPanel");
  if (adminPanel) adminPanel.classList.toggle("hidden", state.user?.role !== "ADMIN");
  if (state.user?.role === "ADMIN") loadAdminData();
}
function initials(title){return title.split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase()}
function renderMovies(){
  const query=$("searchInput").value.trim().toLowerCase();
  const movies=state.movies.filter(m=>m.title.toLowerCase().includes(query));
  $("movieCount").textContent=state.movies.length;
  $("emptyMovies").classList.toggle("hidden",movies.length!==0);
  $("movieGrid").innerHTML=movies.map(m=>`<article class="movie-card">
    <div class="movie-poster"><span class="age-pill">${safe(m.ageRating)}</span><span class="poster-initial">${safe(initials(m.title))}</span></div>
    <div class="movie-info"><h3>${safe(m.title)}</h3><p>${safe(m.description||"Описание скоро появится.")}</p>
    <div class="movie-meta"><span>${m.duration} мин.</span><b>В кино</b></div>
    <button class="card-action" data-movie="${m.id}">Выбрать сеанс →</button></div></article>`).join("");
  document.querySelectorAll("[data-movie]").forEach(btn=>btn.addEventListener("click",()=>{const session=state.sessions.find(s=>s.movieId===Number(btn.dataset.movie));if(session)openBooking(session.id);else { $("sessions").scrollIntoView({behavior:"smooth"});toast("Для этого фильма пока нет сеансов");}}));
}
function formatDate(value){return new Intl.DateTimeFormat("ru-RU",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}).format(new Date(value))}
function renderSessions(){
  $("sessionList").innerHTML=state.sessions.length?state.sessions.map(s=>`<article class="session-row">
    <div class="session-main"><div class="session-icon">▶</div><div><strong>${safe(s.movie?.title||"Фильм")}</strong><small>${safe(s.hall?.name||"Зал")} · ${s.movie?.duration||"—"} мин. · ${safe(s.movie?.ageRating||"")}</small></div></div>
    <div class="session-time">${formatDate(s.startsAt)}</div><div class="session-price">${Number(s.price).toLocaleString("ru-RU")} ₸</div>
    <button class="btn btn-primary" data-session="${s.id}">Выбрать места</button></article>`).join(""):`<div class="empty">Пока нет доступных сеансов.</div>`;
  document.querySelectorAll("[data-session]").forEach(btn=>btn.addEventListener("click",()=>openBooking(Number(btn.dataset.session))));
}
async function loadData(){
  try{
    const [movies,sessions]=await Promise.all([request("/api/movies"),request("/api/sessions")]);
    state.movies=movies;state.sessions=sessions;renderMovies();renderSessions();
  }catch(e){$("movieGrid").innerHTML=`<div class="empty">Не удалось загрузить афишу: ${safe(e.message)}</div>`;$("sessionList").innerHTML=`<div class="empty">Не удалось загрузить сеансы.</div>`;}
}
function openAuth(mode="login"){
  state.authMode=mode;$("authModal").classList.remove("hidden");$("authMessage").textContent="";updateAuthMode();
}
function closeModal(id){$(id).classList.add("hidden")}
function updateAuthMode(){
  const register=state.authMode==="register";
  $("authTitle").textContent=register?"Создать аккаунт":"Войти в CINEMAP";
  $("authSubmit").textContent=register?"Зарегистрироваться":"Войти";
  $("nameField").classList.toggle("hidden",!register);
  document.querySelectorAll("[data-mode]").forEach(b=>b.classList.toggle("active",b.dataset.mode===state.authMode));
}
async function submitAuth(event){
  event.preventDefault();const form=new FormData(event.currentTarget);
  const body=Object.fromEntries(form.entries());
  try{
    if(state.authMode==="register"){await request("/api/auth/register",{method:"POST",body:JSON.stringify(body)});toast("Аккаунт создан. Теперь войди.");state.authMode="login";updateAuthMode();return;}
    const result=await request("/api/auth/login",{method:"POST",body:JSON.stringify(body)});
    state.token=result.accessToken;state.user=result.user;
    localStorage.setItem("cinemap_token",state.token);localStorage.setItem("cinemap_user",JSON.stringify(state.user));
    updateUserUI();closeModal("authModal");toast(`Добро пожаловать, ${state.user.name}!`);
    if (state.user.role === "ADMIN") $("adminPanel").scrollIntoView({behavior:"smooth", block:"start"});
  }catch(e){$("authMessage").textContent=e.message;}
}
async function openBooking(sessionId){
  const session=state.sessions.find(s=>s.id===sessionId);if(!session)return;
  if(!state.token){openAuth("login");toast("Войди или зарегистрируйся, чтобы забронировать билет");return;}
  state.selectedSession=session;state.selectedSeat=null;state.occupied=[];
  $("bookingTitle").textContent=session.movie?.title||"Выбери место";
  $("bookingSubtitle").textContent=`${formatDate(session.startsAt)} · ${session.hall?.name||"Зал"} · ${Number(session.price).toLocaleString("ru-RU")} ₸`;
  $("bookingMessage").textContent="";
  try{
    const details=await request(`/api/sessions/${sessionId}`);
    state.occupied=(details.bookings||[]).filter(b=>b.status!=="CANCELLED").map(b=>`${b.row}-${b.seat}`);
    renderSeats(session.hall?.capacity||details.hall?.capacity||100);
    $("bookingModal").classList.remove("hidden");
  }catch(e){toast(e.message);}
}
function renderSeats(capacity){
  const total=Math.min(Math.max(Number(capacity)||100,20),100);
  $("seatGrid").innerHTML=Array.from({length:total},(_,i)=>{
    const row=Math.floor(i/10)+1,seat=i%10+1,key=`${row}-${seat}`,occupied=state.occupied.includes(key);
    return `<button class="seat ${occupied?"occupied":""}" title="Ряд ${row}, место ${seat}" ${occupied?"disabled":""} data-seat="${key}" aria-label="Ряд ${row}, место ${seat}"></button>`;
  }).join("");
  document.querySelectorAll("[data-seat]").forEach(btn=>btn.addEventListener("click",()=>{
    state.selectedSeat=btn.dataset.seat;
    document.querySelectorAll("[data-seat]").forEach(x=>x.classList.toggle("selected",x===btn));
    const [row,seat]=state.selectedSeat.split("-");
    $("selectedSeatLabel").textContent=`Ряд ${row}, место ${seat}`;
    $("confirmBooking").disabled=false;
  }));
  $("selectedSeatLabel").textContent="Место не выбрано";$("confirmBooking").disabled=true;
}
async function confirmBooking(){
  if(!state.selectedSeat)return;
  const [row,seat]=state.selectedSeat.split("-").map(Number);
  try{
    const result=await request("/api/bookings",{method:"POST",body:JSON.stringify({sessionId:state.selectedSession.id,row,seat})});
    $("bookingMessage").textContent=`Билет забронирован! Номер брони: ${result.id}`;
    $("bookingMessage").style.color="#75dcb4";$("confirmBooking").disabled=true;
    state.occupied.push(state.selectedSeat);toast("Билет успешно забронирован");
    setTimeout(()=>closeModal("bookingModal"),1600);
  }catch(e){$("bookingMessage").textContent=e.message;$("bookingMessage").style.color="#f1a5a5";}
}

async function loadAdminData(){
  if (state.user?.role !== "ADMIN") return;
  try {
    const [stats, bookings, halls] = await Promise.all([
      request("/api/admin/overview"), request("/api/bookings/admin/all"), request("/api/halls")
    ]);
    $("adminStats").innerHTML = [
      ["Фильмы",stats.movies],["Залы",stats.halls],["Сеансы",stats.sessions],
      ["Пользователи",stats.users],["Бронирования",stats.bookings],["Выручка",`${Number(stats.revenue).toLocaleString("ru-RU")} ₸`]
    ].map(([label,value])=>`<div class="admin-stat">${label}<strong>${safe(value)}</strong></div>`).join("");
    $("adminMovieList").innerHTML = state.movies.map(m=>`<div class="admin-list-item"><span>${safe(m.title)}<small>${m.duration} мин. · ${safe(m.ageRating)}</small></span><button data-delete-movie="${m.id}">Удалить</button></div>`).join("") || "Фильмов пока нет";
    $("adminHallList").innerHTML = halls.map(h=>`<div class="admin-list-item"><span>${safe(h.name)}<small>${h.capacity} мест</small></span><button data-delete-hall="${h.id}">Удалить</button></div>`).join("") || "Залов пока нет";
    $("adminMovieSelect").innerHTML = `<option value="">Выбери фильм</option>` + state.movies.map(m=>`<option value="${m.id}">${safe(m.title)}</option>`).join("");
    $("adminHallSelect").innerHTML = `<option value="">Выбери зал</option>` + halls.map(h=>`<option value="${h.id}">${safe(h.name)}</option>`).join("");
    $("adminBookingList").innerHTML = bookings.slice(0,30).map(b=>`<div class="admin-list-item"><span>#${b.id} · ${safe(b.user?.name||"Пользователь")}<small>${safe(b.session?.movie?.title||"Фильм")} · ряд ${b.row}, место ${b.seat} · ${safe(b.status)}</small></span><b>${Number(b.session?.price||0).toLocaleString("ru-RU")} ₸</b></div>`).join("") || "Бронирований пока нет";
    $("adminMessage").textContent = "Данные административной панели обновлены.";
    document.querySelectorAll("[data-delete-movie]").forEach(btn=>btn.onclick=()=>deleteAdminItem(`/api/movies/${btn.dataset.deleteMovie}`,"Фильм удалён"));
    document.querySelectorAll("[data-delete-hall]").forEach(btn=>btn.onclick=()=>deleteAdminItem(`/api/halls/${btn.dataset.deleteHall}`,"Зал удалён"));
  } catch (error) { $("adminMessage").textContent = `Не удалось загрузить панель: ${error.message}`; }
}
async function deleteAdminItem(url, message){
  if (!confirm("Точно удалить запись? Если с ней связаны сеансы или бронирования, сервер не позволит удаление.")) return;
  try { await request(url,{method:"DELETE"}); toast(message); await loadData(); await loadAdminData(); }
  catch(error){ $("adminMessage").textContent=error.message; }
}
$("adminMovieForm").addEventListener("submit",async event=>{
  event.preventDefault(); const data=Object.fromEntries(new FormData(event.currentTarget));
  data.duration=Number(data.duration); if(!data.posterUrl) delete data.posterUrl;
  try{await request("/api/movies",{method:"POST",body:JSON.stringify(data)});event.currentTarget.reset();await loadData();await loadAdminData();$("adminMessage").textContent="Фильм добавлен.";}
  catch(error){$("adminMessage").textContent=error.message;}
});
$("adminHallForm").addEventListener("submit",async event=>{
  event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));data.capacity=Number(data.capacity);
  try{await request("/api/halls",{method:"POST",body:JSON.stringify(data)});event.currentTarget.reset();await loadAdminData();$("adminMessage").textContent="Кинозал добавлен.";}
  catch(error){$("adminMessage").textContent=error.message;}
});
$("adminSessionForm").addEventListener("submit",async event=>{
  event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));data.movieId=Number(data.movieId);data.hallId=Number(data.hallId);data.price=Number(data.price);data.startsAt=new Date(data.startsAt).toISOString();
  try{await request("/api/sessions",{method:"POST",body:JSON.stringify(data)});event.currentTarget.reset();await loadData();await loadAdminData();$("adminMessage").textContent="Сеанс создан.";}
  catch(error){$("adminMessage").textContent=error.message;}
});
$("adminRefresh").addEventListener("click",async()=>{await loadData();await loadAdminData();});

$("authOpen").addEventListener("click",()=>{if(state.user){state.token=null;state.user=null;localStorage.removeItem("cinemap_token");localStorage.removeItem("cinemap_user");updateUserUI();toast("Вы вышли из аккаунта");}else openAuth("login");});
$("authForm").addEventListener("submit",submitAuth);
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{state.authMode=b.dataset.mode;updateAuthMode();$("authMessage").textContent="";}));
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close==="auth"?"authModal":"bookingModal")));
$("confirmBooking").addEventListener("click",confirmBooking);
$("searchInput").addEventListener("input",renderMovies);
updateUserUI();loadData();
