const fs = require('fs');
const path = require('path');
const srcDir = process.cwd();
const distDir = path.join(srcDir, 'dist');
function ensureDir(dir){ if(!fs.existsSync(dir)) fs.mkdirSync(dir,{recursive:true}); }
const DISCLOSURE = '<div class="referral-disclosure" data-referral-disclosure style="background:#fff7e6;border:1px solid #f0c36d;border-radius:8px;padding:12px 16px;margin:0 0 16px;font-size:14px;line-height:1.5;color:#333;"><strong>Referral disclosure:</strong> Epic Roofing TX is a referral service, not a roofing contractor. We connect homeowners with independent local roofing contractors, and we may receive a referral fee. Verify any contractor\'s license and insurance before hiring.</div>';
const FIX_CSS = '<style id="referral-cta-fixes">.sticky-call-btn,#global-call-widget,#mobile-sticky-cta-bar,.mobile-sticky-bar,a[aria-label="Call Epic Roofing"]{display:none!important}@media(max-width:768px){#global-call-widget{display:block!important}.sticky-call-btn,a[aria-label="Call Epic Roofing"]{display:flex!important;align-items:center;justify-content:center;min-height:48px;min-width:48px;padding:12px 22px}body{padding-bottom:80px}}button,.btn,input,select,textarea{min-height:48px}footer a,.mobile-nav a{display:inline-flex;align-items:center;min-height:48px;padding-top:8px;padding-bottom:8px}.hamburger,.menu-toggle{min-width:48px;min-height:48px}</style>';
function setRobots(html, value){
  if(/<meta[^>]+name=["']robots["'][^>]*>/i.test(html)) return html.replace(/<meta[^>]+name=["']robots["'][^>]*>/i, '<meta name="robots" content="'+value+'">');
  return html.replace(/<\/head>/i, '<meta name="robots" content="'+value+'"></head>');
}
function transformHtml(html, rel){
  const file = rel.split(path.sep).join('/');
  if(file === 'components.html') return html;
  const isWrite = /(^|\/)write-for-us\.html$/.test(file);
  const isCommercial = /commercial/.test(file);
  html = html.replace(/"aggregateRating"\s*:\s*\{[^{}]*\}\s*,?/g, '');
  html = html.replace(/"@type"(\s*:\s*)"(RoofingContractor|LocalBusiness|GeneralContractor|HomeAndConstructionBusiness)"/g, '"@type"$1"Organization"');
  html = html.replace(/Epic Roofing (&amp;|&) Construction( LLC)?/g, 'Epic Roofing TX');
  html = html.replace(/Houston Roofing (Company|Contractor)/g, 'Houston Roofing Referral Service');
  html = html.replace(/ROOFING CONTRACTOR IN HOUSTON/g, 'ROOFING HELP IN HOUSTON');
  if(!/referral service connecting homeowners/i.test(html)){
    html = html.replace(/"@type"\s*:\s*"Organization"\s*,/, '"@type": "Organization", "description": "Referral service connecting homeowners with independent local roofing contractors. Epic Roofing TX is not a roofing contractor.",');
  }
  html = html.replace(/,\s*}/g, '}').replace(/,\s*,/g, ',');
  if(isWrite){
    html = setRobots(html, 'noindex, follow');
    html = html.replace(/dofollow/gi, 'sponsored/nofollow');
    html = html.replace(/followed link/gi, 'sponsored/nofollow link');
    html = html.replace(/Natural, in-content anchor text/g, 'Natural anchor text; paid links use rel="sponsored nofollow"');
    html = html.replace(/<a\s+([^>]*href="https?:\/\/(?!www\.epicroofingtx\.com|epicroofingtx\.com)[^"]*"[^>]*)>/gi, function(m, attrs){
      if(/rel="[^"]*"/i.test(attrs)) return '<a ' + attrs.replace(/rel="[^"]*"/i, 'rel="sponsored nofollow noopener"') + '>';
      return '<a ' + attrs + ' rel="sponsored nofollow noopener">';
    });
  }
  if(isCommercial) html = setRobots(html, 'index, follow');
  html = html.replace(/<p[^>]*>\s*<strong>Referral disclosure:<\/strong>[\s\S]*?<\/p>/gi, '');
  if(!/data-referral-disclosure/.test(html) && /(<form[\s>]|homeyou|leadconnector)/i.test(html)){
    html = html.replace(/(<form[\s>]|<iframe[^>]*(?:homeyou|leadconnector)[^>]*>)/i, DISCLOSURE + '$1');
  }
  if(file === 'index.html' && !/href="\/commercial-roofing-houston"/.test(html)){
    html = html.replace(/<\/body>/i, '<p style="text-align:center;padding:16px"><a href="/commercial-roofing-houston">Commercial roofing in Houston</a></p></body>');
  }
  if(!/referral-cta-fixes/.test(html)) html = html.replace(/<\/head>/i, FIX_CSS + '</head>');
  return html;
}
function transformSitemap(xml){
  const locs = [];
  const re = /<loc>\s*([^<]+?)\s*<\/loc>/g; let m;
  while((m = re.exec(xml)) !== null){ const u = m[1].trim(); if(!/write-for-us/.test(u) && locs.indexOf(u) === -1) locs.push(u); }
  const commercial = 'https://www.epicroofingtx.com/commercial-roofing-houston';
  if(locs.indexOf(commercial) === -1) locs.push(commercial);
  const urls = locs.map(function(u){
    const p = u === 'https://www.epicroofingtx.com/' ? '1.0' : (/commercial/.test(u) ? '0.9' : (/\/blog\//.test(u) ? '0.7' : '0.8'));
    return '  <url>\n    <loc>' + u + '</loc>\n    <lastmod>2026-12-17</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>' + p + '</priority>\n  </url>';
  }).join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>\n';
}
function copyFile(src, dest){
  ensureDir(path.dirname(dest));
  const rel = path.relative(srcDir, src);
  if(/\.html$/i.test(src)) fs.writeFileSync(dest, transformHtml(fs.readFileSync(src,'utf8'), rel));
  else if(path.basename(src) === 'sitemap.xml') fs.writeFileSync(dest, transformSitemap(fs.readFileSync(src,'utf8')));
  else fs.copyFileSync(src, dest);
  console.log('Copied: ' + rel);
}
function copyFolderRecursive(src, dest){
  ensureDir(dest);
  for(const entry of fs.readdirSync(src,{withFileTypes:true})){
    if(entry.isDirectory()){
      if(['node_modules','dist','.git'].indexOf(entry.name) !== -1) continue;
      copyFolderRecursive(path.join(src,entry.name), path.join(dest,entry.name));
    } else copyFile(path.join(src,entry.name), path.join(dest,entry.name));
  }
}
require('./update_blog_sections.js');
copyFolderRecursive(srcDir, distDir);
console.log('Build complete');
