// Life Tabernacle worker.
// Serves the normal website. Links of the form /s/<song id> return a small preview page for that song
// (with title and description tags so chat apps and social media show a preview card).

const BG = {
  '':        'linear-gradient(135deg,#241a13,#4b392b)',
  sunset:    'linear-gradient(135deg,#f6d365,#fda085)',
  ocean:     'linear-gradient(135deg,#1e3c72,#2a5298)',
  forest:    'linear-gradient(135deg,#134e5e,#71b280)',
  royal:     'linear-gradient(135deg,#41295a,#2f0743)',
  gold:      'linear-gradient(135deg,#b8860b,#ffd86f)',
  rose:      'linear-gradient(135deg,#ee9ca7,#ffdde1)',
  midnight:  'linear-gradient(135deg,#0f2027,#203a43,#2c5364)',
  fire:      'linear-gradient(135deg,#f12711,#f5af19)',
  aurora:    'linear-gradient(135deg,#43cea2,#185a9d)',
  dawn:      'linear-gradient(135deg,#ff9a9e,#fad0c4,#fbc2eb)',
  sky:       'linear-gradient(135deg,#a1c4fd,#c2e9fb)'
};
const DARK_TEXT = new Set(['sunset', 'gold', 'rose', 'dawn', 'sky']);

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function lyricsHTML(text) {
  return String(text || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)
    .map(b => b.trim()).filter(Boolean)
    .map(b => {
      const ls = b.split('\n');
      let head = '';
      const m = ls[0].match(/^\[(.+)\]$/);
      if (m) { head = `<div class="sec">${esc(m[1])}</div>`; ls.shift(); }
      return `<div class="stz">${head}${ls.map(esc).join('<br>')}</div>`;
    }).join('');
}

function previewPage(song, origin) {
  const id = song.id;
  const title = (song.number != null ? `#${song.number} ` : '') + song.title;
  const firstLines = String(song.lyrics || '').split('\n')
    .filter(l => l.trim() && !/^\[.*\]$/.test(l.trim())).slice(0, 2).join(' · ');
  const desc = (firstLines || 'Praise Team song').slice(0, 180);
  const bgKey = BG[song.bg || ''] ? (song.bg || '') : '';
  const dark = DARK_TEXT.has(bgKey);
  const pageUrl = `${origin}/s/${id}`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Life Tabernacle</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Life Tabernacle">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(pageUrl)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<link rel="canonical" href="${esc(pageUrl)}">
<style>
html,body{margin:0;min-height:100%}
body{background:${BG[bgKey]};color:${dark ? '#2b1a10' : '#fff'};font-family:Georgia,'Times New Roman',serif;${dark ? '' : 'text-shadow:0 2px 10px rgba(0,0,0,.35);'}}
main{max-width:720px;margin:0 auto;padding:28px 20px 40px;box-sizing:border-box}
h1{font-size:clamp(1.6rem,5vw,2.4rem);margin:0 0 18px;line-height:1.2}
.lyrics{font-size:clamp(1.05rem,3.6vw,1.3rem);line-height:1.7}
.stz{margin-bottom:18px}
.sec{font-weight:bold;font-size:.8rem;letter-spacing:.15em;text-transform:uppercase;opacity:.85;margin-bottom:2px}
.bar{display:flex;flex-wrap:wrap;gap:10px;margin-top:26px}
.btn{display:inline-block;padding:11px 18px;border-radius:12px;border:0;background:${dark ? '#2b1a10' : '#ffffff33'};color:${dark ? '#fff' : '#fff'};font:inherit;font-weight:bold;text-decoration:none;cursor:pointer}
</style></head>
<body><main>
<h1>${esc(title)}</h1>
<div class="lyrics">${lyricsHTML(song.lyrics) || '<p>No lyrics added yet.</p>'}</div>
<div class="bar">
  <button class="btn" id="sh">Share this song</button>
  <a class="btn" href="/?song=${esc(id)}">Open in the Songs page</a>
</div>
</main>
<script>
document.getElementById('sh').onclick=async()=>{
  const url=location.href,title=${JSON.stringify(title)};
  if(navigator.share){try{await navigator.share({title,url});return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);alert('Link copied')}catch(e){prompt('Copy this link',url)}
};
</script>
</body></html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/s\/(\d+)\/?$/);
    if (!m) return env.ASSETS.fetch(request);

    const res = await fetch(
      `${env.SUPABASE_URL}/rest/v1/songs_projected?id=eq.${m[1]}&select=id,number,title,lyrics,bg`,
      { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${env.SUPABASE_ANON_KEY}` } }
    );
    const rows = res.ok ? await res.json() : [];
    if (!rows.length) {
      return new Response('This song could not be found.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    return new Response(previewPage(rows[0], url.origin), {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' }
    });
  }
};
