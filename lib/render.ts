import { chromium } from 'playwright';
import type { Browser } from 'playwright';
import { existsSync } from 'node:fs';
import { designDocument } from './design.ts';
import { assessComposition, measureComposition, sampleBackgrounds } from './creative/audit.ts';
import type { Audit } from './creative/audit.ts';

import { squareSize } from '../src/lib/creative-size.ts';

const hideText = '*,*::before,*::after{color:transparent!important;text-shadow:none!important;-webkit-text-stroke-color:transparent!important;text-decoration-color:transparent!important;caret-color:transparent!important}';

/** Runs in the page. */
function injectStyle(css: string){const style=document.createElement('style');style.textContent=css;document.head.append(style);}

export function chromePath(){
  return process.env.CHROME_PATH||[
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium','/usr/bin/chromium-browser','/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].find(existsSync);
}

let pending: Promise<unknown>=Promise.resolve();
export function renderDesign(...[item,brand,signal]: [...Parameters<typeof designDocument>, signal?: AbortSignal]){
  // Bound browser memory when multiple generation requests finish together.
  const job=pending.then(async()=>{
    signal?.throwIfAborted();
    const executablePath=chromePath();
    let browser: Browser | undefined;
    const cancel = () => { void browser?.close().catch(() => {}); };
    try{
      const document=designDocument(item,brand);
      browser=await chromium.launch({headless:true,executablePath,timeout:15000});
      signal?.throwIfAborted();
      signal?.addEventListener('abort', cancel, { once: true });
      const context=await browser.newContext({viewport:item.size ?? squareSize,deviceScaleFactor:1,javaScriptEnabled:false,serviceWorkers:'block',acceptDownloads:false,reducedMotion:'reduce'});
      await context.route('**/*',route=>route.abort());
      const page=await context.newPage();
      page.setDefaultTimeout(10000);
      await page.setContent(document,{waitUntil:'load',timeout:10000});
      const imageOK=await page.locator('img').evaluateAll<boolean, HTMLImageElement>(images=>images.length>0&&images.every(img=>img.complete&&img.naturalWidth>0));
      if(!imageOK)throw new Error('Generated artwork could not be decoded.');
      const png=await page.screenshot({type:'png',timeout:10000});
      if(png.length>5_000_000)throw new Error('Rendered composition exceeds 5 MB.');
      let audit: Audit | undefined;
      try{
        // Measure the real render, then sample what sits behind every text element with the text hidden.
        const measure=await page.evaluate(measureComposition,{headline:item.headline||'',cta:item.cta||'',subhead:item.subhead||'',brand:brand.name||''});
        await page.evaluate(injectStyle,hideText);
        const backdrop=await page.screenshot({type:'png',timeout:10000});
        const backgrounds=await page.evaluate(sampleBackgrounds,{png:`data:image/png;base64,${backdrop.toString('base64')}`,regions:measure.texts.map(text=>text.rects)});
        audit=assessComposition(measure,backgrounds);
      }catch(error){
        signal?.throwIfAborted();
        console.warn(`Composition audit skipped: ${error.message}`);
      }
      return {rendered:`data:image/png;base64,${png.toString('base64')}`,document,audit};
    }catch(error){throw Object.assign(new Error(`Local composition render failed: ${error.message}. Check Chrome installation or CHROME_PATH.`),{status:422});}
    finally{signal?.removeEventListener('abort', cancel);await browser?.close();}
  });
  pending=job.catch(()=>{});
  return job;
}
