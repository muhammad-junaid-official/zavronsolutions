// github-seo-auto-publisher-v1
import {readFile} from 'node:fs/promises';
import {runSocialCampaign} from './core.mjs';
const config=JSON.parse(await readFile(new URL('./social-config.json',import.meta.url),'utf8'));
try{
 const r=await runSocialCampaign({repository:process.env.GITHUB_REPOSITORY,token:process.env.SEO_GITHUB_TOKEN},config,{
  upload:process.env.SOCIAL_UPLOAD_POST_KEY,facebook:process.env.SOCIAL_FACEBOOK_PAGE_TOKEN,telegram:process.env.SOCIAL_TELEGRAM_TOKEN,
  email:process.env.ZAVRON_ADMIN_EMAIL,password:process.env.ZAVRON_ADMIN_PASSWORD
 });
 console.log(r.stopped?'Social sharing paused.':'Eligible articles: '+r.eligible+'; processed: '+r.processed+'; pending provider status: '+r.pending+'; missing credentials: '+r.missingSecrets+'. Inspect the dashboard report.');
}catch(e){console.error('Social publishing stopped: '+String(e.message||'Unknown error').slice(0,240));process.exitCode=1;}
