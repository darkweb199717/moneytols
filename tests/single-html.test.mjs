// Single-HTML regression tests: node --test tests/single-html.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sitemap=fs.readFileSync(new URL('../sitemap.xml',import.meta.url),'utf8');
const robots=fs.readFileSync(new URL('../robots.txt',import.meta.url),'utf8');
const pages=['consolidation','refinance','business','equity','insurance','about','contact','privacy','terms'];
test('single HTML structure, content, and sitemap',()=>{
  assert.match(html,/^<!DOCTYPE html>/);
  assert.equal((html.match(/<html\b/g)||[]).length,1);
  for(const p of pages) assert.ok(html.includes('id="page-'+p+'"'),p);
  assert.equal((html.match(/<h1 id="moneytols-home-title"/g)||[]).length,1);
  assert.match(html,/Free Finance Calculators for Loans, Mortgages and Insurance/);
  assert.match(html,/rel="canonical"|rel="canonical"\s*\/>/);
  assert.ok(sitemap.includes('<loc>https://moneytols.com/</loc>'));
  assert.equal((sitemap.match(/<url>/g)||[]).length,1);
  assert.ok(robots.includes('Sitemap: https://moneytols.com/sitemap.xml'));
});
test('advertising choices and sponsored links remain unchanged',()=>{
  assert.equal((html.match(/id="tols-ad-728x90"/g)||[]).length,1,'only one display banner');
  assert.ok(html.includes('class="mt-display-ad"'),'banner has a clearly labeled container');
  assert.equal((html.match(/class="mt-partner-spotlight"/g)||[]).length,1,'one extra sponsored partner card');
  assert.equal((html.match(/<section aria-label="Sponsored offers"/g)||[]).length,5);
  assert.ok(html.includes('de92a391780c180a5e472f0280631943'));
  assert.ok(!html.includes('abscloud.org'),'Popunder removed');
  assert.ok(!html.includes('a013675ad0e434ae622a2e2a19ceb1a4'),'Social Bar removed');
});
test('inline scripts compile, and JSON-LD validates',()=>{
  for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
    if(m[0].includes('application/ld+json')) JSON.parse(m[1]);
    else if(m[1].trim()) new vm.Script(m[1]);
  }
});
test('calculator source includes fixed edge cases',()=>{
  assert.match(html,/v\('bs-fee'\)>=100/);
  assert.match(html,/v\('eq-mortgage'\)>v\('eq-home'\)/);
  assert.ok(html.includes("money(Math.max(0,need-coverage))"));
  assert.match(html,/Estimated effective annual rate/);
  assert.match(html,/Illustrative coverage surplus/);
});
test('single page navigation exposes all pages and correctly handles hash routes',()=>{
  assert.ok(html.includes('id="moneytols-single-page-routing"'));
  assert.ok(html.includes('id="more-calculators"'));
  assert.ok(html.includes('if(intro)intro.hidden=name!=="consolidation"'));
  assert.ok(html.includes('var name=decodeURIComponent(location.hash.slice(1))'));
  assert.equal((html.match(/class="mt-quick-links"/g)||[]).length,1,'calculator quick links');
  assert.ok(html.includes('.ftc-wrap{width:100%;max-width:1180px'),'responsive layout rule');
});
