// MoneyTols regression suite — run with: node --test tests/single-html.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const sitemap=fs.readFileSync(new URL('../sitemap.xml',import.meta.url),'utf8');
const robots=fs.readFileSync(new URL('../robots.txt',import.meta.url),'utf8');
const pages=['calculator','hourly','loan','mortgage','savings','about','contact','privacy','terms'];
const illustrations=['federal-income-tax-calculator-2026','hourly-to-salary-calculator','loan-payment-calculator','mortgage-payment-calculator','savings-growth-calculator'];

function extractFunction(name){
  const start=html.indexOf('function '+name+'(');
  assert.notEqual(start,-1,'Missing actual calculator function '+name);
  let i=html.indexOf('{',start),depth=0,quote='',escape=false,lineComment=false,blockComment=false;
  for(;i<html.length;i++){
    const ch=html[i],next=html[i+1];
    if(lineComment){if(ch==='\\n')lineComment=false;continue;}
    if(blockComment){if(ch==='*'&&next==='/'){blockComment=false;i++;}continue;}
    if(quote){
      if(escape) escape=false; else if(ch==='\\\\') escape=true; else if(ch===quote) quote='';
      continue;
    }
    if(ch==='/'&&next==='/'){lineComment=true;i++;continue;}
    if(ch==='/'&&next==='*'){blockComment=true;i++;continue;}
    if(ch==='"'||ch==="'"||ch==='`'){quote=ch;continue;}
    if(ch==='{')depth++;
    else if(ch==='}'&&--depth===0)return html.slice(start,i+1);
  }
  throw new Error('Unterminated '+name);
}
function mockCalc(name,inputs){
  const output=new Map();
  const fields=new Map();
  const get=id=>fields.get(id)||fields.set(id,{value:String(inputs[id]??0),innerHTML:'',textContent:'',style:{}}).get(id);
  const context={
    $:get,val:id=>Number(inputs[id]??0),set:(id,v)=>output.set(id,String(v)),
    err:(id,msg)=>output.set(id,msg),clear:ids=>ids.forEach(id=>output.set(id,'—')),
    on:()=>{},usd0:new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}),
    usd2:new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:2}),
    pmt:(p,apr,n)=>apr===0?p/n:p*(apr/1200)/(1-Math.pow(1+apr/1200,-n)),
    years:m=>Math.floor(m/12)+' years',
    hrMode:'h',
    Math,Number
  };
  vm.runInNewContext(extractFunction(name)+';'+name+'();',context,{timeout:2000});
  return {output,fields};
}
function amount(map,id){return Number(String(map.get(id)||'').replace(/[^0-9.-]/g,''));}
test('single HTML routes, metadata and sitemap',()=>{
  assert.match(html,/^<!DOCTYPE html>/i);
  assert.equal((html.match(/<html\b/g)||[]).length,1);
  for(const p of pages)assert.ok(html.includes('id="page-'+p+'"'),'page '+p);
  assert.match(html,/<main id="main"/);
  assert.match(html,/href="#main" id="tols-skip-link"/);
  assert.match(html,/rel="canonical"/);
  assert.ok(sitemap.includes('<loc>https://moneytols.com/</loc>'));
  assert.ok(robots.includes('Sitemap: https://moneytols.com/sitemap.xml'));
  assert.match(html,/name="viewport"/);
});
test('Adsterra Social Bar is the only advertising placement',()=>{
  assert.equal((html.match(/https:\/\/bauval.org\/14\/a013675ad0e434ae622a2e2a19ceb1a4/g)||[]).length,1,
    'Social Bar script URL is present exactly once');
  assert.doesNotMatch(html,/abscloud.org\/1\/88fe24305dd70c11f5ee2fb12de9239a|bauval.org\/22\/de92a391780c180a5e472f0280631943/,
    'Popunder and other ad zones must be absent');
  assert.equal((html.match(/<section aria-label="Sponsored offers"/g)||[]).length,0,
    'Sponsored offer sections must be absent');
  assert.equal((html.match(/rel="noopener sponsored"/g)||[]).length,0,
    'Sponsored affiliate links must be absent');
  assert.doesNotMatch(html,/class="tols-display-ad"|class="tols-ad-slot"/);
  assert.doesNotMatch(html,/adsbygoogle|ca-pub-|googlesyndication/i);
  assert.match(html,/if\s*\(choice\s*===\s*"accepted"\)\s*\{\s*loadAds\(\)/,
    'Social Bar must load only after consent has been accepted');
});
test('referenced images and brand assets exist',()=>{
  for(const name of illustrations){
    const img='/images/'+name+'.svg';
    assert.ok(html.includes('src="'+img+'"'),img);
    const svg=fs.readFileSync(new URL('../images/'+name+'.svg',import.meta.url),'utf8');
    assert.match(svg,/<svg /);
    assert.match(svg,/<title /);
  }
  for(const asset of ['favicon.svg','images/moneytols-og-image.svg','images/moneytols-logo.svg']){
    assert.ok(fs.existsSync(new URL('../'+asset,import.meta.url)),asset);
  }
  assert.ok(html.includes('href="/favicon.svg"'));
  assert.ok(html.includes('moneytols-og-image.svg'));
});
test('inline JavaScript and JSON-LD compile',()=>{
  for(const script of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){
    if(script[0].includes('application/ld+json'))JSON.parse(script[1]);
    else if(script[1].trim())new vm.Script(script[1]);
  }
});
test('income tax 2026 brackets and deductions including boundary values',()=>{
  const bracketAssignment=html.match(/var BRACKETS = (\{[\s\S]*?\});/);
  assert.ok(bracketAssignment,'actual tax schedule');
  const stdAssignment=html.match(/var STD = (\{[^;]+\});/);
  assert.ok(stdAssignment,'standard deductions');
  const run=(amount,status)=>vm.runInNewContext('var BRACKETS='+bracketAssignment[1]+';'+extractFunction('bracketTax')+';bracketTax('+amount+',"'+status+'")',{Math,Number},{timeout:2000}).tax;
  assert.equal(run(0,'single'),0);
  assert.equal(run(12400,'single'),1240);
  assert.ok(Math.abs(run(12500,'single')-1252)<1e-7);
  assert.ok(Math.abs(run(50400,'single')-(1240+38000*.12))<1e-7);
  assert.ok(Math.abs(run(24800,'mfj')-2480)<1e-7);
  assert.ok(Math.abs(run(-500,'single'))<1e-7);
  const std=vm.runInNewContext('('+stdAssignment[1]+')');
  assert.equal(std.single,16100);assert.equal(std.mfj,32200);assert.equal(std.hoh,24150);
});
test('FICA wage base, Medicare threshold, additional Medicare edge',()=>{
  assert.match(html,/SS_WAGE_BASE = 184500, SS_RATE = \.062, MC_RATE = \.0145, MC_SURTAX = \.009/);
  const ssFormula=html.match(/var ficaWages=Math.max\(0,gross-ficaEx\);\s*var ss=([^;]+);\s*var mc=([^;]+);/);
  assert.ok(ssFormula,'actual FICA formulas');
  const calc=(gross,status='single',ficaEx=0)=>vm.runInNewContext('var SS_WAGE_BASE=184500,SS_RATE=.062,MC_RATE=.0145,MC_SURTAX=.009,MEDICARE_THRESHOLD={single:200000,mfj:250000,mfs:125000,hoh:200000};var gross='+gross+',ficaEx='+ficaEx+',status="'+status+'";var ficaWages=Math.max(0,gross-ficaEx);var ss='+ssFormula[1]+';var mc='+ssFormula[2]+';({ss,mc})',{Math});
  const a=calc(100000);assert.ok(Math.abs(a.ss-6200)<1e-7);assert.ok(Math.abs(a.mc-1450)<1e-7);
  const b=calc(250000);assert.ok(Math.abs(b.ss-11439)<1e-7);assert.ok(Math.abs(b.mc-(3625+450))<1e-7);
  const c=calc(0);assert.equal(c.ss,0);assert.equal(c.mc,0);
  assert.ok(calc(250000,'mfj').mc<calc(250000,'single').mc);
});
test('loan payment formula for zero and positive APR',()=>{
  const pmt=vm.runInNewContext('('+extractFunction('pmt')+')',{Math});
  assert.equal(pmt(1200,0,12),100);
  assert.ok(Math.abs(pmt(100000,6,360)-599.55052515)<0.0001);
  assert.ok(Number.isFinite(pmt(1000,0.01,12)));
});
test('loan calculator handles zero interest, extra payments and invalid principal',()=>{
  const inputs={'ln-amount':1200,'ln-rate':0,'ln-years':1,'ln-extra':0};
  const base=mockCalc('lnCalc',inputs);
  assert.ok(Math.abs(amount(base.output,'ln-o-pmt')-100)<0.01);
  assert.equal(amount(base.output,'ln-o-int'),0);
  const extra=mockCalc('lnCalc',{...inputs,'ln-extra':100});
  assert.ok(Math.abs(amount(extra.output,'ln-o-pmt')-200)<0.01);
  assert.equal(amount(extra.output,'ln-o-int'),0);
  const bad=mockCalc('lnCalc',{...inputs,'ln-amount':0});
  assert.match(bad.output.get('ln-error'),/loan amount above/);
});
test('mortgage calculator handles PMI boundary and a zero-rate mortgage',()=>{
  const base={'mg-price':240000,'mg-down':20,'mg-rate':0,'mg-term':30,'mg-tax':0,'mg-ins':0,'mg-hoa':0,'mg-pmi':0.6};
  const a=mockCalc('mgCalc',base);
  assert.equal(amount(a.output,'mg-o-loan'),192000);
  assert.ok(Math.abs(amount(a.output,'mg-l-pi')-533.33)<.01);
  assert.equal(amount(a.output,'mg-l-pmi'),0);
  const b=mockCalc('mgCalc',{...base,'mg-down':19});
  assert.ok(amount(b.output,'mg-l-pmi')>0);
  assert.match(mockCalc('mgCalc',{...base,'mg-down':101}).output.get('mg-error'),/down payment/);
});
test('savings calculator applies end-of-month contributions and zero-rate edge',()=>{
  const base={'sv-init':1000,'sv-monthly':100,'sv-rate':0,'sv-years':1};
  const a=mockCalc('svCalc',base);
  assert.equal(amount(a.output,'sv-o-final'),2200);
  assert.equal(amount(a.output,'sv-o-int'),0);
  const b=mockCalc('svCalc',{...base,'sv-rate':12});
  const r=.01,n=12,expected=1000*Math.pow(1+r,n)+100*(Math.pow(1+r,n)-1)/r;
  assert.ok(Math.abs(amount(b.output,'sv-o-final')-expected)<1);
  assert.match(mockCalc('svCalc',{...base,'sv-rate':51}).output.get('sv-error'),/0–50%/);
});
test('hourly salary calculator annualizes income correctly',()=>{
  const a=mockCalc('hrCalc',{'hr-amount':30,'hr-hours':40,'hr-weeks':52});
  assert.equal(amount(a.output,'hr-o-annual'),62400);
  assert.equal(amount(a.output,'hr-o-monthly'),5200);
  assert.match(mockCalc('hrCalc',{'hr-amount':30,'hr-hours':0,'hr-weeks':52}).output.get('hr-error'),/hours per week/);
});
test('mobile styles, reduced motion and accessible controls',()=>{
  assert.match(html,/max-width: 640px/);
  assert.match(html,/\.ftc-sponsored-btn \{ min-height: 44px/);
  assert.match(html,/prefers-reduced-motion: reduce/);
  for(const id of ['ftc-error','hr-error','ln-error','mg-error','sv-error'])assert.match(html,new RegExp('id="'+id+'"[^>]*role="alert"'));
  assert.match(html,/\.ftc-sponsored-btn:focus-visible/);
});
