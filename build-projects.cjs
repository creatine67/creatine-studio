
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const root = __dirname;
const dest = path.join(root, "dist");

const str = x => typeof x === "string" ? x.trim() : "";
const esc = x => String(x ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
})[c]);

function safeUrl(value) {
  const s = str(value);
  if (!s) return "";
  try {
    const u = new URL(s, "https://studio.invalid/");
    if (/^\/?assets\/uploads\//.test(s) &&
        u.origin === "https://studio.invalid" &&
        u.pathname.startsWith("/assets/uploads/")) {
      return u.pathname + u.search;
    }
    if (/^https:\/\//i.test(s) && u.protocol === "https:" &&
        !u.username && !u.password) return u.href;
  } catch {}
  return "";
}

function loadProjects() {
  const folder = path.join(root, "content", "projects");
  if (!fs.existsSync(folder)) return [];

  return fs.readdirSync(folder, {withFileTypes:true})
    .filter(f => f.isFile() && /\.json$/i.test(f.name))
    .map(f => f.name).sort()
    .map(name => {
      const p = JSON.parse(
        fs.readFileSync(path.join(folder,name),"utf8")
      );

      if (!str(p.title)) {
        throw Error("作品缺少名称: " + name);
      }

      const slug = name.replace(/\.json$/i,"")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g,"-")
        .replace(/^-|-$/g,"")
        .slice(0,50) || "film";

      const hash = crypto.createHash("sha256")
        .update(name).digest("hex").slice(0,12);

      return {
        title:str(p.title),
        category:str(p.category)||"AI FILM",
        description:str(p.description),
        cover:safeUrl(p.cover),
        video:safeUrl(p.video),
        slug:slug+"-"+hash
      };
    });
}

function detailLink(p) {
  return "/projects/" + p.slug + "/";
}

function isDirect(url) {
  return !!url && /\.(mp4|webm|m4v)$/i.test(
    new URL(url,"https://studio.invalid").pathname
  );
}

function poster(p) {
  return p.cover
    ? '<img loading="lazy" src="'+esc(p.cover)+'" alt="'+esc(p.title)+'">'
    : '<div class="project-placeholder">CREATINE STUDIO</div>';
}

function homePage(html, projects) {
  if (!projects.length) return html;

  const cards = projects.map((p,i) => {
    const href = detailLink(p);

    return '<article class="project reveal">'
      + '<a class="project-img project-link" href="'+href+'" aria-label="查看 '+esc(p.title)+'">'
      + poster(p)
      + '<span class="num">'+String(i+1).padStart(2,"0")+' / '+esc(p.category)+'</span>'
      + '<span class="corner" aria-hidden="true">↗</span></a>'
      + '<div class="project-title"><h3><a href="'+href+'">'+esc(p.title)
      + '</a></h3><small>'+esc(p.category)+'</small></div>'
      + '<a class="project-more" href="'+href+'">查看作品 ↗</a></article>';
  }).join("\n");

  const re = /(<div class="projects" id="projects">)[\s\S]*?(<\/div>\s*<\/section>)/;

  if (!re.test(html)) {
    throw Error("找不到作品展示区");
  }

  return html.replace(re,(_,a,b)=>a+"\n"+cards+"\n"+b)
    .replace(
      /<span class="label">02 \/ SELECTED VISUAL DIRECTIONS<\/span>/,
      '<span class="label">02 / SELECTED WORK</span>'
    )
    .replace(
      /<span class="count">\( 001 — 004 \)<\/span>/,
      '<span class="count">'+projects.length+' WORK'+
      (projects.length===1?"":"S")+'</span>'
    )
    .replace("</style>",
      '.project-link{display:block}'
      +'.project-more{display:inline-block;margin-top:14px;font-size:13px}'
      +'.project-more:hover{text-decoration:underline}'
      +'.project-placeholder{width:100%;height:100%;display:grid;place-items:center;color:#e9e6df;background:#252525}'
      +'.project-title h3{min-width:0;overflow-wrap:anywhere}'
      +'.project-title small{max-width:40%;overflow-wrap:anywhere}</style>'
    );
}

