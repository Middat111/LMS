// FINAL robust script.js (consistent users array, immediate login after signup, profile-pic live update, enroll works)

// ---------- storage helpers ----------
function loadUsers() {
  try { return JSON.parse(localStorage.getItem('users')) || []; } catch(e){ return []; }
}
function saveUsers(uarr) { localStorage.setItem('users', JSON.stringify(uarr)); }
function setCurrentUser(user) { localStorage.setItem('currentUser', JSON.stringify(user)); }
function getCurrentUser() {
  try {
    const raw = localStorage.getItem('currentUser');
    return raw ? JSON.parse(raw) : null;
  } catch(e) { return null; }
}
function updateUserInStore(user) {
  const users = loadUsers();
  const i = users.findIndex(x => x.email === user.email);
  if (i >= 0) users[i] = user;
  else users.push(user);
  saveUsers(users);
  setCurrentUser(user);
}

// ---------- data ----------
const coursesData = [
  {id:1,title:'Intro to HTML',desc:'Learn the basics of HTML.',thumb:'https://upload.wikimedia.org/wikipedia/commons/6/61/HTML5_logo_and_wordmark.svg'},
  {id:2,title:'CSS for Designers',desc:'Modern layout & styling techniques.',thumb:'https://upload.wikimedia.org/wikipedia/commons/d/d5/CSS3_logo_and_wordmark.svg'},
  {id:3,title:'JavaScript Essentials',desc:'DOM, Events, Fetch, and ES6+',thumb:'https://upload.wikimedia.org/wikipedia/commons/6/6a/JavaScript-logo.png'},
  {id:4,title:'Build a Small App',desc:'Put your knowledge into practice.',thumb:'https://images.unsplash.com/photo-1498050108023-c5249f4df085'}
];

const sampleQuizzes = {
  1:[{q:'HTML stands for?',choices:['HyperText Markup Language','Home Tool Markup','Hyperlinks Text Markup'],answer:0}],
  2:[{q:'CSS stands for?',choices:['Cascading Style Sheets','Computer Style Script','Creative Style Syntax'],answer:0}],
  3:[{q:'Which is a JS data type?',choices:['String','Html','Css'],answer:0}],
  4:[{q:'Best place to store state for demo?',choices:['localStorage','server only','cookies only'],answer:0}]
};

// ---------- DOM helpers ----------
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
function escapeHtml(s){ return (s+'').replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])); }

// ---------- init ----------
document.addEventListener('DOMContentLoaded', () => {
  renderCourses();
  setupAuthModal();
  setupSidebar();
  setupContact();
  updateDashboard(); // sets UI from currentUser if exists
});

// ---------- render courses ----------
function renderCourses(){
  const grid = $('#coursesGrid');
  if(!grid) return;
  grid.innerHTML = '';
  coursesData.forEach(c=>{
    const card = document.createElement('div');
    card.className = 'course-card';
    // use course-thumb background for nice look (contain)
    card.innerHTML = `
      <div class="course-thumb" style="background-image:url('${c.thumb}');"></div>
      <div>
        <div class="course-title">${escapeHtml(c.title)}</div>
        <div class="course-desc">${escapeHtml(c.desc)}</div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
        <button class="btn" data-enroll="${c.id}">Enroll</button>
        <button class="btn" data-quiz="${c.id}">Quiz</button>
      </div>
    `;
    grid.appendChild(card);
  });

  // attach event listeners (delegation alternative)
  grid.querySelectorAll('[data-enroll]').forEach(b => b.addEventListener('click', e => enroll(Number(e.currentTarget.dataset.enroll))));
  grid.querySelectorAll('[data-quiz]').forEach(b => b.addEventListener('click', e => openQuiz(Number(e.currentTarget.dataset.quiz))));
}

// ---------- enroll ----------
function enroll(courseId) {
  const user = getCurrentUser();
  if(!user){ alert('Please login/signup to enroll.'); openAuth(); return; }
  user.enrolled = user.enrolled || [];
  if(!user.enrolled.includes(courseId)) {
    user.enrolled.push(courseId);
    updateUserInStore(user);
    updateDashboard();
    alert('Enrolled successfully!');
  } else {
    alert('You are already enrolled in this course.');
  }
}

