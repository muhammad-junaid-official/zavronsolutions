/**
 * Vercel Serverless Function: dashboard-published blog posts
 *
 *   /blog/:slug/          → ?slug=…     server-rendered article (SEO-friendly HTML)
 *   /blog-sitemap.xml     → ?sitemap=1  XML sitemap of published dashboard posts
 *   /api/blog?list=1                    JSON list for the /blog/ index page
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { listPublicPostSummaries, getPostBySlug, listSitemapPosts } from '../lib/store.js';
import { renderPostPage, CATEGORY_LABELS, SITE, esc, readingMinutes } from '../lib/blogRender.js';
import { isPersistent } from '../lib/db.js';
import { requireAdmin } from '../lib/auth.js';

let templateCache = null;

function originOf(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0] || (/^localhost|^127\./.test(req.headers.host || '') ? 'http' : 'https');
  return `${proto}://${req.headers.host}`;
}

async function template(req) {
  if (templateCache && templateCache.at > Date.now() - 5 * 60e3) return templateCache.html;
  // Prefer build-bundled content; protected previews cannot call their own
  // public URL without Vercel authentication.
  let html = await readFile(join(process.cwd(),'dist','_tpl','article.html'),'utf8').catch(()=>null);
  if(!html){
    const r = await fetch(`${originOf(req)}/_tpl/article.html`);
    if (!r.ok) throw new Error(`template ${r.status}`);
    html = await r.text();
  }
  if(!html.includes('<article')) throw Error('Article template unexpectedly incomplete');
  templateCache = { at: Date.now(), html };
  return html;
}

async function notFound(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const r = await fetch(`${originOf(req)}/404.html`);
    return res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8').send(await r.text());
  } catch {
    return res.status(404).send('Not found');
  }
}

// The static file is generated from the actual Vite build, not a stale hand-written URL list.
function sitemapOrigin(req) {
  const canonical=new URL(SITE);
  const host=String(req.headers.host||'').toLowerCase();
  const trusted=[canonical.host, process.env.VERCEL_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL].filter(Boolean).map(x=>x.toLowerCase());
  if (trusted.includes(host)) return 'https://'+host;
  if (!process.env.VERCEL && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return 'http://'+host;
  return canonical.origin;
}
function xmlEscape(v) {return String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');}
async function sitemapResponse(req,res) {
  if(process.env.VERCEL&&!isPersistent)throw Error('Persistent database unavailable');
  const all=req.query.sitemap==='all';
  const rows=new Map();
  if(all){
    let xml=await readFile(join(process.cwd(),'dist','static-sitemap.xml'),'utf8').catch(()=>null);
    if(!xml){
      const response=await fetch(sitemapOrigin(req)+'/static-sitemap.xml',{signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error('Static sitemap unavailable');
      xml=await response.text();
    }
    for(const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)){
      const loc=match[1];
      if(loc.startsWith(SITE+'/')&&!/^\/(?:admin|api|_data|_tpl)(?:\/|$)/i.test(new URL(loc).pathname))rows.set(loc,'');
    }
    if(rows.size<100)throw Error('Static sitemap unexpectedly incomplete');
  }
  const posts=await listSitemapPosts();
  for (const post of posts){
    const loc=SITE+'/blog/'+post.slug+'/';
    const date=String(post.updatedAt||post.publishedAt||'').slice(0,10);
    rows.set(loc,/^\d{4}-\d{2}-\d{2}$/.test(date)?date:'');
  }
  if(rows.size>50000)throw Error('Sitemap exceeds 50,000 URLs; partition required');
  const urls=[...rows].sort(([a],[b])=>a.localeCompare(b)).map(([loc,date])=>'  <url><loc>'+xmlEscape(loc)+'</loc>'+(date?'<lastmod>'+date+'</lastmod>':'')+'</url>');
  res.setHeader('Content-Type','application/xml; charset=utf-8');
  res.setHeader('Cache-Control','public, s-maxage=60, stale-while-revalidate=60');
  return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.join('\n')+'\n</urlset>\n');
}

export default async function handler(req, res) {
  try {
    if(req.query.sitemap)return await sitemapResponse(req,res);
    if (process.env.VERCEL && !isPersistent) throw Error('Persistent database unavailable');
    if (req.query.list) {
      const published = await listPublicPostSummaries();
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return res.status(200).json(published.map((p) => ({
        slug: p.slug,
        title: p.title,
        category: p.category,
        categoryLabel: CATEGORY_LABELS[p.category] || 'Insights',
        description: p.metaDescription,
        featuredImage: p.featuredImage || '/assets/og-image.jpg',
        minutes: readingMinutes(p.wordCount),
        publishedAt: p.publishedAt,
      })));
    }

    const slug = String(req.query.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!slug) return notFound(req, res);
    let post = await getPostBySlug(slug);
    const preview = req.query.preview && post && post.status !== 'published' && (await requireAdmin(req));
    if (!post || (post.status !== 'published' && !preview)) return notFound(req, res);

    // The article remains usable even if the optional related catalog fails.
    const published = await listPublicPostSummaries().catch(() => []);
    const related = published.filter((p) => p.id !== post.id)
      .sort((a, b) => (b.category === post.category) - (a.category === post.category))
      .slice(0, 3);
    let html = renderPostPage(await template(req), post, related);
    if (preview) html = html.replace(/<meta name="robots" content="[^"]*">/i, '<meta name="robots" content="noindex, nofollow">');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', preview ? 'private, no-store' : 'public, s-maxage=60, stale-while-revalidate=60');
    return res.status(200).send(html);
  } catch (err) {
    console.error('api/blog error:', err);
    if(req.query.sitemap){res.setHeader('Cache-Control','no-store');return res.status(503).send('Sitemap temporarily unavailable.');}
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Retry-After','300');
    return res.status(503).send('Blog service temporarily unavailable. Please try again later.');
  }
}
