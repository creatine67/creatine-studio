
const fs = require("node:fs");
const path = require("node:path");
const root = __dirname;
const dest = path.join(root, "dist");

function renderPage(html, projects) {
  const esc = x => String(x ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);

  const str = x => typeof x === "string" ? x.trim() : "";

  const url = x => {
    const s = str(x);
    if (!s) return "";
    try {
      const base = "https://studio.invalid/";
      const parsed = new URL(s, base);

      if (
        parsed.origin === new URL(base).origin &&
        /^(?:\/)?assets\/uploads\//.test(s) &&
        parsed.pathname.startsWith("/assets/uploads/")
      ) {
        return parsed.pathname + parsed.search;
      }

      if (
        parsed.protocol === "https:" &&
        /^https:\/\//i.test(s) &&
        !parsed.username &&
        !parsed.password
      ) {
        return parsed.href;
      }
    } catch {}
    return "";
  };

  if (!projects.length) return html;

  const cards = projects.map((p, i) => {
    if (!str(p.title)) {
      throw Error("作品缺少名称: " + (i + 1));
    }

    const title = esc(str(p.title));
    const category = esc(str(p.category) || "AI FILM");
    const desc = esc(str(p.description));
    const cover = url(p.cover);
    const video = url(p.video);

    const direct = video &&
      /\.(?:mp4|webm|m4v)$/i.test(
        new URL(video, "https://studio.invalid").pathname
      );

    const image = cover
      ? `<img loading="lazy" src="${esc(cover)}" alt="${title}">`
      : `<div class="project-placeholder">CREATINE STUDIO</div>`;

    const media = direct
      ? `<video controls playsinline preload="none"${cover ? ` poster="${esc(cover)}"` : ""} src="${esc(video)}">您的浏览器不支持视频播放。</video>`
      : image;

    const watch = video && !direct
      ? `<a class="project-watch" href="${esc(video)}" target="_blank" rel="noopener noreferrer" aria-label="观看 ${title}">观看作品 ↗</a>`
      : "";

    return `<article class="project reveal">
      <div class="project-img">
        ${media}
        <span class="num">${String(i + 1).padStart(2, "0")} / ${category}</span>
        ${watch}
      </div>
      <div class="project-title">
        <h3>${title}</h3>
        <small>${category}</small>
      </div>
      ${desc ? `<p class="project-description">${desc}</p>` : ""}
    </article>`;
  }).join("\n");

  const re = /(<div class="projects" id="projects">)[\s\S]*?(<\/div>\s*<\/section>)/;

  if (!re.test(html)) {
    throw Error("找不到作品展示区");
  }

  html = html.replace(re, (_, a, b) => a + "\n" + cards + "\n" + b)
    .replace(
      /<span class="label">02 \/ SELECTED VISUAL DIRECTIONS<\/span>/,
      '<span class="label">02 / SELECTED WORK</span>'
    )
    .replace(
      /<span class="count">\( 001 — 004 \)<\/span>/,
      `<span class="count">${projects.length} WORK${projects.length === 1 ? "" : "S"}</span>`
    );

  return html.replace("</style>", `
    .project video {
      width:100%;
      height:100%;
      object-fit:contain;
      background:#111;
      display:block;
    }
    .project-placeholder {
      width:100%;
      height:100%;
      display:grid;
      place-items:center;
      color:#dedbd3;
      background:#252525;
    }
    .project .num {
      max-width:calc(100% - 40px);
      overflow-wrap:anywhere;
      pointer-events:none;
      z-index:1;
    }
    .project-watch {
      position:absolute;
      bottom:20px;
      right:20px;
      border-radius:30px;
      padding:13px 18px;
      background:var(--acid);
      color:var(--ink);
      font-size:13px;
      font-weight:600;
    }
    .project-description {
      white-space:pre-line;
      overflow-wrap:anywhere;
      font-size:14px;
      line-height:1.8;
      color:var(--muted);
      margin:15px 0 0;
    }
    .project-title h3 {
      overflow-wrap:anywhere;
      min-width:0;
    }
    .project-title small {
      overflow-wrap:anywhere;
      max-width:40%;
    }
    </style>`);
}

const projectDir = path.join(root, "content", "projects");

const projects = fs.existsSync(projectDir)
  ? fs.readdirSync(projectDir, { withFileTypes: true })
      .filter(file => file.isFile() && /\.json$/i.test(file.name))
      .map(file => file.name)
      .sort()
      .map(name => {
        try {
          return JSON.parse(
            fs.readFileSync(path.join(projectDir, name), "utf8")
          );
        } catch (err) {
          throw new Error("Invalid project JSON: " + name);
        }
      })
  : [];

const html = renderPage(
  fs.readFileSync(path.join(root, "index.html"), "utf8"),
  projects
);

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

for (const name of ["admin", "content", "assets"]) {
  const from = path.join(root, name);

  if (fs.existsSync(from)) {
    fs.cpSync(from, path.join(dest, name), { recursive: true });
  }
}

fs.writeFileSync(path.join(dest, "index.html"), html, "utf8");

console.log("CREATINE STUDIO: built " + projects.length + " real projects.");