// ---------- quiz ----------
function openQuiz(courseId){
  const quiz = sampleQuizzes[courseId];
  if(!quiz){ alert('No quiz for this course.'); return; }
  const modal = $('#quizModal'); modal.classList.remove('hidden');
  const inner = $('#quizInner'); inner.innerHTML = '';
  let idx = 0, score = 0;

  function renderQ(){
    const q = quiz[idx];
    inner.innerHTML = `<h3>Quiz — ${coursesData.find(c=>c.id===courseId).title}</h3><p>${escapeHtml(q.q)}</p>` +
      q.choices.map((ch,i)=>`<button class="btn option" data-choice="${i}">${escapeHtml(ch)}</button>`).join('');
    inner.querySelectorAll('.option').forEach(btn => btn.addEventListener('click', () => {
      if(Number(btn.dataset.choice) === q.answer) score++;
      idx++;
      if(idx < quiz.length) renderQ(); else finish();
    }));
  }
  function finish(){
    modal.classList.add('hidden');
    const u = getCurrentUser();
    if(!u) return;
    u.quizzes = u.quizzes || [];
    u.quizzes.push({courseId,score,total:quiz.length,date:new Date().toISOString()});
    u.progress = u.progress || {};
    u.progress[courseId] = Math.min(100, ((u.progress[courseId]||0) + Math.round((score/quiz.length)*100)));
    updateUserInStore(u);
    updateDashboard();
    alert(`Quiz finished — Score: ${score}/${quiz.length}`);
  }
  renderQ();
}
$('#closeQuiz')?.addEventListener('click', ()=>$('#quizModal').classList.add('hidden'));

// ---------- Auth Modal & flows ----------
function setupAuthModal(){
  $('#openAuth')?.addEventListener('click', openAuth);
  $('#closeAuth')?.addEventListener('click', ()=>$('#authModal').classList.add('hidden'));

  $$('.tab').forEach(t => t.addEventListener('click', e => {
    $$('.tab').forEach(x=>x.classList.remove('active'));
    e.currentTarget.classList.add('active');
    if(e.currentTarget.dataset.tab === 'login'){
      $('#loginForm').classList.remove('hidden');
      $('#signupForm').classList.add('hidden');
    } else {
      $('#signupForm').classList.remove('hidden');
      $('#loginForm').classList.add('hidden');
    }
  }));

  // Signup
  $('#signupForm')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const name = $('#signupName').value.trim();
    const email = $('#signupEmail').value.trim().toLowerCase();
    const pass = $('#signupPass').value;
    const file = $('#profileImage').files && $('#profileImage').files[0];

    if(!name || !email || !pass) { alert('Please fill all fields'); return; }

    const users = loadUsers();
    if(users.find(u=>u.email === email)){ alert('User already exists — please login.'); return; }

    // read image if provided
    if(file){
      const reader = new FileReader();
      reader.onload = function(e){
        const photo = e.target.result;
        const user = {name,email,password:pass,photo,enrolled:[],quizzes:[],progress:{}};
        users.push(user); saveUsers(users); setCurrentUser(user);
        $('#authModal').classList.add('hidden'); updateDashboard(); alert('Signup successful — logged in.');
      };
      reader.readAsDataURL(file);
    } else {
      const user = {name,email,password:pass,photo:null,enrolled:[],quizzes:[],progress:{}};
      users.push(user); saveUsers(users); setCurrentUser(user);
      $('#authModal').classList.add('hidden'); updateDashboard(); alert('Signup successful — logged in.');
    }
  });

  // Login
  $('#loginForm')?.addEventListener('submit', ev => {
    ev.preventDefault();
    const email = $('#loginEmail').value.trim().toLowerCase();
    const pass = $('#loginPass').value;
    const users = loadUsers();
    const user = users.find(u => u.email === email && u.password === pass);
    if(!user){ alert('Invalid credentials'); return; }
    setCurrentUser(user);
    $('#authModal').classList.add('hidden');
    updateDashboard();
  });
}

// open auth modal helper
function openAuth(){ $('#authModal').classList.remove('hidden'); }

// ---------- Update UI / Dashboard ----------
function updateDashboard(){
  loadUserToUI();
}

// load user to UI (show profile pic, name, counts)
function loadUserToUI(){
  const user = getCurrentUser();
  if(user){
    $('#profileName').textContent = user.name;
    $('#welcomeName').textContent = user.name;
    $('#enrolledCount').textContent = (user.enrolled||[]).length;
    $('#completedQuizzes').textContent = (user.quizzes||[]).length;
    if(user.photo){
      $('#profilePicWrap').style.backgroundImage = `url(${user.photo})`;
      $('#profilePicWrap').textContent = '';
    } else {
      $('#profilePicWrap').style.backgroundImage = '';
      $('#profilePicWrap').textContent = user.name ? user.name.charAt(0).toUpperCase() : 'U';
    }
    $('#openAuth').textContent = 'Account';
    $('#overallProgressBar').style.width = calculateOverallProgress(user) + '%';
  } else {
    $('#profileName').textContent = 'Guest';
    $('#welcomeName').textContent = 'Guest';
    $('#enrolledCount').textContent = '0';
    $('#completedQuizzes').textContent = '0';
    $('#profilePicWrap').style.backgroundImage = '';
    $('#profilePicWrap').textContent = 'U';
    $('#openAuth').textContent = 'Login';
    $('#overallProgressBar').style.width = '0%';
  }
}

