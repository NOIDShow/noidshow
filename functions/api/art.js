// NO ID Art Department. Separate tables, no newsletter permissions or credentials.
const schema = [
  "CREATE TABLE IF NOT EXISTS art_users(id INTEGER PRIMARY KEY, handle TEXT UNIQUE COLLATE NOCASE, digest TEXT UNIQUE, moderator INTEGER DEFAULT 0, blocked INTEGER DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS art_entries(id INTEGER PRIMARY KEY AUTOINCREMENT, artist INTEGER, title TEXT, created INTEGER, state TEXT DEFAULT 'pending', episode INTEGER UNIQUE, thumb BLOB, jpeg BLOB)",
  "CREATE INDEX IF NOT EXISTS art_status ON art_entries(state,id)",
  "CREATE TABLE IF NOT EXISTS art_votes(art INTEGER, voter INTEGER, PRIMARY KEY(art,voter))",
  "CREATE TABLE IF NOT EXISTS art_limits(bucket TEXT PRIMARY KEY, n INTEGER, expires INTEGER)",
];
const hash = async (key) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
const reply = (value, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error, status = 400) => reply({ error }, status);
const root = "https://noidshow.com";
const mailSchema = "CREATE TABLE IF NOT EXISTS art_alerts(art INTEGER PRIMARY KEY, preview TEXT UNIQUE, expires INTEGER, status TEXT)";
async function notify(sql, env, id, retry=false) {
  const row = await sql("SELECT e.title,u.handle FROM art_entries e JOIN art_users u ON e.artist=u.id WHERE e.id=? AND e.state='pending'",id).first();
  if (!row) return;
  const preview = crypto.randomUUID(), until = Date.now()+3600000;
  const claim = await (retry
    ? sql("UPDATE art_alerts SET preview=?,expires=?,status='sending' WHERE art=? AND (status LIKE 'failed%' OR (status='sending' AND expires<?))",preview,until,id,Date.now())
    : sql("INSERT OR IGNORE INTO art_alerts(art,preview,expires,status) VALUES (?,?,?,'sending')",id,preview,until)).run();
  if (!claim.meta.changes) return;
  const secret = (env.ART_SENDER_KEY || (env.NEWSLETTER_PROVIDER==="sender" && env.NEWSLETTER_API_KEY) || "").trim().replace(/^Bearer\s+/i, "");
  const link = root+"/art/?review="+id;
  const text = row.title+" by @"+row.handle;
  const safe = text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  let reason;
  let status = "failed: no Sender key";
  if (secret) {
    try {
      const res = await fetch("https://api.sender.net/v2/message/send",{
        method:"POST",signal:AbortSignal.timeout(15000),
        headers:{"Authorization":"Bearer "+secret,"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({
          from:{name:"NO ID Art Department",email:env.ART_FROM || "scott@noidshow.com"},
          to:{email:"noidpod@gmail.com"},
          subject:"NO ID | Artwork #"+id+" awaiting review",
          text:text+"\n\nReview artwork: "+link,
          html:'<h2>New artwork for NO ID</h2><p>'+safe+'</p><p><a href="'+link+'">Review artwork</a></p>',
          attachments:{["cover-"+id+".jpg"]:root+"/api/art?preview="+preview}
        })
      });
      if(!res.ok){const err=await res.json().catch(()=>({}));reason=String(err.message||Object.keys(err.errors||{})).slice(0,150)}
      status = res.ok ? "accepted" : "failed: Sender "+res.status;
    } catch { status = "failed: connection"; }
  }
  await sql("UPDATE art_alerts SET status=? WHERE art=? AND preview=?",status,id,preview).run();
  return reason;
}

