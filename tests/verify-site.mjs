// Run: node tests/verify-site.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const routes = [
 ['debt-consolidation-loan-calculator','consolidation','Debt Consolidation Loan Calculator'],
 ['mortgage-refinance-calculator','refinance','Mortgage Refinance Calculator'],
 ['business-loan-calculator','business','Business Loan Calculator'],
 ['home-equity-loan-calculator','equity','Home Equity Loan Calculator'],
 ['life-insurance-cost-calculator','insurance','Life Insurance Cost Calculator']
];
const sitemap=read('sitemap.xml'),home=read('index.html');
assert.ok(sitemap.includes('https://moneytols.com/'));
assert.equal((home.match(/class="tols-ad-slot tols-ad-slot--desktop-only"/g)||[]).length,1,'one homepage banner');
assert.equal((home.match(/<section aria-label="Sponsored offers"/g)||[]).length,5,'five homepage sponsored sections');
for (const [slug,id,title] of routes){
 const html=read(slug+'/index.html');
 assert.ok(html.includes('<title>'+title+' | MoneyTols</title>'),slug+' title');
 assert.ok(html.includes('href="https://moneytols.com/'+slug+'/" rel="canonical"'),slug+' canonical');
 assert.ok(html.includes('class="ftc-page active" id="page-'+id+'"'),slug+' active calculator');
 assert.equal((html.match(/<h1\b/g)||[]).length,1,slug+' single H1');
 assert.equal((html.match(/<div class="ftc-page\b/g)||[]).length,1,slug+' one page section');
 assert.equal((html.match(/class="tols-ad-slot/g)||[]).length,0,slug+' no additional banner');
 assert.equal((html.match(/<section aria-label="Sponsored offers"/g)||[]).length,1,slug+' one sponsored section');
 assert.ok(sitemap.includes('https://moneytols.com/'+slug+'/'),slug+' sitemap');
 assert.ok(home.includes('href="/'+slug+'/"'),slug+' homepage link');
 assert.ok(html.includes('href="/#privacy"'),slug+' homepage privacy navigation');
 assert.ok(!html.includes('abscloud.org')&&!html.includes('a013675ad0e434ae622a2e2a19ceb1a4'),slug+' no page-level ads');
 assert.ok(html.includes("if(!page)return;page.addEventListener('input',fn)"),slug+' calculator guard');
 for(const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(m[1]);
}
assert.ok(!home.includes('abscloud.org')&&!home.includes('a013675ad0e434ae622a2e2a19ceb1a4'),'no page-level ads');
console.log('PASS: generated calculator SEO pages, navigation, sitemap, ad layout and calculator initialization');
