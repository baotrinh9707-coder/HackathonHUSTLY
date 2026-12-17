import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';
import {origin,poolPath} from '../public/data.js';

const output='test-results/visual';
const edge='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const local='http://127.0.0.1:4175';
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4175',HOST:'127.0.0.1'},stdio:['ignore','pipe','inherit'],windowsHide:true});
let browser;
const reports=[];

async function capture(context,url) {
  const page=await context.newPage();
  try {
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const panel=page.getByRole('tabpanel',{name:'Announcements'});
    await panel.getByRole('heading',{name:'Announcements',exact:true}).waitFor({timeout:30000});
    await panel.getByRole('heading',{name:/Make sure to join our Discord/}).waitFor({timeout:30000});
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all(Array.from(document.querySelectorAll('[role=tabpanel] img'),img=>img.decode().catch(()=>{})));
    });
    const measurements=await panel.evaluate(el=>{
      const bounds=node=>{
        const r=node.getBoundingClientRect();
        const css=getComputedStyle(node);
        return {x:r.x,y:r.y,w:r.width,h:r.height,font:css.fontFamily.split(',')[0],size:css.fontSize,weight:css.fontWeight};
      };
      const event=document.querySelector('h1').parentElement;
      const highlights=event.nextElementSibling;
      const visible=e=>e.getClientRects().length>0;
      return {
        heading:bounds(el.querySelector('h2')),firstCard:bounds(el.querySelector('li')),cardHeading:bounds(el.querySelector('h3')),body:bounds(el.querySelector('li p')),
        event:[...event.children].map(bounds),
        highlights:visible(highlights)?[...highlights.querySelectorAll('section,header,button,.visitor>p')].filter(visible).slice(0,12).map(bounds):[],
      };
    });
    return {png:await page.screenshot({animations:'disabled',scale:'css'}),measurements};
  } finally { await page.close(); }
}

try {
  await Promise.race([
    once(server.stdout,'data'),
    once(server,'exit').then(()=>{throw new Error('Local server failed to start');}),
  ]);
  browser=await chromium.launch(existsSync(edge)?{executablePath:edge}:{});
  await mkdir(output,{recursive:true});
  for (const viewport of [{width:390,height:844},{width:639,height:669},{width:1440,height:900}]) {
    const context=await browser.newContext({viewport,colorScheme:'dark'});
    try {
      const path=poolPath+'?tab=announcements';
      const [reference,clone]=await Promise.all([capture(context,origin+path),capture(context,local+path)]);
      const a=PNG.sync.read(reference.png), b=PNG.sync.read(clone.png), diff=new PNG({width:a.width,height:a.height});
      const count=pixelmatch(a.data,b.data,diff.data,a.width,a.height,{threshold:.1});
      const percentage=100*count/(a.width*a.height);
      const label=viewport.width+'x'+viewport.height;
      await Promise.all([
        writeFile(output+'/'+label+'-original.png',reference.png),
        writeFile(output+'/'+label+'-clone.png',clone.png),
        writeFile(output+'/'+label+'-diff.png',PNG.sync.write(diff)),
      ]);
      reports.push({label,pixels:count,percentage,reference:reference.measurements,clone:clone.measurements});
      console.log(label+': '+percentage.toFixed(2)+'% pixels flagged (pixelmatch threshold 0.10).');
    } finally { await context.close(); }
  }
  await writeFile(output+'/metrics.json',JSON.stringify(reports,null,2)+'\n');
  await writeFile(output+'/index.html','<!doctype html><html lang="vi"><meta charset="utf-8"><title>Đối chiếu Announcements</title>'+
    '<style>body{background:#151515;color:#fafafa;font:16px system-ui;margin:24px}h2{margin-top:36px}.views{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}figure{margin:0}figcaption{margin:0 0 6px}img{width:100%;height:auto;display:block}</style>'+
    '<h1>Đối chiếu Announcements</h1><p>Các ảnh chụp ở cùng viewport và thời điểm hiển thị. Pixelmatch đánh dấu vùng sai khác ở ngưỡng 0,10.</p>'+
    reports.map(r=>'<section><h2>'+r.label+' · '+r.percentage.toFixed(2)+'% pixel được đánh dấu</h2><div class="views">'+
      [['original','Trang gốc'],['clone','Bản local'],['diff','Sai khác']].map(([name,label])=>'<figure><figcaption>'+label+'</figcaption><a href="'+r.label+'-'+name+'.png"><img alt="'+label+'" src="'+r.label+'-'+name+'.png"></a></figure>').join('')+
      '</div></section>').join('')+'</html>');
} finally {
  await browser?.close();
  server.kill();
}

