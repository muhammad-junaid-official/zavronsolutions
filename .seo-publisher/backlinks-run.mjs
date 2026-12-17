// github-seo-auto-publisher-v1
import {readFile} from 'node:fs/promises';
import {runBacklinkMonitor} from './core.mjs';
const config=JSON.parse(await readFile(new URL('./backlinks-config.json',import.meta.url),'utf8'));
const result=await runBacklinkMonitor({repository:process.env.GITHUB_REPOSITORY,token:process.env.SEO_GITHUB_TOKEN},config);
console.log(result.stopped?'Backlink monitoring is paused or configuration changed.':'Verified '+result.checked+' source pages. Report updated.');
