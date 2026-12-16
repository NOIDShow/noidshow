const el = (id) => document.getElementById(id);
const node = (tag, text) =>
  Object.assign(document.createElement(tag), { textContent: text });
const buttons = (selector) => [...document.querySelectorAll(selector)];
const say = (text, id = "notice") => {
  el(id).textContent = text;
};
let account = {},
  sort = "new",
  artist = 0,
  offset = 0,
  revision = 0;
let key = localStorage.getItem("noid-art-key") || "";
async function api(path = "", data, token = key) {
  const headers = { "X-Art": "1" };
  if (token) headers.Authorization = "Bearer " + token;
  const body = data instanceof FormData ? data : JSON.stringify(data);
  const res = await fetch("/api/art?" + path, {
    headers,
    body,
    method: body ? "POST" : "GET",
    cache: "no-store",
  });
  if (res.ok && path.startsWith("image=")) return res.blob();
  const obj = await res.json();
  if (!res.ok) throw Error(obj.error || "Please try again");
  return obj;
}
function busy(button, fn, status = "notice") {
  if (button.disabled) return;
  button.disabled = true;
  say("", status);
  return Promise.resolve()
    .then(fn)
    .catch((e) => say(e.message, status))
    .finally(() => (button.disabled = false));
}
function tab(id) {
  say("");
  for (const b of buttons("[data-tab]")) {
    const active = id === b.dataset.tab;
    b.setAttribute("aria-pressed", active);
    el(b.dataset.tab).hidden = !active;
  }
  if (id === "gallery") gallery();
  if (id === "studio") paint();
}
for (const b of buttons("[data-tab]")) b.onclick = () => tab(b.dataset.tab);
let episodes = [];
function more() {
  for (const ep of episodes.splice(0, 12)) {
    const card = node("article", ""),
      a = node("a", ""),
      img = new Image();
    img.alt = ep.name || ep.title;
    img.loading = "lazy";
    img.onerror = () => {
      img.onerror = null;
      img.src = ep.image;
    };
    img.src = ep.image.replace(
      /^https:\/\/media\.rss\.com\/noid\//,
      "https://img.rss.com/noid/600/",
    );
    a.href = ep.number ? "/episodes/" + ep.number + "/" : "/episodes/";
    a.append(
      img,
      node("h3", ep.name || ep.title),
      node(
        "small",
        (ep.number ? "EP " + ep.number + " / " : "") + ep.date.slice(0, 10),
      ),
    );
    card.append(a);
    el("covers").append(card);
  }
  el("older").hidden = !episodes.length;
}
el("older").onclick = more;
fetch("/api/episodes")
  .then((r) => r.json())
  .then((data) => {
    episodes = data.episodes.filter((e) => e.image?.startsWith("https://"));
    say(episodes.length + " covers", "count");
    more();
  })
  .catch(() => say("Archive temporarily unavailable", "count"));

const logo = new Image(),
  proof = el("proof");
let photo = null;
logo.onload = () => paint();
logo.src =
  document.querySelector(".brand__badge img")?.src ||
  "/assets/img/no-id-circle-final.webp";
