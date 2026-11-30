// Run: node --test tests/calculators.test.mjs
// Exercise the site's actual calculator functions with a lightweight DOM stub.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const match=html.match(/<script id="moneytols-commercial-calculators">([\s\S]*?)<\/script>/);
assert.ok(match,'calculator script present in current HTML');
const script=match[1];
const start=script.indexOf("const $=id=>");
const end=script.indexOf("let add=$('mt-add-debt')");
assert.ok(start>=0&&end>start,'calculator functions can be isolated for testing');
function mount(fields,debts=[]){
 const nodes=new Map();
 for(const [k,v] of Object.entries(fields))nodes.set(k,{value:String(v),min:'0',max:'100000000',textContent:''});
 const results={};
 const debtNodes=debts.map(([balance,apr,payment])=>({
  querySelectorAll:()=>[balance,apr,payment].map(v=>({value:String(v)}))
 }));
 const document={
  getElementById(id){
   if(!nodes.has(id)){nodes.set(id,{value:'',min:'0',max:'100000000',textContent:''});}
   return nodes.get(id);
  },
  querySelectorAll(selector){return selector==='#dc-debts .mt-debt-row'?debtNodes:[];}
 };
 const context={document,Intl,Number,Math,console};
 runInNewContext(script.slice(start,end)+'\n;globalThis.calcs={payment,schedule,balanceAfter,dc,rf,bs,eq,li};',context);
 const $=id=>document.getElementById(id);
 return {calcs:context.calcs,$,results};
}
function value(x){return Number(String(x).replace(/[$,%]/g,'').replaceAll(',',''));}
test('amortization handles zero and positive APR and rejects negative amortization',()=>{
 const {calcs}=mount({});
 assert.ok(Math.abs(calcs.payment(12000,0,12)-1000)<1e-8);
 assert.ok(Math.abs(calcs.payment(12000,12,12)-1066.185464)<.01);
 assert.equal(calcs.schedule(1200,12,12),null);
 assert.equal(calcs.balanceAfter(1200,0,100,6).balance,600);
});
test('debt consolidation uses fee-adjusted principal and valid debt payoff',()=>{
 const x=mount({'dc-loan-apr':0,'dc-years':1,'dc-fee':0},[[12000,0,1000]]);
 x.calcs.dc();
 assert.equal(value(x.$('dc-newpay').textContent),1000);
 assert.equal(value(x.$('dc-oldpay').textContent),1000);
 assert.equal(value(x.$('dc-net').textContent),0);
 assert.equal(x.$('mt-error-consolidation').textContent,'');
});
test('refinance computes payments and flags invalid financed costs',()=>{
 const fields={'rf-balance':120000,'rf-rate':6,'rf-remaining':20,'rf-newrate':5,'rf-newyears':30,'rf-cost':3000,'rf-finance':1000,'rf-horizon':5};
 const x=mount(fields);x.calcs.rf();
 assert.ok(Number.isFinite(value(x.$('rf-newpay').textContent)));
 assert.ok(Number.isFinite(value(x.$('rf-horizon-cost').textContent)));
 assert.equal(x.$('mt-error-refinance').textContent,'');
 x.$('rf-finance').value='4000';x.calcs.rf();
 assert.match(x.$('mt-error-refinance').textContent,/financed costs cannot exceed/i);
});
test('business loan respects zero APR and checks excessive fees',()=>{
 const x=mount({'bs-amount':12000,'bs-rate':0,'bs-years':1,'bs-fee':0});
 x.calcs.bs();assert.equal(value(x.$('bs-pay').textContent),1000);
 assert.equal(value(x.$('bs-interest').textContent),0);
 assert.ok(Math.abs(value(x.$('bs-apr').textContent))<.01);
 x.$('bs-fee').value='100';x.calcs.bs();
 assert.match(x.$('mt-error-business').textContent,/valid terms/);
});
test('home equity loan enforces selected LTV and computes zero-rate payment',()=>{
 const x=mount({'eq-home':200000,'eq-mortgage':100000,'eq-maxltv':80,'eq-amount':20000,'eq-rate':0,'eq-years':10});
 x.calcs.eq();
 assert.equal(value(x.$('eq-available').textContent),60000);
 assert.ok(Math.abs(value(x.$('eq-payment').textContent)-166.67)<.01);
 assert.match(x.$('eq-check').textContent,/Within/);
});
test('life insurance coverage and illustrative monthly premium are consistent',()=>{
 const x=mount({'li-income':50000,'li-years':10,'li-debts':10000,'li-savings':10000,'li-coverage':500000,'li-rate':2,'li-age':35,'li-term':20,'li-tobacco':'no'});
 x.calcs.li();
 assert.equal(value(x.$('li-need').textContent),500000);
 assert.equal(value(x.$('li-gap').textContent),0);
 assert.equal(value(x.$('li-annual').textContent),1000);
 assert.ok(Math.abs(value(x.$('li-monthly').textContent)-83.33)<.01);
 assert.match(x.$('li-warning').textContent,/NOT an insurer quote/);
});

test('life insurance reports zero shortfall and separately identifies surplus',()=>{
 const x=mount({'li-income':50000,'li-years':10,'li-debts':0,'li-savings':0,'li-coverage':700000,'li-rate':2,'li-age':35,'li-term':20,'li-tobacco':'no'});
 x.calcs.li();
 assert.equal(value(x.$('li-gap').textContent),0,'coverage gap cannot be negative');
 assert.match(x.$('li-warning').textContent,/coverage surplus: \\$200,000/i,'show the surplus clearly');
});
test('business borrowing cost uses effective annual rate and does not confuse it with disclosed APR',()=>{
 const x=mount({'bs-amount':12000,'bs-rate':12,'bs-years':1,'bs-fee':0});
 x.calcs.bs();
 assert.ok(value(x.$('bs-apr').textContent)>12,'effective annual rate is greater than the nominal annual rate for monthly compounding');
 assert.match(html,/Estimated effective annual rate/);
 assert.match(html,/not necessarily the same as a lender-disclosed APR/i);
});