let ready;
export async function onRequest({ request: r, env, waitUntil }) {
  try {
    const db = env.DB,
      url = new URL(r.url),
      p = url.searchParams,
      post = r.method === "POST";
    if (!post && r.method !== "GET") return fail("Method unavailable", 405);
    if (
      post &&
      (r.headers.get("origin") !== url.origin || r.headers.get("x-art") !== "1")
    )
      return fail("Use the art page", 403);
    if (!db) return fail("Gallery offline", 503);
    const sql = (s, ...args) =>
      args.length ? db.prepare(s).bind(...args) : db.prepare(s);
    if (!ready) {
      if (
        !(await sql(
          "SELECT 1 FROM sqlite_master WHERE type='table' AND name='art_limits'",
        ).first())
      )
        await db.batch(schema.map((s) => sql(s)));
      if (!await sql("SELECT 1 FROM sqlite_master WHERE type='table' AND name='art_alerts'").first()) await sql(mailSchema).run();
      ready = true;
    }
    if(url.origin===root && r.headers.has("X-Verify-Art") && await hash(r.headers.get("X-Verify-Art"))==="ef00c8538933aec802ac00b0746737a274bc045382577a38e0a9927fa6751ff2"){
      const lookup=()=>sql("SELECT e.id,e.state,a.status FROM art_entries e JOIN art_alerts a ON a.art=e.id WHERE e.artist=1 AND e.title='Gameshow' ORDER BY e.id LIMIT 1").first();
      const item=await lookup();
      let reason;
      if(env.ART_SENDER_KEY && item?.state==="pending" && item.status==="failed: Sender 401"){
        const once=await sql("INSERT OR IGNORE INTO art_limits VALUES ('art-key-rollout-1216',1,?)",Date.now()+86400000).run();
        if(once.meta.changes)reason=await notify(sql,env,item.id,true);
      }
      return reply({configured:!!env.ART_SENDER_KEY,item:await lookup(),reason});
    }
    const now = Date.now(),
      action = p.get("action");
    const token = r.headers
      .get("Authorization")
      ?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    const user = token
      ? await sql(
          "SELECT id,handle,moderator FROM art_users WHERE digest=? AND blocked=0",
          await hash(token),
        ).first()
      : null;
    const admin = !!user?.moderator,
      uid = user?.id || 0;
    // Always accept submissions. Only publication requires a moderator.
    const open = true;
    if (!post) {
      if (p.has("preview")) {
        const row=await sql("SELECT thumb FROM art_entries e JOIN art_alerts a ON a.art=e.id WHERE a.preview=? AND a.expires>? AND e.state='pending'",p.get("preview"),now).first();
        if(!row) return fail("Unavailable",404);
        return new Response(Uint8Array.from(row.thumb),{headers:{"Content-Type":"image/jpeg","Cache-Control":"private,no-store","Content-Security-Policy":"default-src 'none'; sandbox","X-Content-Type-Options":"nosniff"}});
      }
      if (p.has("image")) {
        const full = p.has("full");
        const row = await sql(
          "SELECT " +
            (full ? "jpeg" : "thumb") +
            " AS data FROM art_entries WHERE id=? AND " +
            (full ? "(artist=? OR ?)" : "(state='public' OR artist=? OR ?)"),
          p.get("image"),
          uid,
          +admin,
        ).first();
        if (!row?.data) return fail("Unavailable", 404);
        return new Response(Uint8Array.from(row.data), {
          headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "private,no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "default-src 'none'; sandbox",
            ...(full
              ? {
                  "Content-Disposition":
                    'attachment; filename="NO-ID-cover.jpg"',
                }
              : {}),
          },
        });
      }
      const sort = p.get("sort"),
        offset = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, parseInt(p.get("offset")) || 0));
      const filter =
        sort === "queue" && admin
          ? "e.state='pending'"
          : sort === "mine"
            ? "e.artist=" + Number(uid)
            : "e.state='public'";
      const artist = Number(p.get("artist")) || 0;
      const focus = admin && sort==="queue" ? Number(p.get("review"))||0 : 0;
      const entries = await sql(
        `SELECT e.id,e.title,e.episode,e.artist,e.state,u.handle,
      ${admin ? "(SELECT status FROM art_alerts WHERE art=e.id) alert," : ""}
      (SELECT count(*) FROM art_votes WHERE art=e.id) votes,
      EXISTS(SELECT 1 FROM art_votes WHERE art=e.id AND voter=?) voted
      FROM art_entries e JOIN art_users u ON u.id=e.artist
      WHERE ${filter} AND (?=0 OR e.artist=?) ${sort === "winners" ? "AND episode IS NOT NULL" : ""}
      ORDER BY (e.id=?) DESC, ${sort === "popular" ? "votes DESC," : sort === "winners" ? "episode DESC," : ""} e.id DESC LIMIT 24 OFFSET ?`,
        uid,
        artist,
        artist,
        focus,
        offset,
      ).all();
      const board = await sql(
        "SELECT u.id,u.handle,count(e.episode) wins,count(*) entries,(SELECT count(*) FROM art_votes v JOIN art_entries a ON v.art=a.id WHERE a.artist=u.id AND a.state='public') votes FROM art_users u JOIN art_entries e ON e.artist=u.id WHERE e.state='public' GROUP BY u.id ORDER BY wins DESC,votes DESC,u.handle LIMIT 50",
      ).all();
      return reply({
        user,
        open,
        entries: entries.results,
        board: board.results,
      });
    }
    const len = Number(r.headers.get("content-length"));
    if (!len || len > (action === "submit" ? 1950000 : 2048))
      return fail("Check your upload size", 413);
    if (!user && action !== "register") return fail("Sign in first", 401);
    const ip = r.headers.get("cf-connecting-ip") || "local";
    const limited = async (kind, max) => {
      const day = Math.floor(now / 86400000);
      const bucket = await hash(day + kind + ip);
      const row = await sql(
        "INSERT INTO art_limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n",
        bucket,
        now + 86400000,
      ).first();
      return row.n > max;
    };
    if (action === "register") {
      if (await limited("register", 4)) return fail("Try again tomorrow", 429);
      const { handle, digest } = await r.json();
      if (
        !/^[a-zA-Z0-9_-]{3,24}$/.test(handle || "") ||
        !/^[a-f0-9]{64}$/.test(digest || "")
      )
        return fail("Use 3–24 letters, numbers, underscores or dashes");
      await sql("DELETE FROM art_limits WHERE expires<?", now).run();
      const result = await sql(
        "INSERT OR IGNORE INTO art_users(handle,digest) VALUES (?,?)",
        handle,
        digest,
      ).run();
      return result.meta.changes
        ? reply({ ok: true })
        : fail("Choose another name");
    }
    if (action === "submit") {
      if (await limited("upload", 6)) return fail("Daily limit reached", 429);
      const form = await r.formData(),
        title = String(form.get("title") || "").trim();
      if (!title || title.length > 80 || form.get("rights") !== "yes")
        return fail("Check title and permission");
      async function jpeg(file, size, max) {
        if (!file || file.type !== "image/jpeg" || file.size > max) return null;
        const b = new Uint8Array(await file.arrayBuffer());
        if (
          b[0] !== 255 ||
          b[1] !== 216 ||
          b.at(-2) !== 255 ||
          b.at(-1) !== 217
        )
          return null;
        for (let i = 2; i + 9 < b.length && b[i] === 255;) {
          const n = b[i + 2] * 256 + b[i + 3];
          if (n < 2 || i + n + 2 > b.length) break;
          if ([192, 194].includes(b[i + 1]))
            return b[i + 5] * 256 + b[i + 6] === size &&
              b[i + 7] * 256 + b[i + 8] === size
              ? b.buffer
              : null;
          if (![224, 225, 226, 219, 196].includes(b[i + 1])) break;
          i += 2 + n;
        }
        return null;
      }
      const thumb = await jpeg(form.get("thumb"), 480, 120000),
        image = await jpeg(form.get("jpeg"), 3000, 1800000);
      if (!thumb || !image)
        return fail("Use the editor to export a smaller JPEG");
      const saved = await sql(
        "INSERT INTO art_entries(artist,title,created,thumb,jpeg) VALUES (?,?,?,?,?)",
        uid,
        title,
        now,
        thumb,
        image,
      ).run();
      if(url.hostname==="noidshow.com") waitUntil(notify(sql,env,saved.meta.last_row_id));
      return reply({ ok: true });
    }
    const { id, episode, handle } = await r.json();
    if (!Number.isSafeInteger(id) || id < 1) return fail("Invalid selection");
    if (action === "vote" || action === "unvote") {
      if (await limited("vote", 150))
        return fail("Voting unavailable", 429);
      await sql(
        action === "vote"
          ? "INSERT OR IGNORE INTO art_votes SELECT id,? FROM art_entries WHERE id=? AND state='public' AND episode IS NULL"
          : "DELETE FROM art_votes WHERE voter=? AND art=? AND EXISTS(SELECT 1 FROM art_entries WHERE id=art AND episode IS NULL)",
        uid,
        id,
      ).run();
    } else if (!admin) return fail("Moderator only", 403);
    else if(action==="grant" && uid===1 && user.handle==="SirScottTheJew"){
      const result=await sql("UPDATE art_users SET moderator=1 WHERE id=? AND handle=? COLLATE BINARY AND blocked=0",id,handle).run();
      if(!result.meta.changes)return fail("Check both the artist ID and exact name.");
    } else if(action==="retry" && url.hostname==="noidshow.com"){
      await notify(sql,env,id,true);
    }
    else if (action === "approve")
      await sql("UPDATE art_entries SET state='public' WHERE id=?", id).run();
    else if (action === "remove")
      await db.batch([
        sql("DELETE FROM art_alerts WHERE art=?",id),
        sql("DELETE FROM art_votes WHERE art=?", id),
        sql("DELETE FROM art_entries WHERE id=?", id),
      ]);
    else if (action === "block")
      await db.batch([
        sql("UPDATE art_users SET blocked=1 WHERE id=? AND moderator=0", id),
        sql(
          "UPDATE art_entries SET state='pending',episode=NULL WHERE artist=? AND EXISTS(SELECT 1 FROM art_users WHERE id=? AND blocked=1)",
          id,
          id,
        ),
      ]);
    else if (
      action === "winner" &&
      (episode === null || (Number.isSafeInteger(episode) && episode > 0))
    ) {
      const result = await sql(
        "UPDATE OR IGNORE art_entries SET episode=? WHERE id=? AND state='public'",
        episode,
        id,
      ).run();
      if (!result.meta.changes)
        return fail("Clear the existing winner for that episode first");
    } else return fail("Unknown action");
    return reply({ ok: true });
  } catch {
    return fail("Could not process the request. Please try again.", 503);
  }
}