// ---------- persist update helper ----------
function saveUser(user){
  // update user in users array (by email)
  updateUserInStore(user);
}

// ---------- Sidebar, profile change, logout ----------
function setupSidebar(){
  $$('.side-link').forEach(btn => btn.addEventListener('click', e => openPanel(e.currentTarget.dataset.target)));
  $('#logoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem('currentUser');
    updateDashboard();
    alert('Logged out');
  });
}

function openPanel(target){
  const panel = $('#mainPanel');
  const user = getCurrentUser();
  if(!user && target !== 'profile'){ panel.innerHTML = '<p>Please login to view this section.</p>'; return; }

  if(target === 'profile'){
    panel.innerHTML = `
      <h4>Profile</h4>
      <div style="display:flex;gap:12px;align-items:center">
        <div id="profilePreview" style="width:120px;height:120px;border-radius:12px;background-size:cover;background-position:center;${user && user.photo ? `background-image:url(${user.photo})` : 'background:#1b2740;'}"></div>
        <div>
          <div><strong>${user ? user.name : 'Guest'}</strong></div>
          <div class="muted">${user ? user.email : ''}</div>
          <div style="margin-top:8px"><label class="file-label">Change Photo<input type="file" id="changePhoto"></label></div>
        </div>
      </div>
    `;
    const changeEl = $('#changePhoto');
    changeEl?.addEventListener('change', ev => {
      const f = ev.target.files && ev.target.files[0];
      if(!f) return;
      const r = new FileReader();
      r.onload = function(e){
        const photo = e.target.result;
        user.photo = photo;
        updateUserInStore(user); // persist
        loadUserToUI();
        // update preview
        $('#profilePreview').style.backgroundImage = `url(${photo})`;
      };
      r.readAsDataURL(f);
    });
  } else if(target === 'mycourses'){
    const enrolled = user.enrolled || [];
    if(!enrolled.length) panel.innerHTML = '<p>No courses yet. Enroll from the Courses page.</p>';
    else {
      panel.innerHTML = '<h4>My Courses</h4>' + enrolled.map(id => {
        const c = coursesData.find(x => x.id === id);
        const prog = (user.progress && user.progress[id]) ? user.progress[id] : 0;
        return `<div class="card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between"><div><strong>${c.title}</strong><div class="muted">${c.desc}</div></div><div style="width:160px;text-align:right"><div class="progress-small" style="margin-bottom:8px"><div class="progress-fill" style="width:${prog}%"></div></div><button class="btn" onclick="openQuiz(${c.id})">Take Quiz</button></div></div></div>`;
      }).join('');
    }
  } else if(target === 'progress'){
    const qs = user.quizzes || [];
    panel.innerHTML = `<h4>Progress & Quiz Results</h4>` + (qs.length ? qs.map(q => `<div class="card" style="margin-bottom:10px"><strong>${coursesData.find(c=>c.id==q.courseId).title}</strong><div>${q.score}/${q.total} — ${new Date(q.date).toLocaleString()}</div></div>`).join('') : '<p>No quizzes taken yet.</p>');
  } else if(target === 'settings'){
    panel.innerHTML = `<h4>Settings</h4><p>Theme and account settings will appear here.</p>`;
  }
}

// ---------- theme toggle ----------
$('#themeToggle')?.addEventListener('click', () => {
  document.body.classList.toggle('light');
  $('#themeToggle').textContent = document.body.classList.contains('light') ? 'Light' : 'Dark';
});

// ---------- contact ----------
function setupContact(){
  $('#contactForm')?.addEventListener('submit', ev => { ev.preventDefault(); alert('Thanks! Message received.'); ev.target.reset(); });
}

// ---------- utilities ----------
function calculateOverallProgress(user){
  if(!user) return 0;
  const vals = Object.values(user.progress || {});
  if(!vals.length) return 0;
  return Math.round(vals.reduce((a,b)=>a+b,0)/vals.length);
}
