const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const plain = value => JSON.parse(JSON.stringify(value));

function setup(login = 'u2', shared = {}) {
  const memory = shared.memory || new Map();
  const events = new EventTarget();
  let denyWrites = false;
  const context = vm.createContext({
    Event, CustomEvent, URLSearchParams, console, navigator: { locks: shared.locks },
    localStorage: {
      getItem: key => {
        const value = memory.get(key) ?? null;
        if (key === 'campus_follows') shared.onFollowsRead?.();
        return value;
      },
      setItem(key, value) {
        if (denyWrites && key === 'campus_follows') throw Error('storage full');
        memory.set(key, String(value));
      },
    },
    dispatchEvent: event => events.dispatchEvent(event),
    addEventListener: (...args) => events.addEventListener(...args),
  });
  context.window = context;
  vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8'), context);
  const db = context.CampusData;
  db.save('session', login ? { userId: login } : null);
  const source = path.join(root, 'js/social.js');
  if (fs.existsSync(source)) vm.runInContext(fs.readFileSync(source, 'utf8'), context);
  assert.ok(context.CampusSocial, 'D social API must be available');
  return { db, social: context.CampusSocial, context, memory,
    denyWrites: () => { denyWrites = true; } };
}

test('following persists once and unfollow removes the relationship', async () => {
  const { social, db, context, memory } = setup();
  const beforeUsers = memory.get('campus_users');
  const beforePosts = memory.get('campus_posts');
  await social.setFollowing('u4', true);
  await social.setFollowing('u4', true);
  assert.equal(db.read('follows').filter(f => f.followerId === 'u2' && f.followeeId === 'u4').length, 1);
  assert.deepEqual(plain(social.counts('u4')), { followers: 1, following: 0 });
  assert.match(db.read('follows').find(f => f.followeeId === 'u4').createTime, /^\d{4}-/);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/social.js'), 'utf8'), context);
  assert.equal(context.CampusSocial.isFollowing('u4'), true);
  await context.CampusSocial.setFollowing('u4', false);
  assert.equal(context.CampusSocial.isFollowing('u4'), false);
  assert.equal(memory.get('campus_users'), beforeUsers);
  assert.equal(memory.get('campus_posts'), beforePosts);
});

test('guests cannot follow', async () => {
  const { social, db } = setup(null);
  await assert.rejects(async () => social.setFollowing('u1', true), /Sign in/i);
  assert.equal(db.read('follows').length, 3);
});

test('self, unknown, and banned targets cannot be followed', async () => {
  const { social, db } = setup();
  await assert.rejects(async () => social.setFollowing('u2', true), /yourself/i);
  await assert.rejects(async () => social.setFollowing('missing', true), /user/i);
  const users = db.read('users');
  users.find(u => u.id === 'u4').status = 'banned';
  db.save('users', users);
  await assert.rejects(async () => social.setFollowing('u4', true), /user/i);
  assert.equal(social.user('u4'), null);
});

test('the current session is checked on each operation', async () => {
  const { social, db } = setup();
  db.save('session', { userId: 'u3' });
  await social.setFollowing('u4', true);
  assert.ok(db.read('follows').some(f => f.followerId === 'u3' && f.followeeId === 'u4'));
  const users = db.read('users');
  users.find(u => u.id === 'u3').status = 'banned';
  db.save('users', users);
  await assert.rejects(async () => social.setFollowing('u1', false), /Sign in/i);
});

test('duplicate, self, deleted and banned edges do not inflate counts', () => {
  const { social, db } = setup();
  db.save('follows', [...db.read('follows'),
    { followerId: 'u3', followeeId: 'u1' },
    { followerId: 'u1', followeeId: 'u1' },
    { followerId: 'missing', followeeId: 'u1' },
    { followerId: 'u4', followeeId: 'u1' }, null]);
  const users = db.read('users');
  users.find(u => u.id === 'u4').status = 'banned';
  db.save('users', users);
  assert.deepEqual(plain(social.counts('u1')), { followers: 2, following: 1 });
  assert.deepEqual(plain(social.followers('u1')).map(u => u.id), ['u2', 'u3']);
  assert.deepEqual(plain(social.following('u1')).map(u => u.id), ['u2']);
});

test('unfollow removes duplicate copies of the same edge', async () => {
  const { social, db } = setup();
  db.save('follows', [...db.read('follows'), { followerId: 'u2', followeeId: 'u1' }]);
  await social.setFollowing('u1', false);
  assert.equal(db.read('follows').filter(f => f.followerId === 'u2' && f.followeeId === 'u1').length, 0);
  assert.equal(social.counts('u1').followers, 1);
});

test('following feed only includes followed authors and keeps newest first', async () => {
  const { social } = setup();
  assert.deepEqual(plain(social.feed('following')).map(p => p.id), ['p1', 'p5']);
  assert.deepEqual(plain(social.feed('all')).map(p => p.id), ['p1','p2','p3','p4','p5','p6','p7','p8','p9']);
  await social.setFollowing('u1', false);
  assert.deepEqual(plain(social.feed('following')), []);
});

test('guests get public posts and an empty following feed', () => {
  const { social } = setup(null);
  assert.deepEqual(plain(social.feed('all')).map(p => p.id), ['p1','p2','p3','p4','p6','p8','p9']);
  assert.deepEqual(plain(social.feed('following')), []);
  assert.deepEqual(plain(social.profilePosts('u1')).map(p => p.id), ['p1']);
});

