/* 成员 D：通过 CampusData 查询，只写 campus_follows。
 * UI 接口与首页接入见 docs/d-integration.md。
 */
window.CampusSocial = (() => {
  'use strict';
  const db = window.CampusData;
  function records(name) {
    const value = db.read(name);
    if (!Array.isArray(value)) throw Error('Cannot read ' + name + ' data.');
    return value;
  }
  // Shared reads tolerate bad JSON. On writes, distinguish damage from an empty list.
  function recordsForUpdate(name) {
    try {
      const records = JSON.parse(localStorage.getItem(db.keys[name]) ?? '[]');
      if (Array.isArray(records)) return records;
    } catch { /* Report the same actionable error for invalid or inaccessible data. */ }
    throw Error('Cannot read ' + name + '. No changes were saved.');
  }
  const validId = id => typeof id === 'string' && id.trim().length > 0;
  function people() {
    const seen = new Set();
    return records('users').filter(person => {
      if (!validId(person?.id) || seen.has(person.id)) return false;
      seen.add(person.id);
      return person.status === 'active';
    });
  }
  const user = id => people().find(person => person.id === id) || null;
  function follows() {
    const ids = new Set(people().map(person => person.id));
    const seen = new Set();
    return records('follows').filter(edge => {
      if (!edge || edge.followerId === edge.followeeId ||
          !ids.has(edge.followerId) || !ids.has(edge.followeeId)) return false;
      const key = JSON.stringify([edge.followerId, edge.followeeId]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function following(id) {
    const ids = new Set(follows().filter(edge => edge.followerId === id).map(edge => edge.followeeId));
    return people().filter(person => ids.has(person.id));
  }
  function followers(id) {
    const ids = new Set(follows().filter(edge => edge.followeeId === id).map(edge => edge.followerId));
    return people().filter(person => ids.has(person.id));
  }
  function counts(id) {
    return { followers: followers(id).length, following: following(id).length };
  }
  function isFollowing(id) {
    const me = db.currentUser();
    return !!me && follows().some(edge => edge.followerId === me.id && edge.followeeId === id);
  }
  async function setFollowing(id, value) {
    if (typeof value !== 'boolean') throw TypeError('Expected a boolean follow state.');
    const requester = db.currentUser()?.id;
    function write() {
      const me = db.currentUser();
      if (!me) throw Error('Sign in to follow classmates.');
      if (me.id !== requester) throw Error('Your account changed. Please try again.');
      if (me.id === id) throw Error('You cannot follow yourself.');
      if (!user(id)) throw Error('This user is unavailable.');
      const edges = recordsForUpdate('follows');
      const matchesTarget = edge => edge && edge.followerId === me.id && edge.followeeId === id;
      const matches = edges.filter(matchesTarget);
      const next = edges.filter(edge => !matchesTarget(edge));
      if (value) next.push(matches[0] || {
        followerId: me.id, followeeId: id, createTime: new Date().toISOString(),
      });
      if ((value && matches.length === 1) || (!value && matches.length === 0)) return;
      // 写入失败时保持原状，也不广播成功。
      db.save('follows', next);
      window.dispatchEvent(new CustomEvent('campus:follows', {
        detail: { followerId: me.id, followeeId: id, following: !!value },
      }));
    }
    // Chrome/Edge 的同源锁把多个标签页的“读→改→写”串行化。
    // 不支持 Web Locks 的浏览器降级为单次同步写入，见接入说明。
    if (window.navigator?.locks?.request)
      await window.navigator.locks.request('campus-follows-write', write);
    else write();
  }
  function visiblePosts() {
    const active = new Set(people().map(person => person.id));
    return db.visiblePosts().filter(post => validId(post.id) && active.has(post.authorId));
  }
  const profilePosts = id => visiblePosts().filter(post => post.authorId === id);
  function followedPosts(visible) {
    const me = db.currentUser();
    if (!me) return [];
    const ids = new Set(following(me.id).map(person => person.id));
    return visible.filter(post => ids.has(post.authorId));
  }
  function feed(mode = 'all') {
    const visible = visiblePosts();
    return mode === 'following' ? followedPosts(visible) : visible;
  }
  const profileURL = id => 'user.html?id=' + encodeURIComponent(id);
  return { people, user, follows, following, followers, counts,
    isFollowing, setFollowing, profilePosts, feed, followedPosts, recordsForUpdate, profileURL };
})();
