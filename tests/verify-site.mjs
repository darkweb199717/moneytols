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
assert.equal((home.match(/<h1 id="moneytols-home-title"/g)||[]).length,1,'one primary homepage heading');
assert.ok(home.includes('homepageIntro.hidden=(name!=="consolidation")'),'homepage intro follows active page');
assert.ok(home.includes('Free Finance Calculators for Loans, Mortgages and Insurance'),'homepage SEO introduction');
assert.ok(home.includes('Estimated effective annual rate'),'business annual-rate label');
assert.ok(home.includes('Math.max(0,need-coverage)'),'non-negative insurance gap');
assert.ok(home.includes('Our homepage currently includes an Adsterra display banner'),'updated privacy wording');
assert.equal((home.match(/<section aria-label="Sponsored offers"/g)||[]).length,5,'five homepage sponsored sections');
for (const [slug,id,title] of routes){
 const html=read(slug+'/index.html');
 assert.ok(html.includes('<title>'+title+' | MoneyTols</title>'),slug+' title');
 assert.ok(html.includes('href="https://moneytols.com/'+slug+'/" rel="canonical"'),slug+' canonical');
 assert.ok(html.includes('class="ftc-page active" id="page-'+id+'"'),slug+' active calculator');
 assert.equal((html.match(/<h1\b/g)||[]).length,1,slug+' single H1');
 assert.ok(!html.includes('id="moneytols-home-intro"'),slug+' no homepage-only intro');
 assert.ok(html.includes('href="/assets/moneytols-site.css"'),slug+' shared CSS');
 assert.ok(html.includes('src="/assets/moneytols-calculators.js"'),slug+' shared calculator script');
 assert.ok(!html.includes('<style>'),slug+' no duplicate inline stylesheet');
 assert.equal((html.match(/<div class="ftc-page\b/g)||[]).length,1,slug+' one page section');
 assert.equal((html.match(/class="tols-ad-slot/g)||[]).length,0,slug+' no additional banner');
 assert.equal((html.match(/<section aria-label="Sponsored offers"/g)||[]).length,1,slug+' one sponsored section');
 assert.ok(sitemap.includes('https://moneytols.com/'+slug+'/'),slug+' sitemap');
 assert.ok(home.includes('href="/'+slug+'/"'),slug+' homepage link');
 assert.ok(html.includes('href="/#privacy"'),slug+' homepage privacy navigation');

 assert.ok(html.includes('href="/#more-calculators"'),slug+' All Calculators returns home');
 assert.ok(html.includes('if(!sec || (moreNav.getAttribute("href")||"").charAt(0)!=="#") return;'),slug+' no cross-page link interception');

 assert.ok(!html.includes('abscloud.org')&&!html.includes('a013675ad0e434ae622a2e2a19ceb1a4'),slug+' no page-level ads');

 for(const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(m[1]);
}
assert.ok(!home.includes('abscloud.org')&&!home.includes('a013675ad0e434ae622a2e2a19ceb1a4'),'no page-level ads');

assert.ok(read('assets/moneytols-site.css').includes('.ftc-card'),'shared styles exist');
assert.ok(read('assets/moneytols-calculators.js').includes('function rf()'),'shared calculator functions exist');
assert.ok(read('assets/moneytols-calculators.js').includes("if(!page)return;page.addEventListener('input',fn)"),'shared calculator initialization guard');
console.log('PASS: generated calculator SEO pages, navigation, sitemap, ad layout and calculator initialization');
