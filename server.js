import fs from 'fs';
import path from 'path';
import express from 'express';
import { v4 as uuid } from 'uuid';

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_PATH = path.join(process.cwd(), 'data', 'db.json');

app.use(express.json());
app.use(express.static(path.join(process.cwd(), 'public')));

function ensureDataFile() {
  if (!fs.existsSync(DATA_PATH)) {
    const initial = { users: [], posts: [] };
    fs.writeFileSync(DATA_PATH, JSON.stringify(initial, null, 2));
  }
}

function loadData() {
  ensureDataFile();
  const contents = fs.readFileSync(DATA_PATH, 'utf-8');
  return JSON.parse(contents);
}

function saveData(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
}

function findUser(data, username) {
  return data.users.find((user) => user.username.toLowerCase() === username.toLowerCase());
}

app.post('/api/users', (req, res) => {
  const { username, avatarUrl } = req.body;

  if (!username || username.trim().length < 2) {
    return res.status(400).json({ error: 'Имя должно содержать минимум 2 символа.' });
  }

  const data = loadData();
  let user = findUser(data, username.trim());

  if (!user) {
    user = {
      id: uuid(),
      username: username.trim(),
      avatarUrl: avatarUrl?.trim() || `https://api.dicebear.com/7.x/thumbs/svg?seed=${encodeURIComponent(username.trim())}`,
      createdAt: new Date().toISOString(),
    };
    data.users.push(user);
    saveData(data);
  }

  res.json(user);
});

app.get('/api/posts', (_req, res) => {
  const data = loadData();
  const posts = data.posts
    .map((post) => {
      const author = data.users.find((u) => u.id === post.authorId);
      return {
        ...post,
        likesCount: post.likes?.length || 0,
        authorName: author?.username || 'Гость',
        authorAvatar: author?.avatarUrl,
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(posts);
});

app.post('/api/posts', (req, res) => {
  const { authorId, text } = req.body;

  if (!authorId || !text || text.trim().length === 0) {
    return res.status(400).json({ error: 'Поля authorId и text обязательны.' });
  }

  const data = loadData();
  const user = data.users.find((u) => u.id === authorId);

  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден.' });
  }

  const post = {
    id: uuid(),
    authorId,
    text: text.trim(),
    createdAt: new Date().toISOString(),
    likes: [],
  };

  data.posts.push(post);
  saveData(data);
  res.status(201).json(post);
});

app.post('/api/posts/:id/like', (req, res) => {
  const { userId } = req.body;
  const { id } = req.params;

  if (!userId) {
    return res.status(400).json({ error: 'Не указан пользователь.' });
  }

  const data = loadData();
  const post = data.posts.find((p) => p.id === id);

  if (!post) {
    return res.status(404).json({ error: 'Пост не найден.' });
  }

  const hasLiked = post.likes.includes(userId);
  post.likes = hasLiked ? post.likes.filter((uid) => uid !== userId) : [...post.likes, userId];

  saveData(data);
  res.json({ id: post.id, likesCount: post.likes.length, liked: !hasLiked });
});

app.listen(PORT, () => {
  ensureDataFile();
  console.log(`Social app ready at http://localhost:${PORT}`);
});
