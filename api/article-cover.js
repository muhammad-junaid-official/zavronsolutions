import { getPostBySlug } from '../lib/store.js';
import { coverResponse } from '../lib/coverRender.js';
const SITE='https://www.zavronsolutions.com';
const categories={
 'web-development':['Web development','web-development.png'],
 'wordpress-development':['WordPress development','wordpress-development.png'],
 'ecommerce-development':['E-commerce','ecommerce-development.png'],
 'seo':['SEO & organic growth','seo.png'],
 'technical-seo':['Technical SEO','seo.png'],
 'local-seo':['Local SEO','local-seo.png'],
 'ecommerce-seo':['E-commerce SEO','ecommerce-development.png'],
 'digital-marketing':['Digital marketing','digital-marketing.png'],
 'social-media-marketing':['Social media','digital-marketing.png'],
 'google-ads':['Google Ads','digital-marketing.png'],
 'ui-ux-design':['UX & design','web-development.png']
};
export default async function handler(req,res){
 try{
  const slug=String(req.query.slug||'');
  if(!/^[a-z0-9-]{1,90}$/.test(slug))return res.status(400).send('Invalid article slug');
  const post=slug==='sample'?{title:'Build a better website for your growing business',category:'web-development',status:'published'}:await getPostBySlug(slug);
  if(!post||post.status!=='published')return res.status(404).send('Article not found');
  const t=(String(post.title)+' '+String(post.focusKeyword||'')).toLowerCase();
  const key=/\b(woocommerce|shopify|ecommerce|e-commerce)\b/.test(t)?'ecommerce-development':/\bwordpress\b/.test(t)?'wordpress-development':/\b(local seo|google business profile)\b/.test(t)?'local-seo':/\bseo\b/.test(t)?'seo':/\b(marketing|social media)\b/.test(t)?'digital-marketing':post.category;
  const [categoryLabel,asset]=categories[key]||categories['web-development'];
  res.setHeader('Content-Type','image/png');res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400, stale-while-revalidate=3600');res.setHeader('X-Zavron-Cover','v1');
  if(req.method==='HEAD')return res.status(200).end();
  let illustration='';
  try{const r=await fetch(SITE+'/assets/images/'+asset,{signal:AbortSignal.timeout(5000)});if(r.ok&&Number(r.headers.get('content-length')||0)<1000000){const buf=Buffer.from(await r.arrayBuffer());if(buf.length<1000000)illustration='data:image/png;base64,'+buf.toString('base64');}}catch{}
  let image;try{image=await coverResponse({...post,categoryLabel},illustration).arrayBuffer();}catch{image=await coverResponse({...post,categoryLabel},'').arrayBuffer();}
  return res.status(200).send(Buffer.from(image));
 }catch(e){console.error('Article cover render failed',String(e.message).slice(0,160));res.setHeader('Cache-Control','no-store');return res.status(500).send('Cover temporarily unavailable');}
}
