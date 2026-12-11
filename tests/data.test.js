'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const store = Object.create(null);
const localStorage = {
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
  },
  setItem(key, value) {
    store[key] = String(value);
  },
  removeItem(key) {
    delete store[key];
  },
};

const sandbox = {
  window: {},
  localStorage,
  Date,
  Object,
  JSON,
  Array,
  String,
  Number,
  Boolean,
  Math,
  Error,
  console,
};
sandbox.window = sandbox;
sandbox.global = sandbox;

const src = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'data.js'),
  'utf8',
);
vm.runInNewContext(src, sandbox);
const db = sandbox.window.CampusData;

assert.ok(db, 'CampusData exported');
assert.strictEqual(db.read('users').length, 5);
assert.strictEqual(db.read('posts').length, 9);
assert.strictEqual(db.currentUser(), null);

const publicCount = db.visiblePosts().filter((p) => p.visibility === 'public').length;
assert.ok(publicCount >= 7, 'guest sees public posts');
assert.ok(
  !db.visiblePosts().some((p) => p.visibility === 'private'),
  'guest cannot see private posts',
);

store.campus_users = '{not json';
assert.strictEqual(db.read('users').length, 0, 'corrupt JSON becomes []');

store.campus_session = JSON.stringify({ userId: 'u1' });
store.campus_users = JSON.stringify([
  {
    id: 'u1',
    nickname: '林小满',
    status: 'active',
    tags: [],
  },
]);
assert.strictEqual(db.currentUser().id, 'u1');

store.campus_users = JSON.stringify([
  { id: 'u1', nickname: '林小满', status: 'banned', tags: [] },
]);
assert.strictEqual(db.currentUser(), null, 'banned user is not current');

console.log('data.test.js ok');
