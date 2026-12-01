let forumUser = null, profiles = {}, posts = [], replies = [], likes = [], replying = {};
const byId = id => document.getElementById(id);
const nameOf = id => profiles[id]?.display_name || '已注销用户';
const roleName = id => ({owner:'站主',admin:'管理员',member:'成员'}[profiles[id]?.role] || '成员');
const esc = escapeHtml;
let loadVersion = 0;
function when(s) { return new Date(s).toLocaleString('zh-CN'); }
function canManage(id) { const me=profiles[forumUser?.id], p=profiles[id]; return !!(me && p && me.id!==p.id && (me.role==='owner' && p.role!=='owner' || me.role==='admin' && p.role==='member')); }
async function act(action, args={}) {
  if (!forumUser) { alert('请先登录'); return; }
  const {error}=await sb.rpc('forum_action',{action,...args});
  if(error) { alert('操作失败：'+error.message); return false; }
  await loadForum(); return true;
}
async function loadForum() {
  const version = ++loadVersion;
  if(!sb) { byId('forumList').textContent='数据库连接失败'; return; }
  const results=await Promise.all([sb.from('forum_profiles').select('*'),sb.from('forum_posts').select('*').order('pinned',{ascending:false}).order('created_at',{ascending:false}),sb.from('forum_replies').select('*').order('created_at'),sb.from('forum_likes').select('*'),sb.from('notes').select('*').order('id',{ascending:false})]);
  if (version !== loadVersion) return;
  const failure=results.find(x=>x.error); if(failure){byId('forumList').textContent='读取失败：'+failure.error.message; return;}
  profiles=Object.fromEntries(results[0].data.map(p=>[p.id,p])); posts=results[1].data; replies=results[2].data; likes=results[3].data;
  const q=byId('search').value.trim().toLowerCase();
  const selected=posts.filter(p=>(p.title+' '+p.content+' '+nameOf(p.author_id)).toLowerCase().includes(q));
  byId('forumList').innerHTML=selected.map(p=>{
    const rs=replies.filter(r=>r.post_id===p.id), count=likes.filter(l=>l.post_id===p.id).length;
    const mine=likes.some(l=>l.post_id===p.id&&l.user_id===forumUser?.id), me=profiles[forumUser?.id];
    const manage=canManage(p.author_id), own=p.author_id===forumUser?.id, moderatePost=manage || (own && me?.role==='owner');
    return `<article class="card forum-post" id="post-${p.id}"><div class="badge">${p.pinned?'📌 置顶 · ':''}${p.locked?'🔒 已关闭回复 · ':''}${esc(nameOf(p.author_id))} · ${roleName(p.author_id)} · ${esc(when(p.created_at))}</div><h2>${esc(p.title)}</h2><p class="post-content">${esc(p.content)}</p><div class="forum-actions"><button class="btn-ghost" onclick="likePost(${p.id})">${mine?'♥ 已赞':'♡ 点赞'} ${count}</button><button class="btn-ghost" onclick="replyTo(${p.id},null,true)" ${p.locked?'disabled':''}>回复楼主</button><button class="btn-ghost" onclick="replyTo(${p.id},null,false)" ${p.locked?'disabled':''}>普通回复</button>${own?`<button class="btn-ghost" onclick="editPost(${p.id})">编辑</button>`:''}${own||manage?`<button class="btn-ghost" onclick="deletePost(${p.id})">删除帖子</button>`:''}${moderatePost?`<button class="btn-ghost" onclick="act('pin',{target_id:${p.id}})">${p.pinned?'取消置顶':'置顶'}</button><button class="btn-ghost" onclick="act('lock',{target_id:${p.id}})">${p.locked?'开放回复':'关闭回复'}</button>${manage?`<button class="btn-ghost" onclick="manageUser('${p.author_id}','ban')">${profiles[p.author_id]?.banned?'解封':'封禁'}</button>${me?.role==='owner'?`<button class="btn-ghost" onclick="manageUser('${p.author_id}','admin')">${profiles[p.author_id]?.role==='admin'?'撤销管理员':'设为管理员'}</button>`:''}`:''}`:''}</div><div class="reply-list">${rs.map(r=>{let target=replies.find(x=>x.id===r.reply_to_id);return `<div class="reply"><div class="badge">${esc(nameOf(r.author_id))} · ${roleName(r.author_id)} · ${esc(when(r.created_at))}${r.reply_to_id&&target?' 回复 @'+esc(nameOf(target.author_id)):r.mention_owner?' 回复 @'+esc(nameOf(p.author_id)):''}</div><div class="post-content">${esc(r.content)}</div><div class="forum-actions"><button class="btn-ghost" onclick="replyTo(${p.id},${r.id},false)" ${p.locked?'disabled':''}>回复</button>${r.author_id===forumUser?.id||canManage(r.author_id)?`<button class="btn-ghost" onclick="deleteReply(${r.id})">删除</button>`:''}${canManage(r.author_id)?`<button class="btn-ghost" onclick="manageUser('${r.author_id}','ban')">${profiles[r.author_id]?.banned?'解封':'封禁'}</button>${me?.role==='owner'?`<button class="btn-ghost" onclick="manageUser('${r.author_id}','admin')">${profiles[r.author_id]?.role==='admin'?'撤销管理员':'设为管理员'}</button>`:''}`:''}</div></div>`}).join('')}</div><div id="composer-${p.id}" hidden><p class="sub" id="reply-label-${p.id}"></p><textarea id="reply-text-${p.id}" rows="3" maxlength="5000" placeholder="写下回复"></textarea><button class="btn" onclick="sendReply(${p.id})">发送回复</button> <button class="btn-ghost" onclick="cancelReply(${p.id})">取消</button></div></article>`;
  }).join('') || '<p class="sub">没有找到帖子。</p>';
  byId('legacy').innerHTML=results[4].data.filter(n=>(n.title+' '+n.content+' '+n.author).toLowerCase().includes(q)).map(n=>`<article class="card forum-post"><span class="badge">历史专栏 · ${esc(n.author)} · ${esc((n.created_at||'').slice(0,10))}</span><h2>${esc(n.title)}</h2><p class="post-content">${esc(n.content)}</p><p class="sub">历史文章只读，欢迎发新帖继续讨论。</p></article>`).join('');
  const me=profiles[forumUser?.id];
  if(me && ['owner','admin'].includes(me.role)) {
    byId('userManagement').hidden=false;
    byId('userList').innerHTML=Object.values(profiles).filter(p=>canManage(p.id)).map(p=>`<div class="forum-actions"><span>${esc(p.display_name)} · ${roleName(p.id)}${p.banned?' · 已封禁':''}</span><button class="btn-ghost" onclick="manageUser('${p.id}','ban')">${p.banned?'解封':'封禁'}</button>${me.role==='owner'?`<button class="btn-ghost" onclick="manageUser('${p.id}','admin')">${p.role==='admin'?'撤销管理员':'设为管理员'}</button>`:''}</div>`).join('') || '<p class="sub">暂无可管理用户。</p>';
  }
}
async function publishPost(){const title=byId('title').value.trim(),body=byId('body').value.trim();if(!title||!body)return alert('请填写标题和内容');if(await act('create_post',{title_text:title,body})){byId('title').value='';byId('body').value='';}}
function replyTo(id,target,owner){ if(!forumUser)return alert('请先登录');replying[id]={target,owner};byId('reply-label-'+id).textContent=target?'回复 @'+nameOf(replies.find(r=>r.id===target)?.author_id):owner?'回复楼主 @'+nameOf(posts.find(p=>p.id===id).author_id):'普通回复';byId('composer-'+id).hidden=false;byId('reply-text-'+id).focus(); }
function cancelReply(id){byId('composer-'+id).hidden=true;delete replying[id];}
async function sendReply(id){const text=byId('reply-text-'+id).value.trim();if(!text)return alert('请输入回复内容');const r=replying[id]||{};await act('reply',{target_id:id,body:text,reply_target:r.target||null,title_text:r.owner?'owner':null});}
function likePost(id){return act('like',{target_id:id});}
function deletePost(id){if(confirm('确定删除这个帖子和全部回复吗？'))return act('delete_post',{target_id:id});}
function deleteReply(id){if(confirm('确定删除这条回复吗？'))return act('delete_reply',{target_id:id});}
function manageUser(id,action){if(confirm(`确定对 ${nameOf(id)} 执行此管理操作吗？`))return act(action,{target_user:id});}
async function editPost(id){const p=posts.find(x=>x.id===id),title=prompt('修改标题',p.title);if(title===null)return;const body=prompt('修改内容',p.content);if(body===null)return;await act('edit_post',{target_id:id,title_text:title.trim(),body:body.trim()});}
initLayout('/board').then(async user=>{forumUser=user;if(user){const {error}=await sb.rpc('forum_init');if(error) alert('账号初始化失败：'+error.message);else byId('postForm').hidden=false;}else byId('loginTip').hidden=false;await loadForum();});

