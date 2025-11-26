const loginForm = document.getElementById('loginForm');
const postForm = document.getElementById('postForm');
const postsContainer = document.getElementById('posts');
const postTemplate = document.getElementById('postTemplate');
const composerCard = document.getElementById('composerCard');
const logoutBtn = document.getElementById('logoutBtn');
const currentUserEl = document.getElementById('currentUser');
const currentAvatarEl = document.getElementById('currentAvatar');

let currentUser = JSON.parse(localStorage.getItem('user')) || null;

function renderCurrentUser() {
  if (currentUser) {
    currentUserEl.textContent = currentUser.username;
    currentAvatarEl.style.backgroundImage = `url(${currentUser.avatarUrl})`;
    composerCard.hidden = false;
    logoutBtn.hidden = false;
  } else {
    currentUserEl.textContent = 'Гость';
    currentAvatarEl.style.backgroundImage = '';
    composerCard.hidden = true;
    logoutBtn.hidden = true;
  }
}

async function api(path, options) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Что-то пошло не так');
  }
  return res.json();
}

function formatDate(value) {
  const d = new Date(value);
  return d.toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

async function loadPosts() {
  const posts = await api('/api/posts');
  postsContainer.innerHTML = '';
  posts.forEach((post) => {
    const node = postTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector('[data-field="avatar"]').style.backgroundImage = `url(${post.authorAvatar || 'https://api.dicebear.com/7.x/thumbs/svg?seed=anon'})`;
    node.querySelector('[data-field="author"]').textContent = post.authorName || 'Неизвестный';
    node.querySelector('[data-field="date"]').textContent = formatDate(post.createdAt);
    node.querySelector('[data-field="text"]').textContent = post.text;

    const likesEl = node.querySelector('[data-field="likes"]');
    const likeBtn = node.querySelector('[data-field="likeBtn"]');
    const liked = currentUser && post.likes?.includes(currentUser.id);

    likeBtn.textContent = liked ? '❤️ Нравится' : '🤍 Нравится';
    likeBtn.disabled = !currentUser;
    likesEl.textContent = `${post.likesCount || 0} отметок`;

    likeBtn.addEventListener('click', async () => {
      if (!currentUser) return;
      const result = await api(`/api/posts/${post.id}/like`, {
        method: 'POST',
        body: JSON.stringify({ userId: currentUser.id }),
      });
      likeBtn.textContent = result.liked ? '❤️ Нравится' : '🤍 Нравится';
      likesEl.textContent = `${result.likesCount} отметок`;
    });

    postsContainer.appendChild(node);
  });
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const username = document.getElementById('username').value.trim();
  const avatarUrl = document.getElementById('avatarUrl').value.trim();
  if (!username) return;

  try {
    const user = await api('/api/users', {
      method: 'POST',
      body: JSON.stringify({ username, avatarUrl }),
    });
    currentUser = user;
    localStorage.setItem('user', JSON.stringify(user));
    renderCurrentUser();
    await loadPosts();
  } catch (err) {
    alert(err.message);
  }
});

logoutBtn.addEventListener('click', () => {
  currentUser = null;
  localStorage.removeItem('user');
  renderCurrentUser();
  loadPosts();
});

postForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUser) return alert('Сначала войдите.');
  const text = document.getElementById('postText').value.trim();
  if (!text) return;

  const btn = postForm.querySelector('button');
  btn.disabled = true;
  try {
    await api('/api/posts', {
      method: 'POST',
      body: JSON.stringify({ authorId: currentUser.id, text }),
    });
    document.getElementById('postText').value = '';
    await loadPosts();
  } catch (err) {
    alert(err.message);
  } finally {
    btn.disabled = false;
  }
});

renderCurrentUser();
loadPosts();