el("brand").href = logo.src;
const val = (id) => +el(id).value;
function bounds() {
  const scale = Math.max(1 / photo.width, 1 / photo.height) * val("zoom");
  return [photo.width * scale, photo.height * scale];
}
function paint(canvas = proof) {
  const ctx = canvas.getContext("2d");
  ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / 1000, 0, 0);
  ctx.fillStyle = "#15110f";
  ctx.fillRect(0, 0, 1000, 1000);
  ctx.imageSmoothingQuality = "high";
  if (photo) {
    const [w, h] = bounds();
    ctx.drawImage(
      photo,
      (1 + val("panX") / 100) * (1 - w) * 500,
      (1 + val("panY") / 100) * (1 - h) * 500,
      w * 1000,
      h * 1000,
    );
  } else {
    ctx.strokeStyle = "#382e25";
    for (let i = 0; i < 1000; i += 50) {
      ctx.strokeRect(i, 0, 50, 1000);
      ctx.strokeRect(0, i, 1000, 50);
    }
    ctx.fillStyle = "#f2e8d4";
    ctx.font = "80px Ultra, Georgia";
    ctx.textAlign = "center";
    ctx.fillText("Your cover here", 500, 535, 870);
  }
  const pos = el("corner").selectedIndex,
    d = val("size") * 10;
  if (pos < 4 && logo.naturalWidth) {
    const x = pos % 2 ? 960 - d : 40,
      y = pos > 1 ? 960 - d : 40;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(logo, x, y, d, d);
    ctx.restore();
  }
  const words = el("words").value.trim();
  if (!words) return;
  const place = el("placement").selectedIndex;
  const overlaps =
    pos < 4 && ((place === 0 && pos >= 2) || (place === 1 && pos < 2));
  const width = 900 - (overlaps ? d + 30 : 0),
    x = 50 + (overlaps && pos % 2 === 0 ? d + 30 : 0);
  let font = 104,
    lines;
  do {
    ctx.font =
      (el("face").value === "Ultra" ? "" : "bold ") +
      font +
      "px " +
      el("face").value;
    lines = [""];
    for (const word of words.split(/\s+/)) {
      const test = (lines.at(-1) + " " + word).trim();
      if (lines.at(-1) && ctx.measureText(test).width > width) lines.push(word);
      else lines[lines.length - 1] = test;
    }
    if (
      lines.length <= 3 &&
      lines.every((l) => ctx.measureText(l).width <= width)
    )
      break;
    font -= 4;
  } while (font > 34);
  const h = lines.length * font * 1.14;
  const y = place === 0 ? 940 - h : place === 1 ? 60 : (1000 - h) / 2;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff2da";
  ctx.shadowColor = "black";
  ctx.shadowBlur = canvas.width * 0.016;
  ctx.strokeStyle = "#140f0c";
  ctx.lineWidth = font * 0.07;
  lines.forEach((l, i) => {
    const top = y + (i + 0.5) * font * 1.14;
    ctx.strokeText(l, x, top, width);
    ctx.fillText(l, x, top, width);
  });
  ctx.shadowBlur = 0;
  ctx.textBaseline = "alphabetic";
}
document.fonts.ready.then(() => paint());
const controls = buttons("#studio input[type=range],#studio select,#words");
controls.forEach((c) => (c.oninput = () => paint()));
el("resetArt").onclick = () => {
  controls.forEach((c) =>
    c.tagName === "SELECT" ? (c.selectedIndex = 0) : (c.value = c.defaultValue),
  );
  paint();
};
el("choose").onclick = () => el("photo").click();
el("photo").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 25000000
    )
      throw Error();
    const next = await createImageBitmap(file);
    photo?.close();
    photo = next;
    el("resetArt").click();
    say(
      photo.width +
        " × " +
        photo.height +
        (Math.min(photo.width, photo.height) < 3000
          ? " · Will be enlarged on export."
          : ""),
      "imageinfo",
    );
  } catch {
    say("Choose a valid JPG, PNG or WebP under 25 MB.", "imageinfo");
  }
};
let drag;
proof.onpointerdown = (e) => {
  if (photo) {
    proof.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY, val("panX"), val("panY")];
  }
};
proof.onlostpointercapture = () => (drag = null);
proof.onpointermove = (e) => {
  if (!drag) return;
  bounds().forEach((s, i) => {
    if (s > 1)
      el(i ? "panY" : "panX").value =
        drag[i + 2] -
        (200 * ([e.clientX, e.clientY][i] - drag[i])) /
          proof.clientWidth /
          (s - 1);
  });
  paint();
};
async function render(size, limit = Infinity) {
  if (!photo) throw Error("Choose an image first.");
  if (el("corner").selectedIndex < 4) await logo.decode();
  await document.fonts.ready;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c);
  for (const q of [0.95, 0.88, 0.78, 0.66, 0.52, 0.4, 0.28]) {
    const blob = await new Promise((resolve) =>
      c.toBlob(resolve, "image/jpeg", q),
    );
    if (blob && blob.size <= limit) return blob;
  }
  throw Error("Image too detailed for upload. Try a simpler crop.");
}
function download(blob) {
  const a = node("a", "");
  a.href = URL.createObjectURL(blob);
  a.download = "NO-ID-cover.jpg";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
el("saveArt").onclick = (e) =>
  busy(e.target, async () => download(await render(3000)), "studioStatus");
const review = Number(new URLSearchParams(location.search).get("review")) || 0;
function openReview() {
  if (account.user?.moderator) {
    sort = "queue";
    artist = offset = 0;
    tab("gallery");
  } else {
    tab("account");
    if (!account.user) chooseMode(false);
    say("Sign in with a moderator account to review artwork.", "accountStatus");
  }
}
const grant = node("button", "Add moderator");
grant.hidden = true;
el("signedArt").prepend(grant);
grant.onclick = () => busy(grant, async () => {
  const id = Number(prompt("Enter the artist ID from their account."));
  if (!Number.isSafeInteger(id) || id < 1) return;
  const handle = prompt("Enter their exact public artist name.")?.trim().replace(/^@/,"");
  if (!handle || !confirm("Allow @" + handle + " (ID " + id + ") to view private submissions, approve and delete covers, block artists and pick winners?")) return;
  await api("action=grant", { id, handle });
  say("Moderator access granted to @" + handle + ". Have them refresh the page.", "accountStatus");
}, "accountStatus");
function session(data) {
  account = data;
  const user = data.user;
  grant.hidden = !(user?.moderator && user.id === 1 && user.handle === "SirScottTheJew");
  el("joinArt").hidden = !!user;
  el("signedArt").hidden = !user;
  el("secretArt").hidden = true;
  el("secretArt").value = "";
  say("Show key", "revealKey");
  if (el("keyHeading")) say("Your private sign-in key", "keyHeading");
  say(user ? "@" + user.handle : "Artist account", "who");
  say(
    user ? "Artist ID " + user.id + (user.moderator ? " · Moderator" : "") : "",
    "artistNum",
  );
  document.querySelector("[data-tab=account]").textContent = user
    ? "@" + user.handle
    : "Artist account";
  document.querySelector("[data-sort=mine]").hidden = !user;
  document.querySelector("[data-sort=queue]").hidden = !user?.moderator;
  el("sendArt").hidden = !user;
  say(
    user
        ? "Paul and Scott choose the cover. Submissions stay private until approved."
        : "Submit anytime. Sign in under Artist account to send your cover.",
    "gate",
  );
}
function chooseMode(signup) {
  el("signupArt").hidden = !signup;
  el("signinArt").hidden = signup;
  el("newArtist").setAttribute("aria-pressed", signup);
  el("returnArtist").setAttribute("aria-pressed", !signup);
  say("", "accountStatus");
  el(signup ? "handle" : "keyArt").focus();
}
if (el("newArtist")) {
  el("newArtist").onclick = () => chooseMode(true);
  el("returnArtist").onclick = () => chooseMode(false);
  el("copyArtKey").onclick = async () => {
    try {
      await navigator.clipboard.writeText(key);
      say("Key copied. Save it somewhere private.", "accountStatus");
    } catch {
      if (el("secretArt").hidden) el("revealKey").click();
      el("secretArt").select();
      say("Copy the selected key and save it somewhere private.", "accountStatus");
    }
  };
}
const hex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
for (const id of ["signupArt", "signinArt"])
  el(id).onsubmit = (e) => {
    e.preventDefault();
    busy(
      e.submitter,
      async () => {
        const signup = id === "signupArt";
        const token = signup
          ? hex(crypto.getRandomValues(new Uint8Array(32)))
          : el("keyArt").value.trim().toLowerCase();
        if (!signup && !/^[a-f0-9]{64}$/.test(token))
          throw Error("Paste the full 64-character key you saved when you joined.");
        if (signup) {
          const digest = hex(
            new Uint8Array(
              await crypto.subtle.digest(
                "SHA-256",
                new TextEncoder().encode(token),
              ),
            ),
          );
          try {
            await api("action=register", {
              handle: el("handle").value.trim(),
              digest,
            });
          } catch (err) {
            if (err.message === "Choose another name")
              throw Error("That name is taken. Try another, or select Sign in if it’s yours.");
            throw err;
          }
          // Preserve the key even if the post-registration lookup fails.
          localStorage.setItem("noid-art-key", token);
        }
        const result = await api("", undefined, token);
        if (!result.user) throw Error(signup
          ? "Account created. Refresh this page on this device to view your key."
          : "That key didn’t match an account. Copy it again from your saved login.");
        key = token;
        localStorage.setItem("noid-art-key", key);
        session(result);
        if (review && !signup) openReview();
        e.target.reset();
        if (signup) {
          if (el("keyHeading")) say("Account created. Save your key.", "keyHeading");
          el("revealKey").click();
        }
      },
      "accountStatus",
    );
  };
el("revealKey").onclick = () => {
  const field = el("secretArt");
  field.hidden = !field.hidden;
  field.value = field.hidden ? "" : key;
  if (!field.hidden) field.select();
  say(field.hidden ? "Show key" : "Hide key", "revealKey");
};
el("leaveArt").onclick = () => {
  localStorage.removeItem("noid-art-key");
  location.reload();
};
el("sendArt").onsubmit = (e) => {
  e.preventDefault();
  busy(
    e.submitter,
    async () => {
      const form = new FormData();
      form.append("title", el("artTitle").value);
      form.append("rights", "yes");
      form.append("thumb", await render(480, 120000), "preview.jpg");
      form.append("jpeg", await render(3000, 1800000), "cover.jpg");
      await api("action=submit", form);
      el("sendArt").reset();
      say("Submitted for review. Check My covers for updates.", "studioStatus");
    },
    "studioStatus",
  );
};
let urls = [];
function selectSort(value, id = 0) {
  sort = value;
  artist = id;
  offset = 0;
  gallery();
}
buttons("[data-sort]").forEach(
  (b) => (b.onclick = () => selectSort(b.dataset.sort)),
);
el("nextArt").onclick = () => {
  offset += 24;
  gallery();
};
el("prevArt").onclick = () => {
  offset -= 24;
  gallery();
};
async function gallery() {
  const version = ++revision;
  const grid = el("entries");
  grid.replaceChildren();
  urls.forEach((url) => URL.revokeObjectURL(url));
  urls = [];
  buttons("[data-sort]").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.sort === sort),
  );
  say("Loading…", "galleryInfo");
  try {
    const data = await api(
      "sort=" + sort + "&artist=" + artist + "&offset=" + offset + "&review=" + review,
    );
    if (version !== revision) return;
    session(data);
    const board = sort === "board",
      rows = board ? data.board : data.entries;
    el("prevArt").hidden = !offset;
    el("nextArt").hidden = board || rows.length < 24;
    say(
      artist
        ? "Showing this artist’s covers. Select Newest to see everyone."
        : !rows.length
          ? "No covers here yet. Browse Episode covers or create your own."
          : board
            ? "Ranked by episode wins, then votes."
            : "Producers vote. Paul and Scott pick the cover.",
      "galleryInfo",
    );
    for (const entry of rows) {
      const card = node("article", ""),
        line = node("div", "");
      line.className = "line";
      grid.append(card);
      const button = (label, fn) => {
        const b = node("button", label);
        line.append(b);
        b.onclick = () => busy(b, fn);
      };
      button("@" + entry.handle, () =>
        selectSort("new", board ? entry.id : entry.artist),
      );
      if (board) {
        card.append(
          line,
          node(
            "p",
            entry.wins +
              " wins · " +
              entry.votes +
              " votes · " +
              entry.entries +
              " covers",
          ),
        );
        continue;
      }
      const img = new Image();
      img.alt = entry.title;
      img.loading = "lazy";
      if (entry.state === "public") img.src = "/api/art?image=" + entry.id;
      else
        api("image=" + entry.id)
          .then((blob) => {
            if (version === revision) {
              img.src = URL.createObjectURL(blob);
              urls.push(img.src);
            }
          })
          .catch(() => (img.alt = "Preview unavailable"));
      card.append(img, node("h3", entry.title), line);
      if (sort === "queue" && entry.id === review) {
        card.style.outline = "2px solid var(--red)";
        card.style.outlineOffset = "6px";
      }
      const act = async (action, episode) => {
        await api("action=" + action, {
          id: action === "block" ? entry.artist : entry.id,
          episode,
        });
        await gallery();
      };
      if (data.user?.moderator && entry.state === "pending" && entry.alert) {
        card.append(node("p", entry.alert === "accepted" ? "Alert accepted by Sender" : "Email " + entry.alert));
        if (entry.alert.startsWith("failed")) button("Retry email", () => act("retry"));
      }
      if (entry.episode)
        card.append(node("p", "Episode " + entry.episode + " · Winner"));
      else if (entry.state === "pending")
        card.append(node("p", "Pending review"));
      else
        button((entry.voted ? "♥ " : "♡ ") + entry.votes, () =>
          data.user ? act(entry.voted ? "unvote" : "vote") : tab("account"),
        );
      if (data.user?.moderator || data.user?.id === entry.artist)
        button("Download", async () =>
          download(await api("image=" + entry.id + "&full=1")),
        );
      if (data.user?.moderator) {
        if (entry.state === "pending") button("Approve", () => act("approve"));
        else
          button(entry.episode ? "Clear winner" : "Pick winner", () => {
            const number = entry.episode
              ? null
              : Number(prompt("Episode number"));
            if (entry.episode || number > 0) return act("winner", number);
          });
        button(
          "Delete",
          () => confirm("Permanently delete this submission?") && act("remove"),
        );
        button(
          "Block artist",
          () =>
            confirm("Block this artist and hide their submissions?") &&
            act("block"),
        );
      }
    }
  } catch {
    say("Gallery unavailable. Please try again later.", "galleryInfo");
  }
}
tab("archive");
session({});
api()
  .then((data) => {
    if (!account.user) {
      session(data);
      if (review) openReview();
    }
  })
  .catch(() =>
    say("Community features offline. The editor still works.", "gate"),
  );
