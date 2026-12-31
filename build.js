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
  const isCommercial = file === 'commercial-roofing-houston.html';
  const isCommercialBlog = /blog\/.*commercial/.test(file);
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
  if(isCommercial) html = setRobots(html, 'noindex, follow');
  if(isCommercialBlog) html = setRobots(html, 'index, follow');
  html = html.replace(/<p[^>]*>\s*<strong>Referral disclosure:<\/strong>[\s\S]*?<\/p>/gi, '');
  if(!/data-referral-disclosure/.test(html) && /(<form[\s>]|homeyou|leadconnector)/i.test(html)){
    html = html.replace(/(<form[\s>]|<iframe[^>]*(?:homeyou|leadconnector)[^>]*>)/i, DISCLOSURE + '$1');
  }
  if(!/referral-cta-fixes/.test(html)) html = html.replace(/<\/head>/i, FIX_CSS + '</head>');
  return html;
}
function transformSitemap(xml){
  const locs = [];
  const re = /<loc>\s*([^<]+?)\s*<\/loc>/g; let m;
  while((m = re.exec(xml)) !== null){ const u = m[1].trim(); if(!/write-for-us|commercial-roofing-houston/.test(u) && locs.indexOf(u) === -1) locs.push(u); }
  const urls = locs.map(function(u){
    const p = u === 'https://www.epicroofingtx.com/' ? '1.0' : (/\/blog\//.test(u) ? '0.7' : '0.8');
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

// 2026-12-18 ChatGPT mistakes fix: contractor presentation, schema, commercial noindex, Formspree placeholder.
(function(){
  var commercial={'commercial-roofing-houston.html':1,'roof-repair-houston.html':1,'roof-replacement-houston.html':1,'insurance-claim-roofing-houston.html':1,'katy-roofing-contractor.html':1};
  function fixHtml(html,file){
    html=html.replace(/Roofing Contractor in Houston,? TX/gi,'Houston Roofing Information and Contractor Referral Service');
    html=html.replace(/Roofing Contractor in Houston/gi,'Houston Roofing Referral Service');
    html=html.replace(/same-day emergency service/gi,'referral help for urgent roofing problems');
    html=html.replace(/Same-Day Emergency/g,'Urgent Roofing Help');
    html=html.replace(/We are roofing contractors/gi,'We are a roofing information and contractor referral service');
    html=html.replace(/our (?:own )?(?:installers|crews|roofers)/gi,'independent local roofing contractors');
    html=html.replace(/10-year workmanship warranty/gi,'warranty terms provided by the independent contractor you hire');
    html=html.replace(/lifetime warranty/gi,'warranty terms provided by the independent contractor you hire');
    html=html.replace(/"@type"(\s*:\s*)"(RoofingContractor|LocalBusiness|GeneralContractor|HomeAndConstructionBusiness)"/g,'"@type"$1"Organization"');
    html=html.replace(/"aggregateRating"\s*:\s*\{[^{}]*\}\s*,?/g,'');
    html=html.replace(/action="https:\/\/formspree\.io\/f\/YOUR_FORM_ID"[^>]*/gi,'action="mailto:epicroofinghouston@gmail.com?subject=Epic%20Roofing%20TX%20referral%20request" method="post" enctype="text/plain"');
    html=html.replace(/Request My Free Estimate/gi,'Email My Roofing Request');
    if(commercial[file]) html=setRobots(html,'noindex, follow');
    return html;
  }
  function walk(dir){
    fs.readdirSync(dir,{withFileTypes:true}).forEach(function(entry){
      var p=path.join(dir,entry.name);
      if(entry.isDirectory()) walk(p);
      else if(/\.html$/i.test(entry.name)) fs.writeFileSync(p,fixHtml(fs.readFileSync(p,'utf8'),entry.name));
    });
  }
  walk(distDir);
  var sm=path.join(distDir,'sitemap.xml');
  if(fs.existsSync(sm)){
    var xml=fs.readFileSync(sm,'utf8');
    xml=xml.replace(/\s*<url>[\s\S]*?<\/url>/g,function(block){
      return /(commercial-roofing-houston|roof-repair-houston|roof-replacement-houston|insurance-claim-roofing-houston|katy-roofing-contractor)/.test(block)?'':block;
    });
    xml=xml.replace(/<lastmod>[^<]+<\/lastmod>/g,'<lastmod>2026-12-18</lastmod>');
    fs.writeFileSync(sm,xml);
  }
  console.log('2026-12-18 Epic fixes applied');
})();

(function(){function walk(d){fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(/\.html$/i.test(e.name)){var h=fs.readFileSync(p,'utf8');h=h.replace(/experienced roofing contractor/gi,'roofing information and contractor referral service').replace(/top-rated Houston roofing contractor/gi,'Houston roofing referral service').replace(/EXPERIENCED INSTALLER/g,'INDEPENDENT CONTRACTOR REFERRALS').replace(/We dispatch local crews/gi,'We connect you with independent local contractors').replace(/dispatch local crews/gi,'connect you with independent local contractors').replace(/our written 10-year contractor workmanship guarantee/gi,'the independent contractor written workmanship guarantee');fs.writeFileSync(p,h);}});}walk(distDir);})();
// 2026-12-31 ChatGPT audit fixes E1-E21
(function(){
var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};
var files=walk(distDir),htmlFiles=files.filter(function(f){return/\.html$/i.test(f)});
var rel=function(f){return path.relative(distDir,f).split(path.sep).join('/')};
var urlOf=function(r){return('/'+r.replace(/index\.html$/i,'').replace(/\.html$/i,''))||'/'};
var urlSet={};htmlFiles.forEach(function(f){urlSet[urlOf(rel(f))]=f});
var red={};try{var v=JSON.parse(fs.readFileSync(path.join(srcDir,'vercel.json'),'utf8'));(v.redirects||[]).forEach(function(r){if(r.source&&r.destination&&r.source.indexOf(':')<0)red[r.source]=r.destination})}catch(e){}
var commercialNoindex={'roof-coating-houston.html':1,'flat-roof-tpo-houston.html':1,'commercial-roofing-houston.html':1};
var orphans=[['/blog/roof-ventilation-guide-houston','Roof ventilation guide'],['/blog/roof-leak-repair-cost-houston','Roof leak repair cost'],['/blog/how-long-does-roof-replacement-take-houston','How long roof replacement takes'],['/blog/roof-replacement-timeline-houston','Roof replacement timeline'],['/blog/how-to-choose-roofing-contractor-houston','How to choose a roofing contractor'],['/blog/roofing-permit-houston-guide','Houston roofing permit guide'],['/roof-repair-cost-houston','Roof repair cost in Houston'],['/roofing-cost-calculator-houston','Houston roofing cost calculator'],['/service-area','Service area']];
var orphanBlock='<nav aria-label="More Houston roofing guides"><h2>More Houston Roofing Guides</h2><ul>'+orphans.map(function(o){return'<li><a href="'+o[0]+'">'+o[1]+'</a></li>'}).join('')+'</ul></nav>';
var reps=[[/FREE ROOF INSPECTION/g,'REQUEST A ROOF INSPECTION'],[/Free Roof Inspection/g,'Request a Roof Inspection'],[/free roof inspections/gi,'roof inspection requests'],[/free roof inspection/gi,'roof inspection request'],[/FREE INSPECTION/g,'REQUEST AN INSPECTION'],[/Free Inspection/g,'Request an Inspection'],[/free inspections/gi,'inspection requests'],[/free inspection/gi,'inspection request'],[/FREE ESTIMATE/g,'REQUEST AN ESTIMATE'],[/Free Estimates/g,'Roofing Estimates'],[/Free Estimate/g,'Request an Estimate'],[/free estimates/gi,'roofing estimates'],[/free estimate/gi,'estimate request'],[/100% free/gi,'provider-confirmed'],[/completely free/gi,'provider-confirmed'],[/free of charge/gi,'on provider-confirmed terms'],[/ASSIDENCE/g,'ASSISTANCE'],[/Epic Roofing &(?:amp;)? Construction LLC/gi,'Houston, TX service area'],[/Epic Roofing &(?:amp;)? Construction/gi,'Epic Roofing TX'],[/leading commercial roofing contractor/gi,'commercial roofing referral resource'],[/commercial roofing contractor/gi,'commercial roofing referral resource'],[/is a roofing contractor/gi,'is an independent roofing referral service'],[/providing roofing replacement and repairs/gi,'connecting homeowners with independent roofing contractors'],[/conducting inspections and dispatching roofing crews/gi,'connecting homeowners with independent roofing contractors'],[/dispatching roofing crews/gi,'connecting homeowners with independent roofing contractors'],[/we dispatch/gi,'independent providers respond'],[/our (?:own )?(?:technicians|installers|crews|roofers)/gi,'independent local roofing contractors'],[/our roofing company/gi,'this referral service'],[/we install/gi,'independent contractors install'],[/we repair/gi,'independent contractors repair'],[/we replace/gi,'independent contractors replace'],[/we inspect/gi,'independent contractors inspect'],[/100% detection credit guarantee/gi,'provider-confirmed inspection terms'],[/guaranteed/gi,'provider-confirmed'],[/guarantee/gi,'provider terms'],[/commercial coordinator/gi,'referral coordinator'],[/"RoofingContractor"/g,'"Organization"'],[/"LocalBusiness"/g,'"Organization"'],[/"GeneralContractor"/g,'"Organization"'],[/"HomeAndConstructionBusiness"/g,'"Organization"'],[/\["Organization"\s*,\s*"Organization"\]/g,'"Organization"']];
function fixHref(h){if(!h||/^(#|mailto:|tel:|javascript:|data:)/i.test(h))return h;var m=h.match(/^https?:\/\/(?:www\.)?epicroofingtx\.com(\/[^#?]*)([?#].*)?$/i);var p=m?m[1]:null,suf=m?(m[2]||''):'';if(!p){if(h.charAt(0)!=='/')return h;var mm=h.match(/^(\/[^#?]*)([?#].*)?$/);p=mm[1];suf=mm[2]||''}if(p==='/'&&/#case-studies/i.test(suf))return'/contact';if(red[p])return red[p];if(red[p+'/'])return red[p+'/'];var noTrail=p.length>1?p.replace(/\/$/,''):p;if(urlSet[p]||urlSet[noTrail])return noTrail+suf;if(/\.(css|js|png|jpe?g|webp|svg|ico|xml|txt|pdf)$/i.test(p))return h;if(urlSet['/blog'+noTrail])return'/blog'+noTrail+suf;if(/conroe/i.test(p)){for(var u in urlSet){if(/conroe/i.test(u))return u}}if(red[noTrail])return red[noTrail];return h}
htmlFiles.forEach(function(f){var r=rel(f),base=path.basename(f),html=fs.readFileSync(f,'utf8');reps.forEach(function(x){html=html.replace(x[0],x[1])});
html=html.replace(/<script[^>]+src=["'][^"']*\/?script\.js["'][^>]*>\s*<\/script>/gi,'');
html=html.replace(/<iframe[^>]+src=["'][^"']*(?:google\.com\/maps|maps\.google)[^"']*["'][^>]*>/gi,function(tag){return tag.replace(/src=["'][^"']*["']/i,'src="https://www.google.com/maps?q=Houston%2C%20TX&output=embed"')});
html=html.replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi,function(block){return(/alert\s*\(/i.test(block)&&/(preventDefault|form|submit|thank|success)/i.test(block))?'':block});
html=html.replace(/<form\b[^>]*>/gi,function(tag){var cls=(tag.match(/class=["']([^"']*)["']/i)||[])[1]||'';var id=(tag.match(/\bid=["']([^"']*)["']/i)||[])[1]||'';return'<form action="https://formsubmit.co/mehr86farooq@gmail.com" method="POST"'+(id?' id="'+id+'"':'')+(cls?' class="'+cls+'"':'')+'><input type="hidden" name="_subject" value="Epic Roofing TX lead"><input type="hidden" name="_template" value="table"><input type="hidden" name="_captcha" value="false"><input type="hidden" name="_next" value="https://www.epicroofingtx.com/contact?sent=1"><input type="hidden" name="source_page" value="'+urlOf(r)+'">'});
html=html.replace(/href=["']([^"']+)["']/gi,function(m,h){return'href="'+fixHref(h)+'"'});
var seenH1=0;html=html.replace(/<(\/?)h1(\b[^>]*)>/gi,function(m,slash,attrs){if(!slash){seenH1++;return seenH1>1?'<h2'+attrs+'>':m}return seenH1>1?'</h2>':m});
html=html.replace(/<script type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,function(m,body){var b=body.trim();try{JSON.parse(b);return m}catch(e){var fixed=b.replace(/,\s*([}\]])/g,'$1');try{JSON.parse(fixed);return m.replace(body,fixed)}catch(e2){return''}}});
if(commercialNoindex[base]){html=html.replace(/<meta[^>]+name=["']robots["'][^>]*>/gi,'');html=html.replace(/<\/head>/i,'<meta name="robots" content="noindex, follow"></head>')}
var canon='https://www.epicroofingtx.com'+(urlOf(r)==='/'?'/':urlOf(r));html=html.replace(/<link[^>]+rel=["']canonical["'][^>]*>/gi,'');html=html.replace(/<\/head>/i,'<link rel="canonical" href="'+canon+'"></head>');
if(r==='index.html'||r==='blog/index.html'||r==='blog.html'){if(html.indexOf('More Houston Roofing Guides')<0)html=html.replace(/<\/footer>/i,orphanBlock+'</footer>')}
if(/roof-replacement-cost-houston\.html$/i.test(r)&&html.indexOf('cost-guide purpose')<0)html=html.replace(/(<\/h1>)/i,'$1<p class="cost-guide purpose">This page is a cost guide for budgeting a roof replacement in Houston; for service requests, use the contact page.</p>');
if(/storm-damage-roof-repair-houston\.html$/i.test(r)&&html.indexOf('storm-damage purpose')<0)html=html.replace(/(<\/h1>)/i,'$1<p class="storm-damage purpose">This page covers storm-damage assessment and insurance documentation; for urgent leaks, use the emergency roof repair page.</p>');
if(/roof-leak-repair-houston\.html$/i.test(r)&&html.indexOf('leak-diagnosis purpose')<0)html=html.replace(/(<\/h1>)/i,'$1<p class="leak-diagnosis purpose">This page focuses on finding and fixing the source of a roof leak; for general roof repairs, use the roof repair page.</p>');
fs.writeFileSync(f,html)});
files.filter(function(f){return/\.js$/i.test(f)}).forEach(function(f){var js=fs.readFileSync(f,'utf8');if(/alert\s*\(/i.test(js)&&/(submit|form)/i.test(js)){js=js.replace(/alert\s*\([^)]*\)\s*;?/g,'');js=js.replace(/\.preventDefault\s*\(\s*\)\s*;?/g,';')}fs.writeFileSync(f,js)});
var noindexUrls={};htmlFiles.forEach(function(f){var h=fs.readFileSync(f,'utf8');if(/<meta[^>]+name=["']robots["'][^>]*noindex/i.test(h))noindexUrls[urlOf(rel(f))]=1});
files.filter(function(f){return/sitemap[^\/]*\.xml$/i.test(f)}).forEach(function(f){var xml=fs.readFileSync(f,'utf8');if(/<sitemapindex/i.test(xml))return;var seen={};xml=xml.replace(/\s*<url>[\s\S]*?<\/url>/g,function(block){var loc=(block.match(/<loc>([^<]+)<\/loc>/)||[])[1]||'';var p=loc.replace(/^https?:\/\/[^\/]+/i,'')||'/';var noTrail=p.length>1?p.replace(/\/$/,''):p;if(seen[noTrail])return'';seen[noTrail]=1;if(red[p]||red[noTrail]||red[p+'/'])return'';if(noindexUrls[noTrail]||noindexUrls[p])return'';if(!urlSet[noTrail]&&!urlSet[p])return'';return block.replace(/<loc>[^<]+<\/loc>/,'<loc>https://www.epicroofingtx.com'+(noTrail==='/'?'/':noTrail)+'</loc>')});fs.writeFileSync(f,xml)});
console.log('2026-12-31 Epic E1-E21 fixes applied');
})();
// grammar cleanup after E4 replacements
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/REQUEST REQUEST AN INSPECTION/g,'REQUEST AN INSPECTION'],[/SCHEDULE MY REQUEST AN INSPECTION/g,'SCHEDULE MY INSPECTION'],[/GET A INSPECTION REQUEST/g,'REQUEST AN INSPECTION'],[/GET AN INSPECTION REQUEST/g,'REQUEST AN INSPECTION'],[/Request Request an Inspection/g,'Request an Inspection'],[/Schedule My Request an Inspection/g,'Schedule My Inspection'],[/FREE QUOTE/g,'REQUEST A QUOTE'],[/Free Quote/g,'Request a Quote'],[/free quote/gi,'quote request'],[/free consultation/gi,'consultation request'],[/FREE CONSULTATION/g,'REQUEST A CONSULTATION'],[/document what we find/gi,'document what they find'],[/a inspection request/gi,'an inspection request'],[/A INSPECTION REQUEST/g,'AN INSPECTION REQUEST'],[/an estimate request/gi,'an estimate request']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/GET A REQUEST A QUOTE/g,'REQUEST A QUOTE'],[/GET AN INSPECTION REQUEST WHEN YOU CALL/g,'REQUEST AN INSPECTION WHEN YOU CALL'],[/GET A INSPECTION/g,'REQUEST AN INSPECTION'],[/REQUEST AN INSPECTION FINDS IT/g,'AN INSPECTION FINDS IT'],[/is an roofing/gi,'is a roofing'],[/an roofing referral/gi,'a roofing referral'],[/Get a Request a Quote/g,'Request a Quote'],[/get a request a quote/gi,'request a quote']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var orphans=[['/fulshear-tx-roofing','Fulshear TX roofing'],['/roofing-contractors-houston','Roofing contractors in Houston'],['/roofing-companies-houston','Roofing companies in Houston'],['/best-roofing-companies-houston','Best roofing companies in Houston'],['/roofing-contractor-near-me-houston','Roofing contractor near me in Houston'],['/roofing-contractor-spring-tx','Roofing contractor in Spring TX'],['/roofing-company-spring-tx','Roofing company in Spring TX'],['/roof-repair-spring-tx','Roof repair in Spring TX'],['/roof-replacement-cost-houston-tx','Roof replacement cost in Houston TX']];var block='<nav aria-label="Houston roofing resources"><h2>Houston Roofing Resources</h2><ul>'+orphans.map(function(o){return'<li><a href="'+o[0]+'">'+o[1]+'</a></li>'}).join('')+'</ul></nav>';walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8'),r=path.relative(distDir,f).split(path.sep).join('/');if((r==='index.html'||r==='blog/index.html'||r==='blog.html')&&h.indexOf('Houston Roofing Resources')<0)h=h.replace(/<\/footer>/i,block+'</footer>');if(/roof-coating|flat-roof/.test(r)){h=h.replace(/<meta[^>]+name=["']robots["'][^>]*>/gi,'');h=h.replace(/<\/head>/i,'<meta name="robots" content="noindex, follow"></head>')}if(/signs-you-need-a-new-roof/.test(r)&&h.indexOf('signs-purpose')<0)h=h.replace(/(<\/h1>)/i,'$1<p class="signs-purpose">This guide explains the warning signs that a roof may need replacement and how to decide between repair and replacement.</p>');if(/roof-replacement-cost-houston\.html$/.test(r)&&h.indexOf('main-cost-purpose')<0)h=h.replace(/(<\/h1>)/i,'$1<p class="main-cost-purpose">This is the main Houston roof replacement cost page; the blog cost article is a supporting guide with examples.</p>');fs.writeFileSync(f,h)});walk(distDir).filter(function(f){return/sitemap[^\/]*\.xml$/i.test(f)}).forEach(function(f){var xml=fs.readFileSync(f,'utf8');xml=xml.replace(/\s*<url>(?:(?!<\/url>)[\s\S])*(?:roof-coating|flat-roof)(?:(?!<\/url>)[\s\S])*<\/url>/g,'');fs.writeFileSync(f,xml)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');h=h.replace(/<(input|textarea|select)\b([^>]*)>/gi,function(m,tag,attrs){if(/\bname\s*=/i.test(attrs))return m;if(/type=["'](hidden|submit|button|checkbox|radio)["']/i.test(attrs))return m;var hint=attrs.toLowerCase(),name='field';if(/zip|postal/.test(hint))name='zip';else if(/phone|tel/.test(hint))name='phone';else if(/email/.test(hint))name='email';else if(/message|detail|describe|comment/.test(hint))name='message';else if(/service|roof|need|help/.test(hint))name='service_needed';else if(/address|street/.test(hint))name='address';else if(/name/.test(hint))name='name';else if(tag.toLowerCase()==='textarea')name='message';else if(tag.toLowerCase()==='select')name='service_needed';return'<'+tag+' name="'+name+'"'+attrs+'>'});fs.writeFileSync(f,h)});console.log('form field names added');})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/free\s+(\d+-point\s+)?(roof\s+)?inspection/gi,'$1$2inspection request'],[/100%\s*free\s+/gi,''],[/free\s+(physical\s+)?(roof\s+)?(damage\s+)?diagnostics/gi,'roof damage diagnostics request'],[/Scheduling and conducting forensic roof inspections and assessments/gi,'Coordinating referrals for roof inspections and assessments by independent providers'],[/Dispatching emergency tarping crews during severe weather events/gi,'Referring homeowners to independent providers who may offer emergency tarping, subject to availability'],[/prompt tarping when the roof is open to the rain/gi,'tarping options through independent providers, subject to availability, when the roof is open to the rain'],[/Factory-trained\s+/gi,''],[/factory-trained/gi,'independent'],[/Rapid Response Guarantee/gi,'Rapid Response Request'],[/dispatch is immediate/gi,'referral response depends on provider availability'],[/immediate dispatch/gi,'provider-dependent response'],[/forensic roof inspections/gi,'roof inspection referrals'],[/warranty registration/gi,'provider warranty information'],[/guarantee/gi,'provider terms'],[/guaranteed/gi,'provider-confirmed']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/totally free/gi,'priced by the independent provider'],[/Are your on-site physical roof inspections and estimates[^<]*/gi,'Do inspection and estimate fees vary by provider?'],[/Houston's trusted roofing contractor/gi,"Houston's roofing referral service"],[/trusted roofing contractor/gi,'roofing referral service'],[/Generating accurate, written roofing estimates and proposals/gi,'Independent providers generate written roofing estimates and proposals'],[/dispatches rapid response crews/gi,'connects homeowners with independent providers'],[/dispatch[^<.]{0,30}crews/gi,'connect homeowners with independent providers'],[/we have crew trucks available for you/gi,'independent providers may have availability in your area'],[/crew trucks/gi,'independent provider vehicles'],[/install heavy-duty anchored tarps immediately/gi,'arrange heavy-duty anchored tarps through an independent provider, subject to availability'],[/zero hidden price escalations/gi,'pricing confirmed in writing by the provider'],[/in 1 to 2 days/gi,'on a provider-confirmed timeline'],[/We compile photo-backed damage packets/gi,'Independent providers can compile photo-backed damage packets'],[/manages the entire permitting filing/gi,'the hired contractor manages permitting filing'],[/prompt or next-day appointment/gi,'appointment timing subject to provider availability'],[/next-day/gi,'provider-scheduled'],[/same-day/gi,'provider-scheduled'],[/immediately/gi,'subject to provider availability']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/Coordinating insurance adjuster roof walks and assisting with documentation/gi,'Independent providers coordinate insurance adjuster roof walks and documentation'],[/Communicating project updates, provider warranty information details, and maintenance recommendations/gi,'Independent providers communicate project updates, warranty details and maintenance recommendations'],[/our administrative coordinator will call or email you within 15.{0,3}30 minutes/gi,'an independent provider may contact you after your request, timing varies by provider'],[/within 15.{0,3}30 minutes/gi,'timing varies by provider'],[/our field estimator/gi,'an independent roofing provider'],[/We provide a complete line-item breakdown upfront/gi,'The independent provider provides a line-item breakdown before work'],[/we provide workmanship written terms, emergency storm response, and roof documentation support/gi,'independent providers provide workmanship terms, emergency storm response and roof documentation support'],[/Epic Roofing TX the hired contractor manages permitting filing/gi,'The hired contractor manages permitting filing'],[/Epic Roofing TX is a referral service[^<.]*the hired contractor/gi,'The hired contractor']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/Providing property address and warranty details to shingle manufacturers/gi,'Sharing request details with independent roofing providers you choose to contact'],[/our accredited financing institutions/gi,'financing providers offered by independent contractors'],[/Epic Roofing TX provides provider-confirmed physical roof damage diagnostics, thermal leak tests, and[^<.]*/gi,'Independent providers may offer physical roof damage diagnostics and thermal leak tests, subject to provider terms'],[/Epic Roofing TX provides/gi,'Independent providers may provide'],[/Lead Estimator Email/gi,'Referral Enquiries Email'],[/Assessor Hotline/gi,'Roofing Referral Hotline'],[/Workmanship terms included/gi,'Workmanship terms vary by provider'],[/You receive an itemized proposal/gi,'Independent providers may supply an itemized written proposal']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/sharing photographic roof inspection reports with your designated insurance carrier/gi,'homeowners may share roof inspection reports with their insurance carrier'],[/Call Lead Assessor Now/gi,'Call Roofing Referral Hotline'],[/24\/7 Red-Alert Storm Line/gi,'Storm Roofing Referral Line'],[/Experienced Team 5\.0★ Google Rated/gi,'Houston Roofing Referral Service'],[/5\.0★ Google Rated/gi,''],[/WindProven infinite-wind-speed written terms coverage/gi,'wind terms vary by provider and product'],[/collect every stray nail/gi,'tidy the work area as agreed with the provider'],[/complete high-resolution photo documentation/gi,'photo documentation if offered by the provider']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
(function(){var walk=function(d,a){a=a||[];fs.readdirSync(d,{withFileTypes:true}).forEach(function(e){var p=path.join(d,e.name);if(e.isDirectory())walk(p,a);else a.push(p)});return a};var reps=[[/Emergency Tarp Line Open 24\/7/gi,'Storm Roofing Referral Line'],[/We monitor form and email submissions round the clock\.?/gi,'Form and email submissions are reviewed during business hours.'],[/Experienced Team/gi,'Roofing Referral Service'],[/They document damage with date-stamped high-resolution photos/gi,'Independent providers may document damage with photos if offered'],[/photographs all damage for your records/gi,'may photograph damage for your records if offered by the provider']];walk(distDir).filter(function(f){return/\.html$/i.test(f)}).forEach(function(f){var h=fs.readFileSync(f,'utf8');reps.forEach(function(x){h=h.replace(x[0],x[1])});fs.writeFileSync(f,h)});})();
