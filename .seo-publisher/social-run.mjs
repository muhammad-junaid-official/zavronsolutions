// github-seo-auto-publisher-v1
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {runSocialCampaign,fetchNoRedirect,gh,ZAVRON_REPO,ZAVRON_SITE,safeBranch} from './core.mjs';
const config=JSON.parse(await readFile(new URL('./social-config.json',import.meta.url),'utf8'));
const conn={repository:process.env.GITHUB_REPOSITORY,token:process.env.SEO_GITHUB_TOKEN};
const asyncExec=promisify(execFile),images=new Map();
async function publicJpeg(url){
 const r=await fetchNoRedirect(url,{method:'HEAD',signal:AbortSignal.timeout(20000)});
 return r.ok&&/^image\/jpeg(?:;|$)/i.test(r.headers.get('content-type')||'');
}
// Store only a resized derivative of an already-public Zavron website image,
// under a content-addressed path. Never upload a credential or an unrelated file.
async function prepareInstagramImage(source){
 if(images.has(source))return images.get(source);
 const u=new URL(source);
 if(u.origin!==ZAVRON_SITE||u.username||u.password||!/^\/(assets|images|uploads)\//.test(u.pathname)||conn.repository?.toLowerCase()!==ZAVRON_REPO)throw Error('Not an authorized image source.');
 const r=await fetchNoRedirect(u.href,{signal:AbortSignal.timeout(25000)});
 if(!r.ok||!/^image\/(png|jpeg|webp)(?:;|$)/i.test(r.headers.get('content-type')||''))throw Error('Unsupported source image.');
 const cap=12*1024*1024;
 if(Number(r.headers.get('content-length'))>cap)throw Error('Image exceeds safe processing size.');
 const chunks=[];let n=0;
 for await(const chunk of r.body){n+=chunk.byteLength;if(n>cap)throw Error('Image exceeds safe processing size.');chunks.push(chunk);}
 const data=Buffer.concat(chunks),dir=await mkdtemp(join(tmpdir(),'zavron-ig-'));
 try{
  const input=join(dir,'source'),output=join(dir,'instagram.jpg');
  await writeFile(input,data);
  let cmd='magick';try{await asyncExec(cmd,['-version'],{timeout:3000});}catch{cmd='convert';}
  const format=/image\/png/i.test(r.headers.get('content-type'))?'png':/image\/webp/i.test(r.headers.get('content-type'))?'webp':'jpeg';
  await asyncExec(cmd,['-limit','memory','128MiB','-limit','map','256MiB',format+':'+input+'[0]','-auto-orient','-strip','-background','white','-alpha','remove','-alpha','off','-resize','1080x1080','-gravity','center','-extent','1080x1080','-quality','88',output],{timeout:30000,maxBuffer:128*1024});
  const jpeg=await readFile(output);
  if(jpeg.length>8*1024*1024||jpeg[0]!==255||jpeg[1]!==216)throw Error('Invalid JPEG derivative.');
  const hash=createHash('sha256').update(jpeg).digest('hex'),path='.seo-publisher/social-images/'+hash+'.jpg';
  const branch=safeBranch(config.branch);
  const repo=await gh(conn);
  if(repo.private!==false)throw Error('A publicly accessible image is required; no image uploaded to a private repository.');
  const existing=await gh(conn,'/contents/'+path+'?ref='+encodeURIComponent(branch),'GET',undefined,true);
  if(!existing)await gh(conn,'/contents/'+path,'PUT',{message:'SEO Publisher: prepare public Instagram image',content:jpeg.toString('base64'),branch});
  else if(existing.type!=='file'||existing.size!==jpeg.length)throw Error('Unexpected existing image.');
  const url='https://raw.githubusercontent.com/'+ZAVRON_REPO+'/'+encodeURIComponent(branch)+'/'+path;
  if(!await publicJpeg(url))throw Error('JPEG derivative is not publicly accessible yet.');
  images.set(source,url);return url;
 }finally{await rm(dir,{recursive:true,force:true});}
}
try{
 const r=await runSocialCampaign(conn,config,{
  upload:process.env.SOCIAL_UPLOAD_POST_KEY,facebook:process.env.SOCIAL_FACEBOOK_PAGE_TOKEN,instagram:process.env.SOCIAL_INSTAGRAM_ACCESS_TOKEN,telegram:process.env.SOCIAL_TELEGRAM_TOKEN,pinterest:process.env.SOCIAL_PINTEREST_ACCESS_TOKEN,blogger:{clientId:process.env.BLOGGER_GOOGLE_CLIENT_ID,clientSecret:process.env.BLOGGER_GOOGLE_CLIENT_SECRET,refreshToken:process.env.BLOGGER_GOOGLE_REFRESH_TOKEN},
  email:process.env.ZAVRON_ADMIN_EMAIL,password:process.env.ZAVRON_ADMIN_PASSWORD
 },{prepareInstagramImage});
 console.log(r.stopped?'Social sharing paused.':'Eligible articles: '+r.eligible+'; processed: '+r.processed+'; pending provider status: '+r.pending+'; missing credentials: '+r.missingSecrets+'. Inspect the dashboard report.');
}catch(e){console.error('Social publishing stopped: '+String(e.message||'Unknown error').slice(0,240));process.exitCode=1;}
