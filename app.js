// Client-side JS for login/signup and product fetching
async function postJSON(url, data){
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  return res.json();
}

// Signup
const signupForm = document.getElementById('signupForm');
if (signupForm) {
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(signupForm);
    const data = { name: fd.get('name'), email: fd.get('email'), password: fd.get('password') };
    const res = await postJSON('/signup', data);
    document.getElementById('signupMsg').textContent = res.error ? res.error : (res.message || 'Signed up');
    if (res.success) setTimeout(()=> location.href = '/index.html', 700);
  });
}

// Login
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(loginForm);
    const data = { email: fd.get('email'), password: fd.get('password') };
    const res = await postJSON('/login', data);
    document.getElementById('loginMsg').textContent = res.error ? res.error : (res.message || 'Logged in');
    if (res.success) {
      if (res.token) localStorage.setItem('token', res.token);
      if (res.user) localStorage.setItem('user', JSON.stringify(res.user));
      setTimeout(()=> location.href = '/index.html', 500);
    }
  });
}

// Toggle between signup and login panels on login.html
try {
  const tabSignup = document.getElementById('tabSignup');
  const tabLogin = document.getElementById('tabLogin');
  const panelSignup = document.getElementById('panelSignup');
  const panelLogin = document.getElementById('panelLogin');
  const toLogin = document.getElementById('toLogin');
  const toSignup = document.getElementById('toSignup');
  function showSignup(){
    if (tabSignup) { tabSignup.classList.add('active'); tabSignup.setAttribute('aria-selected','true'); }
    if (tabLogin) { tabLogin.classList.remove('active'); tabLogin.setAttribute('aria-selected','false'); }
    if (panelSignup) { panelSignup.classList.remove('hidden'); }
    if (panelLogin) { panelLogin.classList.add('hidden'); }
  }
  function showLogin(){
    if (tabLogin) { tabLogin.classList.add('active'); tabLogin.setAttribute('aria-selected','true'); }
    if (tabSignup) { tabSignup.classList.remove('active'); tabSignup.setAttribute('aria-selected','false'); }
    if (panelLogin) { panelLogin.classList.remove('hidden'); }
    if (panelSignup) { panelSignup.classList.add('hidden'); }
  }
  if (tabSignup) tabSignup.addEventListener('click', (e)=>{ e.preventDefault(); showSignup(); });
  if (tabLogin) tabLogin.addEventListener('click', (e)=>{ e.preventDefault(); showLogin(); });
  if (toLogin) toLogin.addEventListener('click', (e)=>{ e.preventDefault(); showLogin(); });
  if (toSignup) toSignup.addEventListener('click', (e)=>{ e.preventDefault(); showSignup(); });
} catch (err){ /* ignore if not on login page */ }

// Social button handlers
try {
  const googleBtn = document.getElementById('googleBtn');
} catch (err) {}
// Social sign-in buttons removed — no client handlers necessary here.

// Trigger hero entrance animation on login page
document.addEventListener('DOMContentLoaded', function(){
  const hero = document.querySelector('.card.hero');
  if (hero) requestAnimationFrame(()=> setTimeout(()=> hero.classList.add('show'), 80));
});

// Products page
const productList = document.getElementById('productList');
const searchInput = document.getElementById('searchInput');
const skinCards = Array.from(document.querySelectorAll('.skin-card'));
let selectedSkin = null;

function clearSelectedCards(){
  skinCards.forEach(c => c.classList.remove('selected'));
}

skinCards.forEach(card => {
  card.addEventListener('click', () => {
    selectedSkin = card.dataset.skin;
    clearSelectedCards();
    card.classList.add('selected');
    const title = document.getElementById('resultsTitle');
    if (title) title.textContent = `Recommended Products — ${card.querySelector('.label').textContent}`;
    fetchAndRender();
  });
});

if (searchInput) searchInput.addEventListener('input', () => fetchAndRender());

async function fetchAndRender(){
  if (!selectedSkin) { productList.textContent = 'Choose a skin type from the left to see recommendations.'; return; }
  productList.textContent = 'Loading...';
  try {
    const headers = { 'Accept': 'application/json' };
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const q = searchInput && searchInput.value ? '&q=' + encodeURIComponent(searchInput.value) : '';
    const res = await fetch(`/products?skin=${encodeURIComponent(selectedSkin)}${q}`, { headers });
    const data = await res.json();
    if (res.status === 401) return productList.textContent = 'Please log in to view products.';
    if (data.error) return productList.textContent = data.error;
    renderProducts(data.products);
  } catch (err) {
    productList.textContent = 'Failed to fetch products.';
  }
}

// Show simple user info and logout on index page
const user = (typeof localStorage !== 'undefined') && localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')) : null;
if (user) {
  const header = document.querySelector('header');
  if (header) {
    const span = document.createElement('div');
    span.style.fontSize = '.9rem';
    span.style.color = '#444';
    span.innerHTML = `Signed in as <strong>${escapeHTML(user.name)}</strong> (<a id="logoutLink" href="#">logout</a>)`;
    header.appendChild(span);
    const logoutLink = document.getElementById('logoutLink');
    logoutLink.addEventListener('click', (e)=>{ e.preventDefault(); localStorage.removeItem('token'); localStorage.removeItem('user'); location.reload(); });
  }
}

function renderProducts(arr){
  if (!arr || !arr.length) { productList.textContent = 'No products found.'; return; }
  productList.innerHTML = '';
  arr.forEach(p => {
    const div = document.createElement('div');
    div.className = 'product';
    div.innerHTML = `
      ${p.image ? `<img src="${escapeAttr(p.image)}" alt="${escapeHTML(p.name)}"/>` : ''}
      <h3>${escapeHTML(p.name)}</h3>
      <p>${escapeHTML(p.desc)}</p>
      <div class="meta"><span style="color:#444;font-weight:600">${p.price || ''}</span><a href="${escapeAttr(p.link)}" target="_blank">Buy</a></div>`;
    // Add initial fade-in state then reveal with a small stagger
    div.classList.add('fade-in');
    productList.appendChild(div);
    requestAnimationFrame(()=> setTimeout(()=> div.classList.add('show'), 40));
  });
}

function escapeHTML(s){ return String(s).replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function escapeAttr(s){ return s ? s.replace(/"/g, '%22') : s; }