function detailPage(p) {
  const title = esc(p.title);
  const category = esc(p.category);
  const desc = esc(p.description);

  let visual = poster(p);
  let note = "";

  if (isDirect(p.video)) {
    visual = '<video controls playsinline preload="metadata"'
      +(p.cover?' poster="'+esc(p.cover)+'"':"")
      +' src="'+esc(p.video)+'">您的浏览器不支持此视频。</video>';

    note = '<a class="pill" href="'+esc(p.video)+'" target="_blank" rel="noopener noreferrer">打开视频 ↗</a>';
  } else if (p.video) {
    note = '<a class="pill" href="'+esc(p.video)+'" target="_blank" rel="noopener noreferrer">观看视频 ↗</a>';
  } else {
    note = '<p class="muted">暂无可播放视频</p>';
  }

  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
    +'<meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<meta name="description" content="'+esc(p.description.slice(0,160))+'">'
    +'<title>'+title+' — CREATINE STUDIO</title>'
    +'<style>'

    +'*{box-sizing:border-box}'
    +'body{margin:0;background:#171817;color:#e9e6df;font-family:system-ui,sans-serif}'
    +'a{color:inherit;text-decoration:none}'
    +'header{display:flex;justify-content:space-between;gap:16px;align-items:center;border-bottom:1px solid #ffffff26;padding:24px 5%;font-size:12px}'
    +'.brand{font-weight:800;letter-spacing:-.04em;font-size:16px}'
    +'.star{color:#e2fa5c}'
    +'main{max-width:1500px;margin:auto;padding:8vw 5% 70px}'
    +'.category{font-size:12px;letter-spacing:.12em;color:#e2fa5c}'
    +'h1{font-size:clamp(38px,7vw,106px);line-height:.98;letter-spacing:-.045em;font-weight:600;overflow-wrap:anywhere;margin:25px 0 40px}'
    +'.visual{background:#101110;overflow:hidden;min-height:180px}'
    +'.visual img,.visual video{width:100%;max-height:78vh;object-fit:contain;display:block}'
    +'.project-placeholder{display:grid;place-items:center;min-height:350px;letter-spacing:.12em;color:#a6a69e}'
    +'.info{display:grid;grid-template-columns:minmax(100px,1fr) 2fr;gap:40px;margin-top:45px;padding-top:25px;border-top:1px solid #ffffff26}'
    +'h2{font-weight:500;font-size:20px;margin:0}'
    +'.description{white-space:pre-line;line-height:1.95;margin:0;max-width:740px;overflow-wrap:anywhere;color:#c9c9c3}'
    +'.pill{display:inline-block;background:#e2fa5c;color:#171817;border-radius:40px;padding:14px 22px;margin-top:24px;font-weight:600;font-size:13px}'
    +'.muted{font-size:13px;color:#9c9d97;padding-top:12px}'
    +'footer{border-top:1px solid #ffffff26;padding:24px 5%;display:flex;justify-content:space-between;gap:14px;font-size:12px}'
    +'@media(max-width:720px){main{padding:65px 5%}.info{grid-template-columns:1fr;gap:16px}h1{margin-bottom:25px}.visual img,.visual video{max-height:none}header,footer{flex-wrap:wrap}}'

    +'</style></head><body>'
    +'<header><a class="brand" href="/">CREATINE STUDIO<span class="star">✳</span></a><a href="/#work">返回作品集 ↗</a></header>'
    +'<main><div class="category">'+category+'</div><h1>'+title+'</h1>'
    +'<div class="visual">'+visual+'</div>'+note
    +'<section class="info"><h2>作品介绍</h2><p class="description">'+desc+'</p></section>'
    +'</main><footer><span>CREATINE STUDIO</span><a href="/#work">查看其他作品 ↗</a></footer></body></html>';
}

const projects = loadProjects();

const html = homePage(
  fs.readFileSync(path.join(root,"index.html"),"utf8"),
  projects
);

fs.rmSync(dest,{recursive:true,force:true});
fs.mkdirSync(dest,{recursive:true});

for (const name of ["admin","content","assets"]) {
  const from = path.join(root,name);
  if (fs.existsSync(from)) {
    fs.cpSync(from,path.join(dest,name),{recursive:true});
  }
}

fs.writeFileSync(path.join(dest,"index.html"),html,"utf8");

for (const p of projects) {
  const folder = path.join(dest,"projects",p.slug);
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(
    path.join(folder,"index.html"),
    detailPage(p),
    "utf8"
  );
}

console.log(
  "CREATINE STUDIO: built "+projects.length+" project pages."
);
