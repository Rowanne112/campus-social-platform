/* 成员 D：只通过 CampusData 读数据，只写 campus_follows。
 * UI 接口与首页接入见 docs/d-integration.md。
 */
window.CampusSocial = (() => {
  'use strict';
  const db = window.CampusData;
  function records(name) {
    const value = db.read(name);
    if (!Array.isArray(value)) throw Error('校园数据无法读取，请联系组长检查 ' + name + ' 数据。');
    return value;
  }
  const people = () => records('users').filter(user => user && user.status === 'active');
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
    const requester = db.currentUser()?.id;
    function write() {
      const me = db.currentUser();
      if (!me) throw Error('请先登录，再关注同学。');
      if (me.id !== requester) throw Error('登录身份已变化，请重新操作。');
      if (me.id === id) throw Error('不能关注自己。');
      if (!user(id)) throw Error('该用户不存在或已停用。');
      const edges = records('follows');
      const matches = edges.filter(edge => edge && edge.followerId === me.id && edge.followeeId === id);
      const next = edges.filter(edge => !matches.includes(edge));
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
    const edges = records('follows');
    if (edges.every(edge => edge && typeof edge.followerId === 'string' && typeof edge.followeeId === 'string'))
      return db.visiblePosts().filter(post => active.has(post.authorId));
    // 存量异常关系不能传入 C 的查询；按同一 public/friends/private 契约做只读投影。
    // 不修写共享存储，也不把无效关系当成好友权限。
    const me = db.currentUser()?.id;
    const valid = follows();
    const related = (from, to) => valid.some(edge => edge.followerId === from && edge.followeeId === to);
    return records('posts').filter(post => active.has(post.authorId) &&
      (post.visibility === 'public' || (me && (post.authorId === me ||
        (post.visibility === 'friends' && related(me, post.authorId) && related(post.authorId, me))))))
      .sort((a, b) => Date.parse(b.createTime) - Date.parse(a.createTime));
  }
  const profilePosts = id => visiblePosts().filter(post => post.authorId === id);
  function feed(mode = 'all') {
    if (mode !== 'following') return visiblePosts();
    const me = db.currentUser();
    if (!me) return [];
    const ids = new Set(following(me.id).map(person => person.id));
    return visiblePosts().filter(post => ids.has(post.authorId));
  }
  const profileURL = id => 'user.html?id=' + encodeURIComponent(id);
  return { people, user, follows, following, followers, counts,
    isFollowing, setFollowing, profilePosts, feed, profileURL };
})();
