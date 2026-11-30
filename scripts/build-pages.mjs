#!/usr/bin/env node
// Generate self-contained, indexable calculator pages from the existing homepage HTML.
// Usage: node scripts/build-pages.mjs [--check]
import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(path.join(root,p),'utf8');
const pages=[
 {id:'consolidation',slug:'debt-consolidation-loan-calculator',title:'Debt Consolidation Loan Calculator | MoneyTols',description:'Compare credit-card debts with a debt consolidation loan, including APR, origination fees, monthly payments and total payoff cost.'},
 {id:'refinance',slug:'mortgage-refinance-calculator',title:'Mortgage Refinance Calculator | MoneyTols',description:'Estimate mortgage refinance savings, closing costs, monthly payments, loan balances and break-even timing.'},
 {id:'business',slug:'business-loan-calculator',title:'Business Loan Calculator | MoneyTols',description:'Calculate business loan payments, interest, financing fees, net proceeds and estimated annualized borrowing cost.'},
 {id:'equity',slug:'home-equity-loan-calculator',title:'Home Equity Loan Calculator | MoneyTols',description:'Estimate home-equity borrowing capacity, loan payments, total interest and combined loan-to-value ratios.'},
 {id:'insurance',slug:'life-insurance-cost-calculator',title:'Life Insurance Cost Calculator | MoneyTols',description:'Estimate life insurance coverage needs, coverage gaps and illustrative annual or monthly premium scenarios.'}
];
const source=read('index.html');
const cssMatch=source.match(/<style>([\s\S]*?)<\/style>/);
const calcMatch=source.match(/<script id="moneytols-commercial-calculators">([\s\S]*?)<\/script>/);
assert.ok(cssMatch && calcMatch,'homepage must retain single-source CSS and calculator functions');
const assets=[['assets/moneytols-site.css',cssMatch[1].trim()+'\n'],['assets/moneytols-calculators.js',calcMatch[1].trim()+'\n']];
function writeOrCheck(dest,content){
 if(process.argv.includes('--check')) assert.equal(read(dest),content,dest+' needs regeneration');
 else writeFileSync(path.join(root,dest),content,'utf8');
}
function generate(page){
 let html=source;
 // Homepage-only introduction supplies the site-wide H1. Remove it from focused calculator pages.
 html=html.replace(/<section class="ftc-hero" id="moneytols-home-intro"[\s\S]*?<\/section>\s*/,'');
 // The homepage uses an H2 for the embedded consolidation calculator; restore its H1 on the dedicated route.
 if(page.id==='consolidation') html=html.replace('<h2 class="mt-calculator-primary-heading">Debt Consolidation Loan Calculator</h2>','<h1>Debt Consolidation Loan Calculator</h1>');
 const marker=/<div class="ftc-page(?: active)?" id="page-([^"]+)">/g;
 const boundaries=[...html.matchAll(marker)];
 assert.equal(boundaries.length,9,'expected exactly five calculators and four informational pages');
 const end=html.indexOf('</main>',boundaries[0].index);
 assert.ok(end>boundaries[8].index,'expected closing main after page sections');
 // Trim all page bodies except the target calculator. Informational pages stay at /#... .
 for(let i=boundaries.length-1;i>=0;i--){
  const b=boundaries[i],stop=i+1<boundaries.length?boundaries[i+1].index:end;
  if(b[1]!==page.id) html=html.slice(0,b.index)+html.slice(stop);
 }
 html=html.replace('<div class="ftc-page" id="page-'+page.id+'">','<div class="ftc-page active" id="page-'+page.id+'">');
 // No advertising slot outside the homepage; retain the active calculator's sponsored offers.
 html=html.replace(/^\s*<div aria-label="Advertisement" class="tols-ad-slot[^\n]*<\/div>\s*\n/gm,'\n');
 // Home-only navigation still works for privacy, terms and company information.
 html=html.replace(/<a data-page="(about|contact|privacy|terms)" href="#\1">/g,(_m,k)=>'<a href="/#'+k+'">');
 html=html.replace(/href="#more-calculators"/g,'href="/#more-calculators"');
 html=html.replace(/<a data-page="consolidation" href="#consolidation">/g,'<a href="/debt-consolidation-loan-calculator/">');
 html=html.replace(/<title>[^<]*<\/title>/,'<title>'+page.title+'</title>');
 html=html.replace(/<meta content="[^"]*" name="description"\/>/,'<meta content="'+page.description+'" name="description"/>');
 html=html.replace(/<link href="https:\/\/moneytols.com\/" rel="canonical"\/>/,'<link href="https://moneytols.com/'+page.slug+'/" rel="canonical"/>');
 for(const field of ['og:title','twitter:title','og:description','twitter:description']){
  const val=field.endsWith('title')?page.title:page.description;
  const attr=field.startsWith('og:')?'property':'name';
  html=html.replace(new RegExp('<meta content="[^"]*" '+attr+'="'+field+'"\\/>'),'<meta content="'+val+'" '+attr+'="'+field+'"/>');
 }
 html=html.replace(/<meta content="https:\/\/moneytols.com\/" property="og:url"\/>/,'<meta content="https://moneytols.com/'+page.slug+'/" property="og:url"/>');
 // Use only the FAQ questions visible in this calculator section.
 const questions=[...html.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map(m=>({
  '@type':'Question',name:m[1].replace(/<[^>]+>/g,''),acceptedAnswer:{'@type':'Answer',text:m[2].replace(/<[^>]+>/g,'')}
 }));
 const graph=[
  {'@type':'WebPage','@id':'https://moneytols.com/'+page.slug+'/#webpage',url:'https://moneytols.com/'+page.slug+'/',name:page.title,description:page.description},
  {'@type':'SoftwareApplication',name:page.title.replace(' | MoneyTols',''),applicationCategory:'FinanceApplication',operatingSystem:'Web',url:'https://moneytols.com/'+page.slug+'/',offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}},
  ...(questions.length?[{'@type':'FAQPage',mainEntity:questions}]:[])
 ];
 const schemas=[...html.matchAll(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)];
 assert.equal(schemas.length,2,'expected two structured-data scripts');
 html=html.replace(schemas[1][0],'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph})+'</script>');
 // Dedicated routes share cached CSS and JS while the homepage remains the editable HTML source.
 html=html.replace(cssMatch[0],'<link rel="stylesheet" href="/assets/moneytols-site.css"/>');
 html=html.replace(calcMatch[0],'<script src="/assets/moneytols-calculators.js" defer></script>');
 assert.equal((html.match(/<h1\b/g)||[]).length,1,'one visible calculator H1 per HTML page');
 assert.equal((html.match(/<div class="ftc-page active"/g)||[]).length,1,'one active section');
 assert.equal((html.match(/class="tols-ad-slot/g)||[]).length,0,'ads only on homepage');
 return html;
}
for(const [dest,content] of assets) writeOrCheck(dest,content);
let changed=0;
for(const page of pages){
 const dest=page.slug+'/index.html',rendered=generate(page);
 if(process.argv.includes('--check')) assert.equal(read(dest),rendered,dest+' is out of date: run node scripts/build-pages.mjs');
 else{writeFileSync(path.join(root,dest),rendered,'utf8');changed++;}
}
console.log(process.argv.includes('--check')?'PASS: all generated calculator pages match homepage source':'Generated '+changed+' calculator HTML pages');
