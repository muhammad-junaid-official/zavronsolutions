// github-seo-auto-publisher-v1
import {readFile} from 'node:fs/promises';
import {ownerTag,state,runScheduledCampaign,validateConfig,fetchNoRedirect,gh,schedulePaths} from './core.mjs';
const slot=process.env.SCHEDULE_SLOT||'';const paths=schedulePaths(slot);
const config=JSON.parse(await readFile(new URL('./'+paths.configPath.replace(/^\.seo-publisher\//,''),import.meta.url),'utf8'));
if(config.owner!==ownerTag)throw Error('Unknown config owner.');
const cfg=validateConfig(config.settings), conn={repository:process.env.GITHUB_REPOSITORY,token:process.env.SEO_GITHUB_TOKEN,slot};
if(!cfg.enabled){console.log('Campaign paused. No generation.');process.exit(0)}
try{
 const result=await runScheduledCampaign(cfg,conn,config.settings,{
  deadline:Date.now()+20*60*1000,trigger:process.env.GITHUB_EVENT_NAME||'',continuation:process.env.SCHEDULE_CONTINUATION||'',
  key:process.env.GEMINI_API_KEY,email:process.env.ZAVRON_ADMIN_EMAIL,password:process.env.ZAVRON_ADMIN_PASSWORD,
  deps:{sleep:ms=>new Promise(r=>setTimeout(r,ms)),onWarning:async message=>console.warn('Article retry: '+String(message).slice(0,250))},
  onResult:async result=>{
   console.log('Article '+result.record.status+(result.recovered?' (reconciled after interruption)':result.native?' using Zavron native admin API':' in commit '+result.sha));
   if(!result.recovered&&!result.native&&result.record.status==='published'&&process.env.VERCEL_DEPLOY_HOOK){
    const hook=new URL(process.env.VERCEL_DEPLOY_HOOK);
    if(hook.protocol!=='https:'||hook.hostname!=='api.vercel.com'||!hook.pathname.startsWith('/v1/integrations/deploy/'))throw Error('Invalid Vercel deploy hook URL.');
    const response=await fetchNoRedirect(hook,{method:'POST'});if(!response.ok)throw Error('Vercel deploy hook returned '+response.status+'; article commit already saved.');
    console.log('Vercel deployment requested (not verified).');
   }
  }
 });
 if(result.continuation||result.followUp){
  console.log(result.followUp?'Previous batch completed; today’s due batch must start.':'Saved batch progress: '+result.remaining+' articles remain.');
  try{
   if(!process.env.SCHEDULE_DISPATCH_TOKEN)throw Error('Workflow dispatch token not available.');
   await gh({repository:conn.repository,token:process.env.SCHEDULE_DISPATCH_TOKEN},'/actions/workflows/'+paths.workflowPath.split('/').pop()+'/dispatches','POST',{ref:cfg.branch,inputs:{continuation:result.continuation||""}});
   console.log('Queued continuation workflow.');
  }catch(e){console.warn('Continuation could not be queued. The next scheduled or manual run will resume the saved batch. '+String(e.message).slice(0,200));}
 }else console.log(result.already?'Scheduled slot already completed; recovery trigger skipped.':result.deferred?'Recoverable article failures: unfinished batch will resume at the next scheduled run.':result.complete?'Campaign article limit or end date reached. No further articles will be generated.':result.upcoming?'Campaign start date has not arrived.':result.stopped?'Schedule paused or changed.':'Scheduled run completed: '+result.processed+' articles.');
}catch(e){
 const message=String(e.message||'Unknown error').slice(0,300);
 // Preserve the enabled schedule and durable pending reservation. The next normal cron run retries safely.
 console.warn('Campaign remains enabled; unfinished work will be retried on the next scheduled run.');
 console.error(message);process.exitCode=1;
}