test('mutual-follow privacy changes immediately after unfollow', async () => {
  const { social, db } = setup();
  assert.deepEqual(plain(social.profilePosts('u1')).map(p => p.id), ['p1','p5']);
  await social.setFollowing('u1', false);
  assert.deepEqual(plain(social.profilePosts('u1')).map(p => p.id), ['p1']);
  db.save('session', { userId: 'u3' });
  assert.deepEqual(plain(social.profilePosts('u2')).map(p => p.id), ['p2']);
});

test('posts and directory exclude banned or deleted authors', () => {
  const { social, db } = setup();
  const users = db.read('users');
  users.find(u => u.id === 'u1').status = 'banned';
  db.save('users', users);
  assert.deepEqual(plain(social.profilePosts('u1')), []);
  assert.ok(!social.feed('all').some(p => p.authorId === 'u1'));
  assert.equal(social.people().length, 4);
});

test('storage failure preserves state and emits no success event', async () => {
  const { social, context, denyWrites, db } = setup();
  let notices = 0;
  context.addEventListener('campus:follows', () => notices++);
  denyWrites();
  await assert.rejects(async () => social.setFollowing('u4', true), /storage full/);
  assert.equal(social.isFollowing('u4'), false);
  assert.equal(db.read('follows').length, 3);
  assert.equal(notices, 0);
});

test('successful changes emit once, idempotent requests do not emit', async () => {
  const { social, context } = setup();
  let notices = 0;
  context.addEventListener('campus:follows', () => notices++);
  await social.setFollowing('u4', true);
  await social.setFollowing('u4', true);
  assert.equal(notices, 1);
  await social.setFollowing('u4', false);
  assert.equal(notices, 2);
});

test('profile URLs safely encode user identifiers', () => {
  const { social } = setup();
  assert.equal(social.profileURL('x&y=<z>'), 'user.html?id=x%26y%3D%3Cz%3E');
});

test('malformed follow edges do not break private-feed filtering or mutate storage', () => {
  const { social, db, memory } = setup('u4');
  db.save('follows', [...db.read('follows'), null, {}, { followerId: 'u4' }]);
  const original = memory.get('campus_follows');
  assert.deepEqual(plain(social.feed('all')).map(p => p.id), ['p1','p2','p3','p4','p6','p8','p9']);
  assert.deepEqual(plain(social.profilePosts('u1')).map(p => p.id), ['p1']);
  db.save('session', { userId: 'u2' });
  assert.deepEqual(plain(social.feed('following')).map(p => p.id), ['p1','p5']);
  assert.equal(memory.get('campus_follows'), original);
});

test('simultaneous tabs preserve both successful follows', async () => {
  // Browser LockManager boundary double: same-origin exclusive requests share a queue.
  let tail = Promise.resolve();
  const shared = { memory: new Map(), locks: { request(_name, action) {
    const task = tail.then(action);
    tail = task.catch(() => {});
    return task;
  } } };
  const first = setup('u2', shared);
  const second = setup('u2', shared);
  let competing;
  shared.onFollowsRead = () => {
    shared.onFollowsRead = null;
    competing = second.social.setFollowing('u4', true);
  };
  await first.social.setFollowing('u3', true);
  await competing;
  assert.deepEqual(plain(first.social.following('u2')).map(u => u.id), ['u1','u3','u4']);
});

test('a queued follow rechecks the requesting identity after acquiring its lock', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const { social, db } = setup('u2', { locks: { request: (_name, action) => gate.then(action) } });
  const pending = Promise.resolve().then(() => social.setFollowing('u4', true));
  await Promise.resolve();
  db.save('session', { userId: 'u3' });
  release();
  await assert.rejects(pending, /account/i);
  assert.ok(!db.read('follows').some(f => f.followeeId === 'u4'));
});

test('directory counts distinct active users with nonempty string IDs', () => {
  const { db, social } = setup();
  const users = db.read('users');
  db.save('users', [...users, users[1], { status: 'active' }, { id: ' ', status: 'active' }]);
  assert.deepEqual(plain(social.people()).map(p => p.id), ['u1','u2','u3','u4','u5']);
  assert.equal(social.counts('u1').followers, 2);
});

test('invalid follow intent cannot silently remove a connection', async () => {
  const { social } = setup();
  await assert.rejects(social.setFollowing('u1', undefined), /boolean/i);
  assert.equal(social.isFollowing('u1'), true);
});

test('corrupt storage cannot be overwritten by a new follow', async () => {
  const { social, memory } = setup();
  for (const raw of ['[', '{}']) {
    memory.set('campus_follows', raw);
    await assert.rejects(social.setFollowing('u4', true), /read/i);
    assert.equal(memory.get('campus_follows'), raw);
  }
});

test('damaged posts and relationships still use shared visibility and normalization', () => {
  const { social, db } = setup();
  db.save('follows', [...db.read('follows'), null]);
  db.save('posts', [null, { authorId:'u1', visibility:'public' },
    { id:'x', authorId:'u1', visibility:'friends', images:null }]);
  assert.deepEqual(plain(social.feed('following')).map(p => [p.id,p.images]), [['x',[]]]);
});
